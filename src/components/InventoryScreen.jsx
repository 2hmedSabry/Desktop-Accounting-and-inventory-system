import React, { useState, useEffect } from 'react';

const InventoryScreen = () => {
    const [movements, setMovements] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const data = await window.api.getInventoryMovements();
            setMovements(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const translateType = (type) => {
        switch(type) {
            case 'IN': return 'شراء (إضافة)';
            case 'OUT': return 'بيع (خصم)';
            case 'ADJUST': return 'تعديل مخزني';
            default: return type;
        }
    };

    return (
        <div>
            <h2>📊 حركات المخزون</h2>
            <div className="card">
                {loading ? <p>جاري التحميل...</p> : (
                    <table className="table">
                        <thead>
                            <tr>
                                <th>التاريخ</th>
                                <th>المنتج</th>
                                <th>نوع الحركة</th>
                                <th>الكمية</th>
                                <th>المرجع</th>
                            </tr>
                        </thead>
                        <tbody>
                            {movements.map(m => (
                                <tr key={m.id}>
                                    <td style={{ direction: 'ltr' }}>{new Date(m.date).toLocaleString('ar-EG')}</td>
                                    <td>{m.product_name}</td>
                                    <td style={{ 
                                        color: m.type === 'IN' ? 'green' : 
                                               m.type === 'OUT' ? 'red' : 'blue',
                                        fontWeight: 'bold' 
                                    }}>
                                        {translateType(m.type)}
                                    </td>
                                    <td>{m.qty}</td>
                                    <td>{m.reference_id ? `#${m.reference_id}` : '-'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default InventoryScreen;
