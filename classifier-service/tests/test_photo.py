import io
import os

from fastapi.testclient import TestClient
from PIL import Image

from app import main
from app.main import app

client = TestClient(app)


def jpeg(color=(200, 30, 30)):
    buf = io.BytesIO()
    Image.new("RGB", (320, 240), color).save(buf, "JPEG")
    return buf.getvalue()


def test_photo_health():
    body = client.get("/photo/health").json()
    assert body["model"]["classes"] >= 40 and body["model"]["gallery_size"] > 0


def test_photo_predict_returns_level_and_candidates():
    r = client.post("/photo/predict", files={"file": ("a.jpg", jpeg(), "image/jpeg")}, headers=main_headers())
    assert r.status_code == 200
    whole = r.json()["whole"]
    assert whole["level"] in {"yakin", "periksa", "tidak_dikenal"}
    assert len(whole["candidates"]) == 3


def test_count_windows_stay_within_budget_and_image():
    from app.photo import count_windows

    for size in [(1024, 768), (768, 1024), (4000, 3000), (200, 200)]:
        wins = count_windows(size)
        assert len(wins) <= 48
        assert all(0 <= x1 < x2 <= size[0] and 0 <= y1 < y2 <= size[1] for x1, y1, x2, y2 in wins)


def test_predict_count_flag_adds_count_only_for_known_product():
    r = client.post("/photo/predict?count=true", files={"file": ("a.jpg", jpeg((128, 128, 128)), "image/jpeg")}, headers=main_headers())
    whole = r.json()["whole"]
    assert ("count" in whole) == (whole["level"] != "tidak_dikenal")


def test_predict_boxes_only_skips_whole():
    r = client.post("/photo/predict?whole=false&boxes=0,0,100,100", files={"file": ("a.jpg", jpeg(), "image/jpeg")}, headers=main_headers())
    assert "whole" not in r.json() and len(r.json()["boxes"]) == 1


def test_plain_color_is_not_called_sure():
    r = client.post("/photo/predict", files={"file": ("a.jpg", jpeg((128, 128, 128)), "image/jpeg")}, headers=main_headers())
    assert r.json()["whole"]["level"] != "yakin"


def test_photo_feedback_saved(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "FEEDBACK_DIR", tmp_path)
    r = client.post(
        "/photo/feedback",
        files={"file": ("a.jpg", jpeg(), "image/jpeg")},
        data={"label": "Produk Baru Uji", "predicted": "Indomie Mi Goreng 85g"},
        headers=main_headers(),
    )
    assert r.json()["saved"] is True
    assert len(list(tmp_path.glob("*/*.jpg"))) == 1
    assert "Produk Baru Uji" in (tmp_path / "names.json").read_text(encoding="utf8")


def send(action, tmp_path, monkeypatch, **data):
    monkeypatch.setattr(main, "FEEDBACK_DIR", tmp_path)
    return client.post("/photo/feedback", files={"file": ("a.jpg", jpeg(), "image/jpeg")}, data={"action": action, **data}, headers=main_headers())


def test_feedback_remove_goes_to_negative_folder(tmp_path, monkeypatch):
    r = send("hapus", tmp_path, monkeypatch, predicted="Teh Pucuk Harum 350ml")
    assert r.json()["used_for_training"] is False
    assert len(list((tmp_path / "_bukan_produk").glob("*.jpg"))) == 1
    assert "hapus" in (tmp_path / "log.csv").read_text(encoding="utf8")


def test_feedback_boxes_are_cropped_per_item(tmp_path, monkeypatch):
    r = send("benar", tmp_path, monkeypatch, label="Indomie Mi Goreng 85g", predicted="Indomie Mi Goreng 85g", boxes="0,0,100,100;120,20,300,200")
    assert r.json()["files"] == 2 and r.json()["used_for_training"] is True
    assert len(list((tmp_path / "indomie_goreng").glob("*.jpg"))) == 2


def test_feedback_multi_item_photo_without_boxes_is_not_trained(tmp_path, monkeypatch):
    r = send("ganti", tmp_path, monkeypatch, label="Oreo Original")
    assert r.json()["used_for_training"] is False
    assert len(list((tmp_path / "_gabungan").glob("*.jpg"))) == 1


def test_old_log_format_is_upgraded_not_lost(tmp_path, monkeypatch):
    (tmp_path / "log.csv").write_text("waktu,file,kelas_benar,label_dikirim,tebakan_model\n2026-12-17T07:48:26+00:00,a/x.jpg,a,Produk A,Produk B\n", encoding="utf8")
    send("hapus", tmp_path, monkeypatch, predicted="Teh Pucuk")
    lines = (tmp_path / "log.csv").read_text(encoding="utf8").splitlines()
    assert lines[0].startswith("waktu,file,aksi") and ",ganti,a,Produk A,Produk B,ya" in lines[1] and len(lines) == 3


def test_feedback_rejects_unknown_action(tmp_path, monkeypatch):
    assert send("lainnya", tmp_path, monkeypatch, label="x").status_code == 400


def test_photo_rejects_non_image():
    r = client.post("/photo/predict", files={"file": ("a.txt", b"bukan gambar", "text/plain")}, headers=main_headers())
    assert r.status_code in (400, 415, 422)


def main_headers():
    return {"X-Internal-API-Key": os.environ["AI_API_KEY"]} if os.environ.get("AI_API_KEY") else {}
