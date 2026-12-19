import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import type { UserRow } from '../types/index.js';

interface LoginBody {
  username: string;
  password: string;
}

// Pembatas percobaan login di memori: 10 kali gagal per 15 menit untuk pasangan IP + username.
// shortcut: hilang saat server restart dan tidak dibagi antar-instance; cukup untuk satu server gratis.
const MAX_FAILED = 10;
const WINDOW_MS = 15 * 60 * 1000;
const failedLogins = new Map<string, { count: number; resetAt: number }>();

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { username, password } = req.body as LoginBody;
    const key = `${req.ip}|${username.toLowerCase()}`;
    const record = failedLogins.get(key);
    if (record && record.resetAt > Date.now() && record.count >= MAX_FAILED) {
      return res.status(429).json({
        success: false,
        error_code: 'TOO_MANY_ATTEMPTS',
        message: 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.',
      });
    }
    const markFailed = () => {
      const now = Date.now();
      const current = failedLogins.get(key);
      failedLogins.set(
        key,
        current && current.resetAt > now
          ? { ...current, count: current.count + 1 }
          : { count: 1, resetAt: now + WINDOW_MS }
      );
    };

    const { rows } = await query<UserRow>(
      'SELECT id, name, username, password_hash FROM users WHERE username = $1 LIMIT 1',
      [username]
    );

    const user = rows[0];
    if (!user) {
      markFailed();
      return res.status(401).json({
        success: false,
        error_code: 'UNAUTHORIZED',
        message: 'Username atau password salah',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      markFailed();
      return res.status(401).json({
        success: false,
        error_code: 'UNAUTHORIZED',
        message: 'Username atau password salah',
      });
    }

    failedLogins.delete(key);
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET belum dikonfigurasi pada server');
    }

    const token = jwt.sign(
      { id: user.id, username: user.username },
      jwtSecret,
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      success: true,
      message: 'Login berhasil',
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          username: user.username,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error_code: 'UNAUTHORIZED',
        message: 'Sesi pengguna tidak ditemukan',
      });
    }

    const { rows } = await query<Omit<UserRow, 'password_hash'>>(
      'SELECT id, name, username FROM users WHERE id = $1 LIMIT 1',
      [req.user.id]
    );

    const user = rows[0];
    if (!user) {
      return res.status(401).json({
        success: false,
        error_code: 'UNAUTHORIZED',
        message: 'Akun pengguna tidak ditemukan',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Sesi valid',
      data: user,
    });
  } catch (err) {
    return next(err);
  }
}