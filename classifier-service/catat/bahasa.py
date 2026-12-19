"""Bahasa tulisan kasir warung: pemecah kata dan fitur untuk model "Catat cepat".

Aturan di berkas ini HARUS sama persis dengan frontend/src/features/kasir/lib/catatCepat.js
(model dilatih di sini, dipakai di sana). Tes frontend memeriksa hasilnya pada kalimat nyata.
"""
import re

LABELS = ["O", "ITEM", "QTY", "UNIT"]

NUM_WORDS = {
    "satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6, "tujuh": 7, "delapan": 8, "sembilan": 9,
    "sepuluh": 10, "sebelas": 11, "belas": 0, "puluh": 0, "ratus": 0, "seratus": 100, "setengah": 0.5, "seperempat": 0.25,
    "sepertiga": 0.33, "se": 0,
}
# satuan yang dipakai membeli (ml sengaja tidak ada: itu ukuran kemasan, mis. "air mineral 600ml")
UNITS = [
    "kg", "kilo", "kilogram", "kiloan", "gram", "gr", "g", "ons", "liter", "lt", "ltr", "l",
    "pcs", "buah", "biji", "bj", "butir", "bungkus", "bks", "bgks", "sachet", "saset", "sct", "renteng", "renceng",
    "botol", "btl", "kotak", "dus", "pak", "pack", "kaleng", "lusin", "karung", "gelas", "batang", "papan",
    "ekor", "ikat", "sisir", "lembar", "slop", "bal", "tray",
]
UNIT_SET = set(UNITS)
NUM_WORD_SET = set(NUM_WORDS)
# "sekilo" -> "1 kilo"
SE_UNITS = "kilo|kg|gram|ons|liter|bungkus|bks|botol|sachet|saset|biji|buah|butir|kotak|pak|dus|kaleng|lusin|pcs|renteng|renceng|karung|gelas|batang|papan|ekor|ikat|sisir|lembar|slop|bal|tray"

TOKEN = re.compile(r"\d+/\d+|\d+(?:[.,]\d+)?|[a-z]+|[,;+&]")


def normalize(text: str) -> str:
    t = text.lower()
    for sign, frac in (("½", " 1/2 "), ("¼", " 1/4 "), ("¾", " 3/4 ")):
        t = t.replace(sign, frac)
    t = re.sub(r"[\r\n]+", ",", t)
    t = t.replace("-", " ")
    t = re.sub(rf"\bse({SE_UNITS})\b", r"1 \1", t)
    t = re.sub(r"\bx\s*(\d)", r"\1", t)
    t = re.sub(r"(\d)\s*x\b", r"\1", t)
    return t


def tokenize(text: str):
    """Daftar kata. Koma di antara dua angka adalah desimal (sudah menyatu dalam satu kata angka)."""
    return TOKEN.findall(normalize(text))


def shape(tok: str) -> str:
    if tok in ",;+&":
        return "sep"
    if "/" in tok:
        return "frac"
    if tok[0].isdigit():
        return "dec" if re.search(r"[.,]", tok) else "int"
    return "alpha"


def word(tok: str) -> str:
    return "<n>" if tok[0].isdigit() else tok


def features(tokens, i):
    """Ciri satu kata: dirinya, tetangga (±2), bentuk, dan jenis kata tetangga."""
    pad = ["<s>", "<s>"] + tokens + ["</e>", "</e>"]
    c = i + 2
    cur = pad[c]

    def kind(t):
        if t in ("<s>", "</e>"):
            return t
        if t in UNIT_SET:
            return "unit"
        if t in NUM_WORD_SET:
            return "numw"
        return shape(t)

    f = {"bias": 1.0, "w=" + word(cur): 1.0, "k=" + kind(cur): 1.0}
    for d in (-2, -1, 1, 2):
        t = pad[c + d]
        f[f"w{d}=" + word(t) if t not in ("<s>", "</e>") else f"w{d}=" + t] = 1.0
        f[f"k{d}=" + kind(t)] = 1.0
    prev, nxt = pad[c - 1], pad[c + 1]
    f["w-1|w=" + word(prev) + "|" + word(cur)] = 1.0
    f["w|w1=" + word(cur) + "|" + word(nxt)] = 1.0
    f["k-1|k=" + kind(prev) + "|" + kind(cur)] = 1.0
    f["k|k1=" + kind(cur) + "|" + kind(nxt)] = 1.0
    f["k-1|k|k1=" + kind(prev) + "|" + kind(cur) + "|" + kind(nxt)] = 1.0
    if cur[0].isalpha() and len(cur) > 3:
        f["suf3=" + cur[-3:]] = 1.0
        f["pre3=" + cur[:3]] = 1.0
    return f
