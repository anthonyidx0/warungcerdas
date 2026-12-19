import { useRef, useState } from 'react';
import { api } from '../../../services/index.js';
import { findShortages, refreshPrices } from '../lib/cart.js';
import { createCheckout } from '../lib/checkout.js';
import { rupiah } from '../lib/format.js';

const MIN_SAVING_MS = 700;

// Pesan untuk pemilik warung saat penyimpanan gagal. Keranjang selalu tetap ada.
const FAILURE_MESSAGES = {
  NETWORK: 'Gagal menyimpan. Keranjang masih ada. Periksa sinyal, lalu coba lagi.',
  TIMEOUT: 'Server sedang bangun atau sibuk. Keranjang masih ada. Tunggu sebentar, lalu coba lagi.',
  NOT_FOUND: 'Ada barang di keranjang yang sudah tidak ada di katalog. Hapus barang itu, lalu simpan lagi.',
  SERVER: 'Gagal menyimpan. Keranjang masih ada. Coba lagi beberapa saat.',
  UNAUTHORIZED: 'Sesi masuk habis. Masuk lagi, keranjang tetap tersimpan.',
  VALIDATION: 'Ada barang yang tidak bisa disimpan. Periksa jumlahnya, lalu coba lagi.',
  PRICE_CHANGED: 'Harga sudah berubah dan keranjang diperbarui. Periksa total, lalu simpan lagi.',
};

/**
 * Alur pembayaran di Kasir.
 *
 * Panel yang sedang terbuka (`sheet`):
 *   null    tidak ada panel
 *   'pay'   lembar Pesanan + uang diterima (HP). Di layar lebar panel Pesanan selalu terlihat, jadi tidak dipakai.
 *   'stock' peringatan stok kurang
 *   'empty' keranjang masih kosong
 *   'done'  transaksi selesai (struk)
 *
 * `cashReceived` = uang dari pembeli. null berarti uang pas.
 */
export function useCheckout({ cart, products, reload }) {
  const checkout = useRef(null);
  checkout.current ??= createCheckout(api.transactions);

  const [sheet, setSheet] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [cashReceived, setCashReceived] = useState(null);
  const [method, setMethod] = useState('cash');
  const running = useRef(false);

  /** Tombol "Bayar": buka panel pembayaran, atau beri tahu bila keranjang kosong. */
  function startPayment() {
    setError(null);
    setSheet(cart.get().lines.length ? 'pay' : 'empty');
  }

  async function save({ allowStockCorrection = false } = {}) {
    if (running.current) return;

    const { lines } = cart.get();
    if (!lines.length) {
      setSheet('empty');
      return;
    }
    if (!allowStockCorrection && findShortages(lines, products).length) {
      setSheet('stock');
      return;
    }

    running.current = true;
    cart.lock(true);
    setSaving(true);
    setError(null);

    try {
      // Jeda singkat supaya animasi "Menyimpan" terlihat jelas, bahkan saat server menjawab sangat cepat.
      const [transaction] = await Promise.all([
        checkout.current.submit(cart.get(), allowStockCorrection, cart.setKey, method),
        new Promise((resolve) => setTimeout(resolve, MIN_SAVING_MS)),
      ]);
      if (!transaction) return;

      const received = method === 'cash' ? (cashReceived ?? transaction.total) : transaction.total;
      setReceipt({ transaction, received, change: Math.max(0, received - transaction.total) });
      setCashReceived(null);
      setMethod('cash');
      cart.clear();
      setSheet('done');
      reload();
    } catch (failure) {
      await handleFailure(failure);
    } finally {
      running.current = false;
      cart.lock(false);
      setSaving(false);
    }
  }

  async function handleFailure(failure) {
    // Stok di server ternyata kurang: muat ulang stok, lalu tanyakan pemilik.
    if (failure.code === 'INSUFFICIENT_STOCK') {
      if (await reload()) {
        setSheet('stock');
      } else {
        setError('Stok di server kurang, tetapi data terbaru belum bisa dimuat. Periksa sinyal, lalu coba lagi.');
        setSheet('pay');
      }
      return;
    }

    if (failure.code === 'NOT_FOUND') reload();

    if (failure.code === 'PRICE_CHANGED') {
      const fresh = await reload();
      cart.lock(false);
      if (fresh) cart.update((lines) => refreshPrices(lines, fresh));
    }

    if (failure.code === 'ALREADY_SAVED') {
      cart.setKey(null);
      setError(
        `Transaksi sebelumnya ternyata sudah tersimpan (${rupiah(failure.transaction.total)}). ` +
          'Hapus barang yang sudah dibayar sebelum menyimpan lagi.',
      );
      reload();
    } else {
      setError(FAILURE_MESSAGES[failure.code] ?? FAILURE_MESSAGES.SERVER);
    }
    setSheet('pay');
  }

  return {
    sheet,
    setSheet,
    saving,
    error,
    setError,
    receipt,
    cashReceived,
    setCashReceived,
    method,
    setMethod,
    startPayment,
    save,
  };
}
