import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

const ReportsScreen = () => {
    const { isAdmin } = useApp();
    const [sales, setSales] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedSale, setSelectedSale] = useState(null);
    const [saleDetails, setSaleDetails] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [returnQtys, setReturnQtys] = useState({});
    const [stats, setStats] = useState({
        salesToday: 0,
        salesMonth: 0,
        returnsToday: 0,
        returnsMonth: 0,
        expensesToday: 0,
        expensesMonth: 0,
        profitToday: 0,
        profitMonth: 0,
        cogsToday: 0,
        cogsMonth: 0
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
            let rToday = 0, rMonth = 0;
            let eToday = 0, eMonth = 0;
            let cogsToday = 0, cogsMonth = 0;

            salesData.forEach(s => {
                const d = new Date(s.date);
                const netTotal = s.net_total || 0;
                const netCogs = s.net_cost_of_goods || 0;
                const retAmount = s.return_amount || 0;
                
                if (d.toDateString() === todayStr) {
                    sToday += netTotal;
                    cogsToday += netCogs;
                    rToday += retAmount;
                }
                if (d.getMonth() === thisMonth && d.getFullYear() === thisYear) {
                    sMonth += netTotal;
                    cogsMonth += netCogs;
                    rMonth += retAmount;
                }
            });

            expensesData.forEach(e => {
                const d = new Date(e.date);
                if (d.toDateString() === todayStr) eToday += e.amount;
                if (d.getMonth() === thisMonth && d.getFullYear() === thisYear) eMonth += e.amount;
            });

            setStats({
                salesToday: sToday,
                salesMonth: sMonth,
                returnsToday: rToday,
                returnsMonth: rMonth,
                expensesToday: eToday,
                expensesMonth: eMonth,
                cogsToday: cogsToday,
                cogsMonth: cogsMonth,
                profitToday: sToday - cogsToday - eToday,
                profitMonth: sMonth - cogsMonth - eMonth
            });
        } catch (err) {
            console.error("Error loading report data:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleSaleClick = async (sale) => {
        try {
            console.log("Opening sale details for ID:", sale.id);
            setSelectedSale(sale);
            const res = await window.api.getSaleDetails(sale.id);
            console.log("Fetched details:", res);
            setSaleDetails(res.items || []);
            // Update selected sale status if needed
            setSelectedSale(prev => ({ ...prev, status: res.status }));
            setShowModal(true);
        } catch (err) {
            console.error("Error in handleSaleClick:", err);
            alert("❌ فشل تحميل تفاصيل الفاتورة");
        }
    };

    const handleReturnItem = async (item, qtyNum) => {
        try {
            if (!qtyNum || isNaN(qtyNum) || qtyNum <= 0 || qtyNum > (item.qty - item.returned_qty)) {
                alert('❌ كمية غير صالحة');
                return;
            }

            if (window.confirm(`هل أنت متأكد من استرجاع ${qtyNum} قطعة من ${item.product_name}؟`)) {
                const res = await window.api.returnItem({
                    sale_item_id: item.id,
                    qty_to_return: qtyNum,
                    notes: 'استرجاع من شاشة التقارير'
                });

                if (res.success) {
                    alert('✅ تم الاسترجاع بنجاح');
                    // Refresh data
                    const updatedDetails = await window.api.getSaleDetails(selectedSale.id);
                    setSaleDetails(updatedDetails.items || []);
                    loadData();
                } else {
                    alert('❌ خطأ: ' + res.error);
                }
            }
        } catch (err) {
            console.error("Return error:", err);
            alert("❌ حدث خطأ غير متوقع");
        }
    };

    const handleCancelSale = async () => {
        if (!selectedSale) return;
        
        const confirmResult = window.confirm(`⚠️ هل أنت متأكد من إلغاء الفاتورة بالكامل رقم #${selectedSale.id}؟\nسيتم إرجاع جميع الأصناف للمخزن.`);
        if (!confirmResult) return;

        const res = await window.api.cancelSale({
            sale_id: selectedSale.id,
            notes: 'إلغاء من شاشة التقارير'
        });

        if (res.success) {
            alert('✅ تم إلغاء الفاتورة بنجاح');
            setShowModal(false);
            loadData();
        } else {
            alert('❌ خطأ: ' + res.error);
        }
    };

    if (!isAdmin) {
        return (
            <div style={{ textAlign: 'center', padding: '5rem' }}>
                <h1 style={{ fontSize: '5rem' }}>🔐</h1>
                <h2>هذه الشاشة للمدير فقط</h2>
                <p>يرجى تسجيل الدخول كمدير للوصول للتقارير</p>
            </div>
        );
    }

    return (
        <div className="fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0, color: '#111827' }}>📊 التقارير المالية</h2>
                <button onClick={loadData} className="btn-icon" title="تحديث البيانات">🔄</button>
            </div>
            
            <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                <div className="card" style={{ borderRight: '5px solid #10b981', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>صافي المبيعات (هذا الشهر)</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#059669' }}>{stats.salesMonth.toFixed(2)} <small style={{ fontSize: '0.9rem' }}>ج.م</small></div>
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280' }}>اليوم:</span>
                        <strong style={{ color: '#10b981' }}>{stats.salesToday.toFixed(2)} ج.م</strong>
                    </div>
                </div>

                <div className=" card" style={{ borderRight: '5px solid #f87171', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>إجمالي المرتجعات (هذا الشهر)</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#dc2626' }}>{stats.returnsMonth.toFixed(2)} <small style={{ fontSize: '0.9rem' }}>ج.م</small></div>
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280' }}>اليوم:</span>
                        <strong style={{ color: '#dc2626' }}>{stats.returnsToday.toFixed(2)} ج.م</strong>
                    </div>
                </div>

                <div className="card" style={{ borderRight: '5px solid #ef4444', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>المصروفات (هذا الشهر)</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#dc2626' }}>{stats.expensesMonth.toFixed(2)} <small style={{ fontSize: '0.9rem' }}>ج.م</small></div>
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280' }}>اليوم:</span>
                        <strong style={{ color: '#ef4444' }}>{stats.expensesToday.toFixed(2)} ج.م</strong>
                    </div>
                </div>

                <div className="card" style={{ borderRight: '5px solid #f59e0b', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>تكلفة البضاعة (هذا الشهر)</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#d97706' }}>{(stats.cogsMonth || 0).toFixed(2)} <small style={{ fontSize: '0.9rem' }}>ج.م</small></div>
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280' }}>اليوم:</span>
                        <strong style={{ color: '#f59e0b' }}>{(stats.cogsToday || 0).toFixed(2)} ج.م</strong>
                    </div>
                </div>

                <div className="card" style={{ 
                    background: stats.profitMonth >= 0 ? '#ecfdf5' : '#fef2f2', 
                    borderRight: `5px solid ${stats.profitMonth >= 0 ? '#10b981' : '#ef4444'}`,
                    padding: '1.5rem' 
                }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>✅ صافي الربح الحقيقي</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: '900', color: stats.profitMonth >= 0 ? '#059669' : '#dc2626' }}>
                        {stats.profitMonth.toFixed(2)} <small style={{ fontSize: '0.9rem' }}>ج.م</small>
                    </div>
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#6b7280' }}>اليوم:</span>
                        <strong style={{ color: stats.profitToday >= 0 ? '#10b981' : '#ef4444' }}>{stats.profitToday.toFixed(2)} ج.م</strong>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{ padding: '1rem', borderBottom: '1px solid #f3f4f6', background: '#f9fafb' }}>
                        <h3 style={{ margin: 0, fontSize: '1.1rem' }}>🛒 أحدث المبيعات (اضغط للتفاصيل)</h3>
                    </div>
                    <div className="table-container" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>رقم</th>
                                    <th>التاريخ</th>
                                    <th>المبلغ الصافي</th>
                                    <th>حالة</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sales.map(s => (
                                    <tr key={s.id} onClick={() => handleSaleClick(s)} style={{ cursor: 'pointer' }} className="hover-row">
                                        <td>#{s.id}</td>
                                        <td style={{ fontSize: '0.85rem' }}>{new Date(s.date).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</td>
                                        <td style={{ fontWeight: 'bold', color: '#10b981' }}>{s.net_total.toFixed(2)} ج.م</td>
                                        <td>
                                            {s.has_returns > 0 && <span className="badge" style={{ backgroundColor: '#fef3c7', color: '#92400e' }}>بها مرتجع</span>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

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
                                {expenses.slice(0, 50).map(e => (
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

            {/* Sale Details Modal */}
            {showModal && (
                <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
                    <div className="card" style={{ width: '80%', maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto', padding: '2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ margin: 0 }}>تفاصيل الفاتورة #{selectedSale?.id}</h2>
                            <button onClick={() => setShowModal(false)} className="btn">إغلاق</button>
                        </div>
                        
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>الصنف</th>
                                    <th>السعر</th>
                                    <th>المباع</th>
                                    <th>المرتجع</th>
                                    <th>الصافي</th>
                                    <th>الإجراء</th>
                                </tr>
                            </thead>
                            <tbody>
                                {saleDetails.map(item => (
                                    <tr key={item.id}>
                                        <td>{item.product_name}</td>
                                        <td>{item.price.toFixed(2)}</td>
                                        <td>{item.qty}</td>
                                        <td style={{ color: item.returned_qty > 0 ? '#dc2626' : 'inherit' }}>{item.returned_qty}</td>
                                        <td style={{ fontWeight: 'bold' }}>{(item.qty - item.returned_qty) * item.price}</td>
                                        <td>
                                            {(item.qty - item.returned_qty) > 0 ? (
                                                <div style={{ display: 'flex', gap: '5px' }}>
                                                    <input 
                                                        type="number" 
                                                        min="1" 
                                                        max={item.qty - item.returned_qty}
                                                        value={returnQtys[item.id] || 1}
                                                        onChange={(e) => setReturnQtys({...returnQtys, [item.id]: parseInt(e.target.value) || 1})}
                                                        className="input"
                                                        style={{ width: '60px', margin: 0, height: '30px', padding: '2px 5px' }}
                                                    />
                                                    <button onClick={() => handleReturnItem(item, returnQtys[item.id] || 1)} className="btn btn-sm" style={{ backgroundColor: '#fee2e2', color: '#b91c1c', padding: '2px 10px' }}>استرجاع</button>
                                                </div>
                                            ) : (
                                                <span style={{ color: '#10b981', fontSize: '0.8rem' }}>تم الاسترجاع</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <div style={{ marginTop: '2rem', textAlign: 'left', borderTop: '2px dashed #eee', paddingTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                            <div>
                                <div style={{ fontSize: '1.2rem' }}>إجمالي الفاتورة (قبل المرتجع): <strong>{(selectedSale?.gross_total || 0).toFixed(2)} ج.م</strong></div>
                                <div style={{ fontSize: '1.5rem', color: '#10b981' }}>الإجمالي الصافي الحالي: <strong>{(selectedSale?.net_total || 0).toFixed(2)} ج.م</strong></div>
                            </div>
                            
                            {selectedSale?.status !== 'cancelled' && (
                                <button 
                                    onClick={handleCancelSale} 
                                    className="btn btn-danger" 
                                    style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                                >
                                    🚫 إلغاء الفاتورة بالكامل
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
            
            <div style={{ marginTop: '1.5rem', textAlign: 'center', color: '#10b981', fontSize: '0.85rem', fontWeight: 'bold' }}>
                ✅ صافي الربح الحقيقي = (إجمالي المبيعات - المرتجعات - تكلفة البضاعة المباعة - المصروفات)
            </div>
        </div>
    );
};

export default ReportsScreen;
