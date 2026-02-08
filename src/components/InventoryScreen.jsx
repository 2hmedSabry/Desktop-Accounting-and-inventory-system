import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

const InventoryScreen = () => {
    const { products, refreshProducts, isAdmin } = useApp();
    const [movements, setMovements] = useState([]);

    if (!isAdmin) {
        return (
          <div style={{ textAlign: 'center', padding: '5rem', background: '#fff', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
            <h1 style={{ fontSize: '5rem', marginBottom: '1rem' }}>🔐</h1>
            <h2 style={{ color: '#111827' }}>هذه الشاشة للمدير فقط</h2>
            <p style={{ color: '#6b7280', marginBottom: '2rem' }}>يرجى تسجيل الدخول كمدير من القائمة الجانبية للوصول لحركات المخزن</p>
          </div>
        );
    }
    const [loading, setLoading] = useState(true);
    const [formData, setFormData] = useState({
        product_id: '',
        type: 'IN',
        qty: '',
        notes: ''
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const data = await window.api.getInventoryMovements();
            setMovements(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleAdjustStock = async (e) => {
        e.preventDefault();
        if (!formData.product_id || !formData.qty) return;

        const res = await window.api.adjustStock({
            product_id: parseInt(formData.product_id),
            type: formData.type,
            qty: parseFloat(formData.qty),
            notes: formData.notes
        });

        if (res.success) {
            setFormData({ product_id: '', type: 'IN', qty: '', notes: '' });
            loadData();
            refreshProducts(); // Update the main products state
            alert('✅ تم تحديث المخزون بنجاح');
        } else {
            alert('❌ خطأ: ' + res.error);
        }
    };

    const translateType = (type) => {
        switch(type) {
            case 'IN': return 'شراء (إضافة)';
            case 'OUT': return 'بيع (خصم)';
            case 'RETURN': return 'مرتجع مبيعات';
            case 'ADJUST': return 'تعديل مخزني';
            default: return type;
        }
    };

    // Calculate Stats
    const lowStockItems = products.filter(p => p.stock_qty <= (p.min_stock_level || 5));
    const totalInventoryValue = products.reduce((sum, p) => sum + ((p.buy_price || 0) * p.stock_qty), 0);

    return (
        <div className="fade-in">
            <h2 style={{ marginBottom: '1.5rem', color: '#111827' }}>📦 حركات وعمليات المخزن</h2>

            {/* Quick Stats & Action Bar */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.5rem', marginBottom: '2rem' }}>
                
                {/* Dashboard Cards */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div className="card" style={{ borderRight: '5px solid #ef4444', padding: '1rem' }}>
                        <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>⚠️ أصناف أوشكت على النفاد</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#dc2626' }}>{lowStockItems.length} صنف</div>
                    </div>
                    <div className="card" style={{ borderRight: '5px solid #3b82f6', padding: '1rem' }}>
                        <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>💰 إجمالي قيمة بضاعة المحل</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2563eb' }}>{totalInventoryValue.toLocaleString()} ج.م</div>
                    </div>
                </div>

                {/* Stock In Form */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <h3 style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1rem' }}>➕ توريد / تعديل بضاعة سريع</h3>
                    <form onSubmit={handleAdjustStock} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: '10px' }}>
                        <select 
                            className="input"
                            value={formData.product_id}
                            onChange={(e) => setFormData({...formData, product_id: e.target.value})}
                            required
                        >
                            <option value="">اختر المنتج...</option>
                            {products.map(p => (
                                <option key={p.id} value={p.id}>{p.name} ({p.stock_qty})</option>
                            ))}
                        </select>
                        <select 
                            className="input"
                            value={formData.type}
                            onChange={(e) => setFormData({...formData, type: e.target.value})}
                        >
                            <option value="IN">توريد (+)</option>
                            <option value="OUT">صرف (-)</option>
                            <option value="ADJUST">تسوية</option>
                        </select>
                        <input 
                            type="number" 
                            className="input" 
                            placeholder="الكمية"
                            value={formData.qty}
                            onChange={(e) => setFormData({...formData, qty: e.target.value})}
                            required
                        />
                        <button type="submit" className="btn btn-primary">حفظ</button>
                    </form>
                    <div style={{ marginTop: '5px', fontSize: '0.75rem', color: '#9ca3af' }}>
                        * أدخل الكمية التي تريد إضافتها أو خصمها من المخزن.
                    </div>
                </div>
            </div>

            {/* Detailed Movements Table */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '1rem', background: '#f9fafb', borderBottom: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontSize: '1.1rem' }}>📜 سجل حركات المخزن</h3>
                    <button onClick={loadData} className="btn-icon">🔄</button>
                </div>
                <div className="table-container" style={{ maxHeight: '500px' }}>
                    <table className="table">
                        <thead>
                            <tr>
                                <th>التاريخ</th>
                                <th>اسم الصنف</th>
                                <th>نوع الحركة</th>
                                <th>الكمية</th>
                                <th>المرجع/ملاحظات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>جاري التحميل...</td></tr>
                            ) : movements.length === 0 ? (
                                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>لا يوجد حركات مسجلة</td></tr>
                            ) : (
                                movements.map(m => (
                                    <tr key={m.id}>
                                        <td style={{ fontSize: '0.85rem' }}>{new Date(m.date).toLocaleString('ar-EG')}</td>
                                        <td style={{ fontWeight: 600 }}>{m.product_name}</td>
                                        <td>
                                            <span style={{ 
                                                padding: '2px 8px',
                                                borderRadius: '4px',
                                                fontSize: '0.8rem',
                                                background: m.type === 'IN' || m.type === 'RETURN' ? '#ecfdf5' : m.type === 'OUT' ? '#fef2f2' : '#eff6ff',
                                                color: m.type === 'IN' || m.type === 'RETURN' ? '#059669' : m.type === 'OUT' ? '#dc2626' : '#2563eb',
                                                fontWeight: 'bold'
                                            }}>
                                                {translateType(m.type)}
                                            </span>
                                        </td>
                                        <td style={{ fontWeight: 'bold' }}>
                                            {m.type === 'OUT' ? '-' : '+'}{m.qty}
                                        </td>
                                        <td style={{ fontSize: '0.85rem', color: '#6b7280' }}>
                                            {m.reference_id ? (typeof m.reference_id === 'number' ? `فاتورة #${m.reference_id}` : m.reference_id) : '-'}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Low Stock Highlight Section */}
            {lowStockItems.length > 0 && (
                <div className="card" style={{ marginTop: '2rem', border: '1px solid #fee2e2', background: '#fffafb' }}>
                    <h3 style={{ marginTop: 0, color: '#dc2626', fontSize: '1rem' }}>🚨 تنبيه: نواقص يجب توفيرها فوراً</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                        {lowStockItems.map(p => (
                            <div key={p.id} style={{ background: '#fff', border: '1px solid #fecaca', padding: '5px 10px', borderRadius: '6px', fontSize: '0.85rem' }}>
                                <strong>{p.name}</strong>: <span style={{ color: '#dc2626' }}>{p.stock_qty} قطعة</span>
                                <span style={{ color: '#9ca3af', fontSize: '0.75rem', marginRight: '5px' }}>(حد الطلب: {p.min_stock_level})</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default InventoryScreen;
