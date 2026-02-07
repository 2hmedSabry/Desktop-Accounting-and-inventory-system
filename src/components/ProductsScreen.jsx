import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

const ProductsScreen = () => {
  const { products, refreshProducts } = useApp();
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    barcode: '',
    buy_price: '',
    sell_price: '',
    stock_qty: 0
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.barcode) return alert("الاسم والباركود مطلوبان");

    try {
      const api = window.api;
      if (editing) {
          // Edit logic placeholder
      } else {
        const res = await api.addProduct({
          ...formData,
          buy_price: parseFloat(formData.buy_price) || 0,
          sell_price: parseFloat(formData.sell_price) || 0,
          stock_qty: parseInt(formData.stock_qty) || 0
        });

        if (res.success) {
          setFormData({ name: '', barcode: '', buy_price: '', sell_price: '', stock_qty: 0 });
          refreshProducts();
        } else {
          alert('خطأ: ' + res.error);
        }
      }
    } catch (err) {
      alert('خطأ في الحفظ');
    }
  };

  const handleDelete = async (id) => {
    if (confirm('هل أنت متأكد من حذف المنتج؟')) {
      const res = await window.api.deleteProduct(id);
      if (res.success) {
        refreshProducts();
      } else {
        alert(res.error);
      }
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <h2>📦 إدارة المنتجات</h2>
      </div>

      <div className="card">
        <h3>إضافة منتج جديد</h3>
        <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr auto', gap: '1rem', alignItems: 'end' }}>
          <div>
            <label>الاسم</label>
            <input name="name" value={formData.name} onChange={handleChange} className="input" placeholder="اسم المنتج" />
          </div>
          <div>
            <label>الباركود</label>
            <input name="barcode" value={formData.barcode} onChange={handleChange} className="input" placeholder="امسح الباركود" />
          </div>
          <div>
            <label>سعر الشراء</label>
            <input name="buy_price" type="number" step="0.01" value={formData.buy_price} onChange={handleChange} className="input" placeholder="0.00" />
          </div>
          <div>
            <label>سعر البيع</label>
            <input name="sell_price" type="number" step="0.01" value={formData.sell_price} onChange={handleChange} className="input" placeholder="0.00" />
          </div>
          <div>
            <label>المخزون الأولي</label>
            <input name="stock_qty" type="number" value={formData.stock_qty} onChange={handleChange} className="input" placeholder="0" />
          </div>
          <button className="btn btn-primary" style={{ marginBottom: '0.5rem' }}>حفظ</button>
        </form>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>الاسم</th>
              <th>الباركود</th>
              <th>التكلفة</th>
              <th>السعر</th>
              <th>الكمية</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {products.map(p => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td>{p.name}</td>
                <td>{p.barcode}</td>
                <td style={{ direction: 'ltr' }}>{p.buy_price} ج.م</td>
                <td style={{ direction: 'ltr' }}>{p.sell_price} ج.م</td>
                <td style={{ color: p.stock_qty < 5 ? 'red' : 'inherit', fontWeight: 'bold' }}>{p.stock_qty}</td>
                <td>
                  <button className="btn btn-danger" onClick={() => handleDelete(p.id)}>حذف</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProductsScreen;
