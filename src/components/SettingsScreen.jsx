import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

const SettingsScreen = () => {
    const { refreshSettings, isAdmin } = useApp();
    const [settings, setSettings] = useState({
        store_name: '',
        store_address: '',
        store_phone: '',
        receipt_footer: '',
        admin_password: '',
        currency_symbol: 'ج.م',
        low_stock_threshold: 5,
        store_logo: ''
    });
    const [status, setStatus] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadSettings();
    }, []);

    if (!isAdmin) {
        return (
          <div style={{ textAlign: 'center', padding: '5rem', background: '#fff', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
            <h1 style={{ fontSize: '5rem', marginBottom: '1rem' }}>🔐</h1>
            <h2 style={{ color: '#111827' }}>هذه الشاشة للمدير فقط</h2>
            <p style={{ color: '#6b7280', marginBottom: '2rem' }}>يرجى تسجيل الدخول كمدير من القائمة الجانبية للوصول للإعدادات</p>
          </div>
        );
    }

    const loadSettings = async () => {
        setLoading(true);
        const data = await window.api.getSettings();
        if (data) setSettings(prev => ({ ...prev, ...data }));
        setLoading(false);
    };

    const handleSave = async (e) => {
        if (e) e.preventDefault();
        setStatus('جاري الحفظ...');
        const res = await window.api.updateSettings(settings);
        if (res.success) {
            setStatus('✅ تم حفظ الإعدادات بنجاح');
            await refreshSettings();
            setTimeout(() => setStatus(''), 3000);
        } else {
            setStatus('❌ فشل الحفظ');
        }
    };

    const handleLogoChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                alert('الرجاء اختيار صورة أصغر من 2 ميجابايت');
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setSettings({ ...settings, store_logo: reader.result });
            };
            reader.readAsDataURL(file);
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
                        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div style={{ 
                                width: '100px', 
                                height: '100px', 
                                border: '2px dashed #cbd5e1', 
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                overflow: 'hidden',
                                background: '#f8fafc'
                            }}>
                                {settings.store_logo ? (
                                    <img 
                                        src={settings.store_logo} 
                                        alt="Logo" 
                                        style={{ width: '100%', height: '100%', objectFit: 'contain' }} 
                                    />
                                ) : (
                                    <span style={{ fontSize: '2rem' }}>🖼️</span>
                                )}
                            </div>
                            <div style={{ flex: 1 }}>
                                <label className="btn btn-secondary" style={{ display: 'inline-block', cursor: 'pointer', padding: '0.5rem 1rem', fontSize: '0.8rem' }}>
                                    رفع شعار المحل
                                    <input type="file" accept="image/*" onChange={handleLogoChange} style={{ display: 'none' }} />
                                </label>
                                {settings.store_logo && (
                                    <button 
                                        type="button" 
                                        onClick={() => setSettings({ ...settings, store_logo: '' })}
                                        style={{ display: 'block', marginTop: '5px', color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem' }}
                                    >
                                        حذف الشعار
                                    </button>
                                )}
                            </div>
                        </div>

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
                            <label>رقم الهاتف</label>
                            <input 
                                type="text" 
                                className="input" 
                                value={settings.store_phone}
                                onChange={(e) => setSettings({...settings, store_phone: e.target.value})}
                                placeholder="01xxxxxxxxx"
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
                        <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>⚙️ الإعدادات العامة</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                            <div className="form-group">
                                <label>رمز العملة</label>
                                <input 
                                    type="text" 
                                    className="input" 
                                    value={settings.currency_symbol}
                                    onChange={(e) => setSettings({...settings, currency_symbol: e.target.value})}
                                    placeholder="ج.م"
                                />
                            </div>
                            <div className="form-group">
                                <label>تنبيه نقص المخزون (عالمي)</label>
                                <input 
                                    type="number" 
                                    className="input" 
                                    value={settings.low_stock_threshold}
                                    onChange={(e) => setSettings({...settings, low_stock_threshold: e.target.value})}
                                    placeholder="5"
                                />
                            </div>
                        </div>
                    </div>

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
                            تنبيه: العمليات التالية لا يمكن التراجع عنها.
                        </p>
                        <button 
                            className="btn" 
                            style={{ width: '100%', background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5' }}
                            onClick={async () => {
                                if (window.confirm('🚨 هل أنت متأكد من مسح كافة المبيعات والمصروفات؟\nسيتم تصفير التقارير تماماً مع الحفاظ على المنتجات.')) {
                                    const pin = window.prompt('يرجى إدخال رمز المدير للتأكيد:');
                                    if (pin === settings.admin_password) {
                                        const res = await window.api.clearTransactionalData();
                                        if (res.success) alert('✅ تم تصفير البيانات بنجاح');
                                        else alert('❌ فشل العملية');
                                    } else {
                                        alert('❌ الرمز غير صحيح');
                                    }
                                }
                            }}
                        >
                            🗑️ تصفير المبيعات والمصروفات
                        </button>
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
