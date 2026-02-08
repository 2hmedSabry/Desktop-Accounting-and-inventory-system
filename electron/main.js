const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const db = require('./db.js');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// --- IPC Handlers for Database ---

// Get all products
ipcMain.handle('db:get-products', () => {
  const stmt = db.prepare('SELECT * FROM products ORDER BY name ASC');
  return stmt.all();
});

// Add product
// Add product (or Update if exists)
ipcMain.handle('db:add-product', (event, product) => {
  try {
    // Check if product with this barcode already exists
    const existing = db.prepare('SELECT id, stock_qty FROM products WHERE barcode = ?').get(product.barcode);

    if (existing) {
      // Logic for existing product: Update details + Increment Stock
      const update = db.prepare(`
        UPDATE products SET 
          name = @name,
          buy_price = @buy_price,
          sell_price = @sell_price,
          stock_qty = stock_qty + @stock_qty
        WHERE id = @id
      `);
      
      update.run({ ...product, id: existing.id });
      return { success: true, action: 'updated', id: existing.id };

    } else {
      // Logic for new product: Insert
      const insert = db.prepare(`
        INSERT INTO products (name, barcode, buy_price, sell_price, stock_qty)
        VALUES (@name, @barcode, @buy_price, @sell_price, @stock_qty)
      `);
      const info = insert.run(product);
      return { success: true, action: 'created', id: info.lastInsertRowid };
    }

  } catch (err) {
    console.error('Add product error:', err);
    return { success: false, error: err.message };
  }
});

// Update product
ipcMain.handle('db:update-product', (event, product) => {
  try {
    const update = db.prepare(`
      UPDATE products SET 
        name = @name, 
        barcode = @barcode, 
        buy_price = @buy_price, 
        sell_price = @sell_price, 
        stock_qty = @stock_qty
      WHERE id = @id
    `);
    update.run(product);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Delete product
ipcMain.handle('db:delete-product', (event, id) => {
  try {
    const checkStock = db.prepare('SELECT stock_qty FROM products WHERE id = ?').get(id);
    if (checkStock && checkStock.stock_qty > 0) {
      return { success: false, error: 'Cannot delete product with stock > 0' };
    }
    const del = db.prepare('DELETE FROM products WHERE id = ?');
    del.run(id);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Bulk Delete products
ipcMain.handle('db:bulk-delete-products', (event, ids) => {
  try {
    const placeholders = ids.map(() => '?').join(',');
    const checkStock = db.prepare(`SELECT id FROM products WHERE id IN (${placeholders}) AND stock_qty > 0`).all(...ids);
    
    if (checkStock.length > 0) {
      return { success: false, error: `لا يمكن حذف ${checkStock.length} منتج لديهم مخزون > 0` };
    }
    
    const del = db.prepare(`DELETE FROM products WHERE id IN (${placeholders})`);
    const result = del.run(...ids);
    return { success: true, deletedCount: result.changes };
  } catch (err) {
    return { success: false, error: err.message };
  }
});


// Search product
ipcMain.handle('db:search-product', (event, query) => {
  const stmt = db.prepare(`
    SELECT * FROM products 
    WHERE name LIKE ? OR barcode LIKE ?
  `);
  // For barcode exact match is prioritised usually, butLIKE works for partial matches too if needed.
  // Using exact match for barcode if query is just numbers might be better but LIKE is flexible.
  return stmt.all(`%${query}%`, `%${query}%`);
});

// Create Sale (Transaction)
ipcMain.handle('db:create-sale', (event, { items, total, payment_type }) => {
  const insertSale = db.prepare('INSERT INTO sales (total, payment_type) VALUES (?, ?)');
  const insertItem = db.prepare('INSERT INTO sales_items (sale_id, product_id, qty, price) VALUES (?, ?, ?, ?)');
  const updateStock = db.prepare('UPDATE products SET stock_qty = stock_qty - ? WHERE id = ?');
  const insertMovement = db.prepare('INSERT INTO inventory_movements (product_id, type, qty, reference_id) VALUES (?, ?, ?, ?)');

  const transaction = db.transaction((items, total, payment_type) => {
    const saleInfo = insertSale.run(total, payment_type);
    const saleId = saleInfo.lastInsertRowid;

    for (const item of items) {
      insertItem.run(saleId, item.product_id, item.qty, item.price);
      updateStock.run(item.qty, item.product_id);
      insertMovement.run(item.product_id, 'OUT', item.qty, saleId);
    }
    return saleId;
  });

  try {
    const saleId = transaction(items, total, payment_type);
    return { success: true, saleId };
  } catch (err) {
    console.error('Transaction failed', err);
    return { success: false, error: err.message };
  }
});

// Get sales (simple report)
ipcMain.handle('db:get-sales-report', (event) => {
    const stmt = db.prepare(`
        SELECT s.id, s.date, s.total, s.payment_type, 
               (SELECT count(si.id) FROM sales_items si WHERE si.sale_id = s.id) as items_count
        FROM sales s 
        ORDER BY s.date DESC 
        LIMIT 100
    `);
    return stmt.all();
});

// Get inventory movements
ipcMain.handle('db:get-inventory-movements', (event) => {
  const stmt = db.prepare(`
    SELECT m.*, p.name as product_name 
    FROM inventory_movements m
    JOIN products p ON m.product_id = p.id
    ORDER BY m.date DESC
    LIMIT 100
  `);
  return stmt.all();
});

// Backup Database
ipcMain.handle('db:create-backup', async () => {
  const { dialog } = require('electron');
  const fs = require('fs');
  
  const { filePath } = await dialog.showSaveDialog({
    title: 'حفظ نسخة احتياطية',
    defaultPath: `eagle-backup-${new Date().toISOString().split('T')[0]}.sqlite`,
    filters: [{ name: 'SQLite Database', extensions: ['sqlite'] }]
  });

  if (filePath) {
    try {
      // Flush WAL to ensure data is in the main file (checkpoint)
      db.pragma('wal_checkpoint(RESTART)');
      // Copy the file
      fs.copyFileSync(db.name, filePath);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  return { canceled: true };
});
// Expenses Handlers
ipcMain.handle('db:get-expenses', () => {
  const stmt = db.prepare('SELECT * FROM expenses ORDER BY date DESC');
  return stmt.all();
});

ipcMain.handle('db:add-expense', (event, expense) => {
  try {
    const stmt = db.prepare('INSERT INTO expenses (title, amount, category, notes, date) VALUES (?, ?, ?, ?, ?)');
    stmt.run(expense.title, expense.amount, expense.category, expense.notes, expense.date || new Date().toISOString());
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('db:delete-expense', (event, id) => {
  db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  return { success: true };
});

// Promotions/Scheduled Discounts Handlers
ipcMain.handle('db:get-promotions', () => {
  return db.prepare('SELECT * FROM promotions ORDER BY start_date DESC').all();
});

ipcMain.handle('db:add-promotion', (event, promo) => {
  try {
    const stmt = db.prepare('INSERT INTO promotions (name, discount_value, type, start_date, end_date) VALUES (?, ?, ?, ?, ?)');
    stmt.run(promo.name, promo.discount_value, promo.type, promo.start_date, promo.end_date);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('db:delete-promotion', (event, id) => {
  db.prepare('DELETE FROM promotions WHERE id = ?').run(id);
  return { success: true };
});

ipcMain.handle('db:get-active-promotions', () => {
  const now = new Date().toISOString();
  return db.prepare('SELECT * FROM promotions WHERE is_active = 1 AND start_date <= ? AND end_date >= ?').all(now, now);
});

// Settings Handlers
ipcMain.handle('db:get-settings', () => {
  const rows = db.prepare('SELECT * FROM settings').all();
  const settings = {};
  rows.forEach(row => {
    settings[row.key] = row.value;
  });
  return settings;
});

ipcMain.handle('db:update-settings', (event, settings) => {
  const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  const transaction = db.transaction((settingsObj) => {
    for (const [key, value] of Object.entries(settingsObj)) {
      stmt.run(key, value);
    }
  });
  transaction(settings);
  return { success: true };
});
