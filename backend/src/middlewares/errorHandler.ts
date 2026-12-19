import type { Request, Response, NextFunction } from 'express';
import type { AppError } from '../types/index.js';

export function requestTimeout(timeoutMs = 14000) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Foto ke layanan AI boleh lebih lama (Space AI yang tidur butuh 20-30 detik untuk bangun).
    if (req.originalUrl.startsWith('/api/v1/scan')) return next();
    const timer = setTimeout(() => {
      if (!res.headersSent) {
        res.status(504).json({
          success: false,
          error_code: 'SERVER_TIMEOUT',
          message:
            'Server membutuhkan waktu terlalu lama untuk merespons (cold start). Silakan kembali lagi dalam 15 menit.',
          retry_after_minutes: 15,
        });
      }
    }, timeoutMs);

    res.on('finish', () => clearTimeout(timer));
    res.on('close', () => clearTimeout(timer));
    next();
  };
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    error_code: 'NOT_FOUND',
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (res.headersSent) return;

  const isTimeoutError =
    err.code === 'ETIMEDOUT' ||
    err.code === 'ECONNABORTED' ||
    err.code === 'PROTOCOL_SEQUENCE_TIMEOUT' ||
    err.code === 'ER_QUERY_TIMEOUT' ||
    (typeof err.message === 'string' &&
      err.message.toLowerCase().includes('timeout'));

  if (isTimeoutError) {
    return res.status(504).json({
      success: false,
      error_code: 'SERVER_TIMEOUT',
      message:
        'Server membutuhkan waktu terlalu lama untuk merespons (cold start). Silakan kembali lagi dalam 15 menit.',
      retry_after_minutes: 15,
    });
  }

  // Kode MySQL untuk tanggal/angka yang tidak valid atau kepanjangan: salah input, bukan salah server.
  if (
    [
      'ER_TRUNCATED_WRONG_VALUE',
      'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD',
      'ER_WRONG_VALUE',
      'ER_WRONG_VALUE_FOR_TYPE',
      'ER_DATA_OUT_OF_RANGE',
      'ER_WARN_DATA_OUT_OF_RANGE',
      'ER_DATA_TOO_LONG',
    ].includes(err.code ?? '')
  ) {
    return res.status(400).json({
      success: false,
      error_code: 'VALIDATION_ERROR',
      message: 'Data yang dikirim tidak valid',
    });
  }

  console.error('[Server Error]:', err);

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    error_code: err.errorCode || 'INTERNAL_SERVER_ERROR',
    message:
      statusCode === 500
        ? 'Terjadi kesalahan pada server, silakan coba beberapa saat lagi'
        : err.message,
  });
}