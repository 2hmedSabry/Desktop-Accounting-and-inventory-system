const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const db = require('./db.js');
const { obfuscate, deobfuscate, hashPassword } = require('./security');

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
// Add product (Only for new products with optional opening stock)
ipcMain.handle('db:add-product', (event, product) => {
  const insertProduct = db.prepare(`
    INSERT INTO products (name, barcode, buy_price, sell_price, stock_qty)
    VALUES (@name, @barcode, @buy_price, @sell_price, @stock_qty)
    -- [SECURITY_LOCKED_INIT]
  `);
  const insertMovement = db.prepare('INSERT INTO inventory_movements (product_id, type, qty, reference_id) VALUES (?, ?, ?, ?)');

  const transaction = db.transaction((p) => {
    // Check if barcode exists first (using UNIQUE constraint error is also an option, but let's be explicit)
    const existing = db.prepare('SELECT id FROM products WHERE barcode = ?').get(p.barcode);
    if (existing) {
      throw new Error('الباركود موجود بالفعل لمنتج آخر!');
    }

    const info = insertProduct.run(p);
    const productId = info.lastInsertRowid;

    // If initial stock is provided, record it as a movement
    if (p.stock_qty > 0) {
      insertMovement.run(productId, 'IN', p.stock_qty, 'رصيد افتتاحى');
    }

    return productId;
  });

  try {
    const id = transaction(product);
    return { success: true, action: 'created', id };
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      return { success: false, error: 'الباركود موجود بالفعل!' };
    }
    return { success: false, error: err.message };
  }
});

// Update product (Metadata only, NO direct stock tampering)
ipcMain.handle('db:update-product', (event, product) => {
  try {
    const update = db.prepare(`
      UPDATE products SET 
        name = @name, 
        barcode = @barcode, 
        buy_price = @buy_price, 
        sell_price = @sell_price,
        category = @category,
        min_stock_level = @min_stock_level
      WHERE id = @id
      -- [SECURITY_LOCKED_META_ONLY]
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

// Create Sale (Transaction) - With COGS tracking & Stock Validation
ipcMain.handle('db:create-sale', (event, { items, total, payment_type }) => {
  const insertSale = db.prepare('INSERT INTO sales (total, payment_type) VALUES (?, ?)');
  const insertItem = db.prepare('INSERT INTO sales_items (sale_id, product_id, qty, price, cost_price) VALUES (?, ?, ?, ?, ?) -- [SECURITY_LOCKED_SALE]');
  const updateStock = db.prepare('UPDATE products SET stock_qty = stock_qty - ? WHERE id = ? -- [SECURITY_LOCKED_SALE]');
  const insertMovement = db.prepare('INSERT INTO inventory_movements (product_id, type, qty, reference_id) VALUES (?, ?, ?, ?) -- [SECURITY_LOCKED_SALE]');
  const getProduct = db.prepare('SELECT buy_price, stock_qty FROM products WHERE id = ?');

  const transaction = db.transaction((items, total, payment_type) => {
    // First, validate all items have sufficient stock
    for (const item of items) {
      const product = getProduct.get(item.product_id);
      if (!product) {
        throw new Error(`المنتج غير موجود: ${item.product_id}`);
      }
      if (product.stock_qty < item.qty) {
        throw new Error(`الكمية المطلوبة (${item.qty}) أكبر من المتاح (${product.stock_qty})`);
      }
    }

    // Create the sale record
    const saleInfo = insertSale.run(total, payment_type);
    const saleId = saleInfo.lastInsertRowid;

    // Process each item
    for (const item of items) {
      const product = getProduct.get(item.product_id);
      const costPrice = product.buy_price || 0;
      
      insertItem.run(saleId, item.product_id, item.qty, item.price, costPrice);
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

// Get sales (with COGS and return tracking) - Only non-cancelled ones
ipcMain.handle('db:get-sales-report', (event, filters = {}) => {
    const { startDate, endDate } = filters;
    let query = `
        SELECT s.id, s.date, s.total as gross_total, s.payment_type, s.status,
               (SELECT SUM(si.qty - si.returned_qty) FROM sales_items si WHERE si.sale_id = s.id) as items_count,
               (SELECT COALESCE(SUM(si.cost_price * (si.qty - si.returned_qty)), 0) FROM sales_items si WHERE si.sale_id = s.id) as net_cost_of_goods,
               (SELECT COALESCE(SUM(si.price * (si.qty - si.returned_qty)), 0) FROM sales_items si WHERE si.sale_id = s.id) as net_total,
               (SELECT COALESCE(SUM(si.price * si.returned_qty), 0) FROM sales_items si WHERE si.sale_id = s.id) as return_amount,
               (SELECT count(si.id) FROM sales_items si WHERE si.sale_id = s.id AND si.returned_qty > 0) as has_returns
        FROM sales s 
        WHERE s.status = 'completed'
    `;
    
    const params = [];
    if (startDate) {
        query += ` AND DATE(s.date) >= DATE(?) `;
        params.push(startDate);
    }
    if (endDate) {
        query += ` AND DATE(s.date) <= DATE(?) `;
        params.push(endDate);
    }
    
    query += ` ORDER BY s.date DESC LIMIT 500 `;
    
    const stmt = db.prepare(query);
    return stmt.all(...params);
});

// Accurate stats calculation across all records (No LIMIT)
ipcMain.handle('db:get-reports-stats', (event, filters = {}) => {
    try {
        const { startDate, endDate } = filters;
        const params = [];
        let dateFilter = '';
        
        if (startDate) {
            dateFilter += ` AND DATE(s.date) >= DATE(?) `;
            params.push(startDate);
        }
        if (endDate) {
            dateFilter += ` AND DATE(s.date) <= DATE(?) `;
            params.push(endDate);
        }

        // Sales Stats
        const salesStmt = db.prepare(`
            SELECT 
                COALESCE(SUM(si.price * (si.qty - si.returned_qty)), 0) as total_net_sales,
                COALESCE(SUM(si.cost_price * (si.qty - si.returned_qty)), 0) as total_net_cogs,
                COALESCE(SUM(si.price * si.returned_qty), 0) as total_returns
            FROM sales s
            JOIN sales_items si ON s.id = si.sale_id
            WHERE s.status = 'completed' ${dateFilter}
        `);
        const salesStats = salesStmt.get(...params);

        const expStmt = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total_expenses FROM expenses WHERE 1=1 ${dateFilter.replace(/s\.date/g, 'date')}`);
        const expStats = expStmt.get(...params);

        return {
            totalSales: salesStats.total_net_sales,
            totalCogs: salesStats.total_net_cogs,
            totalReturns: salesStats.total_returns,
            totalExpenses: expStats.total_expenses,
            netProfit: salesStats.total_net_sales - salesStats.total_net_cogs - expStats.total_expenses
        };
    } catch (err) {
        console.error("Critical error in get-reports-stats:", err);
        return { totalSales: 0, totalReturns: 0, totalExpenses: 0, totalCogs: 0, netProfit: 0, error: err.message };
    }
});

// Get items for a specific sale (and include sale status)
ipcMain.handle('db:get-sale-details', (event, saleId) => {
  const saleStmt = db.prepare('SELECT status FROM sales WHERE id = ?');
  const itemsStmt = db.prepare(`
    SELECT si.*, p.name as product_name, p.barcode
    FROM sales_items si
    JOIN products p ON si.product_id = p.id
    WHERE si.sale_id = ?
  `);
  
  const sale = saleStmt.get(saleId);
  const items = itemsStmt.all(saleId);
  
  return {
    status: sale ? sale.status : 'unknown',
    items: items || []
  };
});

// Process a product return
ipcMain.handle('db:return-item', (event, { sale_item_id, qty_to_return, notes }) => {
  const getItem = db.prepare('SELECT * FROM sales_items WHERE id = ?');
  const updateSaleItem = db.prepare('UPDATE sales_items SET returned_qty = returned_qty + ? WHERE id = ?');
  const updateProductStock = db.prepare('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ? -- [SECURITY_LOCKED_RETURN]');
  const insertMovement = db.prepare('INSERT INTO inventory_movements (product_id, type, qty, reference_id, notes) VALUES (?, ?, ?, ?, ?)');

  const transaction = db.transaction(() => {
    const item = getItem.get(sale_item_id);
    if (!item) throw new Error('البند غير موجود');
    
    if ((item.returned_qty + qty_to_return) > item.qty) {
      throw new Error('الكمية المسترجعة أكبر من الكمية المباعة!');
    }

    updateSaleItem.run(qty_to_return, sale_item_id);
    updateProductStock.run(qty_to_return, item.product_id);
    insertMovement.run(item.product_id, 'RETURN', qty_to_return, item.sale_id, `مرتجع مبيعات: ${notes || ''}`);
    
    return { success: true };
  });

  try {
    return transaction();
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Cancel a sale and return all items to stock
ipcMain.handle('db:cancel-sale', (event, { sale_id, notes }) => {
  const getSale = db.prepare('SELECT status FROM sales WHERE id = ?');
  const getItems = db.prepare('SELECT * FROM sales_items WHERE sale_id = ?');
  const updateSaleStatus = db.prepare("UPDATE sales SET status = 'cancelled' WHERE id = ?");
  const updateProductStock = db.prepare('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?');
  const insertMovement = db.prepare('INSERT INTO inventory_movements (product_id, type, qty, reference_id, notes) VALUES (?, ?, ?, ?, ?)');

  const transaction = db.transaction(() => {
    const sale = getSale.get(sale_id);
    if (!sale) throw new Error('الفاتورة غير موجودة');
    if (sale.status === 'cancelled') throw new Error('الفاتورة ملغاة بالفعل');

    const items = getItems.all(sale_id);
    for (const item of items) {
       const effectiveQty = item.qty - item.returned_qty;
       if (effectiveQty > 0) {
          updateProductStock.run(effectiveQty, item.product_id);
          insertMovement.run(item.product_id, 'RETURN', effectiveQty, sale_id, `إلغاء فاتورة: ${notes || ''}`);
       }
    }

    updateSaleStatus.run(sale_id);
    return { success: true };
  });

  try {
    return transaction();
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Adjust Inventory Stock (With negative stock prevention)
ipcMain.handle('db:adjust-stock', (event, { product_id, type, qty, notes }) => {
  const getProduct = db.prepare('SELECT stock_qty FROM products WHERE id = ?');
  const updateStock = db.prepare('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ? -- [SECURITY_LOCKED_ADJUST]');
  const insertMovement = db.prepare('INSERT INTO inventory_movements (product_id, type, qty, reference_id, notes) VALUES (?, ?, ?, ?, ?) -- [SECURITY_LOCKED_ADJUST]');
  
  // For 'OUT' we subtract
  const finalQty = (type === 'OUT') ? -Math.abs(qty) : Math.abs(qty);
  
  const transaction = db.transaction(() => {
    // Validate stock won't go negative for OUT operations
    if (type === 'OUT') {
      const product = getProduct.get(product_id);
      if (!product) {
        throw new Error('المنتج غير موجود');
      }
      if (product.stock_qty < Math.abs(qty)) {
        throw new Error(`الكمية المطلوبة (${Math.abs(qty)}) أكبر من المتاح (${product.stock_qty})`);
      }
    }
    
    updateStock.run(finalQty, product_id);
    insertMovement.run(product_id, type, Math.abs(qty), null, notes || null);
    return { success: true };
  });

  try {
    return transaction();
  } catch (err) {
    return { success: false, error: err.message };
  }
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
ipcMain.handle('db:get-expenses', (event, filters = {}) => {
  const { startDate, endDate } = filters;
  let query = 'SELECT * FROM expenses WHERE 1=1';
  const params = [];

  if (startDate) {
    query += ' AND DATE(date) >= DATE(?)';
    params.push(startDate);
  }
  if (endDate) {
    query += ' AND DATE(date) <= DATE(?)';
    params.push(endDate);
  }

  query += ' ORDER BY date DESC';
  const stmt = db.prepare(query);
  return stmt.all(...params);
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
    // Attempt to deobfuscate settings value
    settings[row.key] = deobfuscate(row.value);
  });
  return settings;
});

ipcMain.handle('db:update-settings', (event, settings) => {
  const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  const transaction = db.transaction((settingsObj) => {
    for (let [key, value] of Object.entries(settingsObj)) {
      // Special handling for password: Hash it before storing if it's not already hashed
      // (Simplified: we always hash if it's the admin_password key)
      // Actually, to avoid double hashing, the UI should send the plain one or we check length
      if (key === 'admin_password') {
        value = hashPassword(value);
      }
      
      // Obfuscate every value for encryption
      const encryptedValue = obfuscate(String(value));
      stmt.run(key, encryptedValue);
    }
  });
  transaction(settings);
  return { success: true };
});

// Dangerous: Clear all sales and expenses
ipcMain.handle('db:clear-transactional-data', () => {
  const transaction = db.transaction(() => {
    db.prepare('DELETE FROM sales_items').run();
    db.prepare('DELETE FROM sales').run();
    db.prepare('DELETE FROM expenses').run();
    db.prepare('DELETE FROM inventory_movements').run();
    // Optional: Reset stock to 0? Or keep? Let's keep stock as is for now.
    return { success: true };
  });
  return transaction();
});

ipcMain.handle('db:verify-admin', (event, password) => {
  const stored = db.prepare("SELECT value FROM settings WHERE key = 'admin_password'").get();
  if (stored) {
    const storedHashed = deobfuscate(stored.value);
    const inputHashed = hashPassword(password);
    if (storedHashed === inputHashed) {
      return { success: true };
    }
  }
  return { success: false };
});
