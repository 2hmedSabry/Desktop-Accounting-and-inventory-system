const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getProducts: () => ipcRenderer.invoke('db:get-products'),
  addProduct: (product) => ipcRenderer.invoke('db:add-product', product),
  updateProduct: (product) => ipcRenderer.invoke('db:update-product', product),
  deleteProduct: (id) => ipcRenderer.invoke('db:delete-product', id),
  bulkDeleteProducts: (ids) => ipcRenderer.invoke('db:bulk-delete-products', ids),
  searchProduct: (query) => ipcRenderer.invoke('db:search-product', query),
  
  createSale: (saleData) => ipcRenderer.invoke('db:create-sale', saleData),
  getSalesReport: (filters) => ipcRenderer.invoke('db:get-sales-report', filters),
  getReportsStats: (filters) => ipcRenderer.invoke('db:get-reports-stats', filters),
  getSaleDetails: (saleId) => ipcRenderer.invoke('db:get-sale-details', saleId),
  returnItem: (data) => ipcRenderer.invoke('db:return-item', data),
  cancelSale: (data) => ipcRenderer.invoke('db:cancel-sale', data),
  verifyAdmin: (password) => ipcRenderer.invoke('db:verify-admin', password),
  getInventoryMovements: () => ipcRenderer.invoke('db:get-inventory-movements'),
  adjustStock: (data) => ipcRenderer.invoke('db:adjust-stock', data),
  createBackup: () => ipcRenderer.invoke('db:create-backup'),
  
  // Expenses
  getExpenses: (filters) => ipcRenderer.invoke('db:get-expenses', filters),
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
  clearTransactionalData: () => ipcRenderer.invoke('db:clear-transactional-data'),
  
  // Expose useful utils if needed
  onScan: (callback) => ipcRenderer.on('scan-barcode', callback),
});
