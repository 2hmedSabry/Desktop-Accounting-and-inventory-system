import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';

const POSScreen = () => {
  const { products, refreshProducts, settings, isAdmin } = useApp();
  
  // Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const searchInputRef = useRef(null);
  
  // Cart State
  const [cart, setCart] = useState([]);
  const [discount, setDiscount] = useState(0);
  const [discountType, setDiscountType] = useState('amount'); // 'amount' or 'percent'
  const [lastSale, setLastSale] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  // Return Mode State
  const [returnInvoiceId, setReturnInvoiceId] = useState('');
  const [returnLoading, setReturnLoading] = useState(false);
  const [returnItems, setReturnItems] = useState([]);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnQtys, setReturnQtys] = useState({});
  
  // Helper to convert Arabic digits
  const toEnglishDigits = (str) => {
    return str.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  };

  // Sound Effects
  const playBeep = () => {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    gainNode.gain.value = 0.1;
    oscillator.start();
    setTimeout(() => oscillator.stop(), 100);
  };

  const playSuccess = () => {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.frequency.value = 1200;
    oscillator.type = 'sine';
    gainNode.gain.value = 0.15;
    oscillator.start();
    setTimeout(() => { oscillator.frequency.value = 1500; }, 100);
    setTimeout(() => oscillator.stop(), 200);
  };

  // Auto-focus search on mount
  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  // Calculate Totals
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const discountAmount = discountType === 'percent' 
    ? (subtotal * discount / 100) 
    : discount;
  const total = Math.max(0, subtotal - discountAmount);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'F9') {
        e.preventDefault();
        if (cart.length > 0) completeSale();
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (cart.length > 0) clearCart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, total, discount, discountAmount]);

  // Live Search
  useEffect(() => {
    if (!searchTerm.trim()) {
      setSearchResults([]);
      return;
    }
    const term = toEnglishDigits(searchTerm.toLowerCase());
    const results = products.filter(p => 
      (p.name && p.name.toLowerCase().includes(term)) ||
      (p.barcode && p.barcode.includes(term))
    ).slice(0, 10);
    setSearchResults(results);
  }, [searchTerm, products]);

  // Add to Cart
  const addToCart = (product) => {
    const existingItem = cart.find(item => item.product_id === product.id);
    if (existingItem) {
      if (existingItem.qty >= product.stock_qty) {
        alert(`⚠️ المخزون المتاح: ${product.stock_qty} فقط`);
        return;
      }
      setCart(cart.map(item => 
        item.product_id === product.id ? { ...item, qty: item.qty + 1 } : item
      ));
    } else {
      if (product.stock_qty <= 0) {
        alert('❌ المنتج غير متوفر في المخزون');
        return;
      }
      setCart([...cart, {
        id: Date.now(),
        product_id: product.id,
        name: product.name,
        barcode: product.barcode,
        price: product.sell_price,
        qty: 1,
        available_stock: product.stock_qty
      }]);
    }
    playBeep();
    setSearchTerm('');
    setSearchResults([]);
    searchInputRef.current?.focus();
  };

  const updateQty = (itemId, newQty) => {
    const item = cart.find(i => i.id === itemId);
    if (!item) return;
    if (newQty <= 0) {
      removeFromCart(itemId);
      return;
    }
    if (newQty > item.available_stock) {
      alert(`⚠️ المخزون المتاح: ${item.available_stock} فقط`);
      return;
    }
    setCart(cart.map(i => i.id === itemId ? { ...i, qty: newQty } : i));
  };

  const removeFromCart = (itemId) => {
    setCart(cart.filter(item => item.id !== itemId));
  };

  const printReceipt = () => {
    setTimeout(() => { window.print(); }, 100);
  };

  const completeSale = async () => {
    if (cart.length === 0) {
      alert('⚠️ السلة فارغة!');
      return;
    }
    if (!window.confirm(`💰 تأكيد البيع نقداً\n\nالمبلغ المطلوب: ${total.toFixed(2)} ${settings.currency_symbol}\n\nهل تريد المتابعة؟`)) {
      return;
    }
    try {
      const saleData = {
        total,
        payment_type: 'cash',
        items: cart.map(item => ({
          product_id: item.product_id,
          qty: item.qty,
          price: item.price
        }))
      };
      const res = await window.api.createSale(saleData);
      if (res.success) {
        playSuccess();
        setLastSale({
          saleId: res.saleId,
          items: [...cart],
          subtotal,
          discountAmount,
          total,
          date: new Date().toLocaleString('ar-EG')
        });
        setShowReceiptModal(true);
        setCart([]);
        setDiscount(0);
        refreshProducts();
        searchInputRef.current?.focus();
      } else {
        alert('❌ خطأ: ' + res.error);
      }
    } catch (err) {
      alert('❌ حدث خطأ أثناء حفظ الفاتورة');
    }
  };

  const clearCart = () => {
    if (window.confirm('🗑️ هل تريد مسح السلة؟')) {
      setCart([]);
      setDiscount(0);
    }
  };

  // Return Functions
  const handleReturnSearch = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      alert('🔐 عذراً، عملية المرتجع متاحة للمدير فقط');
      return;
    }
    if (!returnInvoiceId) return;
    setReturnLoading(true);
    try {
      const details = await window.api.getSaleDetails(returnInvoiceId);
      if (details && details.length > 0) {
        setReturnItems(details);
        setShowReturnModal(true);
      } else {
        alert('❌ لا توجد فاتورة بهذا الرقم');
      }
    } catch (err) {
      console.error("Search error:", err);
      alert(`❌ فشل البحث عن الفاتورة: ${err.message || 'خطأ غير معروف'}`);
    } finally {
      setReturnLoading(false);
    }
  };

  const processReturn = async (item, qtyNum) => {
    try {
      if (!qtyNum || isNaN(qtyNum) || qtyNum <= 0 || qtyNum > (item.qty - item.returned_qty)) {
        alert('❌ كمية غير صالحة');
        return;
      }

      if (window.confirm(`تأكيد استرجاع ${qtyNum} قطعة من ${item.product_name}؟`)) {
        const res = await window.api.returnItem({
          sale_item_id: item.id,
          qty_to_return: qtyNum,
          notes: 'استرجاع من شاشة نقطة البيع'
        });

        if (res.success) {
          alert('✅ تم الاسترجاع وتحديث المخزن بنجاح');
          refreshProducts();
          const updated = await window.api.getSaleDetails(returnInvoiceId);
          setReturnItems(updated || []);
        } else {
          alert('❌ فشل الاسترجاع: ' + res.error);
        }
      }
    } catch (err) {
      console.error("Return error:", err);
      alert('❌ حدث خطأ غير متوقع: ' + err.message);
    }
  };

  return (
    <div className="fade-in" style={{ paddingBottom: '1rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', padding: '0.75rem 0', borderBottom: '2px solid #e5e7eb' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.5rem', color: '#111827', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            🛒 نقطة البيع
            {cart.length > 0 && <span style={{ fontSize: '0.9rem', background: '#10b981', color: '#fff', padding: '0.25rem 0.75rem', borderRadius: '20px' }}>{cart.length}</span>}
          </h2>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', fontSize: '0.75rem', color: '#6b7280' }}>
            <span><kbd style={{ background: '#f3f4f6', padding: '2px 6px', borderRadius: '3px', border: '1px solid #d1d5db', fontFamily: 'monospace' }}>F2</kbd> بحث</span>
            <span><kbd style={{ background: '#f3f4f6', padding: '2px 6px', borderRadius: '3px', border: '1px solid #d1d5db', fontFamily: 'monospace' }}>F9</kbd> إتمام</span>
            <span><kbd style={{ background: '#f3f4f6', padding: '2px 6px', borderRadius: '3px', border: '1px solid #d1d5db', fontFamily: 'monospace' }}>ESC</kbd> مسح</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <form onSubmit={handleReturnSearch} style={{ display: 'flex', gap: '0.4rem', marginLeft: '1rem', borderLeft: '1px solid #e5e7eb', paddingLeft: '1rem' }}>
            <input 
              type="number" 
              placeholder="رقم الفاتورة للاسترجاع..." 
              className="input" 
              style={{ width: '180px', margin: 0, height: '38px' }}
              value={returnInvoiceId}
              onChange={(e) => setReturnInvoiceId(e.target.value)}
            />
            <button type="submit" disabled={returnLoading} className="btn btn-secondary" style={{ backgroundColor: '#ef4444', height: '38px', color: '#fff' }}>
              {returnLoading ? '...' : '↩️ مرتجع'}
            </button>
          </form>
          <button className="btn btn-secondary" onClick={clearCart} style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>🗑️ مسح</button>
          <button className="btn btn-primary" onClick={() => { setCart([]); setDiscount(0); }} style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>📄 جديد</button>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', height: 'calc(100vh - 180px)' }}>
        {/* Left: Search */}
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.1rem', color: '#111827' }}>🔍 بحث عن منتج</h3>
          <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
            <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }}>🔍</span>
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(toEnglishDigits(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (searchResults.length > 0) addToCart(searchResults[0]);
                  else if (searchTerm.trim()) {
                    const exactMatch = products.find(p => p.barcode === searchTerm.trim());
                    if (exactMatch) addToCart(exactMatch);
                  }
                }
              }}
              className="input"
              placeholder="اسم أو باركود... (Enter)"
              style={{ paddingRight: '2.25rem', height: '38px' }}
              autoComplete="off"
            />
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {searchResults.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {searchResults.map(product => {
                  const isLowStock = product.stock_qty <= (product.min_stock_level || settings.low_stock_threshold);
                  return (
                    <div key={product.id} onClick={() => addToCart(product)} className="hover-row" style={{ 
                      padding: '0.6rem', 
                      border: isLowStock ? '1px solid #fca5a5' : '1px solid #e5e7eb', 
                      borderRadius: '6px', 
                      cursor: 'pointer', 
                      background: isLowStock ? '#fef2f2' : '#fff' 
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <div style={{ flex: 1 }}>
                          <strong style={{ color: '#111827' }}>{product.name}</strong>
                          <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                            <span className="badge">{product.barcode}</span>
                            <span style={{ 
                              marginRight: '0.5rem', 
                              backgroundColor: isLowStock ? '#fee2e2' : '#f3f4f6',
                              color: isLowStock ? '#dc2626' : '#6b7280',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontWeight: isLowStock ? 'bold' : 'normal'
                            }}>
                              {isLowStock ? '⚠️ ' : ''}المخزون: {product.stock_qty}
                            </span>
                          </div>
                        </div>
                        <strong style={{ color: '#10b981' }}>{product.sell_price} {settings.currency_symbol}</strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>🔍 ابحث عن منتج بالاسم أو الباركود</div>
            )}
          </div>
        </div>

        {/* Right: Cart */}
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.1rem', color: '#111827' }}>🧾 سلة المبيعات</h3>
          <div style={{ flex: 1, overflowY: 'auto', marginBottom: '0.75rem' }}>
            {cart.map(item => (
              <div key={item.id} style={{ padding: '0.6rem', border: '1px solid #e5e7eb', borderRadius: '6px', background: '#f9fafb', marginBottom: '0.4rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.9rem' }}>{item.name}</strong>
                  <button onClick={() => removeFromCart(item.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontWeight: 'bold' }}>X</button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.4rem' }}>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    <button onClick={() => updateQty(item.id, item.qty - 1)} className="btn-icon">−</button>
                    <input type="number" value={item.qty} onChange={(e) => updateQty(item.id, parseInt(e.target.value) || 0)} style={{ width: '40px', textAlign: 'center', border: '1px solid #ddd' }} />
                    <button onClick={() => updateQty(item.id, item.qty + 1)} className="btn-icon">+</button>
                  </div>
                  <strong style={{ color: '#10b981' }}>{(item.price * item.qty).toFixed(2)} {settings.currency_symbol}</strong>
                </div>
              </div>
            ))}
          </div>

          <div style={{ background: '#f3f4f6', padding: '0.75rem', borderRadius: '6px' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span>الإجمالي:</span>
                <span>{subtotal.toFixed(2)} {settings.currency_symbol}</span>
             </div>
             <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <input type="number" placeholder="الخصم" value={discount} onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)} className="input" style={{ flex: 1, margin: 0 }} />
                <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="input" style={{ width: '80px', margin: 0 }}>
                  <option value="amount">{settings.currency_symbol}</option>
                  <option value="percent">%</option>
                </select>
             </div>
             <div style={{ padding: '0.75rem', background: '#10b981', color: '#fff', borderRadius: '6px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.8rem' }}>المطلوب سداده</div>
                <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{total.toFixed(2)}</div>
             </div>
             <button onClick={completeSale} disabled={cart.length === 0} className="btn btn-primary" style={{ width: '100%', marginTop: '0.75rem', padding: '0.75rem' }}>💰 إتمام البيع (F9)</button>
          </div>
        </div>
      </div>

      {/* Return Modal */}
      {showReturnModal && (
        <div className="modal-overlay">
          <div className="card" style={{ width: '80%', maxWidth: '700px', maxHeight: '80vh', overflowY: 'auto' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h2 style={{ margin: 0 }}>↩️ مرتجع مبيعات - فاتورة #{returnInvoiceId}</h2>
                <button onClick={() => setShowReturnModal(false)} className="btn">إغلاق</button>
             </div>
             <table className="table">
                <thead>
                  <tr>
                    <th>الصنف</th>
                    <th>سعر البيع</th>
                    <th>المباع</th>
                    <th>المرتجع</th>
                    <th>إجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {returnItems.map(item => (
                    <tr key={item.id}>
                      <td>{item.product_name}</td>
                      <td>{item.price}</td>
                      <td>{item.qty}</td>
                      <td>{item.returned_qty}</td>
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
                             <button onClick={() => processReturn(item, returnQtys[item.id] || 1)} className="btn btn-sm" style={{ backgroundColor: '#fee2e2', color: '#b91c1c', padding: '2px 10px' }}>تأكيد</button>
                          </div>
                        ) : (
                          <span style={{ color: '#10b981', fontSize: '0.8rem' }}>تم الاسترجاع بالكامل</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
             </table>
          </div>
        </div>
      )}

      {/* Receipt Preview */}
      {showReceiptModal && lastSale && (
        <div className="modal-overlay">
           <div className="card" style={{ width: '380px', padding: '20px' }}>
              <h3 style={{ textAlign: 'center' }}>📄 معاينة الفاتورة</h3>
              <div id="receipt-preview" style={{ background: '#fff', padding: '15px', border: '1px solid #ddd', fontFamily: 'monospace' }}>
                 <div style={{ textAlign: 'center' }}>
                     {settings.store_logo && (
                       <img src={settings.store_logo} alt="Logo" style={{ maxWidth: '60px', marginBottom: '10px' }} />
                     )}
                     <br/>
                     <strong>{settings.store_name}</strong>
                     <p>{settings.store_address}</p>
                     <p>#{lastSale.saleId}</p>
                     <hr/>
                 </div>
                 {lastSale.items.map((item, i) => (
                   <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{item.name} x {item.qty}</span>
                      <span>{(item.price * item.qty).toFixed(2)}</span>
                   </div>
                 ))}
                 <hr/>
                 <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                    <span>الإجمالي:</span>
                    <span>{lastSale.total.toFixed(2)} {settings.currency_symbol}</span>
                 </div>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '1rem' }}>
                 <button onClick={() => setShowReceiptModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>إغلاق</button>
                 <button onClick={() => { printReceipt(); setShowReceiptModal(false); }} className="btn btn-primary" style={{ flex: 1 }}>🖨️ طباعة</button>
              </div>
           </div>
        </div>
      )}

      {/* Actual Print Content (Hidden) */}
      <div id="receipt-print" style={{ display: 'none' }}>
        {lastSale && (
          <div style={{ textAlign: 'center', width: '80mm', direction: 'rtl' }}>
            {settings.store_logo && (
              <img src={settings.store_logo} alt="Logo" style={{ maxWidth: '50mm', marginBottom: '5mm' }} />
            )}
            <h2>{settings.store_name}</h2>
            <p>فاتورة مبيعات #{lastSale.saleId}</p>
            <p>{settings.store_address}</p>
            <hr/>
            {lastSale.items.map((it, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span>{it.name} x {it.qty}</span>
                <span>{(it.price * it.qty).toFixed(2)}</span>
              </div>
            ))}
            <hr/>
            <h3 style={{ fontSize: '18px' }}>المطلوب: {lastSale.total.toFixed(2)} {settings.currency_symbol}</h3>
            <p>{settings.receipt_footer}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default POSScreen;
