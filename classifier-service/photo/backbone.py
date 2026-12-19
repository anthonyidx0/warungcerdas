"""Pembuat embedding foto (dipakai saat pelatihan dan sebagai acuan praproses layanan).

Foto dipad menjadi persegi (seluruh kemasan tetap terlihat), diubah ke 224x224, lalu diubah jadi vektor oleh
model dasar yang sudah terlatih umum. Vektor inilah yang dibandingkan dengan galeri foto Toko Dede.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.photo_prep import SIZE, STATS, to_array, to_square  # noqa: E402,F401

def augment(img: Image.Image, rng: np.random.Generator) -> Image.Image:
    """Variasi yang mirip kenyataan: jarak/potongan berbeda, miring sedikit, cahaya dan ketajaman berubah."""
    img = ImageOps.exif_transpose(img).convert("RGB")
    w, h = img.size
    scale = rng.uniform(0.55, 1.0)
    cw, ch = int(w * rng.uniform(scale, 1.0)), int(h * rng.uniform(scale, 1.0))
    x, y = int(rng.integers(0, w - cw + 1)), int(rng.integers(0, h - ch + 1))
    img = img.crop((x, y, x + cw, y + ch)).rotate(float(rng.uniform(-18, 18)), expand=True, fillcolor=(127, 127, 127))
    img = ImageEnhance.Brightness(img).enhance(rng.uniform(0.65, 1.35))
    img = ImageEnhance.Contrast(img).enhance(rng.uniform(0.7, 1.3))
    img = ImageEnhance.Color(img).enhance(rng.uniform(0.7, 1.3))
    if rng.random() < 0.4:
        img = img.filter(ImageFilter.GaussianBlur(rng.uniform(0.3, 1.6)))
    return img


def load_backbone(name: str):
    """Kembalikan (family, fungsi batch->embedding ternormalisasi, modul torch untuk ekspor ONNX)."""
    import torch
    from transformers import AutoModel, CLIPModel

    if name.startswith("dinov2"):
        model = AutoModel.from_pretrained(f"facebook/{name}").eval()

        class Wrap(torch.nn.Module):
            def __init__(self, m):
                super().__init__()
                self.m = m

            def forward(self, x):
                h = self.m(pixel_values=x).last_hidden_state
                v = torch.cat([h[:, 0], h[:, 1:].mean(1)], dim=1)
                return torch.nn.functional.normalize(v, dim=1)

        family = "dinov2"
    elif name.startswith("clip"):
        model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32").eval()

        class Wrap(torch.nn.Module):
            def __init__(self, m):
                super().__init__()
                self.m = m

            def forward(self, x):
                pooled = self.m.vision_model(pixel_values=x).pooler_output
                return torch.nn.functional.normalize(self.m.visual_projection(pooled), dim=1)

        family = "clip"
    else:
        raise ValueError(name)

    wrap = Wrap(model).eval()

    def embed(batch: np.ndarray) -> np.ndarray:
        with torch.no_grad():
            return wrap(torch.from_numpy(batch)).numpy()

    return family, embed, wrap
