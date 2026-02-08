const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getProducts: () => ipcRenderer.invoke('db:get-products'),
  addProduct: (product) => ipcRenderer.invoke('db:add-product', product),
  updateProduct: (product) => ipcRenderer.invoke('db:update-product', product),
  deleteProduct: (id) => ipcRenderer.invoke('db:delete-product', id),
  bulkDeleteProducts: (ids) => ipcRenderer.invoke('db:bulk-delete-products', ids),
  searchProduct: (query) => ipcRenderer.invoke('db:search-product', query),
  
  createSale: (saleData) => ipcRenderer.invoke('db:create-sale', saleData),
  getSalesReport: () => ipcRenderer.invoke('db:get-sales-report'),
  getInventoryMovements: () => ipcRenderer.invoke('db:get-inventory-movements'),
  createBackup: () => ipcRenderer.invoke('db:create-backup'),
  
  // Expenses
  getExpenses: () => ipcRenderer.invoke('db:get-expenses'),
  addExpense: (expense) => ipcRenderer.invoke('db:add-expense', expense),
  deleteExpense: (id) => ipcRenderer.invoke('db:delete-expense', id),
  
  // Promotions / Scheduled Discounts
  getPromotions: () => ipcRenderer.invoke('db:get-promotions'),
  addPromotion: (promo) => ipcRenderer.invoke('db:add-promotion', promo),
  deletePromotion: (id) => ipcRenderer.invoke('db:delete-promotion', id),
  getActivePromotions: () => ipcRenderer.invoke('db:get-active-promotions'),
  
  // Settings
  getSettings: () => ipcRenderer.invoke('db:get-settings'),
  updateSettings: (settings) => ipcRenderer.invoke('db:update-settings', settings),
  
  // Expose useful utils if needed
  onScan: (callback) => ipcRenderer.on('scan-barcode', callback),
});
