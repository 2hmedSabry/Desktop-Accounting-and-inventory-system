import React, { useState, useEffect } from 'react';

const SettingsScreen = () => {
    const [settings, setSettings] = useState({
        store_name: '',
        store_address: '',
        store_phone: '',
        receipt_footer: '',
        admin_password: ''
    });
    const [status, setStatus] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        setLoading(true);
        const data = await window.api.getSettings();
        if (data) setSettings(data);
        setLoading(false);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setStatus('جاري الحفظ...');
        const res = await window.api.updateSettings(settings);
        if (res.success) {
            setStatus('✅ تم حفظ الإعدادات بنجاح');
            setTimeout(() => setStatus(''), 3000);
        } else {
            setStatus('❌ فشل الحفظ');
        }
    };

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

    if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>جاري التحميل...</div>;

    return (
        <div className="fade-in">
            <h2 style={{ marginBottom: '1.5rem', color: '#111827' }}>⚙️ الإعدادات النظام</h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                {/* Store Branding */}
                <div className="card">
                    <h3 style={{ marginTop: 0, marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        🏪 بيانات المتجر
                    </h3>
                    <form onSubmit={handleSave}>
                        <div className="form-group" style={{ marginBottom: '1rem' }}>
                            <label>اسم المحل / المؤسسة</label>
                            <input 
                                type="text" 
                                className="input" 
                                value={settings.store_name}
                                onChange={(e) => setSettings({...settings, store_name: e.target.value})}
                                placeholder="مثلاً: العالمية لقطع الغيار"
                            />
                        </div>
                        <div className="form-group" style={{ marginBottom: '1rem' }}>
                            <label>العنوان</label>
                            <input 
                                type="text" 
                                className="input" 
                                value={settings.store_address}
                                onChange={(e) => setSettings({...settings, store_address: e.target.value})}
                                placeholder="المدينة - الشارع - المبنى"
                            />
                        </div>
                        <div className="form-group" style={{ marginBottom: '1rem' }}>
                            <label>رقم الهاتف</label>
                            <input 
                                type="text" 
                                className="input" 
                                value={settings.store_phone}
                                onChange={(e) => setSettings({...settings, store_phone: e.target.value})}
                                placeholder="01xxxxxxxxx"
                            />
                        </div>
                        <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                            <label>نص أسفل الفاتورة</label>
                            <textarea 
                                className="input" 
                                rows="2"
                                style={{ resize: 'none' }}
                                value={settings.receipt_footer}
                                onChange={(e) => setSettings({...settings, receipt_footer: e.target.value})}
                                placeholder="شكراً لزيارتكم!"
                            ></textarea>
                        </div>
                        <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.75rem' }}>
                            حفظ البيانات الجديدة
                        </button>
                    </form>
                </div>

                {/* System & Backup */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div className="card">
                        <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>🔐 الحماية والأمان</h3>
                        <div className="form-group" style={{ marginBottom: '1rem' }}>
                            <label>رمز دخول المدير (Admin PIN)</label>
                            <input 
                                type="text" 
                                className="input" 
                                maxLength="8"
                                value={settings.admin_password}
                                onChange={(e) => setSettings({...settings, admin_password: e.target.value})}
                                style={{ letterSpacing: '0.2rem', fontWeight: 'bold' }}
                                placeholder="1234"
                            />
                            <small style={{ color: '#6b7280' }}>هذا الرمز يُستخدم للدخول لشاشات الإدارة والتقارير</small>
                        </div>
                    </div>

                    <div className="card">
                        <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>💾 النسخ الاحتياطي</h3>
                        <p style={{ color: '#6b7280', fontSize: '0.9rem', lineHeight: '1.6' }}>
                            قم بحفظ نسخة احتياطية من قاعدة البيانات بانتظام لضمان عدم فقدان بيانات المنتجات والمبيعات.
                        </p>
                        <button 
                            className="btn btn-secondary" 
                            onClick={handleBackup}
                            style={{ width: '100%', marginTop: '1rem', background: '#4b5563' }}
                        >
                            📦 استخراج نسخة احتياطية (.sqlite)
                        </button>
                    </div>

                    <div className="card" style={{ border: '1px solid #fee2e2' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '1rem', color: '#dc2626' }}>⚠️ منطقة الخطر</h3>
                        <p style={{ color: '#6b7280', fontSize: '0.9rem' }}>
                            سيتم قريباً إضافة خيار لمسح كافة البيانات وتصفير النظام.
                        </p>
                    </div>
                </div>
            </div>

            {status && (
                <div style={{ 
                    position: 'fixed', 
                    bottom: '2rem', 
                    right: '2rem', 
                    padding: '1rem 1.5rem', 
                    background: '#111827', 
                    color: '#fff', 
                    borderRadius: '8px',
                    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.2)',
                    zIndex: 2000
                }}>
                    {status}
                </div>
            )}
        </div>
    );
};

export default SettingsScreen;
