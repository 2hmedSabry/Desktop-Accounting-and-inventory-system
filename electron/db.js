const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');
const { obfuscate, hashPassword } = require('./security');

const dbPath = process.env.NODE_ENV === 'development'
  ? './local_db.sqlite'
  : path.join(app.getPath('userData'), 'local_db.sqlite');

const db = new Database(dbPath, { verbose: console.log });
db.pragma('journal_mode = WAL');

// Initialize tables
const initDb = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      barcode TEXT UNIQUE NOT NULL,
      buy_price REAL,
      sell_price REAL,
      stock_qty INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date DATETIME DEFAULT CURRENT_TIMESTAMP,
      total REAL,
      payment_type TEXT DEFAULT 'cash'
    );

    CREATE TABLE IF NOT EXISTS sales_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER,
      product_id INTEGER,
      qty INTEGER,
      price REAL,
      FOREIGN KEY(sale_id) REFERENCES sales(id),
      FOREIGN KEY(product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS inventory_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER,
      type TEXT, -- IN, OUT, ADJUST
      qty INTEGER,
      date DATETIME DEFAULT CURRENT_TIMESTAMP,
      reference_id INTEGER, -- e.g. sale_id or purchase_id
      FOREIGN KEY(product_id) REFERENCES products(id)
    );
     
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT,
      date DATETIME DEFAULT CURRENT_TIMESTAMP,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      discount_value REAL NOT NULL,
      type TEXT DEFAULT 'amount', -- 'amount' or 'percent'
      start_date DATETIME NOT NULL,
      end_date DATETIME NOT NULL,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    -- Insert default settings if they don't exist
    INSERT OR IGNORE INTO settings (key, value) VALUES ('store_name', 'اسم المحل');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('store_address', 'العنوان');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('store_phone', '01000000000');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('receipt_footer', 'شكراً لزيارتكم!');

    CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
    CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
  `);

  // Migrations for new features (Category & Custom Low Stock)
  try { db.prepare("ALTER TABLE products ADD COLUMN category TEXT").run(); } catch(e) {}
  try { db.prepare("ALTER TABLE products ADD COLUMN min_stock_level INTEGER DEFAULT 5").run(); } catch(e) {}
  
  // Migration: Add cost_price to sales_items for accurate profit calculation
  try { db.prepare("ALTER TABLE sales_items ADD COLUMN cost_price REAL DEFAULT 0").run(); } catch(e) {}
  
  // Migration: Add notes column to inventory_movements for better tracking
  try { db.prepare("ALTER TABLE inventory_movements ADD COLUMN notes TEXT").run(); } catch(e) {}

  // Migration: Add returned_qty to sales_items for product returns
  try { db.prepare("ALTER TABLE sales_items ADD COLUMN returned_qty INTEGER DEFAULT 0").run(); } catch(e) {}

  // Migration: Add status to sales for cancellation (completed, cancelled)
  try { db.prepare("ALTER TABLE sales ADD COLUMN status TEXT DEFAULT 'completed'").run(); } catch(e) {}

    // Ensure default settings exist
    const defaultSettings = [
      ['store_name', 'اسم المحل'],
      ['store_address', 'العنوان'],
      ['store_phone', '01000000000'],
      ['receipt_footer', 'شكراً لزيارتكم!'],
      ['admin_password', '1234'],
      ['currency_symbol', 'ج.م'],
      ['low_stock_threshold', '5'],
      ['store_logo', '']
    ];

    const insertSetting = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
    defaultSettings.forEach(([key, val]) => {
      // For the first install or ignore, we obfuscate the value
      let finalVal = val;
      if (key === 'admin_password') finalVal = hashPassword(val);
      insertSetting.run(key, obfuscate(String(finalVal)));
    });

    // SECURITY MIGRATION: 
    // If there is any plain text data (not base64 encoded by our obfuscator), 
    // obfuscate it now. This handles the transition for existing users.
    const allSettings = db.prepare("SELECT * FROM settings").all();
    const updateStmt = db.prepare("UPDATE settings SET value = ? WHERE key = ?");
    allSettings.forEach(s => {
      // Simple heuristic: if it doesn't look like base64 (or we just re-run safe)
      // Actually deobfuscate in main.js will fail if not base64.
      // Better: we check if we can deobfuscate it.
      // Let's just check if it contains Arabic or spaces (common in our defaults)
      if (s.value && (s.value.includes(' ') || s.value.length < 8)) {
        let val = s.value;
        if (s.key === 'admin_password') val = hashPassword(val);
        updateStmt.run(obfuscate(String(val)), s.key);
      }
    });
};

initDb();

// Explicitly ensure expenses table exists (extra safety)
try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT,
      date DATETIME DEFAULT CURRENT_TIMESTAMP,
      notes TEXT
    );
  `);
} catch(e) {
  console.error("Error creating expenses table:", e);
}

module.exports = db;
