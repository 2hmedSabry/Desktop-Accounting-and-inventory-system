import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

const ExpensesScreen = () => {
  const { isAdmin } = useApp();
  const [expenses, setExpenses] = useState([]);

  if (!isAdmin) {
    return (
      <div style={{ textAlign: 'center', padding: '5rem', background: '#fff', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
        <h1 style={{ fontSize: '5rem', marginBottom: '1rem' }}>🔐</h1>
        <h2 style={{ color: '#111827' }}>هذه الشاشة للمدير فقط</h2>
        <p style={{ color: '#6b7280', marginBottom: '2rem' }}>يرجى تسجيل الدخول كمدير من القائمة الجانبية للوصول للمصروفات</p>
      </div>
    );
  }
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    title: '',
    amount: '',
    category: 'عام',
    notes: ''
  });

  const categories = ['عام', 'إيجار', 'كهرباء', 'مياه', 'إنترنت', 'رواتب', 'صيانة', 'مشتريات أخرى'];

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      if (!window.api || !window.api.getExpenses) {
        console.error("API not ready yet");
        return;
      }
      const data = await window.api.getExpenses();
      setExpenses(data || []);
    } catch (err) {
      console.error("Failed to fetch expenses:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.amount) return;

    const res = await window.api.addExpense({
      ...formData,
      amount: parseFloat(formData.amount)
    });

    if (res.success) {
      setFormData({ title: '', amount: '', category: 'عام', notes: '' });
      fetchExpenses();
      alert('✅ تم إضافة المصروف بنجاح');
    } else {
      alert('❌ خطأ: ' + res.error);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('⚠️ هل أنت متأكد من حذف هذا المصروف؟')) {
      await window.api.deleteExpense(id);
      fetchExpenses();
    }
  };

  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ margin: 0, color: '#111827' }}>💸 إدارة المصروفات</h2>
        <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '0.5rem 1rem', borderRadius: '8px', fontWeight: 'bold' }}>
          إجمالي المصروفات: {totalExpenses.toFixed(2)} ج.م
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.5rem' }}>
        {/* Form */}
        <div className="card">
          <h3 style={{ marginTop: 0, marginBottom: '1.25rem', fontSize: '1.1rem' }}>➕ إضافة مصروف جديد</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label>وصف المصروف</label>
              <input 
                type="text" 
                className="input" 
                placeholder="مثلاً: فاتورة الكهرباء"
                value={formData.title}
                onChange={(e) => setFormData({...formData, title: e.target.value})}
                required
              />
            </div>
            
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>المبلغ (ج.م)</label>
                <input 
                  type="number" 
                  step="0.01"
                  className="input" 
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({...formData, amount: e.target.value})}
                  required
                />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>التصنيفات</label>
                <select 
                  className="input"
                  value={formData.category}
                  onChange={(e) => setFormData({...formData, category: e.target.value})}
                >
                  {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label>ملاحظات (اختياري)</label>
              <textarea 
                className="input" 
                rows="3"
                style={{ resize: 'none' }}
                value={formData.notes}
                onChange={(e) => setFormData({...formData, notes: e.target.value})}
              ></textarea>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.75rem' }}>حفظ المصروف</button>
          </form>
        </div>

        {/* List */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-container" style={{ maxHeight: 'calc(100vh - 250px)' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>الوصف</th>
                  <th>التصنيف</th>
                  <th>المبلغ</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>جاري التحميل...</td></tr>
                ) : expenses.length === 0 ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>لا يوجد مصروفات مسجلة</td></tr>
                ) : (
                  expenses.map(exp => (
                    <tr key={exp.id}>
                      <td style={{ fontSize: '0.85rem' }}>{new Date(exp.date).toLocaleDateString('ar-EG')}</td>
                      <td>
                        <strong>{exp.title}</strong>
                        {exp.notes && <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>{exp.notes}</div>}
                      </td>
                      <td><span className="badge">{exp.category}</span></td>
                      <td style={{ fontWeight: 'bold', color: '#b91c1c' }}>{exp.amount.toFixed(2)} ج.م</td>
                      <td>
                        <button 
                          onClick={() => handleDelete(exp.id)} 
                          className="btn-icon delete"
                          title="حذف"
                        >🗑️</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExpensesScreen;
