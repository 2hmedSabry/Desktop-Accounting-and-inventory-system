import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

const ReportsScreen = () => {
    const { isAdmin, settings } = useApp();
    const [sales, setSales] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedSale, setSelectedSale] = useState(null);
    const [saleDetails, setSaleDetails] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [returnQtys, setReturnQtys] = useState({});
    
    // Filters State
    const [filterType, setFilterType] = useState('today'); 
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

    const [stats, setStats] = useState({
        totalSales: 0,
        totalReturns: 0,
        totalExpenses: 0,
        totalCogs: 0,
        netProfit: 0,
        periodLabel: 'اليوم'
    });

    useEffect(() => {
        loadData();
    }, [filterType, selectedDate, selectedMonth, selectedYear]);

    const loadData = async () => {
        setLoading(true);
        try {
            let startDate, endDate, periodLabel;
            const now = new Date();

            if (filterType === 'today') {
                const today = now.toISOString().split('T')[0];
                startDate = today;
                endDate = today;
                periodLabel = 'اليوم';
            } else if (filterType === 'month') {
                startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
                endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
                periodLabel = 'الشهر الحالي';
            } else if (filterType === 'year') {
                startDate = `${now.getFullYear()}-01-01`;
                endDate = `${now.getFullYear()}-12-31`;
                periodLabel = `سنة ${now.getFullYear()}`;
            } else if (filterType === 'day_picker') {
                startDate = selectedDate;
                endDate = selectedDate;
                periodLabel = `يوم ${selectedDate}`;
            } else if (filterType === 'month_picker') {
                startDate = new Date(selectedYear, selectedMonth - 1, 1).toISOString().split('T')[0];
                endDate = new Date(selectedYear, selectedMonth, 0).toISOString().split('T')[0];
                periodLabel = `شهر ${selectedMonth} / ${selectedYear}`;
            } else if (filterType === 'year_picker') {
                startDate = `${selectedYear}-01-01`;
                endDate = `${selectedYear}-12-31`;
                periodLabel = `سنة ${selectedYear}`;
            }

            const filters = { startDate, endDate };
            
            // 1. Fetch Lists
            const salesData = await window.api.getSalesReport(filters);
            const expensesData = await window.api.getExpenses(filters);
            
            // 2. Fetch Accurate Stats (Calculated in Backend)
            const serverStats = await window.api.getReportsStats(filters);
            
            setSales(salesData || []);
            setExpenses(expensesData || []);

            setStats({
                ...serverStats,
                periodLabel
            });
        } catch (err) {
            console.error("Error loading report data:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleSaleClick = async (sale) => {
        try {
            setSelectedSale(sale);
            const res = await window.api.getSaleDetails(sale.id);
            setSaleDetails(res.items || []);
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
            <div style={{ textAlign: 'center', padding: '5rem', background: '#fff', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
                <h1 style={{ fontSize: '5rem', marginBottom: '1rem' }}>🔐</h1>
                <h2 style={{ color: '#111827' }}>هذه الشاشة للمدير فقط</h2>
                <p style={{ color: '#6b7280', marginBottom: '2rem' }}>يرجى تسجيل الدخول كمدير من القائمة الجانبية للوصول للتقارير المالية</p>
            </div>
        );
    }

    return (
        <div className="fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0, color: '#111827' }}>📊 التقارير المالية - <span style={{ color: '#4f46e5' }}>{stats.periodLabel}</span></h2>
                <button onClick={loadData} className="btn-icon" title="تحديث البيانات">🔄</button>
            </div>

            {/* Filter Bar */}
            <div className="card" style={{ marginBottom: '2rem', padding: '1rem', background: '#f8fafc' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                        <label style={{ fontSize: '0.8rem' }}>نوع التقرير</label>
                        <select 
                            className="input" 
                            style={{ margin: 0, minWidth: '150px' }}
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                        >
                            <option value="today">اليوم</option>
                            <option value="month">الشهر الحالي</option>
                            <option value="year">السنة الحالية</option>
                            <option value="day_picker">تاريخ محدد</option>
                            <option value="month_picker">شهر محدد</option>
                            <option value="year_picker">سنة محددة</option>
                        </select>
                    </div>

                    {filterType === 'day_picker' && (
                        <div className="form-group" style={{ margin: 0 }}>
                            <label style={{ fontSize: '0.8rem' }}>اختر اليوم</label>
                            <input 
                                type="date" 
                                className="input" 
                                style={{ margin: 0 }}
                                value={selectedDate}
                                onChange={(e) => setSelectedDate(e.target.value)}
                            />
                        </div>
                    )}

                    {filterType === 'month_picker' && (
                        <>
                            <div className="form-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '0.8rem' }}>الشهر</label>
                                <select 
                                    className="input" 
                                    style={{ margin: 0 }}
                                    value={selectedMonth}
                                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                >
                                    {[...Array(12)].map((_, i) => (
                                        <option key={i+1} value={i+1}>{i+1}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '0.8rem' }}>السنة</label>
                                <input 
                                    type="number" 
                                    className="input" 
                                    style={{ margin: 0, width: '100px' }}
                                    value={selectedYear}
                                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                                />
                            </div>
                        </>
                    )}

                    {filterType === 'year_picker' && (
                        <div className="form-group" style={{ margin: 0 }}>
                            <label style={{ fontSize: '0.8rem' }}>السنة</label>
                            <input 
                                type="number" 
                                className="input" 
                                style={{ margin: 0, width: '100px' }}
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                            />
                        </div>
                    )}
                </div>
            </div>
            
            <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                <div className="card" style={{ borderRight: '5px solid #10b981', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>صافي المبيعات</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#059669' }}>{stats.totalSales.toFixed(2)} <small style={{ fontSize: '0.8rem' }}>{settings.currency_symbol}</small></div>
                </div>

                <div className="card" style={{ borderRight: '5px solid #f87171', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>إجمالي المرتجعات</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#dc2626' }}>{stats.totalReturns.toFixed(2)} <small style={{ fontSize: '0.8rem' }}>{settings.currency_symbol}</small></div>
                </div>

                <div className="card" style={{ borderRight: '5px solid #ef4444', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>إجمالي المصروفات</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#dc2626' }}>{stats.totalExpenses.toFixed(2)} <small style={{ fontSize: '0.8rem' }}>{settings.currency_symbol}</small></div>
                </div>

                <div className="card" style={{ borderRight: '5px solid #f59e0b', padding: '1.5rem' }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>تكلفة البضاعة</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#d97706' }}>{stats.totalCogs.toFixed(2)} <small style={{ fontSize: '0.8rem' }}>{settings.currency_symbol}</small></div>
                </div>

                <div className="card" style={{ 
                    background: stats.netProfit >= 0 ? '#ecfdf5' : '#fef2f2', 
                    borderRight: `5px solid ${stats.netProfit >= 0 ? '#10b981' : '#ef4444'}`,
                    padding: '1.5rem' 
                }}>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>صافي الربح</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: '900', color: stats.netProfit >= 0 ? '#059669' : '#dc2626' }}>
                        {stats.netProfit.toFixed(2)} <small style={{ fontSize: '0.8rem' }}>{settings.currency_symbol}</small>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                {/* Lists rendering same as before */}
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{ padding: '1rem', borderBottom: '1px solid #f3f4f6', background: '#f9fafb', display: 'flex', justifyContent: 'space-between' }}>
                        <h3 style={{ margin: 0, fontSize: '1.1rem' }}>🛒 المبيعات</h3>
                        <span style={{ fontSize: '0.8rem', color: '#6b7280' }}>آخر {sales.length} سجل</span>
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
                                        <td style={{ fontWeight: 'bold', color: '#10b981' }}>{s.net_total.toFixed(2)} {settings.currency_symbol}</td>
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
                    <div style={{ padding: '1rem', borderBottom: '1px solid #f3f4f6', background: '#f9fafb', display: 'flex', justifyContent: 'space-between' }}>
                        <h3 style={{ margin: 0, fontSize: '1.1rem' }}>💸 المصروفات</h3>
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
                                {expenses.map(e => (
                                    <tr key={e.id}>
                                        <td>{e.title}</td>
                                        <td style={{ fontSize: '0.85rem' }}>{new Date(e.date).toLocaleDateString('ar-EG')}</td>
                                        <td style={{ fontWeight: 'bold', color: '#ef4444' }}>{e.amount.toFixed(2)} {settings.currency_symbol}</td>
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
                                <div style={{ fontSize: '1.2rem' }}>إجمالي الفاتورة (قبل المرتجع): <strong>{(selectedSale?.gross_total || 0).toFixed(2)} {settings.currency_symbol}</strong></div>
                                <div style={{ fontSize: '1.5rem', color: '#10b981' }}>الإجمالي الصافي الحالي: <strong>{(selectedSale?.net_total || 0).toFixed(2)} {settings.currency_symbol}</strong></div>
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
                ✅ صافي الربح = (إجمالي المبيعات - تكلفة البضاعة - المصروفات)
            </div>
        </div>
    );
};

export default ReportsScreen;
