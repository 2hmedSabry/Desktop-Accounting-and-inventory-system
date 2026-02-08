import React, { useState, useMemo, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { useApp } from '../context/AppContext';
import BarcodeLabel from './BarcodeLabel';

const ProductsScreen = () => {
  const { products, refreshProducts, isAdmin } = useApp();
  const [searchTerm, setSearchTerm] = useState('');

  if (!isAdmin) {
    return (
      <div style={{ textAlign: 'center', padding: '5rem', background: '#fff', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
        <h1 style={{ fontSize: '5rem', marginBottom: '1rem' }}>🔐</h1>
        <h2 style={{ color: '#111827' }}>هذه الشاشة للمدير فقط</h2>
        <p style={{ color: '#6b7280', marginBottom: '2rem' }}>يرجى تسجيل الدخول كمدير من القائمة الجانبية للوصول لتعريف الأصناف</p>
      </div>
    );
  }
  
  // State for adding new product
  const [newProduct, setNewProduct] = useState({
    name: '',
    barcode: '',
    buy_price: '',
    sell_price: '',
    stock_qty: ''
  });

  // Print Handling
  const printRef = useRef();
  const [printProduct, setPrintProduct] = useState(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Product Label',
  });

  const triggerPrint = (product) => {
    setPrintProduct(product);
    // Give React time to render the hidden component with new data
    setTimeout(() => {
      handlePrint();
    }, 200);
  };


  // State for inline editing
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  // --- Actions ---

  const generateBarcode = () => {
    // Generate a simple random 12-digit number for barcode
    const randomCode = Math.floor(100000000000 + Math.random() * 900000000000).toString();
    setNewProduct(prev => ({ ...prev, barcode: randomCode }));
  };

  // Helper to convert Arabic digits to English
  const toEnglishDigits = (str) => {
    return str.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  };

  const handleAddChange = (e) => {
    let { name, value } = e.target;
    
    // Auto-convert numbers for price/qty/barcode fields
    if (['buy_price', 'sell_price', 'stock_qty', 'barcode'].includes(name)) {
      value = toEnglishDigits(value);
    }
    
    // Update state first
    setNewProduct(prev => {
      const updated = { ...prev, [name]: value };
      
      // If barcode changed, check for existing product to autofill
      if (name === 'barcode') {
        const existing = products.find(p => p.barcode === value);
        if (existing) {
          // Found! Autofill details but keep stock as typed (or empty if not typed yet)
          updated.name = existing.name;
          updated.buy_price = existing.buy_price;
          updated.sell_price = existing.sell_price;
          // We don't autofill stock_qty because user wants to ADD to it, not replace it.
          // Optional: You could show a UI hint that product exists.
        }
      }
      return updated; 
    });
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!newProduct.name || !newProduct.barcode) return alert("⚠️ الاسم والباركود مطلوبان!");

    try {
      const res = await window.api.addProduct({
        ...newProduct,
        buy_price: parseFloat(newProduct.buy_price) || 0,
        sell_price: parseFloat(newProduct.sell_price) || 0,
        stock_qty: parseInt(newProduct.stock_qty) || 0
      });

      if (res.success) {
        setNewProduct({ name: '', barcode: '', buy_price: '', sell_price: '', stock_qty: '' });
        refreshProducts();
        alert('✅ تم إضافة المنتج الجديد بنجاح');
      } else {
        alert('❌ خطأ: ' + res.error);
      }
    } catch (err) {
      alert('❌ حدث خطأ أثناء الحفظ');
    }
  };

  const startEditing = (product) => {
    setEditingId(product.id);
    setEditForm({ ...product });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleEditChange = (e) => {
    let { name, value } = e.target;
    if (['buy_price', 'sell_price', 'stock_qty', 'barcode'].includes(name)) {
      value = toEnglishDigits(value);
    }
    setEditForm(prev => ({ ...prev, [name]: value }));
  };

  const saveEdit = async () => {
    try {
      const res = await window.api.updateProduct({
        ...editForm,
        buy_price: parseFloat(editForm.buy_price) || 0,
        sell_price: parseFloat(editForm.sell_price) || 0,
        category: editForm.category || '',
        min_stock_level: parseInt(editForm.min_stock_level) || 0
      });
      
      if (res.success) {
        setEditingId(null);
        refreshProducts();
      } else {
        alert('❌ فشل التحديث: ' + res.error);
      }
    } catch (err) {
      console.error(err);
      alert('❌ حدث خطأ أثناء التحديث');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('🗑️ هل أنت متأكد من حذف هذا المنتج نهائياً؟')) {
      const res = await window.api.deleteProduct(id);
      if (res.success) {
        refreshProducts();
      } else {
        alert('❌ لا يمكن الحذف: ' + res.error);
      }
    }
  };

  // --- Filtering, Sorting & Stats ---
  const [filterType, setFilterType] = useState('ALL'); // ALL, LOW_STOCK, OUT_OF_STOCK
  const [sortConfig, setSortConfig] = useState({ key: 'id', direction: 'desc' });
  const [selectedProducts, setSelectedProducts] = useState(new Set());

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const toggleSelect = (id) => {
    const newSelected = new Set(selectedProducts);
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
    setSelectedProducts(newSelected);
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedProducts(new Set(filteredProducts.map(p => p.id)));
    } else {
      setSelectedProducts(new Set());
    }
  };

  const filteredProducts = useMemo(() => {
    let result = products;

    // 1. Text Search
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter(p => 
        (p.name && p.name.toLowerCase().includes(lower)) || 
        (p.barcode && p.barcode.includes(lower)) ||
        (p.category && p.category.toLowerCase().includes(lower))
      );
    }

    // 2. Category/Status Filter
    if (filterType === 'LOW_STOCK') {
      result = result.filter(p => p.stock_qty > 0 && p.stock_qty <= (p.min_stock_level || 5));
    } else if (filterType === 'OUT_OF_STOCK') {
      result = result.filter(p => p.stock_qty === 0);
    }

    // 3. Sorting
    if (sortConfig.key) {
      result = [...result].sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }

    return result;
  }, [products, searchTerm, filterType, sortConfig]);

  // Statistics
  const stats = useMemo(() => {
    const totalItems = products.length;
    const lowStockItems = products.filter(p => p.stock_qty <= (p.min_stock_level || 5)).length; 
    const totalValue = products.reduce((sum, p) => sum + (p.buy_price * p.stock_qty), 0);
    return { totalItems, lowStockItems, totalValue };
  }, [products]);


  // Column Visibility State
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    name: true,
    barcode: true,
    category: true,
    buy_price: true,
    sell_price: true,
    stock_qty: true,
    total_value: true,
    actions: true
  });

  const toggleColumn = (col) => {
    setVisibleColumns(prev => ({ ...prev, [col]: !prev[col] }));
  };

  // Toggle Add Form
  const [showAddForm, setShowAddForm] = useState(false);

  return (
    <div className="fade-in" style={{ paddingBottom: '2rem' }}>
      {/* 1. Header & Stats */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
           <h2 style={{ margin: 0, fontSize: '1.8rem', color: '#111827' }}>🔖 تعريف وتكويد الأصناف</h2>
           <p style={{ margin: '0.5rem 0 0 0', color: '#6b7280' }}>إدارة شاملة لجميع الأصناف والمتابعة الحية</p>
        </div>
        <button 
          className="btn btn-primary" 
          onClick={() => setShowAddForm(!showAddForm)}
          style={{ padding: '0.75rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
           {showAddForm ? '❌ إغلاق النموذج' : '✨ إضافة منتج جديد'}
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>📦</div>
          <div className="stat-info">
            <h4>إجمالي الأصناف</h4>
            <strong>{stats.totalItems}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#fef2f2', color: '#ef4444' }}>⚠️</div>
          <div className="stat-info">
            <h4>النواقص</h4>
            <strong style={{ color: stats.lowStockItems > 0 ? '#ef4444' : '#111827' }}>{stats.lowStockItems}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#ecfdf5', color: '#10b981' }}>�</div>
          <div className="stat-info">
            <h4>قيمة المخزون</h4>
            <strong>{stats.totalValue.toLocaleString()} <small style={{ fontSize: '0.9rem', color: '#6b7280' }}>ج.م</small></strong>
          </div>
        </div>
      </div>

      {/* 2. Add Form (Collapsible) */}
      {showAddForm && (
        <div className="card fade-in" style={{ marginBottom: '2rem', border: '1px solid var(--primary)', background: '#f8fafc' }}>
          <h3 style={{ marginTop: 0, marginBottom: '1.5rem', color: 'var(--primary)' }}>✨ تعريف صنف جديد بكود مخصص</h3>
          <form onSubmit={handleAddSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', alignItems: 'end' }}>
            
            <div className="form-group">
              <label>الباركود <span style={{color: 'red'}}>*</span></label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input 
                  name="barcode" 
                  value={newProduct.barcode} 
                  onChange={handleAddChange} 
                  className="input" 
                  placeholder="مسح / كتابة" 
                  style={{ height: '42px' }}
                  required 
                  autoFocus 
                />
                <button 
                  type="button" 
                  onClick={generateBarcode} 
                  className="btn-secondary" 
                  title="توليد تلقائي"
                  style={{ height: '42px', width: '42px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}
                >
                  🎲
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>اسم المنتج <span style={{color: 'red'}}>*</span></label>
              <input name="name" value={newProduct.name} onChange={handleAddChange} className="input" placeholder="اسم الصنف" required />
            </div>

            <div className="form-group">
              <label>سعر الشراء (التكلفة)</label>
              <input name="buy_price" type="number" step="0.1" value={newProduct.buy_price} onChange={handleAddChange} className="input" placeholder="0.00" />
            </div>

            <div className="form-group">
              <label>سعر البيع</label>
              <input name="sell_price" type="number" step="0.1" value={newProduct.sell_price} onChange={handleAddChange} className="input" placeholder="0.00" />
            </div>

            <div className="form-group">
              <label>الرصيد الافتتاحي (أول مرة فقط)</label>
              <input name="stock_qty" type="number" value={newProduct.stock_qty} onChange={handleAddChange} className="input" placeholder="0" />
            </div>

            <button type="submit" className="btn btn-primary" style={{ height: '42px', justifySelf: 'start', width: '100%' }}>💾 حفظ البيانات</button>
          </form>
        </div>
      )}

      {/* 3. Toolbar & Table */}
      <div>
        <div className="action-bar">
          <div className="filter-group">
            <button className={`filter-btn ${filterType === 'ALL' ? 'active' : ''}`} onClick={() => setFilterType('ALL')}>جميع المنتجات</button>
            <button className={`filter-btn ${filterType === 'LOW_STOCK' ? 'active' : ''}`} onClick={() => setFilterType('LOW_STOCK')}>⚠️ نواقص المخزون</button>
            <button className={`filter-btn ${filterType === 'OUT_OF_STOCK' ? 'active' : ''}`} onClick={() => setFilterType('OUT_OF_STOCK')}>🚫 نفذت</button>
            
            <button className="filter-btn" style={{ marginRight: '1rem', border: '1px solid #10b981', color: '#10b981' }} onClick={() => {
               // Export Logic
               const headers = ['المعرف', 'اسم المنتج', 'الباركود', 'التكلفة', 'السعر', 'الكمية', 'القسم'];
               const csvContent = [
                 headers.join(','),
                 ...filteredProducts.map(p => [
                    p.id, 
                    `"${p.name.replace(/"/g, '""')}"`, // Escape quotes
                    `"${p.barcode}"`, 
                    p.buy_price, 
                    p.sell_price, 
                    p.stock_qty,
                    `"${p.category || ''}"`
                 ].join(','))
               ].join('\n');
               
               const blob = new Blob(["\ufeff" + csvContent], { type: 'text/csv;charset=utf-8;' }); // BOM for Excel Arabic
               const link = document.createElement("a");
               link.href = URL.createObjectURL(blob);
               link.download = `products_export_${new Date().toISOString().slice(0,10)}.csv`;
               link.click();
            }}>
                📊 تصدير Excel
            </button>

            <input 
              type="file" 
              id="excel-import-input" 
              accept=".csv,.xlsx,.xls" 
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                
                const reader = new FileReader();
                reader.onload = async (event) => {
                  try {
                    const text = event.target.result;
                    const lines = text.split('\n').filter(l => l.trim());
                    
                    // Skip header row
                    const dataLines = lines.slice(1);
                    let successCount = 0;
                    let errorCount = 0;
                    
                    for (const line of dataLines) {
                      // Simple CSV parsing (handles quoted fields)
                      const matches = line.match(/(".*?"|[^,]+)(?=\s*,|\s*$)/g);
                      if (!matches || matches.length < 3) continue;
                      
                      const [name, barcode, buy_price, sell_price, stock_qty, category] = matches.map(m => m.replace(/^"|"$/g, '').trim());
                      
                      if (!name || !barcode) continue;
                      
                      try {
                        await window.api.addProduct({
                          name,
                          barcode,
                          buy_price: parseFloat(buy_price) || 0,
                          sell_price: parseFloat(sell_price) || 0,
                          stock_qty: parseInt(stock_qty) || 0,
                          category: category || null,
                          min_stock_level: 5
                        });
                        successCount++;
                      } catch (err) {
                        errorCount++;
                      }
                    }
                    
                    refreshProducts();
                    alert(`✅ تم استيراد ${successCount} منتج بنجاح!\n${errorCount > 0 ? `⚠️ فشل ${errorCount} منتج` : ''}`);
                    e.target.value = ''; // Reset input
                  } catch (err) {
                    alert('❌ خطأ في قراءة الملف: ' + err.message);
                  }
                };
                reader.readAsText(file, 'UTF-8');
              }}
            />

            <button className="filter-btn" style={{ marginRight: '0.5rem', border: '1px solid #3b82f6', color: '#3b82f6' }} onClick={() => {
               document.getElementById('excel-import-input').click();
            }}>
                📥 استيراد Excel
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', height: '38px' }}>
            {/* Search Input Container */}
            <div style={{ position: 'relative', height: '100%', display: 'flex' }}>
                <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', zIndex: 1, pointerEvents: 'none' }}>🔍</span>
                <input
                  type="text"
                  placeholder="بحث سريع..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(toEnglishDigits(e.target.value))}
                  className="input"
                  style={{ width: '280px', height: '100%', paddingRight: '2.5rem', borderRadius: '8px', fontSize: '0.9rem' }}
                />
            </div>
            
            {/* Column Visibility Toggle */}
            <div style={{ position: 'relative', height: '100%' }}>
                <button 
                    onClick={() => setShowColumnMenu(!showColumnMenu)} 
                    className="btn-secondary"
                    style={{ height: '100%', width: '38px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px' }}
                    title="تخصيص الأعمدة"
                >
                    ⚙️
                </button>
                
                {showColumnMenu && (
                    <div className="card fade-in" style={{ 
                        position: 'absolute', 
                        top: '100%', 
                        left: '0', 
                        width: '200px', 
                        zIndex: 100, 
                        marginTop: '0.5rem',
                        padding: '1rem',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                        border: '1px solid var(--border)'
                    }}>
                        <h4 style={{ marginTop: 0, marginBottom: '0.5rem', fontSize: '0.9rem', color: '#6b7280' }}>إظهار الأعمدة</h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                           <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
                               <input type="checkbox" checked={visibleColumns.name} onChange={() => toggleColumn('name')} /> اسم المنتج
                           </label>
                           <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
                               <input type="checkbox" checked={visibleColumns.barcode} onChange={() => toggleColumn('barcode')} /> الباركود
                           </label>
                           <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
                               <input type="checkbox" checked={visibleColumns.category} onChange={() => toggleColumn('category')} /> القسم
                           </label>
                           <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
                               <input type="checkbox" checked={visibleColumns.buy_price} onChange={() => toggleColumn('buy_price')} /> التكلفة
                           </label>
                           <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
                               <input type="checkbox" checked={visibleColumns.sell_price} onChange={() => toggleColumn('sell_price')} /> سعر البيع
                           </label>
                           <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
                               <input type="checkbox" checked={visibleColumns.stock_qty} onChange={() => toggleColumn('stock_qty')} /> المخزون
                           </label>
                           <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
                               <input type="checkbox" checked={visibleColumns.total_value} onChange={() => toggleColumn('total_value')} /> القيمة المخزنية
                           </label>
                           <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
                               <input type="checkbox" checked={visibleColumns.actions} onChange={() => toggleColumn('actions')} /> إجراءات
                           </label>
                        </div>
                    </div>
                )}
            </div>
          </div>
        </div>

        {selectedProducts.size > 0 && (
          <div className="fade-in" style={{ 
            background: '#eff6ff', 
            border: '1px solid #bfdbfe', 
            padding: '1rem', 
            borderRadius: '8px', 
            marginBottom: '1rem', 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center' 
          }}>
            <strong style={{ color: '#1e40af' }}>تم تحديد {selectedProducts.size} منتج</strong>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-primary" onClick={async () => {
                // Bulk Print Barcodes
                const selectedProductsData = products.filter(p => selectedProducts.has(p.id));
                if (selectedProductsData.length === 0) return;
                
                // Print each product sequentially
                for (const product of selectedProductsData) {
                  setPrintProduct(product);
                  await new Promise(resolve => setTimeout(resolve, 300));
                  handlePrint();
                  await new Promise(resolve => setTimeout(resolve, 500));
                }
                
                alert(`✅ تم طباعة ${selectedProductsData.length} باركود`);
              }}>🖨️ طباعة الباركود</button>
              
              <button className="btn btn-danger" onClick={async () => {
                if(window.confirm(`⚠️ هل أنت متأكد من حذف ${selectedProducts.size} منتج؟\n\nملاحظة: لن يتم حذف المنتجات التي لديها مخزون.`)) {
                   const idsArray = Array.from(selectedProducts);
                   const res = await window.api.bulkDeleteProducts(idsArray);
                   
                   if (res.success) {
                     alert(`✅ تم حذف ${res.deletedCount} منتج بنجاح!`);
                     setSelectedProducts(new Set());
                     refreshProducts();
                   } else {
                     alert('❌ ' + res.error);
                   }
                }
              }}>🗑️ حذف المحدد</button>
              
              <button className="btn btn-secondary" onClick={() => setSelectedProducts(new Set())}>إلغاء التحديد</button>
            </div>
          </div>
        )}

        <div className="table-container expandable">
          <table className="table">
            <thead>
              <tr>
                <th width="3%" style={{ textAlign: 'center' }}>
                  <input 
                    type="checkbox" 
                    onChange={handleSelectAll} 
                    checked={filteredProducts.length > 0 && selectedProducts.size === filteredProducts.length}
                    style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                  />
                </th>
                <th width="5%">#</th>
                
                {visibleColumns.name && (
                  <th width="20%" style={{ textAlign: 'start', cursor: 'pointer' }} onClick={() => handleSort('name')}>
                    اسم المنتج {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                )}
                
                {visibleColumns.barcode && (
                  <th width="15%" style={{ textAlign: 'start', cursor: 'pointer' }} onClick={() => handleSort('barcode')}>
                    الباركود {sortConfig.key === 'barcode' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                )}
                
                {visibleColumns.category && (
                  <th width="12%" style={{ textAlign: 'start', cursor: 'pointer' }} onClick={() => handleSort('category')}>
                    القسم {sortConfig.key === 'category' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                )}
                
                {visibleColumns.buy_price && (
                  <th width="10%" style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => handleSort('buy_price')}>
                    التكلفة {sortConfig.key === 'buy_price' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                )}
                
                {visibleColumns.sell_price && (
                  <th width="10%" style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => handleSort('sell_price')}>
                    بيع {sortConfig.key === 'sell_price' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                )}
                
                {visibleColumns.stock_qty && (
                  <th width="10%" style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => handleSort('stock_qty')}>
                    المخزون {sortConfig.key === 'stock_qty' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                )}
                
                {visibleColumns.total_value && (
                  <th width="10%" style={{ textAlign: 'center' }}>القيمة</th>
                )}
                
                {visibleColumns.actions && <th width="15%" style={{ textAlign: 'end' }}>إجراءات</th>}
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="10" style={{ textAlign: 'center', padding: '3rem', color: '#9ca3af' }}>
                    <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📭</div>
                    لا توجد منتجات مطابقة للبحث أو الفلتر الحالي
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p, idx) => {
                  const isEditing = editingId === p.id;
                  const isSelected = selectedProducts.has(p.id);
                  const minStock = p.min_stock_level || 5;
                  
                  const stockStatus = p.stock_qty === 0 ? 'danger' 
                                    : p.stock_qty <= minStock ? 'warning' 
                                    : 'success';
                  const stockLabel = p.stock_qty === 0 ? 'نفذت' 
                                   : p.stock_qty <= minStock ? 'منخفض' 
                                   : 'متوفر';

                  return (
                    <tr key={p.id} style={{ backgroundColor: isSelected ? '#eff6ff' : 'transparent' }}>
                      <td style={{ textAlign: 'center' }}>
                        <input 
                          type="checkbox" 
                          checked={isSelected} 
                          onChange={() => toggleSelect(p.id)}
                          style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                        />
                      </td>

                      <td style={{ color: '#9ca3af' }}>{idx + 1}</td>
                      
                      {/* Name */}
                      {visibleColumns.name && (
                        <td style={{ textAlign: 'start' }}>
                          {isEditing ? (
                            <input name="name" value={editForm.name} onChange={handleEditChange} className="input-sm" autoFocus />
                          ) : <span style={{ fontWeight: 500, color: '#111827' }}>{p.name}</span>}
                        </td>
                      )}

                      {/* Barcode */}
                      {visibleColumns.barcode && (
                        <td style={{ textAlign: 'start' }}>
                          {isEditing ? (
                             <input name="barcode" value={editForm.barcode} onChange={handleEditChange} className="input-sm" />
                           ) : <span style={{ fontFamily: 'monospace', background: '#f3f4f6', padding: '2px 6px', borderRadius: '4px' }}>{p.barcode}</span>}
                        </td>
                      )}

                      {/* Category */}
                      {visibleColumns.category && (
                        <td style={{ textAlign: 'start' }}>
                          {isEditing ? (
                             <input name="category" value={editForm.category || ''} onChange={handleEditChange} className="input-sm" placeholder="القسم" />
                           ) : <span style={{ fontSize: '0.85rem', color: '#6b7280', background: '#f9fafb', padding: '2px 8px', borderRadius: '4px' }}>{p.category || '-'}</span>}
                        </td>
                      )}

                      {/* Buy Price */}
                      {visibleColumns.buy_price && (
                        <td style={{ textAlign: 'center' }}>
                          {isEditing ? (
                            <input name="buy_price" type="number" value={editForm.buy_price} onChange={handleEditChange} className="input-sm" style={{width: '70px', textAlign: 'center'}} />
                          ) : <span style={{ color: '#6b7280' }}>{p.buy_price}</span>}
                        </td>
                      )}

                      {/* Sell Price */}
                      {visibleColumns.sell_price && (
                        <td style={{ textAlign: 'center' }}>
                          {isEditing ? (
                            <input name="sell_price" type="number" value={editForm.sell_price} onChange={handleEditChange} className="input-sm" style={{width: '70px', textAlign: 'center'}} />
                          ) : <strong style={{color: '#10b981'}}>{p.sell_price}</strong>}
                        </td>
                      )}

                      {/* Stock Qty */}
                      {visibleColumns.stock_qty && (
                        <td style={{ textAlign: 'center' }}>
                          {isEditing ? (
                             <div style={{ fontSize: '0.8rem', color: '#9ca3af' }}>تعديل من شاشة المخزن</div>
                          ) : (
                            <span 
                                className={`status-badge ${stockStatus}`} 
                                style={{ 
                                  fontSize: '0.85rem', 
                                  padding: '0.3rem 0.8rem', 
                                  display: 'inline-flex', 
                                  alignItems: 'center', 
                                  justifyContent: 'center',
                                  gap: '0.4rem',
                                  minWidth: '80px' // Ensure uniform width
                                }}
                            >
                              <span key={p.stock_qty} className="flash-update" style={{ fontWeight: '800', fontSize: '1rem', display: 'inline-block' }}>{p.stock_qty}</span>
                              <small style={{ fontWeight: '500', opacity: 0.9 }}>{stockLabel}</small>
                            </span>
                          )}
                        </td>
                      )}

                      {/* Total Value */}
                      {visibleColumns.total_value && (
                        <td style={{ textAlign: 'center' }}>
                          <small style={{ color: '#6b7280' }}>
                            {(p.buy_price * p.stock_qty).toLocaleString()}
                          </small>
                        </td>
                      )}

                      {/* Actions */}
                      {visibleColumns.actions && (
                        <td style={{ textAlign: 'end' }}>
                          {isEditing ? (
                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                              <button onClick={saveEdit} className="btn-success-sm" title="حفظ">✅ حفظ</button>
                              <button onClick={cancelEditing} className="btn-secondary-sm" title="إلغاء">❌</button>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                              <button onClick={() => triggerPrint(p)} className="btn-icon" title="طباعة باركود">🖨️</button>
                              <button onClick={() => startEditing(p)} className="btn-icon" title="تعديل سريع">✏️</button>
                              <button onClick={() => handleDelete(p.id)} className="btn-icon delete" title="حذف نهائي">🗑️</button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Hidden Print Component */}
      <BarcodeLabel ref={printRef} product={printProduct} />
    </div>
  );
};


export default ProductsScreen;
