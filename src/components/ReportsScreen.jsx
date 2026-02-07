import React, { useState, useEffect } from 'react';

const ReportsScreen = () => {
    const [sales, setSales] = useState([]);
    const [stats, setStats] = useState({ today: 0, month: 0 });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const data = await window.api.getSalesReport();
            setSales(data);

            // Calculate stats
            const now = new Date();
            const todayStr = now.toDateString();
            const monthStr = `${now.getMonth()}-${now.getFullYear()}`;

            let todayTotal = 0;
            let monthTotal = 0;

            data.forEach(s => {
                const d = new Date(s.date);
                if (d.toDateString() === todayStr) todayTotal += s.total;
                if (`${d.getMonth()}-${d.getFullYear()}` === monthStr) monthTotal += s.total;
            });

            setStats({ today: todayTotal, month: monthTotal });
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <div>
            <h2>📈 تقارير المبيعات</h2>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
                <div className="card" style={{ borderRight: '4px solid green' }}>
                    <h3>مبيعات اليوم</h3>
                    <div style={{ fontSize: '2rem', fontWeight: 'bold', direction: 'ltr' }}>{stats.today.toFixed(2)} ج.م</div>
                </div>
                <div className="card" style={{ borderRight: '4px solid blue' }}>
                    <h3>مبيعات الشهر</h3>
                    <div style={{ fontSize: '2rem', fontWeight: 'bold', direction: 'ltr' }}>{stats.month.toFixed(2)} ج.م</div>
                </div>
            </div>

            <div className="card">
                <h3>أحدث العمليات</h3>
                <table className="table">
                    <thead>
                        <tr>
                            <th>رقم الفاتورة</th>
                            <th>التاريخ</th>
                            <th>عدد الأصناف</th>
                            <th>الإجمالي</th>
                            <th>الدفع</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sales.map(s => (
                            <tr key={s.id}>
                                <td>#{s.id}</td>
                                <td style={{ direction: 'ltr' }}>{new Date(s.date).toLocaleString('ar-EG')}</td>
                                <td>{s.items_count}</td>
                                <td style={{ direction: 'ltr' }}>{s.total.toFixed(2)} ج.م</td>
                                <td>{s.payment_type === 'cash' ? 'كاش' : s.payment_type}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default ReportsScreen;
