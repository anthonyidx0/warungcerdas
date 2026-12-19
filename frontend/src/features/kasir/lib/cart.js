// Keranjang = array baris { productId, name, unit, isWeighed, unitPrice, qty }.
export const roundQty = (q) => Math.round(q * 100) / 100;
export const subtotal = (line) => Math.round(line.unitPrice * line.qty);
export const cartTotal = (lines) => lines.reduce((sum, l) => sum + subtotal(l), 0);
export const stepFor = (item) => (item.isWeighed ? 0.5 : 1);

export function setQty(lines, productId, qty) {
  const next = roundQty(qty);
  if (!(next > 0)) return lines.filter((l) => l.productId !== productId);
  return lines.map((l) => (l.productId === productId ? { ...l, qty: next } : l));
}

export function addQty(lines, product, qty) {
  const line = lines.find((l) => l.productId === product.id);
  if (line) return setQty(lines, product.id, line.qty + qty);
  const { id, name, unit, isWeighed, price } = product;
  return [...lines, { productId: id, name, unit, isWeighed, unitPrice: price, qty: roundQty(qty) }];
}

export function findShortages(lines, products) {
  return lines.flatMap((l) => {
    // Data stok belum ada: jangan menebak, biarkan server yang memeriksa.
    const stock = products.find((p) => p.id === l.productId)?.stock;
    return l.qty > stock ? [{ ...l, stock, short: roundQty(l.qty - stock) }] : [];
  });
}

export function refreshPrices(lines, products) {
  return lines.map((l) => {
    const p = products.find((x) => x.id === l.productId);
    return p ? { ...l, unitPrice: p.price } : l;
  });
}
