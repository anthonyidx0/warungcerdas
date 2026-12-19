"""
Generator DATA SIMULASI - Toko Dede (Capstone Asah 2026, tim A26-CS184)

Semua data di sini DIBUAT DENGAN SIMULASI (bukan data riil Toko Dede).
Jalankan:  python generate_data_simulasi.py [folder_output]
Seed tetap (2026) sehingga hasil selalu sama.
"""
import sys, os, random, re
from datetime import datetime, date, timedelta
import numpy as np
import pandas as pd

SEED = 2026
rng = np.random.default_rng(SEED)
random.seed(SEED)

OUT = sys.argv[1] if len(sys.argv) > 1 else "data_simulasi_toko_dede"
LABEL = "data simulasi"
TGL_MULAI = date(2026, 9, 1)
TGL_AKHIR = date(2026, 11, 30)
TGL_ACUAN = date(2026, 12, 1)          # tanggal acuan status EXP & saldo
AMBANG_HAMPIR_EXP = 30                  # hari (default, dapat diubah di aplikasi)

for sub in ["", "operasional", "model_klasifikasi", "fitur_analisis", "uji_validasi"]:
    os.makedirs(os.path.join(OUT, sub), exist_ok=True)

def save(df, path):
    df.to_csv(os.path.join(OUT, path), index=False, encoding="utf-8")

# ---------------------------------------------------------------------------
# 1. KATALOG PRODUK (40 SKU)
# kolom: nama, kategori, satuan, harga_beli, harga_jual, stok_min, favorit,
#        perlu_exp, umur_simpan_hari, permintaan_harian, kelipatan_restok, p_exp_kosong
# ---------------------------------------------------------------------------
KATALOG = [
 ("Beras Medium",                  "Bahan Pokok","kg",     12500,14000,10,1,0, 180, 6.0, 25,0.0),
 ("Gula Pasir",                    "Bahan Pokok","kg",     16500,18000, 5,1,0, 365, 3.0, 10,0.0),
 ("Telur Ayam",                    "Bahan Pokok","kg",     27000,30000, 3,1,1,  18, 3.0,  5,0.5),
 ("Tepung Terigu Segitiga Biru 1kg","Bahan Pokok","bungkus",11500,13000, 3,0,1, 240, 1.0, 10,0.1),
 ("Garam Halus 250g",              "Bahan Pokok","bungkus", 2500, 3500, 5,0,1, 720, 0.8, 20,0.2),
 ("Indomie Goreng",                "Mi & Makanan Instan","bungkus",3000,3500,20,1,1,240,12.0,40,0.05),
 ("Indomie Soto",                  "Mi & Makanan Instan","bungkus",2900,3500,15,1,1,240, 7.0,40,0.05),
 ("Mie Sedaap Goreng",             "Mi & Makanan Instan","bungkus",2900,3500,10,0,1,240, 5.0,40,0.05),
 ("Sarimi Isi 2 Ayam Kecap",       "Mi & Makanan Instan","bungkus",3200,4000, 5,0,1,240, 2.0,24,0.1),
 ("Pop Mie Ayam",                  "Mi & Makanan Instan","pcs",    4800,6000, 5,0,1,240, 1.5,24,0.1),
 ("Minyak Goreng Kemasan 1L",      "Minyak Goreng","pcs",  17500,19000, 5,1,1, 365, 2.5, 12,0.1),
 ("Minyak Goreng Curah",           "Minyak Goreng","liter",15000,17000, 4,0,0, 180, 2.0, 18,0.0),
 ("Kecap Manis Bango 220ml",       "Bumbu & Penyedap","botol", 9500,11000, 3,0,1,540, 0.8,12,0.1),
 ("Kecap Manis Sachet",            "Bumbu & Penyedap","sachet", 900, 1000,20,0,1,365, 4.0,60,0.2),
 ("Masako Ayam Sachet",            "Bumbu & Penyedap","sachet", 450,  500,30,1,1,540, 8.0,120,0.2),
 ("Royco Sapi Sachet",             "Bumbu & Penyedap","sachet", 450,  500,20,0,1,540, 4.0,120,0.2),
 ("Saus Sambal Sachet",            "Bumbu & Penyedap","sachet", 450,  500,20,0,1,365, 3.0,120,0.2),
 ("Air Mineral 600ml",             "Minuman","botol",       2800, 3500,24,1,1, 540, 8.0, 24,0.1),
 ("Teh Botol 350ml",               "Minuman","botol",       3800, 5000,12,0,1, 270, 3.0, 24,0.1),
 ("Minuman Serbuk Jeruk Sachet",   "Minuman","sachet",       900, 1000,20,0,1, 365, 3.0,120,0.2),
 ("Kopi Kapal Api Mix Sachet",     "Kopi & Teh","sachet",   1300, 1500,30,1,1, 365, 9.0,120,0.1),
 ("Kopi Good Day Cappuccino Sachet","Kopi & Teh","sachet",  1700, 2000,20,0,1, 365, 3.0,100,0.1),
 ("Teh Celup Sariwangi isi 25",    "Kopi & Teh","pak",      6500, 7500, 3,0,1, 540, 0.6, 12,0.1),
 ("Susu Kental Manis Kaleng 370g", "Susu","kaleng",        11500,13000, 3,0,1, 365, 0.7, 12,0.1),
 ("Susu Kental Manis Sachet",      "Susu","sachet",         1300, 1500,20,0,1, 270, 4.0,120,0.1),
 ("Biskuit Roma Kelapa",           "Makanan Ringan & Roti","bungkus",9000,10500,3,0,1,300,0.8,12,0.1),
 ("Wafer Tango Kecil",             "Makanan Ringan & Roti","bungkus",2000, 2500,10,0,1,300,3.0,24,0.1),
 ("Kacang Atom 25g",               "Makanan Ringan & Roti","bungkus",1800, 2000,10,0,1,240,2.0,20,0.1),
 ("Roti Isi Cokelat",              "Makanan Ringan & Roti","bungkus",4000, 5000, 4,0,1,  5,2.0,10,0.0),
 ("Sabun Mandi Lifebuoy 70g",      "Perawatan Diri","pcs",   3800, 4500, 6,0,1,1095,1.2, 12,0.2),
 ("Shampo Sachet",                 "Perawatan Diri","sachet", 900, 1000,20,0,1, 730,3.0,120,0.2),
 ("Pasta Gigi Pepsodent 75g",      "Perawatan Diri","pcs",   8500,10000, 3,0,1,1095,0.6, 12,0.2),
 ("Sikat Gigi",                    "Perawatan Diri","pcs",   3500, 5000, 3,0,0,1095,0.3, 12,0.0),
 ("Deterjen Rinso Sachet",         "Kebersihan Rumah","sachet",1100,1500,20,0,1,730,4.0,120,0.2),
 ("Sabun Cuci Piring Sunlight Pouch 210ml","Kebersihan Rumah","pcs",4200,5000,4,0,1,1095,1.0,24,0.2),
 ("Pewangi Molto Sachet",          "Kebersihan Rumah","sachet", 800,1000,20,0,1, 730,3.0,120,0.2),
 ("Obat Nyamuk Bakar",             "Lain-lain","pak",        4000, 5000, 3,0,0,1095,0.8, 12,0.0),
 ("Korek Api Gas",                 "Lain-lain","pcs",        1800, 2500,10,0,0,1095,1.5, 50,0.0),
 ("Baterai AA",                    "Lain-lain","pcs",        3000, 4000, 4,0,1,1095,0.3, 24,0.2),
 ("Lilin Batang",                  "Lain-lain","pcs",         800, 1000, 5,0,0,1095,0.3, 20,0.0),
]
cols = ["nama_produk","kategori","satuan","harga_beli","harga_jual","stok_minimum","is_favorit",
        "perlu_exp","umur_simpan_hari","permintaan_harian","kelipatan_restok","p_exp_kosong"]
prod = pd.DataFrame(KATALOG, columns=cols)
prod.insert(0, "product_id", [f"P{i:03d}" for i in range(1, len(prod)+1)])
SATUAN_TIMBANG = {"kg", "liter"}
prod["satuan_timbang"] = prod["satuan"].isin(SATUAN_TIMBANG).astype(int)
P = prod.set_index("product_id")

# ---------------------------------------------------------------------------
# 2. SIMULASI OPERASIONAL (91 hari)
# ---------------------------------------------------------------------------
batches = []       # dict per batch
mutasi = []        # dict per mutasi
trx_rows, item_rows = [], []
saldo = {pid: 0.0 for pid in P.index}
c = {"batch": 0, "mut": 0, "trx": 0, "item": 0}

def rnd_time(d, h0, h1):
    sec = int(rng.integers(h0*3600, h1*3600))
    return datetime(d.year, d.month, d.day) + timedelta(seconds=sec)

def q(x):  # pembulatan kuantitas
    return round(float(x), 2)

def add_mut(waktu, pid, bid, jenis, qty, ref, ket=""):
    c["mut"] += 1
    saldo[pid] = q(saldo[pid] + qty)
    mutasi.append(dict(mutasi_id=f"M{c['mut']:06d}", waktu=waktu, product_id=pid, batch_id=bid,
                       jenis_mutasi=jenis, qty=q(qty), saldo_produk_setelah=saldo[pid],
                       ref_id=ref, keterangan=ket))

def new_batch(pid, waktu, qty, pemasok, sisa_umur_frac=1.0):
    p = P.loc[pid]
    c["batch"] += 1
    bid = f"B{c['batch']:05d}"
    d = waktu.date()
    exp = None
    if p.perlu_exp and rng.random() >= p.p_exp_kosong:
        umur = p.umur_simpan_hari * sisa_umur_frac * rng.uniform(0.85, 1.1)
        exp = d + timedelta(days=max(1, int(round(umur))))
    hb = int(round(p.harga_beli * rng.uniform(0.97, 1.04) / 50) * 50)
    b = dict(batch_id=bid, product_id=pid, waktu_masuk=waktu, tanggal_masuk=d, jumlah_masuk=q(qty),
             harga_beli_satuan=hb, tanggal_exp=exp, pemasok=pemasok, sisa=q(qty),
             status_batch="aktif", tanggal_tindakan=None)
    batches.append(b)
    add_mut(waktu, pid, bid, "masuk", qty, bid,
            "stok awal" if waktu.date() == TGL_MULAI and waktu.hour < 7 else "barang masuk")
    return b

def sort_key(b):
    p = P.loc[b["product_id"]]
    est = b["tanggal_exp"] or (b["tanggal_masuk"] + timedelta(days=int(p.umur_simpan_hari)))
    return (est, b["tanggal_masuk"], b["batch_id"])

def batch_layak(pid, d):
    return sorted([b for b in batches if b["product_id"] == pid and b["sisa"] > 1e-9
                   and b["status_batch"] == "aktif"
                   and (b["tanggal_exp"] is None or b["tanggal_exp"] >= d)], key=sort_key)

# stok awal 1 Sep 06:00 (sebagian umur simpan sudah terpakai)
for pid, p in P.iterrows():
    qty = max(p.stok_minimum * 2, round(p.permintaan_harian * rng.uniform(10, 16)))
    if not p.satuan_timbang:
        qty = int(np.ceil(qty))
    new_batch(pid, datetime(2026, 9, 1, 6, 0), qty, "Stok awal", rng.uniform(0.35, 1.0))

LINE_TIMBANG = {"kg": [0.25, 0.5, 0.5, 1, 1, 1, 2, 3, 5], "liter": [0.5, 1, 1, 1, 2]}
pending_orders = {}   # pid -> (tanggal_tiba, pemasok)
penanganan_exp = {}   # batch_id -> (tanggal_tindakan, jenis)

def faktor_hari(d):
    f = 1.0
    if d.weekday() >= 5: f *= 1.15
    if d.day >= 25 or d.day <= 3: f *= 1.15     # sekitar gajian
    return f

d = TGL_MULAI
while d <= TGL_AKHIR:
    # (a) barang masuk yang tiba hari ini (pagi 07:00-09:00)
    for pid, (tiba, pemasok) in list(pending_orders.items()):
        if tiba == d:
            p = P.loc[pid]
            target = p.permintaan_harian * 14 + p.stok_minimum
            qty = max(p.kelipatan_restok, np.ceil((target - saldo[pid]) / p.kelipatan_restok) * p.kelipatan_restok)
            if p.satuan == "kg" and pid == "P003":   # telur: restok kecil, cepat basi
                qty = max(5, round(p.permintaan_harian * 5))
            if pid == "P029":                        # roti: sales datang tiap 3 hari
                qty = 10
            new_batch(pid, rnd_time(d, 7, 9), qty, pemasok)
            del pending_orders[pid]

    # (b) permintaan harian -> baris belanja
    lines = []
    for pid, p in P.iterrows():
        lam = p.permintaan_harian * faktor_hari(d)
        if p.satuan_timbang:
            dem = rng.poisson(lam)
            tot = 0.0
            while tot < dem:
                x = float(rng.choice(LINE_TIMBANG[p.satuan])); tot += x
                lines.append((pid, x))
        else:
            dem = rng.poisson(lam)
            while dem > 0:
                x = int(min(dem, rng.choice([1, 1, 1, 2, 2, 3, 5]))); dem -= x
                lines.append((pid, x))
    n_trx = max(1, rng.poisson(30 * faktor_hari(d)))
    n_trx = min(n_trx, len(lines))
    rng.shuffle(lines)
    keranjang = [dict() for _ in range(n_trx)]
    for i, (pid, x) in enumerate(lines):
        k = keranjang[i] if i < n_trx else keranjang[int(rng.integers(0, n_trx))]
        k[pid] = q(k.get(pid, 0) + x)
    jam = np.concatenate([rng.normal(7.5, 1.0, 400), rng.normal(11.5, 1.2, 300),
                          rng.normal(17.0, 1.5, 450), rng.uniform(6, 21, 200)])
    jam = np.clip(jam, 6.0, 21.5)
    waktu_trx = sorted(datetime(d.year, d.month, d.day) + timedelta(seconds=int(float(h) * 3600))
                       for h in rng.choice(jam, n_trx, replace=False))

    # (c) proses transaksi berurutan
    for wt, k in zip(waktu_trx, keranjang):
        items = []
        for pid, qty in k.items():
            layak = batch_layak(pid, d)
            stok_layak = q(sum(b["sisa"] for b in layak))
            ket = ""
            if qty > stok_layak + 1e-9:
                # peringatan stok kurang: pemilik pilih lanjut (koreksi) atau batal
                if rng.random() < 0.5 and layak:
                    kurang = q(qty - stok_layak)
                    tgt = max(layak, key=lambda b: b["tanggal_masuk"])
                    tgt["sisa"] = q(tgt["sisa"] + kurang)
                    add_mut(wt, pid, tgt["batch_id"], "koreksi", kurang, "",
                            "stok tercatat kurang saat transaksi, pemilik pilih lanjut")
                    layak = batch_layak(pid, d)
                    ket = "koreksi stok"
                elif stok_layak > 0:
                    qty = stok_layak if P.loc[pid].satuan_timbang else int(stok_layak)
                    ket = "jumlah disesuaikan stok"
                    if qty <= 0: continue
                else:
                    continue   # batal untuk item ini
            items.append((pid, qty, layak, ket))
        if not items: continue
        c["trx"] += 1
        tid = f"T{c['trx']:06d}"
        total, n_item = 0, 0
        for pid, qty, layak, ket in items:
            c["item"] += 1
            iid = f"I{c['item']:06d}"
            hj = int(P.loc[pid].harga_jual)
            sub = int(round(qty * hj))
            total += sub; n_item += 1
            sisa_q = qty
            for b in layak:                     # FEFO: kedaluwarsa paling awal dahulu
                if sisa_q <= 1e-9: break
                ambil = q(min(b["sisa"], sisa_q))
                b["sisa"] = q(b["sisa"] - ambil); sisa_q = q(sisa_q - ambil)
                if b["sisa"] <= 1e-9: b["status_batch"] = "habis"
                add_mut(wt, pid, b["batch_id"], "jual", -ambil, iid)
            item_rows.append(dict(item_id=iid, transaksi_id=tid, product_id=pid, qty=q(qty),
                                  harga_satuan=hj, subtotal=sub, keterangan=ket))
        metode = rng.choice(["favorit", "pencarian", "teks_bebas"], p=[0.55, 0.35, 0.10])
        trx_rows.append(dict(transaksi_id=tid, waktu=wt, jumlah_item=n_item, total=total,
                             metode_input=metode, status="tersimpan"))

    # (d) malam 20:30 - tangani batch kedaluwarsa (pisah / retur)
    for b in batches:
        if b["status_batch"] == "aktif" and b["sisa"] > 1e-9 and b["tanggal_exp"] and b["tanggal_exp"] < d:
            if b["batch_id"] not in penanganan_exp:
                lag = int(rng.choice([0, 1, 1, 2, 3, 5, 8]))
                jenis = "retur" if (b["pemasok"] == "Sales distributor" and rng.random() < 0.6) else "pisah"
                penanganan_exp[b["batch_id"]] = (d + timedelta(days=lag), jenis)
            tgl, jenis = penanganan_exp[b["batch_id"]]
            if tgl <= d:
                wt = datetime(d.year, d.month, d.day, 20, 30)
                add_mut(wt, b["product_id"], b["batch_id"], jenis, -b["sisa"], b["batch_id"],
                        f"batch kedaluwarsa ({b['tanggal_exp']}) di{jenis if jenis=='pisah' else 'retur'}kan")
                b["sisa"] = 0.0
                b["status_batch"] = "dipisah" if jenis == "pisah" else "diretur"
                b["tanggal_tindakan"] = d

    # (e) cek stok menipis -> pesan
    for pid, p in P.iterrows():
        if pid in pending_orders: continue
        layak = q(sum(b["sisa"] for b in batch_layak(pid, d + timedelta(days=1))))
        perlu = layak <= p.stok_minimum + p.permintaan_harian
        if pid == "P029": perlu = (d - TGL_MULAI).days % 3 == 2
        if perlu:
            if rng.random() < 0.55:
                hari_sales = [x for x in range(1, 8) if (d + timedelta(days=x)).weekday() in (0, 3)][0]
                pending_orders[pid] = (d + timedelta(days=hari_sales), "Sales distributor")
            else:
                pending_orders[pid] = (d + timedelta(days=1), "Belanja sendiri (grosir/pasar)")
    d += timedelta(days=1)

# Skenario khusus agar semua status EXP muncul pada tanggal acuan:
# satu batch kedaluwarsa yang BELUM ditangani dan satu batch hampir kedaluwarsa.
for pid, exp_off, qty in [("P025", -4, 15), ("P019", 12, 10), ("P026", 25, 6)]:
    b = new_batch(pid, datetime(2026, 11, 30, 21, 0), qty, "Sales distributor")
    b["tanggal_exp"] = TGL_ACUAN + timedelta(days=exp_off)
    mutasi[-1]["keterangan"] = "batch skenario uji status EXP"

# ---------------------------------------------------------------------------
# 3. SUSUN TABEL OPERASIONAL
# ---------------------------------------------------------------------------
def status_exp(e, acuan=TGL_ACUAN):
    if e is None: return "Belum dicatat"
    sisa = (e - acuan).days
    if sisa < 0: return "Kedaluwarsa"
    if sisa <= AMBANG_HAMPIR_EXP: return "Hampir kedaluwarsa"
    return "Aman"

prod_out = prod[["product_id","nama_produk","kategori","satuan","harga_beli","harga_jual",
                 "stok_minimum","is_favorit","perlu_exp","satuan_timbang"]].copy()
prod_out["sumber_data"] = LABEL
save(prod_out, "operasional/produk.csv")

bdf = pd.DataFrame(batches)
bdf["status_exp"] = bdf["tanggal_exp"].apply(status_exp)
bdf["hari_menuju_exp"] = bdf["tanggal_exp"].apply(lambda e: (e - TGL_ACUAN).days if e else np.nan)
bdf.loc[(bdf.status_batch == "aktif") & (bdf.sisa <= 1e-9), "status_batch"] = "habis"
bdf["sumber_data"] = LABEL
bdf_out = bdf[["batch_id","product_id","waktu_masuk","jumlah_masuk","harga_beli_satuan","tanggal_exp",
               "pemasok","sisa","status_batch","tanggal_tindakan","status_exp","hari_menuju_exp","sumber_data"]]
bdf_out = bdf_out.rename(columns={"sisa": "sisa_per_tgl_acuan", "status_exp": "status_exp_per_tgl_acuan"})
save(bdf_out, "operasional/batch_barang_masuk.csv")

tdf = pd.DataFrame(trx_rows); tdf["sumber_data"] = LABEL
idf = pd.DataFrame(item_rows); idf["sumber_data"] = LABEL
mdf = pd.DataFrame(mutasi); mdf["sumber_data"] = LABEL
save(tdf, "operasional/transaksi.csv")
save(idf, "operasional/transaksi_item.csv")
save(mdf, "operasional/mutasi_stok.csv")

# saldo per produk per tanggal acuan
bact = bdf[bdf.sisa > 1e-9]
saldo_df = prod[["product_id","nama_produk","satuan","stok_minimum"]].copy()
saldo_df["saldo_total"] = saldo_df.product_id.map(lambda x: q(saldo[x]))
layak_mask = bact.status_exp.isin(["Aman","Hampir kedaluwarsa","Belum dicatat"])
saldo_df["stok_layak_jual"] = saldo_df.product_id.map(bact[layak_mask].groupby("product_id").sisa.sum()).fillna(0).round(2)
saldo_df["stok_kedaluwarsa_belum_ditangani"] = saldo_df.product_id.map(
    bact[bact.status_exp == "Kedaluwarsa"].groupby("product_id").sisa.sum()).fillna(0).round(2)
saldo_df["status_stok"] = np.where(saldo_df.stok_layak_jual <= saldo_df.stok_minimum, "Menipis", "Aman")
saldo_df["tanggal_acuan"] = TGL_ACUAN
saldo_df["sumber_data"] = LABEL
save(saldo_df, "operasional/saldo_stok_per_tgl_acuan.csv")

# ---------------------------------------------------------------------------
# 4. FITUR / FEATURE ENGINEERING UNTUK ANALISIS & DASBOR
# ---------------------------------------------------------------------------
tdf["waktu"] = pd.to_datetime(tdf["waktu"])
tdf["tanggal"] = tdf.waktu.dt.date
HARI = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"]
items_full = idf.merge(tdf[["transaksi_id","tanggal","waktu"]], on="transaksi_id") \
                .merge(prod[["product_id","kategori","harga_beli"]], on="product_id")
items_full["laba_kotor_est"] = (items_full.subtotal - items_full.qty * items_full.harga_beli).round(0)

harian = tdf.groupby("tanggal").agg(jumlah_transaksi=("transaksi_id","count"), omzet=("total","sum")).reset_index()
lab = items_full.groupby("tanggal").agg(laba_kotor_est=("laba_kotor_est","sum"), baris_item=("item_id","count")).reset_index()
harian = harian.merge(lab, on="tanggal")
harian["rata2_nilai_transaksi"] = (harian.omzet / harian.jumlah_transaksi).round(0)
td = pd.to_datetime(harian.tanggal)
harian["hari"] = td.dt.weekday.map(lambda i: HARI[i])
harian["is_akhir_pekan"] = (td.dt.weekday >= 5).astype(int)
harian["is_periode_gajian"] = ((td.dt.day >= 25) | (td.dt.day <= 3)).astype(int)
harian["minggu_ke"] = td.dt.isocalendar().week.astype(int)
harian["bulan"] = td.dt.month
harian["sumber_data"] = LABEL
save(harian, "fitur_analisis/rekap_harian.csv")

jam = tdf.assign(jam=tdf.waktu.dt.hour).groupby("jam").agg(jumlah_transaksi=("transaksi_id","count"),
                                                          omzet=("total","sum")).reset_index()
jam["rata2_transaksi_per_hari"] = (jam.jumlah_transaksi / tdf.tanggal.nunique()).round(2)
jam["sumber_data"] = LABEL
save(jam, "fitur_analisis/pola_jam_transaksi.csv")

n_hari = (TGL_AKHIR - TGL_MULAI).days + 1
last30 = items_full[pd.to_datetime(items_full.tanggal) > pd.Timestamp(TGL_AKHIR) - pd.Timedelta(days=30)]
fp = prod[["product_id","nama_produk","kategori","satuan","harga_beli","harga_jual","is_favorit"]].copy()
agg = items_full.groupby("product_id").agg(total_terjual=("qty","sum"), omzet=("subtotal","sum"),
                                           laba_kotor_est=("laba_kotor_est","sum"),
                                           frekuensi_transaksi=("transaksi_id","nunique"))
fp = fp.merge(agg, on="product_id", how="left").fillna({"total_terjual":0,"omzet":0,"laba_kotor_est":0,"frekuensi_transaksi":0})
fp["rata2_terjual_harian"] = (fp.total_terjual / n_hari).round(2)
fp["rata2_terjual_harian_30h"] = fp.product_id.map(last30.groupby("product_id").qty.sum() / 30).fillna(0).round(2)
fp["margin_per_unit"] = fp.harga_jual - fp.harga_beli
fp["margin_pct"] = (fp.margin_per_unit / fp.harga_jual * 100).round(1)
fp = fp.merge(saldo_df[["product_id","stok_layak_jual","stok_minimum","status_stok"]], on="product_id")
fp["hari_cakupan_stok"] = (fp.stok_layak_jual / fp.rata2_terjual_harian_30h.replace(0, np.nan)).round(1)
risk = bact[bact.status_exp.isin(["Hampir kedaluwarsa","Kedaluwarsa"])].merge(prod[["product_id","harga_beli"]], on="product_id")
fp["jumlah_batch_berisiko"] = fp.product_id.map(risk.groupby("product_id").batch_id.count()).fillna(0).astype(int)
risk["nilai"] = risk.sisa * risk.harga_beli_satuan
fp["nilai_stok_berisiko_rp"] = fp.product_id.map(risk.groupby("product_id").nilai.sum()).fillna(0).round(0)
rug = bdf[bdf.status_batch.isin(["dipisah","diretur"])].copy()
rug["nilai"] = rug.jumlah_masuk * 0  # placeholder dihitung dari mutasi
mr = mdf[mdf.jenis_mutasi.isin(["pisah","retur"])].merge(bdf[["batch_id","harga_beli_satuan"]], on="batch_id")
mr["nilai"] = -mr.qty * mr.harga_beli_satuan
fp["qty_dipisah_diretur"] = fp.product_id.map(-mr.groupby("product_id").qty.sum()).fillna(0).round(2)
fp["nilai_dipisah_diretur_rp"] = fp.product_id.map(mr.groupby("product_id").nilai.sum()).fillna(0).round(0)
fp["peringkat_omzet"] = fp.omzet.rank(ascending=False, method="min").astype(int)
fp["sumber_data"] = LABEL
save(fp, "fitur_analisis/fitur_produk.csv")

# ---------------------------------------------------------------------------
# 5. DATASET NAMA PRODUK BERLABEL (untuk model klasifikasi kategori & satuan)
# ---------------------------------------------------------------------------
# (kategori, satuan_default, [nama dasar], [ukuran], [(kata_kemasan, satuan)])
G = [
 ("Bahan Pokok","kg",["beras medium","beras premium","beras pandan wangi","beras setra ramos","beras ir 64"],
   ["", "5kg", "10kg", "25kg"], [("karung","pcs"),("curah","kg"),("per kilo","kg"),("liter","liter")]),
 ("Bahan Pokok","kg",["gula pasir","gula pasir gulaku","gula merah","gula aren"],["","1kg","1/2 kg","250g"],
   [("curah","kg"),("bungkus","bungkus"),("kemasan","bungkus")]),
 ("Bahan Pokok","kg",["telur ayam negeri","telur ayam kampung","telur bebek","telur puyuh"],["","1kg","1/2 kg"],
   [("butir","pcs"),("tray","pak"),("per kilo","kg")]),
 ("Bahan Pokok","bungkus",["tepung terigu segitiga biru","tepung terigu cakra kembar","tepung beras rose brand","tepung tapioka","tepung maizena"],
   ["", "1kg","500g","250g"], [("curah","kg"),("bungkus","bungkus")]),
 ("Bahan Pokok","bungkus",["garam halus","garam dapur kasar","garam beryodium refina"],["","250g","500g"],
   [("bungkus","bungkus"),("pak","pak")]),
 ("Bahan Pokok","kg",["kacang hijau","kacang tanah","kedelai"],["","1kg","1/4 kg"],[("curah","kg"),("bungkus","bungkus")]),
 ("Mi & Makanan Instan","bungkus",["indomie goreng","indomie soto","indomie ayam bawang","indomie kari ayam","indomie goreng rendang"],
   ["","85g"],[("dus","dus"),("isi 40","dus"),("bungkus","bungkus"),("pcs","bungkus")]),
 ("Mi & Makanan Instan","bungkus",["mie sedaap goreng","mie sedaap soto","mie sedaap kari spesial","mie sedaap white curry"],
   ["","90g"],[("dus","dus"),("bungkus","bungkus")]),
 ("Mi & Makanan Instan","bungkus",["sarimi isi 2 ayam kecap","sarimi soto koya","supermi ayam bawang","gaga mie 100 goreng","lemonilo mie goreng"],
   ["",""],[("dus","dus"),("bungkus","bungkus")]),
 ("Mi & Makanan Instan","pcs",["pop mie ayam","pop mie baso","mie sedaap cup","indomie cup goreng"],["",""],
   [("cup","pcs"),("dus","dus")]),
 ("Mi & Makanan Instan","bungkus",["bihun jagung","soun","mie telor cap 3 ayam","bubur instan"],["","","200g"],
   [("bungkus","bungkus"),("pak","pak")]),
 ("Mi & Makanan Instan","kaleng",["sarden abc","sarden botan","kornet pronas"],["155g","425g",""],
   [("kaleng","kaleng"),("klg","kaleng")]),
 ("Minyak Goreng","pcs",["minyak goreng bimoli","minyak goreng sania","minyak goreng fortune","minyak goreng sunco","minyakita","minyak goreng filma"],
   ["1L","2L","1 liter","2 liter","900ml"],[("pouch","pcs"),("botol","botol"),("refill","pcs"),("jeriken 5L","pcs"),("dus","dus")]),
 ("Minyak Goreng","liter",["minyak goreng curah","minyak curah","minyak sayur curah","minyak kelapa curah"],["","1/2 liter","1 liter"],
   [("liter","liter"),("per liter","liter"),("plastik","liter")]),
 ("Bumbu & Penyedap","botol",["kecap manis bango","kecap manis abc","kecap sedaap","kecap asin abc","saus tiram saori"],
   ["135ml","220ml","520ml",""],[("botol","botol"),("refill","pcs"),("pouch","pcs"),("sachet","sachet"),("renceng","renceng")]),
 ("Bumbu & Penyedap","sachet",["masako ayam","masako sapi","royco ayam","royco sapi","ajinomoto","sasa micin","totole kaldu jamur"],
   ["","9g","","50g"],[("sachet","sachet"),("renceng","renceng"),("bungkus","bungkus"),("pak","pak")]),
 ("Bumbu & Penyedap","sachet",["saus sambal abc","saus sambal indofood","saus tomat abc","sambal terasi"],["","9g","135ml"],
   [("sachet","sachet"),("botol","botol"),("renceng","renceng")]),
 ("Bumbu & Penyedap","pcs",["terasi udang","bumbu racik nasi goreng","bumbu racik ayam goreng","santan kara","merica bubuk ladaku","ketumbar bubuk desaku"],
   ["","65ml","4g"],[("sachet","sachet"),("pcs","pcs"),("renceng","renceng"),("kotak","pcs")]),
 ("Minuman","botol",["air mineral aqua","le minerale","air mineral club","air mineral ades","vit air mineral"],
   ["330ml","600ml","1500ml","1,5L"],[("botol","botol"),("dus","dus"),("isi 24","dus"),("gelas","pcs"),("galon","pcs")]),
 ("Minuman","botol",["teh botol sosro","teh pucuk harum","fruit tea","teh gelas","coca cola","fanta","sprite","pocari sweat","floridina"],
   ["350ml","330ml","500ml","250ml",""],[("botol","botol"),("kotak","pcs"),("kaleng","kaleng"),("dus","dus"),("gelas","pcs")]),
 ("Minuman","sachet",["nutrisari jeruk","marimas jeruk","pop ice cokelat","extra joss","kuku bima energi","jasjus melon"],
   ["",""],[("sachet","sachet"),("renceng","renceng"),("bungkus","sachet")]),
 ("Kopi & Teh","sachet",["kopi kapal api mix","kopi kapal api special mix","kopi abc susu","kopi good day cappuccino","kopi luwak white koffie",
                        "torabika cappuccino","indocafe coffeemix","kopi tora susu"],
   ["",""],[("sachet","sachet"),("renceng","renceng"),("isi 10","renceng"),("bungkus","sachet")]),
 ("Kopi & Teh","pak",["kopi kapal api bubuk","kopi bubuk abc","kopi bubuk cap gajah"],["65g","165g","380g"],
   [("bungkus","bungkus"),("sachet","sachet"),("pak","pak")]),
 ("Kopi & Teh","pak",["teh celup sariwangi","teh celup sosro","teh tubruk 2tang","teh kotak bendera","teh poci"],
   ["isi 25","isi 30","50g",""],[("kotak","pak"),("pak","pak"),("bungkus","bungkus")]),
 ("Susu","kaleng",["susu kental manis frisian flag","susu kental manis indomilk","skm carnation","skm omela","krimer kental manis enak"],
   ["370g","490g",""],[("kaleng","kaleng"),("sachet","sachet"),("renceng","renceng"),("pouch","pcs"),("tube","pcs")]),
 ("Susu","pak",["susu bubuk dancow","susu bubuk bendera","susu bmilk"],["400g","800g","27g"],
   [("kotak","pak"),("sachet","sachet"),("renceng","renceng"),("box","pak")]),
 ("Susu","pcs",["susu ultra milk","susu bear brand","susu indomilk kotak","yakult","susu frisian flag kotak"],
   ["200ml","125ml","189ml","250ml"],[("kotak","pcs"),("kaleng","kaleng"),("botol","botol"),("pak isi 5","pak"),("dus","dus")]),
 ("Makanan Ringan & Roti","bungkus",["biskuit roma kelapa","biskuit marie regal","biskuit khong guan","malkist roma","biskuit oreo","biskuit gery saluut"],
   ["","300g","133g","kecil"],[("bungkus","bungkus"),("kaleng","kaleng"),("pak","pak"),("renceng","renceng")]),
 ("Makanan Ringan & Roti","bungkus",["wafer tango","wafer nabati","beng beng","chitato","taro snack","qtela singkong","kacang atom","kacang garuda kulit","chiki balls","momogi"],
   ["","kecil","besar","25g"],[("bungkus","bungkus"),("renceng","renceng"),("pcs","bungkus"),("dus","dus")]),
 ("Makanan Ringan & Roti","bungkus",["roti isi cokelat","roti tawar sari roti","roti sobek","roti aoka","roti gulung keju","bolu kukus"],
   ["","","besar"],[("bungkus","bungkus"),("pcs","bungkus"),("pak","pak")]),
 ("Makanan Ringan & Roti","pcs",["permen kopiko","permen relaxa","permen yupi","coklat silverqueen","chocolatos","permen mentos"],
   ["","kecil","roll"],[("pcs","pcs"),("bungkus","bungkus"),("toples","pak"),("renceng","renceng")]),
 ("Perawatan Diri","pcs",["sabun mandi lifebuoy","sabun lux","sabun giv","sabun nuvo","sabun dettol","sabun shinzui"],
   ["70g","75g","110g",""],[("batang","pcs"),("pcs","pcs"),("pak isi 3","pak"),("refill cair","pcs"),("botol","botol")]),
 ("Perawatan Diri","sachet",["shampo sunsilk","shampo clear","shampo pantene","shampo lifebuoy","shampo emeron","shampo dove"],
   ["","10ml","70ml","170ml"],[("sachet","sachet"),("renceng","renceng"),("botol","botol"),("pcs","sachet")]),
 ("Perawatan Diri","pcs",["pasta gigi pepsodent","pasta gigi ciptadent","pasta gigi formula","pasta gigi close up","sikat gigi formula","sikat gigi pepsodent"],
   ["75g","120g","190g",""],[("tube","pcs"),("pcs","pcs"),("pak","pak"),("isi 3","pak")]),
 ("Perawatan Diri","pcs",["pembalut charm","pembalut laurier","popok mamypoko","popok sweety","tisu paseo","bedak marcks","minyak telon","deodoran rexona"],
   ["","isi 8","isi 20","50ml"],[("pak","pak"),("bungkus","bungkus"),("pcs","pcs"),("botol","botol"),("sachet","sachet")]),
 ("Kebersihan Rumah","sachet",["deterjen rinso","deterjen so klin","deterjen daia","deterjen attack","deterjen boom"],
   ["40g","45g","770g","1,8kg",""],[("sachet","sachet"),("renceng","renceng"),("bungkus","bungkus"),("pouch","pcs"),("bks","bungkus")]),
 ("Kebersihan Rumah","pcs",["sabun cuci piring sunlight","mama lemon","sabun colek ekonomi","sabun cuci wings","cream deterjen"],
   ["210ml","400ml","755ml",""],[("pouch","pcs"),("botol","botol"),("sachet","sachet"),("batang","pcs"),("renceng","renceng")]),
 ("Kebersihan Rumah","sachet",["pewangi molto","pewangi downy","so klin pewangi","pelembut kain softergent"],
   ["","20ml","900ml"],[("sachet","sachet"),("renceng","renceng"),("pouch","pcs"),("botol","botol")]),
 ("Kebersihan Rumah","botol",["pembersih lantai super pell","wipol karbol","bayclin pemutih","vixal pembersih kamar mandi","harpic"],
   ["450ml","780ml","200ml",""],[("botol","botol"),("pouch","pcs"),("refill","pcs"),("sachet","sachet")]),
 ("Lain-lain","pak",["obat nyamuk bakar baygon","obat nyamuk bakar hit","obat nyamuk bakar vape","lotion autan","obat nyamuk elektrik"],
   ["","isi 10",""],[("kotak","pak"),("pak","pak"),("sachet","sachet"),("renceng","renceng"),("botol","botol")]),
 ("Lain-lain","pcs",["korek api gas","korek api kayu","lilin batang","baterai abc aa","baterai alkaline aaa","lampu led philips","isolasi bening","plastik kresek"],
   ["","","kecil","besar"],[("pcs","pcs"),("pak","pak"),("kotak","pak"),("bungkus","bungkus"),("lusin","pak")]),
 ("Lain-lain","pcs",["gas lpg 3kg","tabung gas melon","galon isi ulang","arang briket","kantong plastik hd"],
   ["","","",""],[("tabung","pcs"),("pcs","pcs"),("isi ulang","pcs"),("bungkus","bungkus"),("pak","pak")]),
]

SINGKAT = {"goreng":"grg","minyak":"myk","sachet":"sct","botol":"btl","bungkus":"bks","kaleng":"klg",
           "renceng":"rcg","susu kental manis":"skm","indomie":"indomi","kopi":"kopi","sabun":"sbn",
           "deterjen":"detergen","cokelat":"coklat","pasta gigi":"odol","shampo":"sampo","liter":"ltr",
           "pewangi":"pwgi","biskuit":"biskuit","ayam":"aym","mineral":"mnrl"}

def typo(s, p=0.5):
    if rng.random() > p or len(s) < 5: return s
    i = int(rng.integers(1, len(s)-1))
    op = rng.integers(0, 3)
    if op == 0: return s[:i] + s[i+1:]                    # huruf hilang
    if op == 1: return s[:i] + s[i+1] + s[i] + s[i+2:]    # tertukar
    return s[:i] + s[i] + s[i:]                           # dobel

def singkat(s):
    for k, v in SINGKAT.items():
        if k in s and rng.random() < 0.5:
            s = s.replace(k, v)
    return s

def kapital(s):
    r = rng.random()
    if r < 0.4: return s.title()
    if r < 0.55: return s.upper()
    return s

def normalisasi(s):
    s = s.lower().strip()
    s = re.sub(r"(\d),(\d)", r"\1.\2", s)
    s = re.sub(r"[^a-z0-9./ ]", " ", s)
    s = re.sub(r"(\d)\s*(kg|g|gr|ml|l|ltr|liter)\b", r"\1\2", s)
    return re.sub(r"\s+", " ", s).strip()

rows = []
for kat, sat_def, bases, sizes, kemasan in G:
    for base in bases:
        grup = f"{kat}|{base}"
        forms = set()
        n = int(rng.integers(10, 17))
        tries = 0
        while len(forms) < n and tries < 200:
            tries += 1
            size = str(rng.choice(sizes))
            sat = sat_def
            parts = [base]
            if size: parts.append(size)
            if rng.random() < 0.55:
                kw, sat = kemasan[int(rng.integers(0, len(kemasan)))]
                parts.insert(int(rng.integers(1, len(parts)+1)) if rng.random() < 0.3 else len(parts), kw)
            nm = " ".join(parts)
            if rng.random() < 0.35: nm = singkat(nm)
            nm = typo(nm, 0.3)
            nm = kapital(nm)
            # satuan 'kg' untuk ukuran tetap kemasan pabrik -> bungkus (mis. "gula pasir 1kg" kemasan)
            forms.add((nm, sat))
        for nm, sat in forms:
            rows.append(dict(nama_produk=nm, kategori=kat, satuan=sat, grup_produk=grup))

nd = pd.DataFrame(rows)
nd["nama_normal"] = nd.nama_produk.map(normalisasi)
# buang duplikat setelah normalisasi; bila satu nama punya label berbeda, buang semuanya (label ambigu)
konflik = nd.groupby("nama_normal")[["kategori","satuan"]].nunique().max(axis=1)
nd = nd[nd.nama_normal.map(konflik) == 1].drop_duplicates("nama_normal").reset_index(drop=True)

# fitur sederhana hasil transformasi
UNIT_TOKEN = r"\b(kg|g|gr|ml|l|ltr|liter|dus|sachet|sct|renceng|rcg|botol|btl|bungkus|bks|kaleng|klg|pak|kotak|pouch|cup|pcs|butir|tray|karung|curah|batang|tube|tabung|lusin|refill|isi \d+)\b"
nd["jumlah_kata"] = nd.nama_normal.str.split().str.len()
nd["ada_angka"] = nd.nama_normal.str.contains(r"\d").astype(int)
nd["token_kemasan"] = nd.nama_normal.str.findall(UNIT_TOKEN).map(lambda xs: "|".join(xs) if xs else "")

# --- pembagian train/val/test BERDASARKAN GRUP PRODUK (anti kebocoran) ---
nd["split"] = ""
for kat, sub in nd.groupby("kategori"):
    gr = sorted(sub.grup_produk.unique())
    rng.shuffle(gr)
    n = len(gr)
    n_test = max(1, round(n * 0.15)); n_val = max(1, round(n * 0.15))
    test_g, val_g = set(gr[:n_test]), set(gr[n_test:n_test+n_val])
    nd.loc[sub.index, "split"] = sub.grup_produk.map(lambda g: "test" if g in test_g else ("val" if g in val_g else "train"))
nd = nd.sample(frac=1, random_state=SEED).reset_index(drop=True)
nd.insert(0, "nama_id", [f"N{i:05d}" for i in range(1, len(nd)+1)])
nd["sumber_data"] = LABEL + " (template nama produk umum warung)"
save(nd, "model_klasifikasi/nama_produk_berlabel.csv")
keep = ["nama_id","nama_produk","nama_normal","kategori","satuan","grup_produk","sumber_data"]
for s in ["train","val","test"]:
    save(nd[nd.split == s][keep], f"model_klasifikasi/{s}.csv")
# set demo: 40 nama katalog toko (bukan untuk metrik; sebagian grupnya ada di train)
demo = prod_out[["product_id","nama_produk","kategori","satuan"]].copy()
demo["nama_normal"] = demo.nama_produk.map(normalisasi)
demo["catatan"] = "set demo katalog toko - jangan dipakai untuk metrik akhir"
save(demo, "model_klasifikasi/demo_katalog_toko.csv")

# ---------------------------------------------------------------------------
# 6. KASUS UJI VALIDASI (sesuai Rencana Pengujian)
# ---------------------------------------------------------------------------
uji = pd.DataFrame([
 ("UV-01","Katalog","tambah produk", "nama=Gula Merah 1kg; satuan=bungkus; harga_jual=12000","diterima & tersimpan"),
 ("UV-02","Katalog","tambah produk", "nama=(kosong); satuan=pcs; harga_jual=5000","ditolak: nama wajib diisi"),
 ("UV-03","Katalog","tambah produk", "nama=Sabun Batang; satuan=pcs; harga_jual=(kosong)","ditolak: harga wajib diisi"),
 ("UV-04","Katalog","tambah produk", "nama=Teh Gelas; satuan=pcs; harga_jual=-1000","ditolak: harga tidak boleh negatif"),
 ("UV-05","Barang masuk","catat batch","P006; jumlah=40; exp=2027-06-30","stok +40, batch baru status Aman"),
 ("UV-06","Barang masuk","catat batch","P006; jumlah=40; exp=2027-03-15","batch kedua tersimpan terpisah"),
 ("UV-07","Barang masuk","catat batch","P006; jumlah=40; exp=(kosong)","tersimpan, status 'Belum dicatat'"),
 ("UV-08","Barang masuk","catat batch","P006; jumlah=0; exp=2027-06-30","ditolak: jumlah harus > 0"),
 ("UV-09","Barang masuk","catat batch","P006; jumlah=10; exp=2026-11-01","tersimpan dengan peringatan EXP sudah lewat"),
 ("UV-10","Kasir","simpan transaksi","2 x Rp5.000 + 1 x Rp12.500 + 3 x Rp3.000","total Rp31.500, tersimpan satu kali"),
 ("UV-11","Kasir","simpan transaksi","keranjang kosong","ditolak: keranjang kosong"),
 ("UV-12","Kasir","simpan transaksi","P029 qty=50 (melebihi stok)","peringatan stok kurang: lanjut (koreksi) / batal"),
 ("UV-13","Kasir","klik simpan dua kali","transaksi UV-10 diklik ganda","hanya 1 transaksi tersimpan"),
 ("UV-14","EXP","status","exp = tanggal acuan + 45 hari","Aman"),
 ("UV-15","EXP","status","exp = tanggal acuan + 30 hari","Hampir kedaluwarsa"),
 ("UV-16","EXP","status","exp = tanggal acuan - 1 hari","Kedaluwarsa"),
 ("UV-17","EXP","status","exp kosong","Belum dicatat"),
 ("UV-18","Saran AI","tambah produk","nama=(kosong)","ditolak sebelum memanggil model"),
 ("UV-19","Saran AI","tambah produk","nama=Indomie Goreng; layanan model mati","pesan gagal, pengisian manual tetap bisa"),
], columns=["id_uji","fitur","aksi","input","hasil_diharapkan"])
uji["sumber_data"] = LABEL
save(uji, "uji_validasi/kasus_uji_validasi.csv")

# ---------------------------------------------------------------------------
# 7. PEMERIKSAAN KONSISTENSI
# ---------------------------------------------------------------------------
cek = []
s_mut = mdf.groupby("product_id").qty.sum().round(2)
s_bat = bdf.groupby("product_id").sisa.sum().round(2)
cek.append(("saldo mutasi = jumlah sisa batch (semua produk)", bool((s_mut - s_bat).abs().max() < 0.011)))
cek.append(("tidak ada sisa batch negatif", bool((bdf.sisa >= -1e-9).all())))
tot = idf.groupby("transaksi_id").subtotal.sum()
cek.append(("total transaksi = jumlah subtotal item", bool((tdf.set_index("transaksi_id").total - tot).abs().max() == 0)))
cek.append(("subtotal = qty x harga", bool(((idf.qty*idf.harga_satuan).round() - idf.subtotal).abs().max() <= 1)))
jual_mut = -mdf[mdf.jenis_mutasi=="jual"].groupby("ref_id").qty.sum().round(2)
cek.append(("qty item = qty mutasi jual", bool((idf.set_index("item_id").qty - jual_mut).abs().max() < 0.011)))
sp = nd.groupby("grup_produk").split.nunique()
cek.append(("tiap grup produk hanya di satu split", bool((sp == 1).all())))
cek.append(("tidak ada nama_normal yang sama antar split", bool(nd.nama_normal.is_unique)))
cek.append(("semua kategori ada di train/val/test", bool(nd.groupby("split").kategori.nunique().min() == nd.kategori.nunique())))
cek.append(("semua status EXP muncul per tgl acuan", set(bdf[bdf.sisa>0].status_exp) >= {"Aman","Hampir kedaluwarsa","Kedaluwarsa","Belum dicatat"}))
for k, v in cek: print(("OK   " if v else "GAGAL"), k)

print("\nRingkasan:")
print(" produk:", len(prod_out), "| batch:", len(bdf), "| transaksi:", len(tdf), "| item:", len(idf), "| mutasi:", len(mdf))
print(" jenis mutasi:", mdf.jenis_mutasi.value_counts().to_dict())
print(" status EXP batch bersisa:", bdf[bdf.sisa>0].status_exp.value_counts().to_dict())
print(" nama berlabel:", len(nd), nd.split.value_counts().to_dict())
print(" kategori:", nd.kategori.nunique(), "| satuan:", nd.satuan.nunique(), sorted(nd.satuan.unique()))
print(" omzet total: Rp{:,}".format(int(tdf.total.sum())))
print(" stok menipis:", int((saldo_df.status_stok=="Menipis").sum()))
