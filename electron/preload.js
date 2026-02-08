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
  
  // Expose useful utils if needed
  onScan: (callback) => ipcRenderer.on('scan-barcode', callback),
});
