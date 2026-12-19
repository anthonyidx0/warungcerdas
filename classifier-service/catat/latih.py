"""Melatih pembaca "Catat cepat": memberi label tiap kata (ITEM, QTY, UNIT, O) lalu menyimpan bobotnya sebagai JSON
yang dibaca langsung oleh aplikasi (frontend/src/features/kasir/lib/catatModel.json).

pakai:  python latih.py [--keluar ../../frontend/src/features/kasir/lib/catatModel.json]
"""
import argparse
import json
import random
import time
from pathlib import Path

import numpy as np
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import LogisticRegression

from bahasa import LABELS, features
from buat_data import build, pools

parser = argparse.ArgumentParser()
parser.add_argument("--keluar", default=str(Path(__file__).parent.parent.parent / "frontend/src/features/kasir/lib/catatModel.json"))
parser.add_argument("--n", type=int, default=30000)
parser.add_argument("--uji", default=None, help="tulis kalimat uji (barang belum pernah dilihat) ke berkas JSON ini")
args = parser.parse_args()

rng = random.Random(7)
train_pool, test_pool, lex = pools(rng)
train_rows = build(args.n, 1, train_pool, lex, train_pool)
test_rows = build(3000, 2, train_pool, lex, test_pool)  # sebutan umum ikut, tapi nama produk dari test.csv belum pernah dilihat
if args.uji:
    Path(args.uji).write_text(json.dumps([{"text": r["text"], "gold": r["gold"]} for r in test_rows], ensure_ascii=False), encoding="utf8")


def matrix(rows):
    feats, y = [], []
    for r in rows:
        toks = [t for t, _ in r["tagged"]]
        for i, (_, label) in enumerate(r["tagged"]):
            if label != "SEP":
                feats.append(features(toks, i))
                y.append(LABELS.index(label))
    return feats, np.array(y)


t0 = time.time()
x_train, y_train = matrix(train_rows)
x_test, y_test = matrix(test_rows)
vec = DictVectorizer()
xt = vec.fit_transform(x_train)
model = LogisticRegression(C=2.0, max_iter=300, solver="lbfgs")
model.fit(xt, y_train)
pred = model.predict(vec.transform(x_test))
acc = float((pred == y_test).mean())
per = {LABELS[k]: float((pred[y_test == k] == k).mean()) for k in range(len(LABELS))}
print(f"{len(y_train)} kata latih, {len(vec.feature_names_)} ciri, {time.time() - t0:.0f} dtk")
print(f"akurasi kata pada barang belum dikenal: {acc:.4f}  per label: {per}")

weights = {}
for name, col in zip(vec.feature_names_, model.coef_.T):
    if np.abs(col).max() >= 0.02:
        weights[name] = [round(float(v), 2) for v in col]
out = {"labels": LABELS, "bias": [round(float(v), 3) for v in model.intercept_], "weights": weights,
       "info": {"kata_latih": int(len(y_train)), "akurasi_kata_uji": round(acc, 4), "catatan": "data latih simulasi (pola tulisan kasir + nama produk warung tim)"}}
Path(args.keluar).write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
print(f"{len(weights)} ciri disimpan ke {args.keluar} ({Path(args.keluar).stat().st_size // 1024} KB)")
