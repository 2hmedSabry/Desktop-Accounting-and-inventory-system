import React, { useState } from 'react';

const SettingsScreen = () => {
    const [status, setStatus] = useState('');

    const handleBackup = async () => {
        setStatus('جاري عمل النسخة الاحتياطية...');
        try {
            const res = await window.api.createBackup();
            if (res.success) {
                setStatus('تم حفظ النسخة الاحتياطية بنجاح ✅');
            } else if (res.canceled) {
                setStatus('تم الإلغاء');
            } else {
                setStatus('خطأ: ' + res.error);
            }
        } catch (err) {
            setStatus('حدث خطأ غير متوقع');
        }
    };

    return (
        <div>
            <h2>⚙️ الإعدادات</h2>
            <div className="card">
                <h3>💾 النسخ الاحتياطي</h3>
                <p>قم بحفظ نسخة من قاعدة البيانات (المنتجات، المبيعات، المخزون) في ملف خارجي للحفاظ عليها.</p>
                <div style={{ marginTop: '1rem' }}>
                    <button className="btn btn-primary" onClick={handleBackup}>
                        عمل نسخة احتياطية الآن
                    </button>
                </div>
                {status && <p style={{ marginTop: '1rem', fontWeight: 'bold' }}>{status}</p>}
            </div>
        </div>
    );
};

export default SettingsScreen;
