"""Bandingkan model dasar dengan uji tinggalkan-satu (leave-one-out) pada foto Toko Dede.

pakai:  python eval_backbones.py <folder DATASET FOTO> <folder cache> dinov2-small dinov2-base clip
"""
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

from backbone import augment, load_backbone, to_array
from data import list_images

root, cache, names = sys.argv[1], Path(sys.argv[2]), sys.argv[3:]
VIEWS = 8  # tampilan 0 = asli, sisanya variasi
rows = list_images(root)
classes = sorted({c for _, c in rows})
labels = np.array([classes.index(c) for _, c in rows])
print(len(rows), "foto,", len(classes), "kelas")


def embed_all(name):
    file = cache / f"emb_{name}.npz"
    if file.exists():
        return np.load(file)["emb"]
    family, embed, _ = load_backbone(name)
    rng = np.random.default_rng(0)
    out = []
    t = time.time()
    for path, _ in rows:
        img = Image.open(path)
        batch = np.stack([to_array(img, family)] + [to_array(augment(img, rng), family) for _ in range(VIEWS - 1)])
        out.append(embed(batch))
    emb = np.stack(out)  # (foto, tampilan, dim)
    np.savez(file, emb=emb)
    print(f"  {name}: embedding {emb.shape} dalam {time.time() - t:.0f} dtk")
    return emb


def class_scores(q, gallery_emb, gallery_lab, exclude_img=None):
    """Skor per kelas = kemiripan tertinggi ke galeri kelas itu."""
    sims = gallery_emb @ q  # (n_galeri,)
    scores = np.full(len(classes), -1.0)
    for c in np.unique(gallery_lab):
        scores[c] = sims[gallery_lab == c].max()
    return scores


def evaluate(emb):
    n = len(rows)
    counts = np.bincount(labels, minlength=len(classes))
    top1 = top3 = tot = 0
    closed_max, closed_margin = [], []
    wrong_conf = []
    for i in range(n):
        keep = np.arange(n) != i
        if counts[labels[i]] < 2:
            continue
        g = emb[keep].reshape(-1, emb.shape[-1])
        gl = np.repeat(labels[keep], emb.shape[1])
        s = class_scores(emb[i, 0], g, gl)
        order = np.argsort(-s)
        tot += 1
        top1 += order[0] == labels[i]
        top3 += labels[i] in order[:3]
        closed_max.append(s[order[0]])
        closed_margin.append(s[order[0]] - s[order[1]])
        if order[0] != labels[i]:
            wrong_conf.append((rows[i][1], classes[order[0]], round(float(s[order[0]]), 3)))
    # kelas tak dikenal: buang satu kelas penuh dari galeri, foto kelas itu harus ditolak
    open_max = []
    for c in range(len(classes)):
        keep = labels != c
        g = emb[keep].reshape(-1, emb.shape[-1])
        gl = np.repeat(labels[keep], emb.shape[1])
        for i in np.where(labels == c)[0]:
            open_max.append(class_scores(emb[i, 0], g, gl).max())
    return dict(top1=top1 / tot, top3=top3 / tot, n=tot, closed_max=np.array(closed_max), open_max=np.array(open_max), wrong=wrong_conf)


def auroc(pos, neg):
    allv = np.concatenate([pos, neg])
    ranks = allv.argsort().argsort() + 1
    return (ranks[: len(pos)].sum() - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg))


for name in names:
    emb = embed_all(name)
    r = evaluate(emb)
    tau = np.quantile(r["closed_max"], 0.10)  # terima 90% foto kelas dikenal
    far = (r["open_max"] >= tau).mean()
    print(f"{name}: top1 {r['top1']:.3f} top3 {r['top3']:.3f} (n={r['n']}) | AUROC tolak-asing {auroc(r['closed_max'], r['open_max']):.3f} | "
          f"ambang {tau:.3f}: asing lolos {far:.3f}")
