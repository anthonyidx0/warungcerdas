"""Pembersihan nama produk. Dipakai SAMA PERSIS saat melatih dan saat melayani, supaya hasilnya konsisten."""
import re

_NON_WORD = re.compile(r"[^a-z0-9\s]")
_SPACES = re.compile(r"\s+")
# "1kg" -> "1 kg", "250ml" -> "250 ml": angka dan satuan dipisah supaya kata "kg" tetap terbaca.
_NUM_UNIT = re.compile(r"(\d)([a-z])")
_UNIT_NUM = re.compile(r"([a-z])(\d)")


def normalize(name: str) -> str:
    s = str(name).lower()
    s = _NON_WORD.sub(" ", s)
    s = _NUM_UNIT.sub(r"\1 \2", s)
    s = _UNIT_NUM.sub(r"\1 \2", s)
    return _SPACES.sub(" ", s).strip()
