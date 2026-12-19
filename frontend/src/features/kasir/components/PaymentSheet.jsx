import { useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import { AlertIcon } from '../../../components/ui/icons.jsx';
import Sheet from '../../../components/ui/Sheet.jsx';
import { moneyInput, parseMoney } from '../../../lib/parse.js';
import { cartTotal } from '../lib/cart.js';
import { rupiah } from '../lib/format.js';
import { PAYMENT_METHODS } from '../lib/payment.js';
import { CartLine } from './Cart.jsx';

const NOTE_VALUES = [5000, 10000, 20000, 50000, 100000];
const MAX_SUGGESTIONS = 3;

export function suggestCash(total) {
  const options = new Set();

  const nextFive = Math.ceil(total / 5000) * 5000;
  if (nextFive > total) options.add(nextFive);

  for (const note of NOTE_VALUES) {
    if (note > total) options.add(note);
    // Kelipatan pecahan (mis. 2 lembar 50.000) untuk belanja besar.
    const multiple = Math.ceil(total / note) * note;
    if (multiple > total && total > note) options.add(multiple);
  }

  return [...options].sort((a, b) => a - b).slice(0, MAX_SUGGESTIONS);
}

export function PaymentFields({ total, received, onReceived, method = 'cash', onMethod, disabled }) {
  const [custom, setCustom] = useState('');

  const paid = received ?? total;
  const change = paid - total;
  const tooLow = change < 0;

  function chooseAmount(amount) {
    setCustom('');
    onReceived(amount);
  }

  function typeAmount(text) {
    const formatted = moneyInput(text.replace(/^\s*rp\s?/i, ''));
    setCustom(formatted);
    const amount = parseMoney(formatted);
    onReceived(Number.isFinite(amount) ? amount : null);
  }

  const option = (selected) =>
    `min-h-11 rounded-lg border px-3 text-[0.875rem] font-semibold transition-colors ${
      selected ? 'border-brand bg-brand-soft ring-1 ring-brand' : 'border-line bg-surface hover:border-ink-3'
    }`;

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-[0.8125rem] font-semibold">Metode pembayaran</p>
        <div data-no-feedback role="radiogroup" aria-label="Metode pembayaran" className="grid grid-cols-3 gap-2">
          {PAYMENT_METHODS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={method === item.id}
              disabled={disabled}
              onClick={() => onMethod?.(item.id)}
              className={option(method === item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {method === 'cash' ? (
        <>
          <p className="text-[0.8125rem] font-semibold">Uang diterima</p>
          <div data-no-feedback className="grid grid-cols-2 gap-2">
            <button type="button" disabled={disabled} onClick={() => chooseAmount(null)} className={option(received === null && custom === '')}>
              Uang pas
            </button>
            {suggestCash(total).map((amount) => (
              <button
                key={amount}
                type="button"
                disabled={disabled}
                onClick={() => chooseAmount(amount)}
                className={option(received === amount && custom === '')}
              >
                {rupiah(amount)}
              </button>
            ))}
          </div>

          <input
            inputMode="numeric"
            aria-label="Jumlah uang lain"
            disabled={disabled}
            value={custom === '' ? '' : `Rp ${custom}`}
            onChange={(event) => typeAmount(event.target.value)}
            placeholder="Atau ketik jumlah lain"
            className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-[0.9375rem] outline-none focus:border-brand focus:ring-1 focus:ring-brand"
          />

          <div className={`flex items-baseline justify-between rounded-lg px-3 py-2.5 ${tooLow ? 'bg-brand-soft' : 'bg-sunken'}`}>
            <span className="text-[0.8125rem] font-semibold text-ink-2">{tooLow ? 'Uang kurang' : 'Kembalian'}</span>
            <span className="text-[1.375rem] font-bold tracking-[-0.02em] text-ink">
              {rupiah(Math.abs(change))}
            </span>
          </div>
        </>
      ) : (
        <p className="rounded-lg bg-sunken px-3 py-2.5 text-[0.8125rem] text-ink-2">
          {method === 'qris'
            ? 'Minta pembeli memindai kode QRIS toko. Setelah uangnya masuk, tekan Simpan transaksi.'
            : 'Pastikan transferan sudah masuk ke rekening toko, lalu tekan Simpan transaksi.'}
        </p>
      )}
    </div>
  );
}

export function PaymentError({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex animate-shake gap-2 rounded-lg bg-danger-bg p-3 text-[0.8125rem] text-danger">
      <AlertIcon className="size-5 shrink-0" />
      {children}
    </p>
  );
}

export default function PaymentSheet({ lines, error, saving, received, onReceived, method, onMethod, onQty, onConfirm, onClose }) {
  const total = cartTotal(lines);
  const tooLow = method === 'cash' && (received ?? total) < total;

  return (
    <Sheet label="Pembayaran" onClose={onClose} locked={saving}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Pesanan</h2>
        <span className="text-[0.8125rem] text-ink-3">{lines.length} barang</span>
      </div>

      <ul className="mt-1 mb-3 max-h-[34dvh] overflow-y-auto">
        {lines.map((line) => (
          <CartLine key={line.productId} line={line} locked={saving} onQty={(qty) => onQty(line.productId, qty)} />
        ))}
      </ul>

      <div className="mb-4 flex items-baseline justify-between border-t border-hairline pt-3">
        <span className="text-[0.875rem] font-semibold text-ink-2">Total</span>
        <span className="text-[1.75rem] font-bold tracking-[-0.02em] text-ink">{rupiah(total)}</span>
      </div>

      <div className="space-y-3">
        <PaymentError>{error}</PaymentError>
        <PaymentFields total={total} received={received} onReceived={onReceived} method={method} onMethod={onMethod} disabled={saving} />
        <Button className="min-h-14 text-[1rem]" busy={saving} busyLabel="Menyimpan transaksi…" disabled={tooLow} onClick={onConfirm}>
          Simpan transaksi
        </Button>
      </div>
    </Sheet>
  );
}
