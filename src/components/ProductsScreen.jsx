import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';

const ProductsScreen = () => {
  const { products, refreshProducts } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  
  // State for adding new product
  const [newProduct, setNewProduct] = useState({
    name: '',
    barcode: '',
    buy_price: '',
    sell_price: '',
    stock_qty: ''
  });

  // State for inline editing
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  // --- Actions ---

  const generateBarcode = () => {
    // Generate a simple random 12-digit number for barcode
    const randomCode = Math.floor(100000000000 + Math.random() * 900000000000).toString();
    setNewProduct(prev => ({ ...prev, barcode: randomCode }));
  };

  const handleAddChange = (e) => {
    const { name, value } = e.target;
    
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
        
        if (res.action === 'updated') {
            alert('✅ تم تحديث بيانات المنتج وإضافة الكمية الجديدة للمخزون!');
        } else {
            // alert('✅ تم إضافة المنتج الجديد بنجاح'); // Optional: shorter feedback if needed
        }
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
    const { name, value } = e.target;
    setEditForm(prev => ({ ...prev, [name]: value }));
  };

  const saveEdit = async () => {
    try {
      const res = await window.api.updateProduct({
        ...editForm,
        buy_price: parseFloat(editForm.buy_price) || 0,
        sell_price: parseFloat(editForm.sell_price) || 0,
        stock_qty: parseInt(editForm.stock_qty) || 0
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

  // --- Filtering ---
  const filteredProducts = useMemo(() => {
    if (!searchTerm) return products;
    const lower = searchTerm.toLowerCase();
    return products.filter(p => 
      p.name.toLowerCase().includes(lower) || 
      p.barcode.includes(lower)
    );
  }, [products, searchTerm]);

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ margin: 0 }}>📦 إدارة المنتجات والمخزون</h2>
        <div style={{ position: 'relative' }}>
          <input
            type="text"
            placeholder="🔍 بحث بالاسم أو الباركود..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="input"
            style={{ width: '300px', paddingRight: '2.5rem' }}
          />
        </div>
      </div>

      {/* Add New Product Form */}
      <div className="card" style={{ marginBottom: '2rem', borderTop: '4px solid var(--primary)' }}>
        <h3 style={{ marginTop: 0, color: 'var(--text-secondary)' }}>✨ إضافة منتج جديد</h3>
        <form onSubmit={handleAddSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', alignItems: 'end' }}>
          
          <div className="form-group">
            <label>اسم المنتج <span style={{color: 'red'}}>*</span></label>
            <input name="name" value={newProduct.name} onChange={handleAddChange} className="input" placeholder="مثال: آيفون 13" required />
          </div>

          <div className="form-group">
            <label>الباركود <span style={{color: 'red'}}>*</span></label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input name="barcode" value={newProduct.barcode} onChange={handleAddChange} className="input" placeholder="Scan or Type" required />
              <button type="button" onClick={generateBarcode} className="btn-secondary" title="توليد باركود عشوائي">🎲</button>
            </div>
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
            <label>الرصيد / الكمية المضافة</label>
            <input name="stock_qty" type="number" value={newProduct.stock_qty} onChange={handleAddChange} className="input" placeholder="الكمية الجديدة" />
          </div>

          <button type="submit" className="btn btn-primary" style={{ height: '42px' }}>💾 حفظ المنتج</button>
        </form>
      </div>

      {/* Products Table */}
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="table">
          <thead>
            <tr>
              <th width="5%">#</th>
              <th width="25%">اسم المنتج</th>
              <th width="15%">الباركود</th>
              <th width="10%">التكلفة</th>
              <th width="10%">سعر البيع</th>
              <th width="10%">الكمية</th>
              <th width="10%">القيمة المخزنية</th>
              <th width="15%">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: '#888' }}>
                  لا توجد منتجات مطابقة للبحث 🕵️‍♂️
                </td>
              </tr>
            ) : (
              filteredProducts.map((p, idx) => {
                const isEditing = editingId === p.id;
                return (
                  <tr key={p.id} style={{ background: isEditing ? '#f9f9f9' : 'transparent' }}>
                    <td>{idx + 1}</td>
                    
                    {/* Name */}
                    <td>
                      {isEditing ? (
                        <input name="name" value={editForm.name} onChange={handleEditChange} className="input-sm" />
                      ) : p.name}
                    </td>

                    {/* Barcode */}
                    <td>
                      {isEditing ? (
                         <input name="barcode" value={editForm.barcode} onChange={handleEditChange} className="input-sm" />
                       ) : <span className="badge">{p.barcode}</span>}
                    </td>

                    {/* Buy Price */}
                    <td>
                      {isEditing ? (
                        <input name="buy_price" type="number" value={editForm.buy_price} onChange={handleEditChange} className="input-sm" style={{width: '80px'}} />
                      ) : `${p.buy_price}`}
                    </td>

                    {/* Sell Price */}
                    <td>
                      {isEditing ? (
                        <input name="sell_price" type="number" value={editForm.sell_price} onChange={handleEditChange} className="input-sm" style={{width: '80px'}} />
                      ) : <strong style={{color: 'var(--success)'}}>{p.sell_price}</strong>}
                    </td>

                    {/* Stock Qty */}
                    <td>
                      {isEditing ? (
                        <input name="stock_qty" type="number" value={editForm.stock_qty} onChange={handleEditChange} className="input-sm" style={{width: '60px'}} />
                      ) : (
                        <span style={{ 
                          color: p.stock_qty <= 5 ? 'red' : 'inherit', 
                          fontWeight: p.stock_qty <= 5 ? 'bold' : 'normal' 
                        }}>
                          {p.stock_qty}
                        </span>
                      )}
                    </td>

                    {/* Total Value (Calculated) */}
                    <td>
                      <small style={{ color: '#888' }}>
                        {(p.buy_price * p.stock_qty).toLocaleString()} ج.م
                      </small>
                    </td>

                    {/* Actions */}
                    <td>
                      {isEditing ? (
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button onClick={saveEdit} className="btn-success-sm" title="حفظ">✅</button>
                          <button onClick={cancelEditing} className="btn-secondary-sm" title="إلغاء">❌</button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button onClick={() => startEditing(p)} className="btn-icon" title="تعديل">✏️</button>
                          <button onClick={() => handleDelete(p.id)} className="btn-icon delete" title="حذف">🗑️</button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProductsScreen;
