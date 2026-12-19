import os
from fastapi.testclient import TestClient
from app.main import app, bundle
from app.text import normalize

client = TestClient(app)


def test_normalize():
    assert normalize("Beras  Pandan Wangi 5KG!") == "beras pandan wangi 5 kg"
    assert normalize("Aqua600ml") == "aqua 600 ml"


def test_health():
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_predict_known_products():
    # Nama baru buatan tim (bukan dari data latih); label yang diharapkan ditulis tangan.
    cases = {
        "Minyak goreng Bimoli 2 liter": ("Minyak Goreng", None),
        "Minyak goreng curah": ("Minyak Goreng", "liter"),
        "Indomie goreng": ("Mi & Makanan Instan", None),
        "Kopi Kapal Api sachet": ("Kopi & Teh", "sachet"),
        "Sabun mandi Lifebuoy": ("Perawatan Diri", None),
        "Susu Ultra Milk": ("Susu", None),
    }
    for name, (cat, unit) in cases.items():
        body = client.post("/predict", json={"product_name": name}).json()
        assert body["category"] == cat, (name, body)
        if unit:
            assert body["unit"] == unit, (name, body)
        assert 0 < body["confidence"] <= 1


def test_empty_name_is_400():
    assert client.post("/predict", json={"product_name": "  "}).status_code == 400
    assert client.post("/predict", json={"product_name": "!!"}).status_code == 400


def test_api_key_enforced(monkeypatch):
    monkeypatch.setenv("AI_API_KEY", "rahasia")
    assert client.post("/predict", json={"product_name": "gula pasir"}).status_code == 401
    ok = client.post("/predict", json={"product_name": "gula pasir"}, headers={"X-Internal-API-Key": "rahasia"})
    assert ok.status_code == 200


def test_only_valid_labels():
    from app.main import bundle as b
    assert "Bahan Pokok" in set(b["kategori"].classes_) and len(b["satuan"].classes_) == 10


def test_nama_baru_terpisah_dari_data_latih():
    """Uji tulis tangan (data/uji_nama_baru.csv) yang tidak pernah dipakai melatih: minimal 90% kategori dan satuan benar."""
    import csv
    from pathlib import Path
    rows = list(csv.DictReader(open(Path(__file__).parent.parent / "data" / "uji_nama_baru.csv", encoding="utf-8")))
    ok = 0
    for r in rows:
        body = client.post("/predict", json={"product_name": r["nama_produk"]}).json()
        ok += body["category"] == r["kategori"] and body["unit"] == r["satuan"]
    assert ok / len(rows) >= 0.90, f"hanya {ok}/{len(rows)} benar"


def test_kondisi_tepi():
    for name in ["INDOMIE GORENG", "  indomie   goreng  ", "indomi goreng", "beras" * 300]:
        r = client.post("/predict", json={"product_name": name})
        assert r.status_code == 200 and r.json()["category"]
    assert client.post("/predict", json={"product_name": "😀"}).status_code == 400
    assert client.post("/predict", json={}).status_code == 422
    # Nama yang tidak dikenal harus ditandai tidak yakin, bukan ditebak dengan percaya diri.
    assert client.post("/predict", json={"product_name": "xyz"}).json()["is_confident"] is False
