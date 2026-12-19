import { useCallback, useEffect, useRef, useState } from 'react';
import { navigate } from '../../app/router.jsx';
import Button from '../../components/ui/Button.jsx';
import { ListGroup, PickerSheet, Row, StatusChip } from '../../components/ui/Bits.jsx';
import { Notice } from '../../components/ui/Form.jsx';
import { CameraIcon } from '../../components/ui/icons.jsx';
import ProgressNote from '../../components/ui/ProgressNote.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { num } from '../../lib/format.js';
import { errorText } from '../../lib/messages.js';
import { api } from '../../services/index.js';
import { matchProduct } from '../../services/scanService.js';
import { KNOWN_PRODUCTS } from './knownProducts.js';

// Kamera langsung hanya diizinkan browser lewat HTTPS atau localhost.
const CAN_LIVE = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Lingkaran putar ditahan minimal sebentar supaya terlihat, baru lanjut (pindah halaman / tutup).
const MIN_BUSY_MS = 800;

// Tombol kecil di tiap barang; saat busy tampil lingkaran putar dan tombol terkunci.
function ItemButton({ busy = false, className, children, ...props }) {
  return (
    <button
      type="button"
      aria-busy={busy}
      {...props}
      disabled={busy || props.disabled}
      className={`${className} inline-flex items-center justify-center gap-2 ${busy ? '' : 'disabled:opacity-50'}`}
    >
      {busy && <span aria-hidden className="size-5 shrink-0 animate-spin rounded-full border-[3px] border-current/25 border-t-current" />}
      {children}
    </button>
  );
}

const LEVELS = {
  yakin: { tone: 'ok', label: 'Cocok' },
  periksa: { tone: 'warn', label: 'Periksa lagi' },
  tidak_yakin: { tone: 'danger', label: 'Tidak yakin' },
};

function KnownList() {
  return (
    <details className="rounded-lg border border-hairline bg-sunken/60 px-3 py-2.5 text-[0.8125rem]">
      <summary className="cursor-pointer font-semibold">Barang yang bisa dikenali ({KNOWN_PRODUCTS.length})</summary>
      <ul className="mt-2 grid max-h-44 gap-1 overflow-y-auto text-ink-2 sm:grid-cols-2">
        {KNOWN_PRODUCTS.map((name) => <li key={name}>• {name}</li>)}
      </ul>
      <p className="mt-2 text-xs text-ink-3">
        Barang lain belum dikenali, jadi isi manual atau ketuk Ganti produk agar model belajar. Foto paling baik: dekat (satu barang memenuhi sekitar separuh foto), kemasan menghadap depan, terang,
        tidak tertutup. Foto yang terlalu jauh membuat AI menebak barang yang tidak ada.
      </p>
    </details>
  );
}

function LiveCamera({ onCapture, onCancel, onFail }) {
  const video = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream;
    let stopped = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false })
      .then((media) => {
        if (stopped) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        video.current.srcObject = media;
        video.current.play().then(() => setReady(true)).catch(() => {});
      })
      .catch(() => onFail('Kamera tidak bisa dibuka (izin ditolak atau tidak tersedia). Pilih foto dari file saja.'));
    return () => {
      stopped = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onFail]);

  function snap() {
    const el = video.current;
    const canvas = document.createElement('canvas');
    canvas.width = el.videoWidth;
    canvas.height = el.videoHeight;
    canvas.getContext('2d').drawImage(el, 0, 0);
    canvas.toBlob((blob) => blob && onCapture(new File([blob], 'kamera.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.9);
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-lg bg-black">
        <video ref={video} playsInline muted className="aspect-[3/4] max-h-[55dvh] w-full object-cover" aria-label="Pratinjau kamera" />
        {!ready && <p className="absolute inset-0 grid place-items-center text-[0.875rem] text-white/80">Membuka kamera…</p>}
      </div>
      <p className="text-xs text-ink-3">Arahkan ke kemasan, pastikan terang dan jelas, lalu ambil foto.</p>
      <Button disabled={!ready} onClick={snap}>Ambil foto</Button>
      <Button variant="outline" onClick={onCancel}>Batal</Button>
    </div>
  );
}

function NewProductSheet({ initialName, busy, onClose, onSubmit }) {
  const [name, setName] = useState(initialName);
  const clean = name.trim();
  return (
    <Sheet label="Produk baru" onClose={onClose} locked={busy}>
      <h2 className="text-[1.0625rem] font-semibold">Produk baru</h2>
      <p className="mt-1 mb-3 text-[0.8125rem] text-ink-2">
        Tulis nama produknya persis seperti di kemasan. Foto ini disimpan sebagai contoh supaya model belajar mengenalinya, lalu kamu lanjut mengisi harga dan satuannya.
      </p>
      <label htmlFor="nama-produk-baru" className="block text-[0.8125rem] font-medium">Nama produk</label>
      <input
        id="nama-produk-baru"
        value={name}
        autoFocus
        maxLength={120}
        placeholder="Contoh: Roti Tawar Sari Roti"
        onChange={(e) => setName(e.target.value)}
        className="mt-1 mb-3 min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-[0.9375rem] outline-none focus:border-brand focus:ring-1 focus:ring-brand"
      />
      <div className="space-y-2">
        <Button disabled={clean.length < 2} busy={busy} busyLabel="Menyimpan contoh…" onClick={() => onSubmit(clean)}>Lanjut isi data produk</Button>
        <Button variant="outline" disabled={busy} onClick={onClose}>Batal</Button>
      </div>
    </Sheet>
  );
}

export default function ScanSheet({ products, mode, onUse, onClose }) {
  const input = useRef(null);
  const nativeCamera = useRef(null);
  const [state, setState] = useState({ status: 'connecting' }); // connecting | offline | idle | camera | reading | done | error
  const [picked, setPicked] = useState(() => new Set());
  const [fixing, setFixing] = useState(null); // indeks barang yang dikoreksi, atau 'baru'
  const [naming, setNaming] = useState(null); // { index } barang yang jadi produk baru, index null = barang tak terbaca
  const [feedbackNote, setFeedbackNote] = useState(null);
  const [busyKey, setBusyKey] = useState(null); // tombol yang sedang mengirim ke server
  const closed = useRef(false);

  const connect = useCallback(async () => {
    setState({ status: 'connecting' });
    const ready = await api.scan.connect({ shouldStop: () => closed.current });
    if (closed.current) return;
    setState(ready ? { status: 'idle' } : { status: 'offline' });
  }, []);

  useEffect(() => {
    closed.current = false;
    connect();
    return () => { closed.current = true; };
  }, [connect]);

  async function read(file) {
    if (!file) return;
    setFeedbackNote(null);
    setState({ status: 'reading', name: file.name });
    try {
      const result = await api.scan.detect(file);
      const items = result.items.map((i) => ({ ...i, counted: i.counted !== false, product: matchProduct(i.name, products) }));
      setPicked(new Set(items.flatMap((i, index) => (i.product && i.level === 'yakin' ? [index] : []))));
      setState({ status: 'done', items, image: result.image, sources: result.sources, notice: result.notice, file });
    } catch (err) {
      setState({ status: 'error', message: errorText(err, 'Foto belum bisa dibaca. Coba lagi, atau isi manual.') });
    }
  }

  // Setiap tombol (benar / ganti / hapus) dicatat ke server sebagai bahan latih ulang. Gagal kirim tidak menghalangi pemakaian.
  async function record(item, action, label) {
    try {
      await Promise.race([
        api.scan.feedback(state.file, { label, predicted: item?.name ?? '', action, boxes: item?.boxes ?? [], single: state.items.length === 0 || (state.items.length === 1 && Boolean(item)) }),
        wait(6000).then(() => { throw new Error('lambat'); }),
      ]);
      setFeedbackNote('Tercatat. Fotonya disimpan supaya model belajar dari pilihanmu.');
      return true;
    } catch {
      setFeedbackNote('Dipakai di sini, tetapi belum terkirim ke model (sinyal atau layanan bermasalah).');
      return false;
    }
  }

  async function busyRun(key, task) {
    setBusyKey(key);
    const [result] = await Promise.all([task(), wait(MIN_BUSY_MS)]);
    if (!closed.current) setBusyKey(null);
    return result;
  }

  async function correct(product) {
    const target = fixing;
    setFixing(null);
    const items = [...state.items];
    const wrong = target === 'baru' ? null : items[target];
    const fixed = { sku: `koreksi-${product.id}`, name: product.name, amount: wrong?.amount ?? 1, level: 'yakin', note: 'Sudah kamu koreksi', source: 'koreksi', boxes: wrong?.boxes ?? [], confirmed: true, product };
    let nextIndex;
    if (wrong) {
      items[target] = fixed;
      nextIndex = target;
    } else {
      items.push(fixed);
      nextIndex = items.length - 1;
    }
    setState((current) => ({ ...current, items }));
    setPicked((current) => new Set(current).add(nextIndex));
    await busyRun(`ganti-${nextIndex}`, () => record(wrong, 'ganti', product.name));
  }

  async function confirm(item, index) {
    if (item.confirmed || item.source === 'koreksi') {
      toggle(index);
      return;
    }
    await busyRun(`pakai-${index}`, () => record(item, 'benar', item.product.name));
    if (closed.current) return;
    if (mode === 'pick') {
      onUse([item]);
      return;
    }
    setState((current) => ({ ...current, items: current.items.map((it, i) => (i === index ? { ...it, confirmed: true } : it)) }));
    setPicked((current) => new Set(current).add(index));
  }

  // Produk yang belum ada di katalog: foto disimpan sebagai contoh produk baru, lalu lanjut ke formulir produk.
  async function addNewProduct(name) {
    const item = naming.index === null ? null : state.items[naming.index];
    await busyRun('produk-baru', () => record(item, 'benar', name));
    if (closed.current) return;
    onClose();
    navigate(`/produk/baru?nama=${encodeURIComponent(name)}`);
  }

  async function discard(item, index) {
    await busyRun(`hapus-${index}`, () => record(item, 'hapus', ''));
    if (closed.current) return;
    remove(index);
  }

  // Tombol isi di Cek stok: barang yang terpakai tanpa ditekan "Ini benar" ikut dicatat sebagai benar.
  async function fillAll() {
    await busyRun('semua', () => Promise.all(chosen.filter((item) => !item.confirmed && item.source !== 'koreksi').map((item) => record(item, 'benar', item.product.name))));
    if (closed.current) return;
    onUse(chosen);
  }

  const setAmount = (index, amount) => setState((current) => ({
    ...current,
    items: current.items.map((item, i) => (i === index ? { ...item, amount: Math.max(1, amount), counted: true, edited: true } : item)),
  }));
  // Hapus = barang ini bukan barang sungguhan di foto (salah deteksi). Indeks centang ikut digeser.
  const remove = (index) => {
    setState((current) => ({ ...current, items: current.items.filter((_, i) => i !== index) }));
    setPicked((current) => new Set([...current].filter((i) => i !== index).map((i) => (i > index ? i - 1 : i))));
  };

  const items = state.status === 'done' ? state.items : [];
  const chosen = items.filter((item, index) => item.product && picked.has(index));
  const toggle = (index) => setPicked((current) => {
    const next = new Set(current);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    return next;
  });

  const doubtful = items.flatMap((item, index) => (item.level === 'tidak_yakin' ? [[item, index]] : []));

  const action = 'min-h-10 rounded-lg border border-line bg-surface px-3 text-[0.8125rem] font-semibold hover:border-ink-3';

  function renderItem(item, index) {
    const level = LEVELS[item.level] ?? LEVELS.periksa;
    const usable = Boolean(item.product);
    const on = picked.has(index);
    return (
      <li key={`${item.sku}-${index}`} className="border-b border-hairline px-4 py-3 last:border-0">
        <span className="block text-[0.9375rem] font-medium">{item.name}</span>
        <span className="block text-[0.8125rem] text-ink-3">
          {usable ? `Cocok dengan ${item.product.name}` : 'Belum terdaftar di katalog. Tekan “Tambah ke katalog”, atau “Ganti produk” bila salah kenal'}
        </span>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StatusChip tone={level.tone}>{level.label}</StatusChip>
          <div data-no-feedback className="ml-auto flex items-center rounded-lg bg-sunken">
            <button type="button" aria-label={`Kurangi jumlah ${item.name}`} onClick={() => setAmount(index, item.amount - 1)} className="grid size-10 place-items-center rounded-lg text-lg font-bold hover:bg-hairline">−</button>
            <output aria-label={`Jumlah ${item.name}`} className="min-w-9 text-center text-[0.9375rem] font-semibold">{num(item.amount)}</output>
            <button type="button" aria-label={`Tambah jumlah ${item.name}`} onClick={() => setAmount(index, item.amount + 1)} className="grid size-10 place-items-center rounded-lg text-lg font-bold hover:bg-hairline">+</button>
          </div>
        </div>
        <p className={`mt-1.5 text-xs ${item.counted ? 'text-ink-2' : 'font-semibold text-ink'}`}>
          {item.counted
            ? `${item.edited ? 'Jumlah dari kamu' : 'AI menghitung'} ${num(item.amount)}. Cocokkan dengan barang di foto, ubah dengan − dan + bila beda.`
            : 'Jumlah belum bisa dihitung AI. Hitung sendiri, lalu isi dengan + dan −.'}
        </p>
        {item.note && <p className="mt-1 text-xs text-ink-2">{item.note}</p>}
        <div className="mt-2 grid grid-cols-3 gap-2">
          {!usable && item.level !== 'tidak_yakin' && (
            <ItemButton disabled={busyKey !== null} onClick={() => setNaming({ index, name: item.name })} className={action}>
              Tambah ke katalog
            </ItemButton>
          )}
          {usable && (
            <ItemButton
              busy={busyKey === `pakai-${index}`}
              disabled={busyKey !== null || !item.counted}
              aria-pressed={mode === 'all' ? on : undefined}
              aria-label={`Pakai ${item.name}`}
              onClick={() => confirm(item, index)}
              className={mode === 'all' && !on ? action : 'min-h-10 rounded-lg bg-brand px-3 text-[0.8125rem] font-semibold text-on-brand hover:bg-brand-press'}
            >
              {mode === 'all' && on ? `✓ Dipakai: ${num(item.amount)}` : `Benar ${num(item.amount)}, pakai`}
            </ItemButton>
          )}
          <ItemButton busy={busyKey === `ganti-${index}`} disabled={busyKey !== null} onClick={() => setFixing(index)} className={action}>Ganti produk</ItemButton>
          <ItemButton busy={busyKey === `hapus-${index}`} aria-label={`Hapus ${item.name}`} disabled={busyKey !== null} onClick={() => discard(item, index)} className={action}>Hapus</ItemButton>
        </div>
      </li>
    );
  }

  const fileInput = (
    <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
  );
  const cameraInput = (
    <input ref={nativeCamera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
  );

  return (
    <Sheet label="Hitung dari foto" onClose={onClose} locked={state.status === 'reading'}>
      <h2 className="text-[1.0625rem] font-semibold">Hitung dari foto</h2>
      <p className="mt-1 mb-3 text-[0.8125rem] text-ink-2">
        Foto barang di rak atau di meja. Dua pengenal AI bekerja bersama. Hasilnya saran, periksa dulu sebelum dipakai.
      </p>
      {fileInput}
      {cameraInput}

      {state.status === 'connecting' && (
        <div className="space-y-3">
          <ProgressNote
            title="Menghubungkan ke layanan foto"
            expected={30}
            stages={[
              { at: 0, text: 'Memeriksa apakah layanan AI sudah siap…' },
              { at: 5, text: 'Layanan sedang bangun dari tidur. Ini normal untuk pemakaian pertama.' },
              { at: 20, text: 'Sebentar lagi. Terus mencoba menghubungi tiap beberapa detik…' },
              { at: 45, text: 'Lebih lama dari biasa. Masih mencoba, atau tutup dan isi manual.' },
            ]}
          />
          <Button variant="outline" onClick={onClose}>Batal, isi manual</Button>
        </div>
      )}
      {state.status === 'offline' && (
        <div className="space-y-2">
          <Notice tone="warn">Layanan foto belum bisa dihubungi. Isi manual dulu, atau coba lagi sebentar lagi.</Notice>
          <Button onClick={connect}>Coba hubungkan lagi</Button>
          <Button variant="outline" onClick={onClose}>Isi manual</Button>
        </div>
      )}
      {state.status === 'idle' && (
        <div className="space-y-2">
          <KnownList />
          {state.message && <Notice tone="warn">{state.message}</Notice>}
          <Button onClick={() => (CAN_LIVE ? setState({ status: 'camera' }) : nativeCamera.current.click())}>
            <CameraIcon className="size-5" />
            {CAN_LIVE ? 'Kamera langsung' : 'Ambil foto dengan kamera'}
          </Button>
          <Button variant="outline" onClick={() => input.current.click()}>Pilih dari file foto</Button>
          <Button variant="outline" onClick={onClose}>Batal</Button>
        </div>
      )}
      {state.status === 'camera' && (
        <LiveCamera
          onCapture={read}
          onCancel={() => setState({ status: 'idle' })}
          onFail={(message) => setState({ status: 'idle', message })}
        />
      )}
      {state.status === 'reading' && (
        <ProgressNote
          title="Membaca foto"
          expected={20}
          stages={[
            { at: 0, text: 'Mengirim foto ke server…' },
            { at: 3, text: 'Detektor AI dan model tim sedang mengenali barang di foto…' },
            { at: 15, text: 'Masih bekerja. Bila gagal, otomatis dicoba lagi.' },
          ]}
        />
      )}
      {state.status === 'error' && (
        <div className="space-y-2">
          <Notice tone="danger">{state.message}</Notice>
          <Button onClick={() => setState({ status: 'idle' })}>Coba foto lagi</Button>
          <Button variant="outline" onClick={onClose}>Isi manual</Button>
        </div>
      )}
      {state.status === 'done' && (
        <div className="space-y-3">
          <Notice tone="warn">
            AI bisa keliru mengenali barang dan menghitung jumlahnya. Cocokkan dengan kemasan dan barang di foto sebelum menekan “Benar”. Setiap tombol yang kamu tekan dicatat untuk melatih model.
          </Notice>
          {state.image && <img src={state.image} alt="Foto dengan kotak deteksi" className="max-h-56 w-full rounded-lg object-contain" />}

          {!items.length ? (
            <Notice tone="warn">
              {state.notice ?? 'Tidak ada barang yang dikenali.'} Beri tahu produknya di bawah supaya model belajar, atau isi manual.
            </Notice>
          ) : (
            <>
              <ListGroup label="Hasil foto">{items.map((item, index) => (item.level === 'tidak_yakin' ? null : renderItem(item, index)))}</ListGroup>
              {doubtful.length > 0 && (
                <details className="rounded-lg border border-hairline">
                  <summary className="cursor-pointer px-4 py-3 text-[0.875rem] font-semibold">
                    Kemungkinan salah deteksi ({doubtful.length})
                  </summary>
                  <p className="px-4 pb-2 text-xs text-ink-3">
                    Tebakan yang lemah, sering muncul bila foto terlalu jauh. Tidak ikut diisi. Hapus bila memang bukan barangnya.
                  </p>
                  <ul>{doubtful.map(([item, index]) => renderItem(item, index))}</ul>
                </details>
              )}
            </>
          )}

          {feedbackNote && <p className="rounded-lg bg-sunken px-3 py-2 text-xs text-ink-2">{feedbackNote}</p>}

          {mode === 'all' && chosen.length > 0 && <Button busy={busyKey === 'semua'} busyLabel="Menyimpan contoh…" onClick={fillAll}>Isi {chosen.length} barang dari foto</Button>}
          {mode === 'all' && items.some((item) => item.product) && chosen.length === 0 && (
            <p className="text-xs text-ink-3">Cocokkan dengan kemasan aslinya, lalu tekan “Benar …, pakai” pada tiap barang yang jumlahnya juga tepat.</p>
          )}
          {mode === 'pick' && items.some((item) => item.product) && <p className="text-xs text-ink-3">Tekan “Benar …, pakai” pada barang yang tepat (jumlahnya juga) untuk mencatat stok masuknya.</p>}
          <Button variant="outline" onClick={() => setFixing('baru')}>
            {items.length ? 'Ada barang yang tidak terbaca? Beri tahu produknya' : 'Beri tahu ini produk apa'}
          </Button>
          <Button variant="outline" onClick={() => setNaming({ index: null, name: '' })}>Produk baru? Tambah ke katalog</Button>
          <Button variant="outline" onClick={() => setState({ status: 'idle' })}>Foto lain</Button>
          <Button variant="outline" onClick={onClose}>Tutup</Button>
        </div>
      )}

      {fixing !== null && (
        <PickerSheet
          title={fixing === 'baru' ? 'Ini produk apa?' : 'Produk yang benar'}
          value=""
          options={products.map((p) => ({ value: String(p.id), label: p.name, group: p.category }))}
          onClose={() => setFixing(null)}
          onPick={(id) => correct(products.find((p) => String(p.id) === id))}
          footer={(
            <Button variant="outline" onClick={() => { setNaming({ index: fixing === 'baru' ? null : fixing, name: '' }); setFixing(null); }}>
              Tidak ada di daftar? Tambah produk baru
            </Button>
          )}
        />
      )}
      {naming && (
        <NewProductSheet
          key={naming.index}
          initialName={naming.name}
          busy={busyKey === 'produk-baru'}
          onClose={() => setNaming(null)}
          onSubmit={addNewProduct}
        />
      )}
    </Sheet>
  );
}
