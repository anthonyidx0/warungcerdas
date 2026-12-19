import { useEffect, useRef, useState } from 'react';
import { navigate } from '../../../app/router.jsx';
import Button from '../../../components/ui/Button.jsx';
import { CheckIcon } from '../../../components/ui/icons.jsx';
import Sheet from '../../../components/ui/Sheet.jsx';
import { dayTimeText } from '../../../lib/dates.js';
import { getPrefs } from '../../../lib/prefs.js';
import { qtyUnit, rupiah } from '../lib/format.js';
import { paymentLabel } from '../lib/payment.js';
import { receiptText } from '../lib/receiptText.js';

function Line({ label, value, strong }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-2">{label}</dt>
      <dd className={strong ? 'font-bold' : 'font-semibold'}>{value}</dd>
    </div>
  );
}

export default function ReceiptSheet({ receipt, onNew }) {
  const { transaction, received, change } = receipt;
  const isCash = transaction.paymentMethod === 'cash';
  const { storeName, receiptNote } = getPrefs();
  const newButton = useRef(null);
  const [copied, setCopied] = useState(false);

  // Fokus ke tombol utama supaya transaksi berikutnya bisa dimulai dengan satu ketukan atau Enter.
  useEffect(() => {
    newButton.current?.focus();
  }, []);

  const text = receiptText(receipt, { storeName, note: receiptNote });

  async function copyReceipt() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Sheet label="Transaksi selesai" onClose={onNew}>
      <div className="flex flex-col items-center text-center">
        <span className="grid size-16 animate-pop place-items-center rounded-full bg-brand text-on-brand ring-8 ring-brand-soft">
          <CheckIcon className="size-8" />
        </span>
        <h2 className="mt-3 text-[1.5rem] font-bold tracking-[-0.03em]">Transaksi selesai</h2>
        <p className="text-[0.8125rem] text-ink-3">Tersimpan dan stok sudah dikurangi</p>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-hairline bg-surface">
        <div className="bg-sunken px-4 py-3 text-center">
          <p className="text-[0.9375rem] font-bold">{storeName}</p>
          <p className="text-xs text-ink-3">
            {transaction.number} · {dayTimeText(transaction.createdAt)}
          </p>
        </div>

        <ul className="max-h-[28dvh] divide-y divide-hairline overflow-y-auto px-4">
          {transaction.items.map((item) => (
            <li key={item.productId} className="flex items-baseline justify-between gap-3 py-2.5 text-[0.875rem]">
              <span className="min-w-0">
                <span className="block font-semibold">{item.name}</span>
                <span className="block text-xs text-ink-3">
                  {qtyUnit(item.qty, item.unit)} × {rupiah(item.unitPrice)}
                </span>
              </span>
              <span className="shrink-0 font-semibold">{rupiah(item.subtotal)}</span>
            </li>
          ))}
        </ul>

        <dl className="space-y-1.5 border-t-2 border-dashed border-line px-4 py-3 text-[0.875rem]">
          <Line label={`Total (${transaction.items.length} barang)`} value={rupiah(transaction.total)} strong />
          <Line label="Dibayar dengan" value={paymentLabel(transaction.paymentMethod)} />
          {isCash && <Line label="Uang diterima" value={rupiah(received)} />}
        </dl>

        {isCash ? (
          <div className="flex items-baseline justify-between bg-brand-soft px-4 py-3">
            <span className="text-[0.9375rem] font-bold">Kembalian</span>
            <span className="text-[1.625rem] font-bold tracking-[-0.02em]">{rupiah(change)}</span>
          </div>
        ) : (
          <div className="bg-brand-soft px-4 py-3 text-center text-[0.875rem] font-semibold">
            Lunas lewat {paymentLabel(transaction.paymentMethod)}
          </div>
        )}

        {receiptNote && <p className="px-4 py-2.5 text-center text-xs text-ink-3">{receiptNote}</p>}
      </div>

      {transaction.hasCorrection && (
        <p className="mt-3 rounded-lg bg-warn-bg p-3 text-xs text-warn">
          Stok tercatat kurang, jadi selisihnya dicatat sebagai koreksi. Cek stok barang itu bila perlu.
        </p>
      )}

      <div className="mt-4 space-y-2">
        <Button ref={newButton} className="min-h-14 text-[1.0625rem]" onClick={onNew}>
          Transaksi baru
        </Button>
        <div className="grid grid-cols-3 gap-2">
          <Button variant="outline" className="px-2 text-[0.8125rem]" onClick={copyReceipt}>
            {copied ? 'Tersalin' : 'Salin struk'}
          </Button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center justify-center rounded-lg border border-line bg-surface px-2 text-[0.8125rem] font-semibold text-ink hover:border-ink-3"
          >
            Kirim WhatsApp
          </a>
          <Button variant="outline" className="px-2 text-[0.8125rem]" onClick={() => navigate(`/rekap/transaksi/${transaction.id}`)}>
            Lihat riwayat
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
