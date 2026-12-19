"""Membuat kalimat latih "Catat cepat" (data simulasi, dibangkitkan dari pola tulisan kasir warung).

Sumber kata barang: nama produk warung tim (classifier-service/data/*.csv, termasuk nama salah ketik) + daftar sebutan
sehari-hari di bawah. Nama dari test.csv dan uji_nama_baru.csv TIDAK dipakai melatih, hanya untuk menguji barang yang belum pernah dilihat.
"""
import csv
import random
import re
from pathlib import Path

from bahasa import UNIT_SET, tokenize

DATA = Path(__file__).parent.parent / "data"

# Sebutan sehari-hari (dengan salah ketik dan singkatan yang lazim di warung).
SEBUTAN = """telur telor telor ayam telur ayam telur bebek telur puyuh gula gulpas gula pasir gula merah gula aren beras beras pulen beras putih
beras merah beras ketan minyak migor minyak goreng minyak curah minyak kelapa kecap kecap manis kecap asin saos saus sambal saos sambal
saus tomat garam garam halus tepung tepung terigu terigu tepung beras tepung tapioka maizena mie mi mi instan mie instan indomie
indomie goreng indomie soto indomie kuah supermi sedaap mie sedaap mie goreng pop mie popmie susu susu kental manis skm susu bendera
susu cair susu ultra susu dancow kopi kopi sachet kopi hitam kopi susu kopi mix kapal api good day indocafe luwak kopi bubuk teh
teh celup teh pucuk teh botol teh tubruk sariwangi aqua air mineral le minerale air putih galon sabun sabun mandi sabun cuci
sabun cuci piring lifebuoy lux pasta gigi odol pepsodent sikat gigi shampo shampoo sunsilk rinso deterjen sunlight molto pewangi
royco masako sasa micin penyedap bumbu bumbu dapur kaldu kerupuk krupuk kerupuk udang biskuit roma biskuit oreo wafer tango
kacang kacang goreng kacang atom permen coklat cokelat roti roti tawar sari roti tisu tissue korek korek api lilin baterai
obat nyamuk obat nyamuk bakar hit rokok rokok kretek bawang bawang merah bawang putih cabai cabe cabe rawit cabai merah tomat
kentang wortel sayur tempe tahu ikan asin teri ikan teri santan kara santan jahe kunyit lengkuas sosis nugget sarden
tiga roda dua kelinci cap kaki tiga cap bunga segitiga biru kunci biru bimoli filma tropical fortune sania kapal api special
nabati oreo beng beng chitato taro piattos qtela mizone pocari sweat floridina nutrisari marjan sirup sirup marjan
mentega margarin blue band bango abc kecap abc sambal terasi lada merica ketumbar kemiri kayu manis""".split()


def clean_name(name: str, rng: random.Random) -> list[str]:
    """Nama produk jadi daftar kata. Ukuran berat/isi (5kg, 1l) dibuang: di tulisan kasir "5 kg" artinya jumlah."""
    words = tokenize(name)
    out, i = [], 0
    while i < len(words):
        w = words[i]
        if w[0].isdigit() and i + 1 < len(words) and words[i + 1] in {"kg", "g", "gr", "gram", "l", "liter", "lt"}:
            i += 2
            continue
        if w[0].isdigit() and i + 1 < len(words) and words[i + 1] == "ml" and rng.random() < 0.3:
            i += 2
            continue
        if w[0].isdigit() and not (i + 1 < len(words) and words[i + 1] == "ml"):
            i += 1
            continue
        if w not in (",", ";", "+", "&"):
            out.append(w)
        i += 1
    return out or ["barang"]


def read_names(files, col):
    names = []
    for f in files:
        with open(DATA / f, encoding="utf8") as fh:
            names += [r[col(r)] for r in csv.DictReader(fh)]
    return names


def pools(rng):
    train_names = read_names(["train.csv", "val.csv"], lambda r: "nama_normal") + read_names(["tambahan_warung.csv"], lambda r: "nama_produk")
    test_names = read_names(["test.csv"], lambda r: "nama_normal") + read_names(["uji_nama_baru.csv"], lambda r: "nama_produk")
    held = {n.lower() for n in test_names}
    train = [clean_name(n, rng) for n in train_names if n.lower() not in held]
    test = [clean_name(n, rng) for n in test_names]
    # sebutan sehari-hari dipecah jadi frasa 1-3 kata
    lex = []
    i = 0
    while i < len(SEBUTAN):
        n = rng.choice([1, 1, 2])
        lex.append(SEBUTAN[i:i + n])
        i += n
    lex = [p for p in lex if all(w not in UNIT_SET for w in p)]
    return train, test, lex


def typo(word, rng):
    if len(word) < 4 or word[0].isdigit() or rng.random() > 0.2:
        return word
    i = rng.randrange(1, len(word) - 1)
    kind = rng.choice(["del", "swap", "dup", "sub"])
    if kind == "del":
        return word[:i] + word[i + 1:]
    if kind == "swap":
        return word[:i] + word[i + 1] + word[i] + word[i + 2:]
    if kind == "dup":
        return word[:i] + word[i] + word[i:]
    return word[:i] + rng.choice("aiueo") + word[i + 1:]


def unit_text(unit, rng):
    """Satuan kadang salah ketik: kiloo, klo, kgg, botool. Nilainya tetap satuan aslinya."""
    if rng.random() > 0.16:
        return unit
    if len(unit) < 4:
        return unit + rng.choice([unit[-1], "s"]) if len(unit) > 1 else unit
    i = rng.randrange(1, len(unit))
    kind = rng.choice(["del", "dup", "dup", "swap", "sub"])
    if kind == "del":
        return unit[:i] + unit[i + 1:]
    if kind == "swap" and i < len(unit) - 1:
        return unit[:i] + unit[i + 1] + unit[i] + unit[i + 2:]
    if kind == "sub":
        return unit[:i] + rng.choice("aiueo") + unit[i + 1:]
    return unit[:i] + unit[i] + unit[i:]


ONES = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan"]


def say(n):
    """Angka 1-99 dalam kata."""
    if n < 10:
        return [ONES[n]]
    if n == 10:
        return ["sepuluh"]
    if n == 11:
        return ["sebelas"]
    if n < 20:
        return [ONES[n - 10], "belas"]
    tens = [ONES[n // 10], "puluh"]
    return tens + ([ONES[n % 10]] if n % 10 else [])


UNIT_CANON = {
    "kg": "kg", "kilo": "kg", "kilogram": "kg", "kiloan": "kg", "gram": "gram", "gr": "gram", "g": "gram", "ons": "ons",
    "liter": "liter", "lt": "liter", "ltr": "liter", "l": "liter",
    "pcs": "pcs", "buah": "pcs", "biji": "pcs", "bj": "pcs", "butir": "pcs", "batang": "pcs", "papan": "pcs", "gelas": "pcs",
    "bungkus": "bungkus", "bks": "bungkus", "bgks": "bungkus", "sachet": "sachet", "saset": "sachet", "sct": "sachet",
    "renteng": "sachet", "renceng": "sachet", "botol": "botol", "btl": "botol", "kotak": "kotak", "dus": "dus", "pak": "pak",
    "pack": "pak", "kaleng": "kaleng", "lusin": "lusin", "karung": "karung",
    "ekor": "ekor", "ikat": "ikat", "sisir": "sisir", "lembar": "lembar", "slop": "slop", "bal": "bal", "tray": "tray",
}
WEIGHT_UNITS = ["kg", "kg", "kilo", "kilo", "kilogram", "gram", "gr", "g", "ons", "liter", "lt", "l"]
COUNT_UNITS = ["pcs", "buah", "biji", "bungkus", "bks", "sachet", "saset", "renteng", "botol", "btl", "kotak", "dus", "pak", "kaleng", "butir", "batang", "ekor", "ikat", "lembar", "slop", "bal", "tray"]
SE_FORM = {"kilo": "sekilo", "kg": "sekg", "gram": None, "liter": "seliter", "bungkus": "sebungkus", "botol": "sebotol", "sachet": "sesachet",
           "biji": "sebiji", "buah": "sebuah", "butir": "sebutir", "dus": "sedus", "kaleng": "sekaleng", "pak": "sepak", "kotak": "sekotak"}

# Singkatan tulisan cepat (WhatsApp/SMS) yang bukan nama barang.
SINGKATAN = ["jg", "yg", "dgn", "dg", "sm", "utk", "tlg", "trs", "lg", "aj", "sj", "dl", "dlu", "yh", "yaa", "ok", "oke", "tp", "ato", "atw", "krn", "sih", "kok", "plis", "pls"]
BEFORE = ["tlg", "tlg catat", "pls catat", "yg", "yg dibeli", "utk", "dgn", "sm", "tolong catat", "catat", "catat dong", "beli", "mau beli", "ibu beli", "bapak beli", "minta", "tambah", "tambahin", "kasih", "ambil",
          "pesan", "pesanan", "pelanggan beli", "yang dibeli", "ini", "nih", "bu", "mas", "mbak", "pak", "kak", "tolong", "saya mau", "aku beli",
          "dia beli", "ada pembeli", "belanjaan", "belanja", "yang dibeli ibu"]
NAMA_ORANG = """budi siti dewi joko wati yanti tono rina eko sri ratna agus lina dedi hendra nur fitri wawan yuli tika rudi susi
 ahmad hasan umi ida maman asep ujang neneng cucu ening kiki rani sari tuti bambang nanang""".split()
FILLER_MORE = SINGKATAN + ["mohon", "dicatat", "catatkan", "silakan", "bantu", "tolong dicatat", "bisa", "deh", "itu", "tadi", "buat", "untuk", "sekalian", "nanti",
               "dibelikan", "diambil", "dibawa", "dibayar", "dihitung", "hitung", "total", "semuanya", "ada", "punya", "cari", "mau", "perlu", "butuh"]
AFTER = SINGKATAN + SINGKATAN + ["ya", "dong", "aja", "saja", "semua", "tolong", "makasih", "terima kasih", "pak", "bu", "juga", "lagi", "ya bu", "ya pak", "dulu", "nih", "segitu"]
MID = SINGKATAN + ["yg", "yg manis", "aja", "sebanyak", "isi", "tolong", "sebesar", "seberat", "ya", "dong", "kira kira"]
GLUE = [" sm ", " dgn ", " dg ", " trs ", " n ", " ama ", " ma ", " ato ", ", ", ", ", ", ", "; ", " sama ", " dan ", " + ", " & ", " terus ", " lalu ", " plus ", " ", " , ", " serta ", " sama sama "]


def qty_piece(rng, unit_kind):
    """Mengembalikan (daftar (teks, label), nilai, unit_asli_atau_None)."""
    r = rng.random()
    unit = None
    if unit_kind == "weight":
        unit = rng.choice(WEIGHT_UNITS) if rng.random() < 0.8 else None
    elif unit_kind == "count":
        unit = rng.choice(COUNT_UNITS) if rng.random() < 0.55 else None
    if unit == "g" or unit == "gram" or unit == "gr":
        value = rng.choice([100, 200, 250, 300, 500, 750])
        return [(str(value), "QTY"), (unit_text(unit, rng), "UNIT")], value, unit
    if unit == "ons":
        value = rng.choice([1, 2, 3, 4, 5, 10])
        return [(str(value), "QTY"), (unit_text(unit, rng), "UNIT")], value, unit
    if (unit_kind == "weight" and r < 0.35) or (unit_kind == "count" and r < 0.04):
        value, texts = rng.choice([(0.5, ["setengah"]), (0.5, ["0,5"]), (0.5, ["0.5"]), (0.5, ["1/2"]), (1.5, ["1,5"]), (2.5, ["2,5"]),
                                   (0.25, ["seperempat"]), (0.25, ["1/4"]), (0.25, ["0,25"]), (1.5, ["satu", "setengah"]), (2.5, ["dua", "setengah"]),
                                   (1.5, ["1.5"]), (3.5, ["3,5"]), (0.75, ["3/4"])])
        return [(t, "QTY") for t in texts] + ([(unit_text(unit, rng), "UNIT")] if unit else []), value, unit
    if unit and unit in SE_FORM and SE_FORM[unit] and rng.random() < 0.18:
        return [(SE_FORM[unit], "SE")], 1, unit
    if unit is None and r > 0.93:
        return [("setengah", "QTY")], 0.5, None
    value = rng.choice([1, 1, 2, 2, 2, 3, 3, 4, 5, 5, 6, 8, 10, 12, 15, 20, 24, 30, 50, 100]) if r < 0.9 else rng.randint(2, 99)
    if rng.random() < 0.28 and value < 100:
        texts = say(value)
    else:
        texts = [str(value)]
    if rng.random() < 0.06:
        texts = [f"x{value}"]
    return [(t, "QTY") for t in texts] + ([(unit_text(unit, rng), "UNIT")] if unit else []), value, unit


def item_piece(rng, train_pool, lex, use_pool):
    if rng.random() < 0.38:
        words = list(rng.choice(lex))
        if rng.random() < 0.2:
            words += list(rng.choice(lex))[:1]
    else:
        words = list(rng.choice(use_pool))
        if len(words) > 2 and rng.random() < 0.55:
            words = words[: rng.choice([1, 2, 2, 3])]
    words = [typo(w, rng) for w in words]
    return words


def sentence(rng, train_pool, lex, item_pool):
    n = rng.choice([1, 1, 2, 2, 3, 3, 4])
    layout = rng.choices(["first", "qty"], [0.72, 0.28])[0]
    pieces, gold = [], []  # pieces: (teks, label)
    if rng.random() < 0.35:
        pieces += [(w, "O") for w in rng.choice(BEFORE).split()]
        if rng.random() < 0.3:
            pieces += [(rng.choice(["bu", "pak", "ibu", "mas", "mbak", "bapak", "kak", "haji"]), "O"), (rng.choice(NAMA_ORANG), "O")]
        if rng.random() < 0.3:
            pieces += [(w, "O") for w in rng.choice(FILLER_MORE).split()]
    glue_style = rng.choice(GLUE)
    for k in range(n):
        words = item_piece(rng, train_pool, lex, item_pool)
        kind = rng.choices(["weight", "count", "none"], [0.35, 0.45, 0.2])[0]
        has_qty = rng.random() < 0.88
        if has_qty:
            q, value, unit = qty_piece(rng, kind)
        else:
            q, value, unit = [], 1, None
        item = [(w, "ITEM") for w in words]
        if layout == "first":
            mid = [(w, "O") for w in rng.choice(MID).split()] if q and rng.random() < 0.06 else []
            part = item + mid + q
        else:
            part = q + item
        if k:
            glue = glue_style if rng.random() < 0.7 else rng.choice(GLUE)
            pieces.append((glue, "GLUE"))
        pieces += part
        if rng.random() < 0.1:  # kata pengisi di tengah kalimat: "kopi 3 jg, gula 2 kg"
            pieces += [(rng.choice(SINGKATAN + AFTER), "O")]
        gold.append({"term": " ".join(words), "qty": value, "unit": UNIT_CANON.get(unit) if unit else None, "explicit": bool(q)})
    if rng.random() < 0.3:
        pieces += [(w, "O") for w in rng.choice(AFTER + FILLER_MORE).split()]
    return pieces, gold


def render(pieces):
    """Teks mentah + daftar (kata, label) hasil pemecah yang sama dengan aplikasi."""
    text, tagged = "", []
    for t, label in pieces:
        if label == "GLUE":
            text = text.rstrip() + t if t.strip() in {",", ";"} else text + t
            tagged += [(x, "SEP" if x in ",;+&" else "O") for x in tokenize(t)]
            continue
        text += ("" if not text or text.endswith(" ") else " ") + t
        toks = tokenize(t)
        if label == "SE":
            tagged += [(toks[0], "QTY")] + [(x, "UNIT") for x in toks[1:]]
        else:
            tagged += [(x, label) for x in toks]
    text = text.strip()
    assert [t for t, _ in tagged] == tokenize(text), (text, tagged)
    return text, tagged


def build(n, seed, train_pool, lex, item_pool):
    rng = random.Random(seed)
    rows = []
    for _ in range(n):
        pieces, gold = sentence(rng, train_pool, lex, item_pool)
        text, tagged = render(pieces)
        # pemisah di teks (koma dll.) ikut jadi kata tanpa label: dibuang dari data latih, tetap ada di konteks
        rows.append({"text": text, "tagged": tagged, "gold": gold})
    return rows
