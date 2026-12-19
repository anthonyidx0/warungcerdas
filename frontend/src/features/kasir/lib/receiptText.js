import { dayTimeText } from '../../../lib/dates.js';
import { qtyUnit, rupiah } from './format.js';
import { paymentLabel } from './payment.js';

export function receiptText({ transaction, received, change }, { storeName, note }) {
  const lines = [storeName, `${transaction.number} · ${dayTimeText(transaction.createdAt)}`, ''];

  for (const item of transaction.items) {
    lines.push(item.name);
    lines.push(`  ${qtyUnit(item.qty, item.unit)} x ${rupiah(item.unitPrice)} = ${rupiah(item.subtotal)}`);
  }

  lines.push('', `Total: ${rupiah(transaction.total)}`, `Bayar: ${paymentLabel(transaction.paymentMethod)}`);
  if (transaction.paymentMethod === 'cash') {
    lines.push(`Uang diterima: ${rupiah(received)}`, `Kembalian: ${rupiah(change)}`);
  }
  if (note) lines.push('', note);
  return lines.join('\n');
}
