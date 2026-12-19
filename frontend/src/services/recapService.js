import { ApiError } from './errors.js';

const toMutation = (m) => ({
  id: m.id,
  productId: m.product_id,
  productName: m.product_name,
  unit: m.unit,
  type: m.type,
  change: Number(m.qty_change),
  stockAfter: Number(m.stock_after),
  note: m.reference_note ?? '',
  createdAt: m.created_at,
});

const toSaleLine = (r) => ({
  transactionId: r.transaction_id,
  invoice: r.invoice_code,
  createdAt: r.created_at,
  productId: r.product_id,
  productName: r.product_name,
  unit: r.unit,
  qty: Number(r.quantity),
  unitPrice: Number(r.unit_price),
  subtotal: Number(r.subtotal),
});

const toBatchRecord = (r) => ({
  batchId: r.batch_id,
  productId: r.product_id,
  productName: r.product_name,
  unit: r.unit,
  quantityIn: Number(r.quantity_in),
  remaining: Number(r.remaining_qty),
  buyPrice: Number(r.buy_price ?? 0),
  expiredDate: r.expired_date ?? null,
  status: r.status,
  createdAt: r.created_at,
});

const rows = (data) => {
  if (!Array.isArray(data?.data)) throw new ApiError('SERVER');
  return data.data;
};

export const createApiRecapService = (http) => ({
  async summary({ dateFrom, dateTo, expDays = 30 } = {}) {
    const { data } = await http.get('/recap/summary', { params: { date_from: dateFrom, date_to: dateTo, exp_days: expDays } });
    const d = data?.data;
    if (!d?.sales_summary) throw new ApiError('SERVER');
    return {
      revenue: Number(d.sales_summary.total_revenue),
      transactions: Number(d.sales_summary.total_transactions),
      itemsSold: Number(d.sales_summary.total_items_sold),
      alerts: {
        lowStock: Number(d.alerts?.low_stock_count ?? 0),
        nearExp: Number(d.alerts?.near_exp_count ?? 0),
        expired: Number(d.alerts?.expired_count ?? 0),
      },
      top: (d.top_products ?? []).map((t) => ({
        productId: t.product_id, name: t.product_name, unit: t.unit, qty: Number(t.total_qty_sold), revenue: Number(t.total_revenue),
      })),
    };
  },
  async mutations({ productId, type, dateFrom, dateTo } = {}) {
    const { data } = await http.get('/recap/mutations', { params: { product_id: productId, type, date_from: dateFrom, date_to: dateTo } });
    return rows(data).map(toMutation);
  },
  // Ekspor mentah untuk Dasbor dan riwayat stok masuk.
  async exportData(dataset) {
    const { data } = await http.get('/recap/export', { params: { dataset, format: 'json' } });
    const list = rows(data);
    if (dataset === 'transactions') return list.map(toSaleLine);
    if (dataset === 'batches') return list.map(toBatchRecord);
    throw new ApiError('VALIDATION');
  },
});
