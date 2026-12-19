import Button from '../../../components/ui/Button.jsx';
import { cartTotal } from '../lib/cart.js';
import { rupiah } from '../lib/format.js';
import { CartLine } from './Cart.jsx';
import { PaymentError, PaymentFields } from './PaymentSheet.jsx';

const STEPS = ['Ketuk barang di daftar', 'Periksa jumlah dan total', 'Pilih metode bayar, lalu Simpan'];

export default function OrderPanel({ lines, locked, error, received, onReceived, method, onMethod, onQty, onClear, onSave }) {
  const isEmpty = lines.length === 0;
  const total = cartTotal(lines);
  const tooLow = method === 'cash' && (received ?? total) < total;

  return (
    <section aria-label="Pesanan" className="flex h-full flex-col rounded-lg border border-hairline bg-surface">
      <header className="flex items-center justify-between border-b border-hairline px-4 py-3">
        <h2 className="text-[1rem] font-bold">
          Pesanan
          {!isEmpty && <span className="ml-2 text-[0.8125rem] font-medium text-ink-3">{lines.length} barang</span>}
        </h2>
        {!isEmpty && (
          <button
            type="button"
            onClick={onClear}
            disabled={locked}
            className="min-h-9 rounded-md px-2.5 text-xs font-semibold text-danger hover:bg-danger-bg"
          >
            Kosongkan
          </button>
        )}
      </header>

      {isEmpty ? (
        <div className="flex flex-1 flex-col justify-center px-5 py-8">
          <p className="text-[0.9375rem] font-semibold">Belum ada barang</p>
          <ol className="mt-3 space-y-3 text-[0.875rem] text-ink-2">
            {STEPS.map((step, index) => (
              <li key={step} className="flex items-center gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sunken text-xs font-bold">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <>
          <ul className="flex-1 overflow-y-auto px-4">
            {lines.map((line) => (
              <CartLine key={line.productId} line={line} locked={locked} onQty={(qty) => onQty(line.productId, qty)} />
            ))}
          </ul>

          <footer className="space-y-3 border-t border-hairline p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-[0.875rem] font-semibold text-ink-2">Total</span>
              <span className="text-[1.875rem]/[2.125rem] font-bold tracking-[-0.03em] text-ink">{rupiah(total)}</span>
            </div>
            <PaymentError>{error}</PaymentError>
            <PaymentFields total={total} received={received} onReceived={onReceived} method={method} onMethod={onMethod} disabled={locked} />
            <Button className="min-h-14 text-[1rem]" busy={locked} busyLabel="Menyimpan transaksi…" disabled={tooLow} onClick={onSave}>
              Simpan transaksi
            </Button>
          </footer>
        </>
      )}
    </section>
  );
}
