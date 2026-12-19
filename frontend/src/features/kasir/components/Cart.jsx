import Button from '../../../components/ui/Button.jsx';
import { TrashIcon } from '../../../components/ui/icons.jsx';
import Sheet from '../../../components/ui/Sheet.jsx';
import { cartTotal, subtotal } from '../lib/cart.js';
import { num, qtyText, rupiah } from '../lib/format.js';
import Stepper from './Stepper.jsx';

export function CartLine({ line, locked, onQty }) {
  return (
    <li className="border-b border-hairline py-3 last:border-0">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[0.875rem] font-semibold">{line.name}</p>
          <p className="text-xs text-ink-3">
            {qtyText(line.qty, line)} × {rupiah(line.unitPrice)}
          </p>
        </div>
        {!locked && (
          <button
            type="button"
            aria-label={`Hapus ${line.name}`}
            title="Hapus dari pesanan"
            onClick={() => onQty(0)}
            className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-danger-bg hover:text-danger"
          >
            <TrashIcon className="size-[1.125rem]" />
          </button>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        {locked ? <span /> : <Stepper item={line} onChange={onQty} />}
        <p className="text-[0.9375rem] font-bold">{rupiah(subtotal(line))}</p>
      </div>
    </li>
  );
}

export function CartTotal({ lines }) {
  return (
    <div className="flex items-baseline justify-between py-3">
      <span className="text-[0.8125rem] font-medium text-ink-2">Total</span>
      <span className="text-[1.75rem] font-bold tracking-[-0.03em] text-ink">{rupiah(cartTotal(lines))}</span>
    </div>
  );
}

export function CartBar({ lines, locked, onPay }) {
  return (
    <button
      type="button"
      onClick={onPay}
      disabled={locked}
      className="flex min-h-14 w-full animate-rise items-center justify-between gap-3 rounded-lg bg-brand px-4 text-on-brand shadow-float transition-transform active:scale-[0.98] active:bg-brand-press"
    >
      <span className="flex items-center gap-2.5">
        <span className="grid size-7 place-items-center rounded-full bg-ink text-[0.8125rem] font-bold text-canvas">{lines.length}</span>
        <span className="text-[1rem] font-bold">Bayar</span>
      </span>
      <span className="text-[1.25rem] font-bold tracking-[-0.02em]">{rupiah(cartTotal(lines))}</span>
    </button>
  );
}

export function StockWarningSheet({ lines, shortages, saving, onQty, onContinue, onSave, onBack }) {
  const title = shortages.length === 1 ? shortages[0].name : `${shortages.length} barang`;
  const shortIds = new Set(shortages.map((item) => item.productId));
  const shownLines = shortages.length ? lines.filter((line) => shortIds.has(line.productId)) : lines;

  return (
    <Sheet label="Stok kurang" onClose={onBack} locked={saving}>
      <h2 className="text-xl font-bold">{shortages.length ? `Stok ${title} kurang` : 'Stok sudah cukup'}</h2>

      {shortages.map((item) => (
        <p key={item.productId} className="mt-2 text-[0.8125rem] text-ink-2">
          {shortages.length > 1 && `${item.name}: `}
          Tercatat {num(item.stock)} {item.unit}, di keranjang {num(item.qty)} {item.unit}. Kalau barangnya memang ada,
          lanjutkan. Selisih {num(item.short)} {item.unit} dicatat sebagai koreksi.
        </p>
      ))}

      <ul className="mt-1">
        {shownLines.map((line) => (
          <CartLine key={line.productId} line={line} locked={saving} onQty={(qty) => onQty(line.productId, qty)} />
        ))}
      </ul>
      <CartTotal lines={lines} />

      <div className="space-y-2">
        <Button busy={saving} onClick={shortages.length ? onContinue : onSave}>
          {shortages.length ? 'Lanjutkan, catat koreksi' : 'Simpan transaksi'}
        </Button>
        <Button variant="outline" disabled={saving} onClick={onBack}>
          Batal, ubah jumlah
        </Button>
      </div>
    </Sheet>
  );
}

export function EmptyCartSheet({ onClose }) {
  return (
    <Sheet label="Keranjang kosong" onClose={onClose}>
      <h2 className="text-xl font-bold">Keranjang masih kosong</h2>
      <p className="mt-2 mb-4 text-[0.8125rem] text-ink-2">Ketuk barang di daftar untuk menambahkannya, lalu tekan Bayar.</p>
      <Button variant="dark" onClick={onClose}>
        Pilih barang
      </Button>
    </Sheet>
  );
}

