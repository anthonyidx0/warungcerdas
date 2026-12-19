import { roundQty, stepFor } from '../lib/cart.js';
import { qtyText } from '../lib/format.js';

export default function Stepper({ item, onChange }) {
  const step = stepFor(item);
  const button = 'grid size-10 place-items-center text-xl font-bold hover:bg-hairline rounded-lg';
  return (
    <div data-no-feedback className="flex items-center rounded-lg bg-sunken">
      <button type="button" className={button} aria-label={`Kurangi ${item.name}`} onClick={() => onChange(Math.max(0, roundQty(item.qty - step)))}>−</button>
      <output className="min-w-12 text-center text-[0.875rem] font-bold">{qtyText(item.qty, item)}</output>
      <button type="button" className={button} aria-label={`Tambah ${item.name}`} onClick={() => onChange(roundQty(item.qty + step))}>+</button>
    </div>
  );
}
