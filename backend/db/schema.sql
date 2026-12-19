-- Skema MySQL 5.7+ / MariaDB 10.3+ (cPanel). Aman dijalankan berulang (CREATE TABLE IF NOT EXISTS).
-- Waktu disimpan sebagai UTC (DATETIME). Koneksi aplikasi selalu memakai time_zone +00:00.
-- Jangan memakai titik koma di dalam komentar atau teks: berkas ini dipecah per titik koma oleh db/seed.js.

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  input_name VARCHAR(255) NOT NULL,
  suggested_category VARCHAR(100),
  suggested_unit VARCHAR(50),
  confidence DECIMAL(5, 4) DEFAULT 0,
  is_fallback TINYINT(1) NOT NULL DEFAULT 1,
  accepted TINYINT(1),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(100) NOT NULL,
  unit VARCHAR(30) NOT NULL,
  sell_price DECIMAL(14, 2) NOT NULL CHECK (sell_price > 0),
  stock DECIMAL(12, 2) NOT NULL DEFAULT 0,
  min_stock DECIMAL(12, 2) NOT NULL DEFAULT 0,
  is_favorite TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_products_active (is_active),
  KEY idx_products_favorite (is_favorite, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_batches (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id INT UNSIGNED NOT NULL,
  quantity_in DECIMAL(12, 2) NOT NULL CHECK (quantity_in > 0),
  remaining_qty DECIMAL(12, 2) NOT NULL CHECK (remaining_qty >= 0),
  buy_price DECIMAL(14, 2) NOT NULL DEFAULT 0,
  expired_date DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  supplier VARCHAR(100),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_batches_product (product_id),
  KEY idx_batches_exp (expired_date),
  CONSTRAINT fk_batches_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS transactions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  invoice_code VARCHAR(50) NOT NULL,
  idempotency_key VARCHAR(100) NOT NULL,
  total_amount DECIMAL(14, 2) NOT NULL DEFAULT 0,
  has_stock_correction TINYINT(1) NOT NULL DEFAULT 0,
  payment_method VARCHAR(20) NOT NULL DEFAULT 'cash',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_transactions_invoice (invoice_code),
  UNIQUE KEY uq_transactions_idem (idempotency_key),
  KEY idx_transactions_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS transaction_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  transaction_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  product_name VARCHAR(150) NOT NULL,
  unit VARCHAR(30) NOT NULL,
  quantity DECIMAL(12, 2) NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(14, 2) NOT NULL,
  subtotal DECIMAL(14, 2) NOT NULL,
  KEY idx_items_transaction (transaction_id),
  KEY idx_items_product (product_id),
  CONSTRAINT fk_items_transaction FOREIGN KEY (transaction_id) REFERENCES transactions (id) ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_mutations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id INT UNSIGNED NOT NULL,
  batch_id INT UNSIGNED,
  type VARCHAR(20) NOT NULL,
  qty_change DECIMAL(12, 2) NOT NULL,
  stock_after DECIMAL(12, 2) NOT NULL,
  reference_note VARCHAR(255),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_mutations_product (product_id),
  KEY idx_mutations_created (created_at),
  CONSTRAINT fk_mutations_product FOREIGN KEY (product_id) REFERENCES products (id),
  CONSTRAINT fk_mutations_batch FOREIGN KEY (batch_id) REFERENCES product_batches (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
