import { useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import Sheet from '../../../components/ui/Sheet.jsx';
import { num, rupiah } from '../lib/format.js';

const PRESETS = ['0,25', '0,5', '1', '2'];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];
const VALID = /^\d{0,4}(,\d{0,2})?$/;

export default function WeightSheet({ product, initialQty, onSubmit, onClose }) {
  const [text, setText] = useState(initialQty ? String(initialQty).replace('.', ',') : '');
  const [untouched, setUntouched] = useState(Boolean(initialQty));
  const qty = Number(text.replace(',', '.')) || 0;
  const invalid = text !== '' && qty <= 0;

  function press(key) {
    setUntouched(false);
    if (key === '⌫') return setText((t) => t.slice(0, -1));
    setText((t) => {
      const next = (untouched ? '' : t) + key;
      return VALID.test(next) ? (next === ',' ? '0,' : next) : t;
    });
  }

  let help = `Pilih berat cepat atau ketik. Stok tercatat ${num(product.stock)} ${product.unit}.`;
  if (invalid) help = 'Berat harus lebih dari 0. Ketik berat, misalnya 0,5.';
  else if (qty > 0) {
    const grams = product.unit === 'kg' ? `${num(qty)} kg sama dengan ${num(qty * 1000)} gram. ` : '';
    help = `${grams}Stok tercatat ${num(product.stock)} ${product.unit}.`;
  }

  return (
    <Sheet label={`Berat ${product.name}`} onClose={onClose}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-bold">{product.name}</h2>
        <span className="text-xs text-ink-3">{rupiah(product.price)} /{product.unit}</span>
      </div>
      <output className={`mt-3 flex items-baseline justify-between rounded-lg border-2 p-4 ${invalid ? 'border-danger-line' : 'border-brand'}`}>
        <span className="text-[2rem] font-bold tracking-[-0.03em]">{text || '0'} {product.unit}</span>
        <span className="text-[1.0625rem] font-bold text-ink">{rupiah(qty * product.price)}</span>
      </output>
      <p className={`mt-2 text-xs ${invalid ? 'text-danger' : 'text-ink-2'}`}>{help}</p>
      <div data-no-feedback className="mt-3 grid grid-cols-4 gap-2">
        {PRESETS.map((p) => (
          <button key={p} type="button" onClick={() => { setText(p); setUntouched(true); }}
            className={`min-h-11 rounded-lg text-[0.8125rem] font-bold ${text === p ? 'bg-ink text-canvas' : 'bg-sunken'}`}>{p} {product.unit}</button>
        ))}
      </div>
      <div data-no-feedback className="mt-2 mb-3 grid grid-cols-3 gap-2">
        {KEYS.map((k) => (
          <button key={k} type="button" onClick={() => press(k)} aria-label={k === '⌫' ? 'Hapus angka' : k}
            className="min-h-12 rounded-lg bg-canvas text-[1.1875rem] font-bold active:bg-sunken">{k}</button>
        ))}
      </div>
      <Button disabled={qty <= 0} onClick={() => onSubmit(qty)}>Masukkan keranjang</Button>
    </Sheet>
  );
}
