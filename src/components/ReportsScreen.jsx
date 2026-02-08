import React, { useState, useEffect } from 'react';

const ReportsScreen = () => {
    const [sales, setSales] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        salesToday: 0,
        salesMonth: 0,
        expensesToday: 0,
        expensesMonth: 0,
        profitToday: 0,
        profitMonth: 0
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const salesData = await window.api.getSalesReport();
            const expensesData = await window.api.getExpenses();
            
            setSales(salesData || []);
            setExpenses(expensesData || []);

            const now = new Date();
            const todayStr = now.toDateString();
            const thisMonth = now.getMonth();
            const thisYear = now.getFullYear();

            let sToday = 0, sMonth = 0;
            let eToday = 0, eMonth = 0;

            salesData.forEach(s => {
                const d = new Date(s.date);
                if (d.toDateString() === todayStr) sToday += s.total;
                if (d.getMonth() === thisMonth && d.getFullYear() === thisYear) sMonth += s.total;
            });

            expensesData.forEach(e => {
                const d = new Date(e.date);
                if (d.toDateString() === todayStr) eToday += e.amount;
                if (d.getMonth() === thisMonth && d.getFullYear() === thisYear) eMonth += e.amount;
            });

            setStats({
                salesToday: sToday,
                salesMonth: sMonth,
                expensesToday: eToday,
                expensesMonth: eMonth,
                profitToday: sToday - eToday,
                profitMonth: sMonth - eMonth
            });
        } catch (err) {
            console.error("Error loading report data:", err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0, color: '#111827' }}>📊 التقارير المالية</h2>
                <button onClick={loadData} className="btn-icon" title="تحديث البيانات">🔄</button>
            </div>
            
            {/* Stats Cards */}
            <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                {/* Sales Card */}
                <div className="card" style={{ borderRight: '5px solid #10b981', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>إجمالي المبيعات (هذا الشهر)</div>
                    <div style={{ fontSize: '2.25rem', fontWeight: '900', color: '#059669' }}>{stats.salesMonth.toFixed(2)} <small style={{ fontSize: '1rem' }}>ج.م</small></div>
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280' }}>مبيعات اليوم:</span>
                        <strong style={{ color: '#10b981' }}>{stats.salesToday.toFixed(2)} ج.م</strong>
                    </div>
                </div>

                {/* Expenses Card */}
                <div className="card" style={{ borderRight: '5px solid #ef4444', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>إجمالي المصروفات (هذا الشهر)</div>
                    <div style={{ fontSize: '2.25rem', fontWeight: '900', color: '#dc2626' }}>{stats.expensesMonth.toFixed(2)} <small style={{ fontSize: '1rem' }}>ج.م</small></div>
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280' }}>مصروفات اليوم:</span>
                        <strong style={{ color: '#ef4444' }}>{stats.expensesToday.toFixed(2)} ج.م</strong>
                    </div>
                </div>

                {/* Profit Card */}
                <div className="card" style={{ 
                    background: stats.profitMonth >= 0 ? '#ecfdf5' : '#fef2f2', 
                    borderRight: `5px solid ${stats.profitMonth >= 0 ? '#10b981' : '#ef4444'}`,
                    padding: '1.5rem' 
                }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>صافي الربح التقديري (هذا الشهر)</div>
                    <div style={{ fontSize: '2.25rem', fontWeight: '900', color: stats.profitMonth >= 0 ? '#059669' : '#dc2626' }}>
                        {stats.profitMonth.toFixed(2)} <small style={{ fontSize: '1rem' }}>ج.م</small>
                    </div>
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280' }}>ربح اليوم:</span>
                        <strong style={{ color: stats.profitToday >= 0 ? '#10b981' : '#ef4444' }}>{stats.profitToday.toFixed(2)} ج.م</strong>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                {/* Sales List */}
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{ padding: '1rem', borderBottom: '1px solid #f3f4f6', background: '#f9fafb' }}>
                        <h3 style={{ margin: 0, fontSize: '1.1rem' }}>🛒 أحدث المبيعات</h3>
                    </div>
                    <div className="table-container" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>رقم</th>
                                    <th>التاريخ</th>
                                    <th>المبلغ</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sales.slice(0, 10).map(s => (
                                    <tr key={s.id}>
                                        <td>#{s.id}</td>
                                        <td style={{ fontSize: '0.85rem' }}>{new Date(s.date).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</td>
                                        <td style={{ fontWeight: 'bold', color: '#10b981' }}>{s.total.toFixed(2)} ج.م</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Expenses List */}
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{ padding: '1rem', borderBottom: '1px solid #f3f4f6', background: '#f9fafb' }}>
                        <h3 style={{ margin: 0, fontSize: '1.1rem' }}>💸 أحدث المصروفات</h3>
                    </div>
                    <div className="table-container" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>الوصف</th>
                                    <th>التاريخ</th>
                                    <th>المبلغ</th>
                                </tr>
                            </thead>
                            <tbody>
                                {expenses.slice(0, 10).map(e => (
                                    <tr key={e.id}>
                                        <td>{e.title}</td>
                                        <td style={{ fontSize: '0.85rem' }}>{new Date(e.date).toLocaleDateString('ar-EG')}</td>
                                        <td style={{ fontWeight: 'bold', color: '#ef4444' }}>{e.amount.toFixed(2)} ج.م</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            
            <div style={{ marginTop: '1.5rem', textAlign: 'center', color: '#9ca3af', fontSize: '0.85rem' }}>
                * صافي الربح التقديري = (إجمالي المبيعات - إجمالي المصروفات). للحصول على ربح دقيق، يجب إدخال تكلفة شراء المنتجات.
            </div>
        </div>
    );
};

export default ReportsScreen;
