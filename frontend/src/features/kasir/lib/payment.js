export const PAYMENT_METHODS = [
  { id: 'cash', label: 'Tunai' },
  { id: 'qris', label: 'QRIS' },
  { id: 'transfer', label: 'Transfer' },
];

export const paymentLabel = (id) => PAYMENT_METHODS.find((method) => method.id === id)?.label ?? 'Tunai';
