// Tiruan backend dengan bentuk yang sama seperti service API.
// Skenario (?mock=...): fail, timeout, offline, loadfail, empty, aifail, scanfail, scanempty.
import { dayOf, todayIso } from '../../lib/dates.js';
import { ApiError } from '../errors.js';
import { mockProducts } from './products.js';
import { createStore } from './store.js';

const round = (n) => Math.round(n * 100) / 100;

export function createMockApi({ scenario = null, delay = 500, seed = mockProducts } = {}) {
  const store = createStore({ seed, empty: scenario === 'empty' });
  const saved = new Map(); // idempotencyKey -> { fingerprint, transaction }
  let failedOnce = false;

  const wait = () => new Promise((resolve) => setTimeout(resolve, delay));
  const once = (name) => {
    if (scenario !== name || failedOnce) return false;
    failedOnce = true;
    return true;
  };
  // Baca: skenario loadfail gagal satu kali. Tulis: offline selalu gagal, fail gagal satu kali.
  // loadfail: daftar produk dan ringkasan rekap gagal dimuat dua kali pertama (mode pengembangan memanggilnya
  // dua kali), lalu normal.
  const loadFailuresLeft = { products: 2, summary: 2 };
  const read = async (fn, { failKey } = {}) => {
    await wait();
    if (scenario === 'loadfail' && failKey && loadFailuresLeft[failKey] > 0) {
      loadFailuresLeft[failKey] -= 1;
      throw new ApiError('NETWORK');
    }
    return structuredClone(fn());
  };
  const write = async (fn) => {
    await wait();
    if (scenario === 'offline') throw new ApiError('NETWORK');
    if (once('fail')) throw new ApiError('SERVER');
    return structuredClone(fn());
  };
  const inRange = (createdAt, from, to) => {
    const day = dayOf(createdAt);
    return (!from || day >= from) && (!to || day <= to);
  };
  const summaryToday = () => {
    const today = todayIso();
    const list = store.transactions.filter((t) => dayOf(t.createdAt) === today);
    return { count: list.length, total: list.reduce((s, t) => s + t.total, 0) };
  };

  return {
    auth: {
      async wake() {},
      async login(username, password) {
        await wait();
        if (!username || password !== 'password123') throw new ApiError('UNAUTHORIZED');
        return { token: 'mock-token', user: { id: 1, name: 'Pak Dede', username } };
      },
      async me() { return { id: 1, name: 'Pak Dede', username: 'pakdede' }; },
    },

    products: {
      list: () => read(() => store.listProducts(), { failKey: 'products' }),
      get: (id) => read(() => store.getProduct(id)),
      create: (input) => write(() => store.createProduct(input)),
      update: (id, patch) => write(() => store.updateProduct(id, patch)),
      remove: (id) => write(() => store.removeProduct(id)),
      async suggestMeta(name) {
        await wait();
        return store.suggestMeta(name, { fail: scenario === 'aifail' });
      },
    },

    batches: {
      list: (query) => read(() => store.listBatches(query)),
      create: (input) => write(() => store.createBatch(input)),
      dispose: (id, input) => write(() => store.dispose(id, input)),
      setExpiry: (id, date) => write(() => store.setExpiry(id, date)),
    },

    stock: {
      adjust: (input) => write(() => store.adjust(input)),
    },

    recap: {
      summary: ({ dateFrom, dateTo, expDays = 30 } = {}) => read(() => {
        const list = store.transactions.filter((t) => inRange(t.createdAt, dateFrom, dateTo));
        const totals = new Map();
        for (const t of list) {
          for (const i of t.items) {
            const row = totals.get(i.productId) ?? { productId: i.productId, name: i.name, unit: i.unit, qty: 0, revenue: 0 };
            row.qty = round(row.qty + i.qty);
            row.revenue += i.subtotal;
            totals.set(i.productId, row);
          }
        }
        const rows = store.listBatches({ expDays });
        return {
          revenue: list.reduce((s, t) => s + t.total, 0),
          transactions: list.length,
          itemsSold: round([...totals.values()].reduce((s, r) => s + r.qty, 0)),
          alerts: {
            lowStock: store.rawProducts.filter((p) => p.stock <= p.lowStockThreshold).length,
            nearExp: rows.filter((b) => b.expStatus === 'near_exp').length,
            expired: rows.filter((b) => b.expStatus === 'expired').length,
          },
          top: [...totals.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
        };
      }, { failKey: 'summary' }),
      mutations: ({ productId, type, dateFrom, dateTo } = {}) => read(() => store.mutations.filter((m) =>
        (!productId || String(m.productId) === String(productId)) && (!type || m.type === type) && inRange(m.createdAt, dateFrom, dateTo))
        .map((m) => ({ ...m, productName: store.byId(m.productId)?.name ?? '', unit: store.byId(m.productId)?.unit ?? '' }))),
      exportData: (dataset) => read(() => {
        if (dataset === 'transactions') {
          return store.transactions.flatMap((t) => t.items.map((i) => ({
            transactionId: t.id, invoice: t.number, createdAt: t.createdAt, productId: i.productId, productName: i.name, unit: i.unit,
            qty: i.qty, unitPrice: i.unitPrice, subtotal: i.subtotal,
          })));
        }
        if (dataset === 'batches') {
          return store.batches.map((b) => ({
            batchId: b.id, productId: b.productId, productName: store.byId(b.productId)?.name ?? '', unit: store.byId(b.productId)?.unit ?? '',
            quantityIn: b.quantityIn, remaining: b.remaining, buyPrice: b.buyPrice, expiredDate: b.expiredDate, status: b.status, createdAt: b.createdAt,
          }));
        }
        throw new ApiError('VALIDATION');
      }),
    },

    scan: {
      async connect() {
        await wait();
        return scenario !== 'scanfail';
      },
      async detect() {
        await wait();
        if (scenario === 'scanfail') throw new ApiError('TIMEOUT');
        if (scenario === 'scanempty') return { total: 0, items: [], image: null, sources: { detektor: 'ok', model_tim: 'ok' }, notice: 'Barang di foto belum dikenali kedua pengenal.' };
        return {
          total: 4,
          items: [
            { sku: 'aqua', name: 'Air Mineral 600ml', amount: 3, level: 'yakin', note: null, source: 'detektor+model_tim' },
            { sku: 'indomie_goreng', name: 'Indomie Goreng', amount: 1, level: 'periksa', note: 'Hanya satu model yang yakin. Cek kemasannya.', source: 'detektor' },
            { sku: 'oreo_original', name: 'Oreo Original', amount: 1, level: 'periksa', note: 'Jumlah belum dihitung, isi sendiri.', source: 'model_tim', counted: false },
            { sku: 'sari_roti_tawar', name: 'Sari Roti Tawar', amount: 1, level: 'periksa', note: 'Dikenali model tim dari foto utuh. Jumlah belum dihitung, isi sendiri.', source: 'model_tim', counted: false },
            { sku: 'teh_pucuk', name: 'Teh Pucuk Harum 350ml', amount: 2, level: 'tidak_yakin', note: 'Hanya detektor yang mengenali barang ini. Cek kemasannya.', source: 'detektor' },
          ],
          image: null,
          sources: { detektor: 'ok', model_tim: 'ok' },
          notice: null,
        };
      },
      async feedback(file, payload) {
        await wait();
        (globalThis.__scanFeedback ??= []).push(payload); // dibaca uji e2e
        return true;
      },
    },

    transactions: {
      async summaryToday() {
        await wait();
        return summaryToday();
      },
      list: ({ dateFrom, dateTo } = {}) => read(() => store.transactions
        .filter((t) => inRange(t.createdAt, dateFrom, dateTo))
        .map((t) => ({ id: t.id, number: t.number, total: t.total, itemCount: t.items.length, itemNames: t.items.map((i) => i.name), paymentMethod: t.paymentMethod ?? 'cash', hasCorrection: t.hasCorrection, createdAt: t.createdAt }))),
      get: (id) => read(() => {
        const t = store.transactions.find((x) => x.id === id);
        if (!t) throw new ApiError('NOT_FOUND');
        return t;
      }),
      async create({ items, allowStockCorrection, paymentMethod = 'cash' }, key) {
        await wait();
        if (scenario === 'offline') throw new ApiError('NETWORK');
        if (once('fail')) throw new ApiError('SERVER');

        const fingerprint = JSON.stringify(items);
        const previous = saved.get(key);
        if (previous) {
          if (previous.fingerprint === fingerprint) return previous.transaction;
          throw new ApiError('ALREADY_SAVED', { transaction: previous.transaction });
        }

        if (!items.length) throw new ApiError('VALIDATION');
        const rows = items.map((i) => {
          const product = store.byId(i.productId);
          if (!product || !(i.qty > 0)) throw new ApiError('VALIDATION');
          if (product.price !== i.unitPrice) throw new ApiError('PRICE_CHANGED');
          return { ...i, product };
        });
        const corrections = rows
          .filter((r) => r.qty > r.product.stock)
          .map((r) => ({ productId: r.productId, name: r.product.name, unit: r.product.unit, qty: round(r.qty - r.product.stock) }));
        if (corrections.length && !allowStockCorrection) throw new ApiError('INSUFFICIENT_STOCK', { details: corrections });

        const number = `SIM-${String(store.nextSequence()).padStart(4, '0')}`;
        const createdAt = new Date().toISOString();
        // Sama seperti backend: kekurangan dicatat sebagai koreksi (+selisih), lalu penjualan. Stok tidak pernah minus.
        rows.forEach((r) => {
          const shortage = corrections.find((c) => c.productId === r.productId);
          if (shortage) {
            r.product.stock = round(r.product.stock + shortage.qty);
            store.pushMutation({ productId: r.productId, type: 'CORRECTION', change: shortage.qty, stockAfter: r.product.stock, note: number });
          }
          r.product.stock = round(r.product.stock - r.qty);
          store.pushMutation({ productId: r.productId, type: 'SALE', change: -r.qty, stockAfter: r.product.stock, note: number });
        });
        const lines = rows.map((r) => ({
          productId: r.productId, name: r.product.name, unit: r.product.unit, qty: r.qty,
          unitPrice: r.unitPrice, subtotal: Math.round(r.qty * r.unitPrice),
        }));
        const total = lines.reduce((s, l) => s + l.subtotal, 0);
        const transaction = {
          id: `t${store.transactions.length + 1}`, number, createdAt, items: lines, total, paymentMethod, corrections, hasCorrection: corrections.length > 0,
        };
        store.transactions.unshift(transaction);
        saved.set(key, { fingerprint, transaction });

        if (once('timeout')) throw new ApiError('TIMEOUT'); // tersimpan, tapi balasan "hilang"
        return transaction;
      },
    },
  };
}
