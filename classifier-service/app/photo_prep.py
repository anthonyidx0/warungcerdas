"""Praproses foto. Sama persis dipakai saat pelatihan (photo/) dan saat layanan berjalan, supaya vektornya cocok."""
import numpy as np
from PIL import Image, ImageOps

SIZE = 224
STATS = {
    "dinov2": ([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    "clip": ([0.4815, 0.4578, 0.4082], [0.2686, 0.2613, 0.2758]),
}


def to_square(img: Image.Image) -> Image.Image:
    """Pad jadi persegi supaya seluruh kemasan terlihat, lalu kecilkan ke 224x224."""
    img = ImageOps.exif_transpose(img).convert("RGB")
    side = max(img.size)
    canvas = Image.new("RGB", (side, side), (127, 127, 127))
    canvas.paste(img, ((side - img.width) // 2, (side - img.height) // 2))
    return canvas.resize((SIZE, SIZE), Image.BICUBIC)


def to_array(img: Image.Image, family: str) -> np.ndarray:
    mean, std = STATS[family]
    arr = np.asarray(to_square(img), dtype=np.float32) / 255.0
    arr = (arr - np.array(mean, dtype=np.float32)) / np.array(std, dtype=np.float32)
    return arr.transpose(2, 0, 1)
