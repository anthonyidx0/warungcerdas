// Satu pengiriman pada satu waktu, dengan kunci idempotensi yang bertahan sampai ada kepastian.
export function newKey() {
  // randomUUID hanya ada di HTTPS/localhost; getRandomValues juga jalan di HTTP lewat jaringan lokal.
  return globalThis.crypto.randomUUID?.()
    ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createCheckout(transactions) {
  let busy = false;
  return {
    async submit(cart, allowStockCorrection, rememberKey, paymentMethod = 'cash') {
      if (busy || cart.lines.length === 0) return null;
      busy = true;
      try {
        const key = cart.key ?? newKey();
        rememberKey(key);
        const items = cart.lines.map(({ productId, qty, unitPrice }) => ({ productId, qty, unitPrice }));
        return await transactions.create({ items, allowStockCorrection, paymentMethod }, key);
      } finally {
        busy = false;
      }
    },
  };
}
