"""Bangun model foto: galeri vektor + ambang keyakinan + berkas ONNX.

pakai:  python build_model.py <folder DATASET FOTO> <folder keluaran> <model dasar> [--feedback <folder koreksi>]
Foto dari koreksi pengguna (folder feedback/<kelas>/*.jpg) ikut masuk galeri, jadi model membaik tanpa pelatihan ulang dari nol.
"""
import argparse
import hashlib
import json
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image

from backbone import SIZE, augment, load_backbone, to_array
from data import list_images

parser = argparse.ArgumentParser()
parser.add_argument("root")
parser.add_argument("out")
parser.add_argument("backbone")
parser.add_argument("--feedback", default=None)
parser.add_argument("--views", type=int, default=8)
args = parser.parse_args()

out = Path(args.out)
out.mkdir(parents=True, exist_ok=True)
rows = list_images(args.root)
if args.feedback and Path(args.feedback).exists():
    extra = []
    for folder in sorted(Path(args.feedback).glob("*")):
        if folder.is_dir() and not folder.name.startswith("_"):
            extra += [(p, folder.name) for p in sorted(folder.iterdir()) if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}]
    print(f"{len(extra)} foto koreksi pengguna ikut dipakai")
    rows += extra

classes = sorted({c for _, c in rows})
labels = np.array([classes.index(c) for _, c in rows])
family, embed, wrap = load_backbone(args.backbone)
key = hashlib.md5("|".join(f"{p.name}:{p.stat().st_size}:{c}" for p, c in rows).encode() + f"{args.backbone}{args.views}".encode()).hexdigest()
cache = out / "_cache.npz"
if cache.exists() and str(np.load(cache)["key"]) == key:
    emb = np.load(cache)["emb"]
    print("embedding dari cache", emb.shape)
else:
    rng = np.random.default_rng(0)
    t0 = time.time()
    vecs = []
    for path, _ in rows:
        img = Image.open(path)
        batch = np.stack([to_array(img, family)] + [to_array(augment(img, rng), family) for _ in range(args.views - 1)])
        vecs.append(embed(batch))
    emb = np.stack(vecs)  # (foto, tampilan, dim)
    np.savez(cache, emb=emb, key=key)
    print(f"embedding {emb.shape} dalam {time.time() - t0:.0f} dtk")


def class_best(q, g, gl, n_classes):
    sims = g @ q
    best = np.full(n_classes, -1.0)
    for c in np.unique(gl):
        best[c] = sims[gl == c].max()
    return best


n = len(rows)
counts = np.bincount(labels, minlength=len(classes))
closed = []  # (sim, margin, benar)
for i in range(n):
    if counts[labels[i]] < 2:
        continue
    keep = np.arange(n) != i
    g = emb[keep].reshape(-1, emb.shape[-1])
    gl = np.repeat(labels[keep], emb.shape[1])
    s = class_best(emb[i, 0], g, gl, len(classes))
    o = np.argsort(-s)
    closed.append((s[o[0]], s[o[0]] - s[o[1]], o[0] == labels[i]))
opened = []  # kelas dibuang dari galeri: foto kelas itu harus ditolak
for c in range(len(classes)):
    keep = labels != c
    g = emb[keep].reshape(-1, emb.shape[-1])
    gl = np.repeat(labels[keep], emb.shape[1])
    for i in np.where(labels == c)[0]:
        s = class_best(emb[i, 0], g, gl, len(classes))
        o = np.argsort(-s)
        opened.append((s[o[0]], s[o[0]] - s[o[1]]))
closed = np.array(closed, dtype=float)
opened = np.array(opened, dtype=float)
print(f"uji tinggalkan-satu: top-1 {closed[:, 2].mean():.3f} dari {len(closed)} foto")

# "yakin": ambang terkecil (sim, margin) yang menjaga ketepatan >= 94% pada kelas dikenal dan paling banyak 3% foto asing lolos
best = None
for sim in np.linspace(0.3, 0.95, 66):
    for margin in np.linspace(0.0, 0.3, 31):
        acc = closed[(closed[:, 0] >= sim) & (closed[:, 1] >= margin)]
        if len(acc) < 5:
            continue
        precision = acc[:, 2].mean()
        far = ((opened[:, 0] >= sim) & (opened[:, 1] >= margin)).mean()
        if precision >= 0.94 and far <= 0.03:
            cover = len(acc) / len(closed)
            if best is None or cover > best[0]:
                best = (cover, sim, margin, precision, far)
if best is None:  # data terlalu sedikit untuk jaminan itu: pakai ambang ketat
    best = (0.0, float(np.quantile(closed[:, 0], 0.8)), 0.05, float("nan"), float("nan"))
cover, sure_sim, sure_margin, precision, far = best
maybe_sim = float(np.quantile(closed[closed[:, 2] == 1][:, 0], 0.05))
print(f"yakin: sim>={sure_sim:.3f} margin>={sure_margin:.3f} -> menjangkau {cover:.1%} foto, tepat {precision:.1%}, asing lolos {far:.1%}")
print(f"periksa: sim>={maybe_sim:.3f}")

# ekspor ONNX
wrap.eval()
dummy = torch.zeros(1, 3, SIZE, SIZE)
onnx_path = out / "backbone.onnx"
torch.onnx.export(wrap, dummy, str(onnx_path), input_names=["image"], output_names=["embedding"],
                  dynamic_axes={"image": {0: "batch"}, "embedding": {0: "batch"}}, opset_version=17, dynamo=False)
import onnxruntime as ort

sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
probe = to_array(Image.open(rows[0][0]), family)[None]
diff = np.abs(sess.run(None, {"image": probe})[0] - embed(probe)).max()
print(f"selisih ONNX vs PyTorch: {diff:.2e}")
assert diff < 1e-3

np.savez_compressed(out / "gallery.npz", emb=emb.reshape(-1, emb.shape[-1]).astype(np.float16), lab=np.repeat(labels, emb.shape[1]).astype(np.int16))
meta = {
    "backbone": args.backbone, "family": family, "classes": classes, "views": args.views,
    "thresholds": {"sure_sim": float(sure_sim), "sure_margin": float(sure_margin), "maybe_sim": maybe_sim},
    "eval": {"loo_top1": float(closed[:, 2].mean()), "loo_n": int(len(closed)), "sure_coverage": float(cover),
             "sure_precision": float(precision), "sure_unknown_accept": float(far)},
    "photos": int(n),
}
(out / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf8")
print("selesai:", out)
