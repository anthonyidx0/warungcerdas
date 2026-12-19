import { CategoryChips, Message } from '../../../components/ui/Bits.jsx';
import { SearchIcon } from '../../../components/ui/icons.jsx';
import { num, qtyText, rupiah } from '../lib/format.js';

export function SearchBar({ value, onChange }) {
  return (
    <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line bg-surface px-3.5 transition-colors focus-within:border-brand focus-within:ring-1 focus-within:ring-brand">
      <SearchIcon className="size-5 text-ink-3" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        type="search"
        enterKeyHint="search"
        aria-label="Cari barang atau ketik cepat"
        placeholder="Cari barang, atau ketik “telur 2 kg, kopi 3”"
        className="w-full bg-transparent text-[1rem] outline-none placeholder:text-ink-3 focus-visible:outline-none"
      />
    </label>
  );
}

export { CategoryChips };

// Keterangan di kartu barang. Stok tercatat habis tetap bisa dijual (disimpan sebagai koreksi), jadi dikatakan apa adanya.
function Status({ product }) {
  const tag = 'mt-2 self-start rounded px-1.5 py-0.5 text-[0.75rem]/[1rem] font-medium';
  const stock = `${num(product.stock)} ${product.unit}`;
  if (product.stock <= 0) return <span className={`${tag} bg-danger-bg text-danger`}>{product.stock < 0 ? `Stok tercatat ${stock}, perlu dicek` : 'Stok habis'}</span>;
  if (product.isExpired) return <span className={`${tag} bg-danger-bg text-danger`}>Kedaluwarsa</span>;
  if (product.nearExpiry) return <span className={`${tag} bg-warn-bg text-warn`}>Hampir kedaluwarsa</span>;
  if (product.stock <= product.lowStockThreshold) return <span className={`${tag} bg-warn-bg text-warn`}>Sisa {stock} · menipis</span>;
  return <span className="mt-2 text-[0.75rem]/[1rem] text-ink-3">{stock}{product.isWeighed && ' · timbang'}</span>;
}

const grid = 'grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-4';

export function ProductGrid({ products, lines, onPick, disabled }) {
  return (
    <ul aria-label="Daftar barang" data-no-feedback className={grid}>
      {products.map((product) => {
        const line = lines.find((item) => item.productId === product.id);
        return (
          <li key={product.id} className="flex">
            <button
              type="button"
              onClick={() => onPick(product)}
              disabled={disabled}
              className={`flex min-h-26 w-full flex-col rounded-xl border bg-surface p-3 text-left transition-transform active:scale-[0.97] ${
                line ? 'border-ink ring-1 ring-ink' : 'border-hairline'
              }`}
            >
              <span className="flex items-start justify-between gap-1">
                <span className="text-[0.8125rem] font-semibold">{product.name}</span>
                {line && <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[0.75rem] font-semibold text-on-brand">{qtyText(line.qty, product)}</span>}
              </span>
              <span className="mt-auto pt-3 text-[0.9375rem] font-semibold">
                {rupiah(product.price)} <span className="text-[0.75rem] font-medium text-ink-3">/{product.unit}</span>
              </span>
              <Status product={product} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function CatalogSkeleton() {
  return (
    <div className={grid} role="status" aria-label="Memuat barang">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="min-h-26 animate-pulse rounded-xl bg-sunken" />
      ))}
    </div>
  );
}

export const CatalogMessage = Message;
