"""Melatih model teks: nama produk -> kategori & satuan.

Alur (mengikuti panduan dataset): pilih model di val.csv, pasang ulang di train+val, ukur di test.csv SEKALI.
Jalankan:  python train.py
Hasil:     model/model.joblib, model/metrics.json, model/perbandingan.md
"""
import json
import warnings
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

from app.text import normalize

warnings.filterwarnings("ignore", category=FutureWarning)
ROOT = Path(__file__).parent
TARGETS = ("kategori", "satuan")
SEED = 2026

tr, va, te = (pd.read_csv(ROOT / "data" / f"{n}.csv") for n in ("train", "val", "test"))
# Nama tambahan (katalog 40 SKU Toko Dede + nama warung umum) hanya masuk ke data latih.
# Nama di uji_nama_baru.csv tidak pernah dipakai melatih; dipakai sebagai uji akhir yang terpisah.
tambahan = pd.read_csv(ROOT / "data" / "tambahan_warung.csv")
tr = pd.concat([tr, tambahan[["nama_produk", "kategori", "satuan"]]], ignore_index=True)
baru = pd.read_csv(ROOT / "data" / "uji_nama_baru.csv")
for d in (tr, va, te, baru):
    d["x"] = d["nama_produk"].map(normalize)


def vectorizer(kind: str):
    char = lambda: TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), sublinear_tf=True)
    word = lambda: TfidfVectorizer(analyzer="word", ngram_range=(1, 2), sublinear_tf=True)
    return {"char 2-4": char, "word 1-2": word, "char+word": lambda: FeatureUnion([("c", char()), ("w", word())])}[kind]()


def classifier(kind: str, c: float):
    return {
        "LogReg": LogisticRegression(C=c, max_iter=3000),
        "LogReg (seimbang)": LogisticRegression(C=c, max_iter=3000, class_weight="balanced"),
        "LinearSVC": LinearSVC(C=c),
        "ComplementNB": ComplementNB(alpha=c),
    }[kind]


GRID = {
    "LogReg": [1, 10, 100],
    "LogReg (seimbang)": [10],
    "LinearSVC": [0.3, 1, 3],
    "ComplementNB": [0.03, 0.1, 0.3],
}
VECS = ["char 2-4", "word 1-2", "char+word"]

# 1) Bandingkan semua kombinasi di VAL (test belum disentuh).
rows = []
for v in VECS:
    for m, cs in GRID.items():
        for c in cs:
            t0 = time.time()
            f1 = {}
            for t in TARGETS:
                p = Pipeline([("v", vectorizer(v)), ("m", classifier(m, c))]).fit(tr.x, tr[t])
                f1[t] = f1_score(va[t], p.predict(va.x), average="macro")
            rows.append({"vektor": v, "model": m, "parameter": c, "kategori": f1["kategori"], "satuan": f1["satuan"],
                         "rata2": (f1["kategori"] + f1["satuan"]) / 2, "detik": round(time.time() - t0, 1)})
res = pd.DataFrame(rows).sort_values("rata2", ascending=False).reset_index(drop=True)
best = res.iloc[0]
print(res.head(12).to_string(index=False, float_format=lambda x: f"{x:.3f}"))

# Tabel ringkas: skor terbaik tiap pasangan (vektor, model) untuk laporan.
ringkas = res.sort_values("rata2", ascending=False).groupby(["vektor", "model"], as_index=False).first()
ringkas = ringkas.sort_values("rata2", ascending=False)


def build(target: str, calibrate: bool):
    clf = classifier(best["model"], best["parameter"])
    if calibrate and best["model"] == "LinearSVC":
        clf = CalibratedClassifierCV(clf, cv=3)  # LinearSVC tidak punya probabilitas; kalibrasi agar "yakin" bermakna
    return Pipeline([("v", vectorizer(best["vektor"])), ("m", clf)])


# 2) Ambang "yakin": nilai terkecil di mana benar >= 90% pada VAL (model dilatih di train saja).
val_models = {t: build(t, True).fit(tr.x, tr[t]) for t in TARGETS}
conf = np.minimum(*[val_models[t].predict_proba(va.x).max(axis=1) for t in TARGETS])
ok = np.all([val_models[t].predict(va.x) == va[t] for t in TARGETS], axis=0)
threshold, coverage = 0.5, 0.0
for th in np.arange(0.30, 0.96, 0.01):
    sel = conf >= th
    if sel.sum() >= 30 and ok[sel].mean() >= 0.90:
        threshold, coverage = float(round(th, 2)), float(sel.mean())
        break
print(f"\nAmbang yakin = {threshold} (VAL: {coverage:.0%} nama dianggap yakin, benar {ok[conf >= threshold].mean():.1%})")

# 3) Pasang ulang di train+val, ukur di TEST sekali.
full = pd.concat([tr, va], ignore_index=True)
final = {t: build(t, True).fit(full.x, full[t]) for t in TARGETS}
test_metrics = {}
for t in TARGETS:
    pred = final[t].predict(te.x)
    test_metrics[t] = {"macro_f1": float(f1_score(te[t], pred, average="macro")), "akurasi": float(accuracy_score(te[t], pred))}
    print(f"\nTEST {t}: macro-F1 {test_metrics[t]['macro_f1']:.3f}, akurasi {test_metrics[t]['akurasi']:.3f}")
    print(classification_report(te[t], pred, zero_division=0))
tconf = np.minimum(*[final[t].predict_proba(te.x).max(axis=1) for t in TARGETS])
tok = np.all([final[t].predict(te.x) == te[t] for t in TARGETS], axis=0)
test_metrics["yakin"] = {"cakupan": float((tconf >= threshold).mean()), "benar_saat_yakin": float(tok[tconf >= threshold].mean()),
                         "benar_keduanya_semua": float(tok.mean())}
print("TEST ambang yakin:", test_metrics["yakin"])

bconf = np.minimum(*[final[t].predict_proba(baru.x).max(axis=1) for t in TARGETS])
bok = np.all([final[t].predict(baru.x) == baru[t] for t in TARGETS], axis=0)
baru_metrics = {
    "jumlah": len(baru),
    "kategori": float((final["kategori"].predict(baru.x) == baru["kategori"]).mean()),
    "satuan": float((final["satuan"].predict(baru.x) == baru["satuan"]).mean()),
    "keduanya": float(bok.mean()),
    "cakupan_yakin": float((bconf >= threshold).mean()),
    "benar_saat_yakin": float(bok[bconf >= threshold].mean()),
}
print("UJI NAMA BARU:", baru_metrics)

(ROOT / "model").mkdir(exist_ok=True)
joblib.dump({"kategori": final["kategori"], "satuan": final["satuan"], "threshold": threshold, "sklearn": sklearn.__version__,
             "config": {"vektor": best["vektor"], "model": best["model"], "parameter": float(best["parameter"])}}, ROOT / "model" / "model.joblib", compress=3)
(ROOT / "model" / "metrics.json").write_text(json.dumps({
    "pilihan": {"vektor": best["vektor"], "model": best["model"], "parameter": float(best["parameter"])},
    "val_terbaik": {"kategori": float(best["kategori"]), "satuan": float(best["satuan"])},
    "ambang_yakin": threshold, "test": test_metrics, "uji_nama_baru": baru_metrics, "jumlah": {"train": len(tr), "val": len(va), "test": len(te), "tambahan": len(tambahan)}}, indent=2), encoding="utf-8")
md = ["| Vektor teks | Model | Parameter | F1 kategori (val) | F1 satuan (val) |", "|---|---|---|---|---|"]
md += [f"| {r.vektor} | {r.model} | {r.parameter:g} | {r.kategori:.3f} | {r.satuan:.3f} |" for r in ringkas.itertuples()]
(ROOT / "model" / "perbandingan.md").write_text("\n".join(md) + "\n", encoding="utf-8")
