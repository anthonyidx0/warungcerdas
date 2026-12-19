import Joi from 'joi';

// Format YYYY-MM-DD dan benar-benar ada di kalender (2026-02-31 ditolak).
export const isoDay = () =>
  Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .custom((value, helpers) => {
      const d = new Date(`${value}T00:00:00Z`);
      return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value
        ? helpers.error('any.invalid')
        : value;
    })
    .messages({
      'string.pattern.base': 'Format tanggal harus YYYY-MM-DD',
      'any.invalid': 'Tanggal tidak ada di kalender',
    });

// Jumlah barang: positif, maksimal 2 angka di belakang koma (sesuai kolom NUMERIC(12,2)).
export const qty = () => Joi.number().positive().precision(2).max(1_000_000);

export const round2 = (n: number) => Math.round(n * 100) / 100;
