import { useEffect, useRef, useState } from 'react';
import { navigate } from '../../app/router.jsx';
import { setFlash } from '../../app/flash.js';
import Button from '../../components/ui/Button.jsx';
import { Message, PickerSheet, ListSkeleton } from '../../components/ui/Bits.jsx';
import ProgressNote from '../../components/ui/ProgressNote.jsx';
import { Notice, PickerField, TextField, Toggle } from '../../components/ui/Form.jsx';
import { AlertIcon } from '../../components/ui/icons.jsx';
import { BottomBar, SubHeader, SubPage } from '../../components/ui/Page.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { useToast } from '../../components/ui/ToastHost.jsx';
import { rupiah } from '../../lib/format.js';
import { errorText, outcomeUnknown } from '../../lib/messages.js';
import { moneyInput, parseMoney, parseQty } from '../../lib/parse.js';
import { useLoad } from '../../lib/useLoad.js';
import { api } from '../../services/index.js';
import { getSettings } from '../../services/settings.js';
import { CATEGORIES, FIELD_OF, UNITS, validateProduct } from './lib/catalog.js';

const options = (list) => list.map((value) => ({ value, label: value }));
const priceText = (n) => (n || n === 0 ? moneyInput(String(n)) : '');

export default function ProdukFormPage({ params, query }) {
  const editing = Boolean(params.id);
  const load = useLoad(() => (editing ? api.products.get(params.id) : Promise.resolve(null)), [params.id]);

  if (editing && load.status === 'loading') return <SubPage><SubHeader title="Edit produk" back="/stok" /><ListSkeleton rows={5} label="Memuat produk" /></SubPage>;
  if (editing && load.status === 'error') {
    return (
      <SubPage>
        <SubHeader title="Edit produk" back="/stok" />
        {load.error?.code === 'NOT_FOUND'
          ? <Message title="Produk tidak ditemukan" text="Mungkin sudah dihapus dari katalog." actionLabel="Kembali ke Stok" onAction={() => navigate('/stok')} />
          : <Message title="Produk belum bisa dimuat" text={errorText(load.error)} actionLabel="Muat ulang" onAction={load.reload} />}
      </SubPage>
    );
  }
  return <ProductForm product={load.data} initialName={query.nama ?? ''} />;
}

function ProductForm({ product, initialName }) {
  const creating = !product;
  const toast = useToast();
  const settings = getSettings();

  const [name, setName] = useState(product?.name ?? initialName);
  const [category, setCategory] = useState(product?.category ?? '');
  const [unit, setUnit] = useState(product?.unit ?? '');
  const [price, setPrice] = useState(priceText(product?.price));
  const [stock, setStock] = useState('');
  const [minStock, setMinStock] = useState(product ? String(product.lowStockThreshold) : '');
  const [favorite, setFavorite] = useState(product?.isFavorite ?? creating);
  const [errors, setErrors] = useState({});
  const [picker, setPicker] = useState(null); // 'category' | 'unit'
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  // Saran kategori dan satuan (hanya saat menambah). Saran tidak pernah menghalangi menyimpan.
  const [ai, setAi] = useState({ state: 'idle' }); // idle | loading | ready | failed | applied | dismissed
  const [logId, setLogId] = useState(null);
  const touched = useRef(false);
  const request = useRef(0);

  useEffect(() => {
    if (!creating || touched.current || name.trim().length < 2) { setAi((s) => (s.state === 'applied' || s.state === 'dismissed' ? s : { state: 'idle' })); return undefined; }
    const id = ++request.current;
    setAi({ state: 'loading' });
    const timer = setTimeout(async () => {
      try {
        const s = await api.products.suggestMeta(name.trim());
        if (id !== request.current || touched.current) return;
        setLogId(s.logId);
        setAi(s.fallback ? { state: 'failed' } : { state: 'ready', suggestion: s });
      } catch {
        if (id === request.current) setAi({ state: 'failed' });
      }
    }, 600);
    return () => { clearTimeout(timer); };
  }, [name, creating]);

  const apply = () => {
    touched.current = true;
    setCategory(ai.suggestion.category);
    setUnit(ai.suggestion.unit);
    setAi({ state: 'applied' });
    setErrors((e) => ({ ...e, category: undefined, unit: undefined }));
  };
  const pickManual = (kind, value) => {
    touched.current = true;
    request.current += 1; // balasan saran yang masih jalan dibuang
    if (kind === 'category') setCategory(value); else setUnit(value);
    setErrors((e) => ({ ...e, [kind]: undefined }));
    setPicker(null);
    setAi((s) => (s.state === 'applied' ? s : { state: 'dismissed' }));
  };

  const form = { name, category, unit, price, stock, minStock };
  const retry = (title) => ({ icon: AlertIcon, title, text: 'Isian tetap ada.', actionLabel: 'Coba lagi', onAction: () => submit() });
  const maybeCreated = useRef(false);

  async function submit() {
    if (busy.current) return; // cegah tekan ganda
    const found = validateProduct(form, { creating });
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    busy.current = true;
    setSaving(true);
    toast.hide();
    try {
      if (creating) await create(); else await update();
    } catch (err) {
      const serverErrors = Object.fromEntries((err.details ?? []).filter((d) => FIELD_OF[d.field]).map((d) => [FIELD_OF[d.field], d.message]));
      if (Object.keys(serverErrors).length) setErrors(serverErrors);
      if (err.code === 'UNAUTHORIZED') return;
      toast.show(err.code === 'VALIDATION'
        ? { icon: AlertIcon, title: creating ? 'Produk belum tersimpan' : 'Perubahan belum tersimpan', text: errorText(err) }
        : retry(creating ? 'Produk belum tersimpan' : 'Perubahan belum tersimpan'));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function create() {
    const input = {
      name: name.trim(), category, unit, price: parseMoney(price), minStock: settings.minStock, isFavorite: favorite, aiLogId: logId ?? undefined,
    };
    let created;
    try {
      // Balasan sebelumnya mungkin hilang padahal produk sudah tersimpan: periksa dulu agar tidak dobel.
      if (maybeCreated.current) created = (await api.products.list()).find((p) => p.name.toLowerCase() === input.name.toLowerCase());
      created ??= await api.products.create(input);
    } catch (err) {
      if (outcomeUnknown(err)) maybeCreated.current = true;
      throw err;
    }
    const initial = String(stock).trim() === '' ? 0 : parseQty(stock);
    let note = favorite ? 'Sudah tampil di Kasir.' : 'Belum jadi favorit, cari lewat Semua di Kasir.';
    if (initial > 0) {
      try {
        await api.batches.create({ productId: created.id, quantity: initial, buyPrice: 0, expiredDate: null });
      } catch {
        note = 'Stok awal belum tercatat. Catat lewat Stok masuk.';
      }
    }
    setFlash({ title: `${created.name} tersimpan`, text: note, highlightId: created.id });
    navigate('/stok', { replace: true });
  }

  async function update() {
    const patch = { name: name.trim(), category, unit, price: parseMoney(price), minStock: parseQty(minStock || '0'), isFavorite: favorite };
    await api.products.update(product.id, patch);
    setFlash({ title: `${patch.name} diperbarui`, text: `Harga ${rupiah(patch.price)} /${unit}.` });
    navigate('/stok', { replace: true });
  }

  async function remove() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await api.products.remove(product.id);
      setFlash({ title: `${product.name} dihapus`, text: 'Riwayat penjualan tetap tersimpan.' });
      navigate('/stok', { replace: true });
    } catch (err) {
      setConfirmDelete(false);
      toast.show({ icon: AlertIcon, title: 'Produk belum dihapus', text: errorText(err), actionLabel: 'Coba lagi', onAction: () => setConfirmDelete(true) });
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const set = (setter, key) => (e) => { setter(e.target.value); setErrors((s) => ({ ...s, [key]: undefined })); };
  const aiUsed = ai.state === 'applied';

  return (
    <>
      <SubPage withBar>
        <SubHeader title={creating ? 'Tambah produk' : 'Edit produk'} back="/stok" />
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate className="grid gap-4 rounded-lg border border-hairline bg-surface p-4 md:grid-cols-2 md:p-5">
          <div className="md:col-span-2">
            <TextField label="Nama produk" value={name} onChange={set(setName, 'name')} error={errors.name} disabled={saving}
              placeholder="Contoh: Beras ramos" autoComplete="off" enterKeyHint="next" />
          </div>

          {creating && ai.state === 'loading' && (
            <ProgressNote
              className="md:col-span-2"
              title="Mencari saran kategori dan satuan"
              expected={6}
              stages={[
                { at: 0, text: 'Menghubungi model AI…' },
                { at: 3, text: 'AI belum menjawab. Boleh langsung diisi sendiri.' },
              ]}
            />
          )}
          {creating && ai.state === 'ready' && (
            <div role="status" className="space-y-2 rounded-lg bg-brand-soft p-3 text-[0.8125rem] md:col-span-2">
              <div>
                <p className="font-semibold">Saran: {ai.suggestion.category}, satuan {ai.suggestion.unit}</p>
                <p className="text-xs text-ink-2">Dari model AI. Bisa diubah kapan saja.</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={apply} className="min-h-10 rounded-md bg-ink px-4 text-[0.8125rem] font-semibold text-canvas">Terapkan</button>
                <button type="button" onClick={() => { touched.current = false; setAi({ state: 'dismissed' }); }} className="min-h-10 rounded-md bg-surface px-4 text-[0.8125rem] font-semibold">Abaikan</button>
              </div>
            </div>
          )}
          {creating && ai.state === 'failed' && (
            <Notice tone="warn">Saran otomatis tidak bisa dimuat. Pilih kategori dan satuan sendiri, produk tetap bisa disimpan.</Notice>
          )}

          <PickerField label="Kategori" value={category} placeholder="Pilih kategori" error={errors.category} disabled={saving}
            hint={aiUsed ? 'Dari saran AI, bisa diubah.' : undefined} onClick={() => setPicker('category')} />
          <PickerField label="Satuan" value={unit} placeholder="Pilih satuan" error={errors.unit} disabled={saving}
            hint={aiUsed ? 'Dari saran AI, bisa diubah.' : undefined} onClick={() => setPicker('unit')} />
          <TextField label="Harga jual" inputMode="numeric" disabled={saving} placeholder="Rp 0" suffix={unit ? `/${unit}` : undefined}
            value={price === '' ? '' : `Rp ${price}`} error={errors.price}
            hint={!creating ? 'Harga baru berlaku untuk transaksi berikutnya.' : undefined}
            onChange={(e) => { setPrice(moneyInput(e.target.value.replace(/^\s*rp\s?/i, ''))); setErrors((s) => ({ ...s, price: undefined })); }} />
          {creating ? (
            <TextField label="Stok awal (opsional)" inputMode="decimal" placeholder="0" value={stock} suffix={unit || undefined} disabled={saving}
              onChange={set(setStock, 'stock')} error={errors.stock} hint="Bisa diisi nanti lewat Stok masuk." />
          ) : (
            <TextField label="Batas stok menipis" inputMode="decimal" placeholder="0" value={minStock} suffix={unit || undefined} disabled={saving}
              onChange={set(setMinStock, 'minStock')} error={errors.minStock} hint="Diberi tanda saat stok di bawah angka ini." />
          )}
          <div className="md:col-span-2">
            <Toggle label={creating ? 'Jadikan favorit' : 'Favorit'} hint="Langsung tampil di Kasir" checked={favorite} onChange={setFavorite} disabled={saving} />
          </div>
          {!creating && (
            <div className="md:col-span-2">
              <Button variant="danger" block={false} onClick={() => setConfirmDelete(true)} disabled={saving}>Hapus dari katalog</Button>
            </div>
          )}
        </form>
      </SubPage>
      <BottomBar>
        <Button busy={saving} onClick={submit}>{creating ? 'Simpan produk' : 'Simpan perubahan'}</Button>
      </BottomBar>

      {picker === 'category' && <PickerSheet title="Kategori" options={options(CATEGORIES)} value={category} onClose={() => setPicker(null)} onPick={(v) => pickManual('category', v)} />}
      {picker === 'unit' && <PickerSheet title="Satuan" options={options(UNITS)} value={unit} onClose={() => setPicker(null)} onPick={(v) => pickManual('unit', v)} />}
      {confirmDelete && (
        <Sheet label="Hapus produk" onClose={() => setConfirmDelete(false)} locked={saving}>
          <h2 className="text-[1.0625rem] font-semibold">Hapus {product.name} dari katalog?</h2>
          <p className="mt-1 mb-3 text-[0.8125rem] text-ink-2">Riwayat penjualan tetap tersimpan. Produk tidak muncul lagi di Kasir.</p>
          <div className="space-y-2">
            <Button variant="danger" busy={saving} busyLabel="Menghapus..." onClick={remove}>Ya, hapus</Button>
            <Button variant="outline" disabled={saving} onClick={() => setConfirmDelete(false)}>Batal</Button>
          </div>
        </Sheet>
      )}
    </>
  );
}
