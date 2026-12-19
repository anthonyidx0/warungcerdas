import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

// DATABASE_URL berbentuk mysql://pengguna:sandi@host:3306/namadb
// Karakter khusus pada sandi harus di-URL-encode (mis. @ menjadi %40). Tambahkan ?ssl=true bila server MySQL mewajibkan SSL.
function poolOptions(): mysql.PoolOptions {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL belum diisi');
  const u = new URL(raw);
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : 3306,
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.replace(/^\//, '')),
    charset: 'utf8mb4',
    timezone: 'Z', // DATETIME disimpan dan dibaca sebagai UTC
    connectTimeout: 10000,
    connectionLimit: 5, // hosting bersama membatasi koneksi per akun
    enableKeepAlive: true,
    ssl: u.searchParams.get('ssl') === 'true' ? { rejectUnauthorized: false } : undefined,
    // Kolom BOOLEAN (TINYINT(1)) dibaca sebagai true/false, seperti kontrak API.
    typeCast: (field, next) => (field.type === 'TINY' && field.length === 1 ? field.string() === '1' : next()),
  };
}

export const rawPool = mysql.createPool(poolOptions());

// Setiap koneksi baru memakai waktu UTC dan mode ketat, apa pun pengaturan bawaan hosting.
rawPool.pool.on('connection', (conn) => {
  conn.query(
    "SET time_zone = '+00:00', sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'"
  );
});

export interface DbResult<T> {
  rows: T[];
  rowCount: number; // baris yang cocok pada UPDATE/DELETE
  insertId: number; // id baru pada INSERT (pengganti RETURNING)
}

export interface DbClient {
  query: <T = Record<string, any>>(text: string, params?: unknown[]) => Promise<DbResult<T>>;
  release: () => void;
}

// Penanda $1, $2, ... diubah ke ? sesuai urutan kemunculan, jadi satu nilai boleh dipakai berkali-kali.
function toPositional(text: string, params: unknown[] = []) {
  const values: unknown[] = [];
  const sql = text.replace(/\$(\d+)/g, (_m, n) => {
    values.push(params[Number(n) - 1]);
    return '?';
  });
  return { sql, values };
}

async function run<T>(conn: mysql.Pool | mysql.PoolConnection, text: string, params?: unknown[]): Promise<DbResult<T>> {
  const { sql, values } = toPositional(text, params);
  const [result] = await conn.query(sql, values);
  if (Array.isArray(result)) return { rows: result as T[], rowCount: result.length, insertId: 0 };
  const header = result as mysql.ResultSetHeader;
  return { rows: [], rowCount: header.affectedRows, insertId: header.insertId };
}

export const query = <T = Record<string, any>>(text: string, params?: unknown[]) => run<T>(rawPool, text, params);

export const pool = {
  async connect(): Promise<DbClient> {
    const conn = await rawPool.getConnection();
    return { query: (text, params) => run(conn, text, params), release: () => conn.release() };
  },
  end: () => rawPool.end(),
};

// Tanggal hari ini dan tanggal dari kolom waktu, dalam WIB (UTC+7, tanpa jam musim panas), tanpa tabel zona waktu MySQL.
export const WIB_TODAY = 'DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR))';
export const wibDate = (column: string) => `DATE(DATE_ADD(${column}, INTERVAL 7 HOUR))`;
