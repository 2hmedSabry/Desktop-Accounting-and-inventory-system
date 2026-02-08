import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';

const POSScreen = () => {
  const { products, refreshProducts } = useApp();
  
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
  const [storeSettings, setStoreSettings] = useState({
    store_name: 'اسم المحل',
    store_address: '',
    store_phone: '',
    receipt_footer: 'شكراً لزيارتكم!'
  });
  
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
    setTimeout(() => {
      oscillator.frequency.value = 1500;
    }, 100);
    setTimeout(() => oscillator.stop(), 200);
  };

  // Auto-focus search on mount
  useEffect(() => {
    searchInputRef.current?.focus();
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const data = await window.api.getSettings();
    if (data) setStoreSettings(data);
  };

  // Calculate Totals
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const discountAmount = discountType === 'percent' 
    ? (subtotal * discount / 100) 
    : discount;
  const total = Math.max(0, subtotal - discountAmount);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // F2: Focus search
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      
      // F9: Complete sale
      if (e.key === 'F9') {
        e.preventDefault();
        if (cart.length > 0) {
          completeSale();
        }
      }
      
      // ESC: Clear cart
      if (e.key === 'Escape') {
        e.preventDefault();
        if (cart.length > 0) {
          clearCart();
        }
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
    ).slice(0, 10); // Limit to 10 results

    setSearchResults(results);
  }, [searchTerm, products]);

  // Add to Cart
  const addToCart = (product) => {
    const existingItem = cart.find(item => item.product_id === product.id);
    
    if (existingItem) {
      // Increment quantity
      if (existingItem.qty >= product.stock_qty) {
        alert(`⚠️ المخزون المتاح: ${product.stock_qty} فقط`);
        return;
      }
      setCart(cart.map(item => 
        item.product_id === product.id 
          ? { ...item, qty: item.qty + 1 }
          : item
      ));
    } else {
      // Add new item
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
    
    // Play beep sound
    playBeep();
    
    // Clear search
    setSearchTerm('');
    setSearchResults([]);
    searchInputRef.current?.focus();
  };

  // Update Quantity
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

  // Remove from Cart
  const removeFromCart = (itemId) => {
    setCart(cart.filter(item => item.id !== itemId));
  };


  // Print Receipt
  const printReceipt = () => {
    setTimeout(() => {
      window.print();
    }, 100);
  };

  // Complete Sale
  const completeSale = async () => {
    if (cart.length === 0) {
      alert('⚠️ السلة فارغة!');
      return;
    }

    if (!window.confirm(`💰 تأكيد البيع نقداً\n\nالمبلغ المطلوب: ${total.toFixed(2)} ج.م\n\nهل تريد المتابعة؟`)) {
      return;
    }

    try {
      const saleData = {
        total,
        payment_type: 'cash', // Always cash
        items: cart.map(item => ({
          product_id: item.product_id,
          qty: item.qty,
          price: item.price
        }))
      };

      const res = await window.api.createSale(saleData);
      
      if (res.success) {
        // Play success sound
        playSuccess();
        
        // Save for printing
        setLastSale({
          saleId: res.saleId,
          items: [...cart],
          subtotal,
          discountAmount,
          total,
          date: new Date().toLocaleString('ar-EG')
        });

        alert(`✅ تم إتمام البيع بنجاح!\n\n💵 المبلغ المطلوب: ${total.toFixed(2)} ج.م\n📝 رقم الفاتورة: ${res.saleId || 'جديد'}`);
        
        // Open Preview Modal instead of confirm
        setShowReceiptModal(true);

        // Reset
        setCart([]);
        setDiscount(0);
        refreshProducts();
        searchInputRef.current?.focus();
      } else {
        alert('❌ خطأ: ' + res.error);
      }
    } catch (err) {
      alert('❌ حدث خطأ أثناء حفظ الفاتورة');
      console.error(err);
    }
  };

  // Clear Cart
  const clearCart = () => {
    if (window.confirm('🗑️ هل تريد مسح السلة؟')) {
      setCart([]);
      setDiscount(0);
    }
  };

  return (
    <div className="fade-in" style={{ paddingBottom: '1rem' }}>
      {/* Compact Header */}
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
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={clearCart} style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>🗑️ مسح</button>
          <button className="btn btn-primary" onClick={() => { setCart([]); setDiscount(0); }} style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>📄 جديد</button>
        </div>
      </div>

      {/* Main Content: Two Panels */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', height: 'calc(100vh - 180px)' }}>
        
        {/* Left Panel: Search */}
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.1rem', color: '#111827' }}>🔍 بحث</h3>
          
          <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
            <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', fontSize: '1rem' }}>🔍</span>
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(toEnglishDigits(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (searchResults.length > 0) {
                    addToCart(searchResults[0]);
                  } else if (searchTerm.trim()) {
                    // Try exact barcode match
                    const exactMatch = products.find(p => p.barcode === searchTerm.trim());
                    if (exactMatch) {
                      addToCart(exactMatch);
                    }
                  }
                }
              }}
              className="input"
              placeholder="اسم أو باركود... (اضغط Enter)"
              style={{ paddingRight: '2.25rem', fontSize: '0.95rem', height: '38px' }}
              autoComplete="off"
            />
          </div>

          {/* Compact Search Results */}
          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
            {searchResults.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {searchResults.map(product => (
                  <div
                    key={product.id}
                    onClick={() => addToCart(product)}
                    style={{
                      padding: '0.6rem',
                      border: '1px solid #e5e7eb',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: '#fff'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#f3f4f6';
                      e.currentTarget.style.borderColor = '#10b981';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = '#fff';
                      e.currentTarget.style.borderColor = '#e5e7eb';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ color: '#111827', fontSize: '0.95rem', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{product.name}</strong>
                        <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.15rem' }}>
                          <span style={{ fontFamily: 'monospace', background: '#f3f4f6', padding: '1px 4px', borderRadius: '3px' }}>{product.barcode}</span>
                          <span style={{ marginRight: '0.5rem', color: product.stock_qty <= 5 ? '#ef4444' : '#10b981' }}>
                            • {product.stock_qty}
                          </span>
                        </div>
                      </div>
                      <div style={{ textAlign: 'left', flexShrink: 0 }}>
                        <strong style={{ color: '#10b981', fontSize: '1rem', whiteSpace: 'nowrap' }}>{product.sell_price} ج</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : searchTerm ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🔍</div>
                <div style={{ fontSize: '0.9rem' }}>لا توجد نتائج</div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📦</div>
                <div style={{ fontSize: '0.9rem' }}>ابحث عن منتج</div>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Cart */}
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.1rem', color: '#111827' }}>🧾 السلة</h3>
          
          {/* Compact Cart Items */}
          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', marginBottom: '0.75rem' }}>
            {cart.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {cart.map(item => (
                  <div key={item.id} style={{ padding: '0.6rem', border: '1px solid #e5e7eb', borderRadius: '6px', background: '#f9fafb' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <strong style={{ color: '#111827', fontSize: '0.9rem', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</strong>
                      <button 
                        onClick={() => removeFromCart(item.id)} 
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = '#ef4444';
                          e.currentTarget.style.color = '#fff';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'none';
                          e.currentTarget.style.color = '#ef4444';
                        }}
                        style={{ 
                          background: 'none', 
                          border: 'none', 
                          cursor: 'pointer', 
                          fontSize: '1rem', 
                          fontWeight: 'bold',
                          padding: '0.2rem 0.4rem', 
                          color: '#ef4444', 
                          marginRight: '0.25rem',
                          borderRadius: '4px',
                          transition: 'all 0.2s'
                        }} 
                        title="حذف"
                      >
                        X
                      </button>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                        <button onClick={() => updateQty(item.id, item.qty - 1)} style={{ background: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', width: '28px', height: '28px', cursor: 'pointer', fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>−</button>
                        <input
                          type="number"
                          value={item.qty}
                          onChange={(e) => updateQty(item.id, parseInt(e.target.value) || 0)}
                          style={{ width: '45px', textAlign: 'center', padding: '0.25rem', border: '1px solid #d1d5db', borderRadius: '4px', fontSize: '0.9rem', height: '28px' }}
                        />
                        <button onClick={() => updateQty(item.id, item.qty + 1)} style={{ background: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', width: '28px', height: '28px', cursor: 'pointer', fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
                      </div>
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>{item.price} × {item.qty}</div>
                        <strong style={{ color: '#10b981', fontSize: '0.95rem' }}>{(item.price * item.qty).toFixed(2)} ج</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🛒</div>
                <div style={{ fontSize: '0.9rem' }}>السلة فارغة</div>
              </div>
            )}
          </div>

          {/* Compact Discount */}
          <div style={{ padding: '0.75rem', background: '#f3f4f6', borderRadius: '6px', marginBottom: '0.75rem' }}>
            <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, color: '#374151', fontSize: '0.85rem' }}>الخصم</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input
                type="number"
                value={discount}
                onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                className="input"
                placeholder="0"
                style={{ flex: 1, height: '36px', fontSize: '0.9rem' }}
              />
              <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="input" style={{ width: '80px', height: '36px', fontSize: '0.9rem' }}>
                <option value="amount">ج.م</option>
                <option value="percent">%</option>
              </select>
            </div>
          </div>

          {/* Clean & Bold Totals Display */}
          <div style={{ marginBottom: '0.75rem' }}>
            {/* Subtotal & Discount */}
            <div style={{ padding: '0.75rem', background: '#f9fafb', borderRadius: '6px 6px 0 0', border: '1px solid #e5e7eb', borderBottom: 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
                <span style={{ color: '#6b7280' }}>الإجمالي:</span>
                <strong style={{ color: '#374151' }}>{subtotal.toFixed(2)} ج.م</strong>
              </div>
              {discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span style={{ color: '#ef4444' }}>الخصم:</span>
                  <strong style={{ color: '#ef4444' }}>- {discountAmount.toFixed(2)} ج.م</strong>
                </div>
              )}
            </div>
            
            {/* Total Amount - Big & Bold */}
            <div style={{ 
              padding: '1.25rem', 
              background: '#10b981', 
              borderRadius: '0 0 6px 6px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '0.85rem', color: '#d1fae5', fontWeight: 600, marginBottom: '0.25rem', letterSpacing: '1px' }}>
                المبلغ المطلوب
              </div>
              <div style={{ 
                fontSize: '2.5rem', 
                fontWeight: 900, 
                color: '#fff',
                lineHeight: 1,
                textShadow: '0 2px 8px rgba(0,0,0,0.2)',
                fontFamily: 'system-ui, -apple-system, sans-serif'
              }}>
                {total.toFixed(2)}
              </div>
              <div style={{ fontSize: '0.9rem', color: '#d1fae5', fontWeight: 600, marginTop: '0.25rem' }}>
                جنيه مصري
              </div>
            </div>
          </div>

          {/* Complete Sale Button */}
          <button
            onClick={completeSale}
            disabled={cart.length === 0}
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.75rem', fontSize: '1rem', fontWeight: 700 }}
          >
            � إتمام البيع نقداً
          </button>
      </div>

      </div>

      {/* Receipt Preview Modal */}
      {showReceiptModal && lastSale && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1100,
          padding: '20px'
        }}>
          <div className="card fade-in" style={{ 
            width: '350px', 
            background: '#fff', 
            padding: '20px', 
            maxHeight: '90vh', 
            overflowY: 'auto',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.3)',
            borderRadius: '12px',
            border: 'none'
          }}>
            <h3 style={{ marginTop: 0, textAlign: 'center', color: '#111827', borderBottom: '1px solid #f3f4f6', paddingBottom: '12px', fontSize: '1.2rem' }}>📄 معاينة الفاتورة</h3>
            
            {/* Receipt Content Preview */}
            <div style={{ 
              background: '#fff', 
              padding: '20px', 
              borderRadius: '8px', 
              border: '1px solid #e5e7eb',
              fontFamily: 'monospace',
              fontSize: '0.9rem',
              color: '#000',
              boxShadow: 'inset 0 2px 4px 0 rgba(0,0,0,0.06)',
              margin: '15px 0'
            }}>
            <div style={{ textAlign: 'center', marginBottom: '15px' }}>
                <strong style={{ fontSize: '1.2rem', display: 'block', marginBottom: '5px' }}>{storeSettings.store_name}</strong>
                {storeSettings.store_address && <p style={{ margin: '2px 0', fontSize: '0.8rem' }}>{storeSettings.store_address}</p>}
                {storeSettings.store_phone && <p style={{ margin: '2px 0', fontSize: '0.8rem' }}>ت: {storeSettings.store_phone}</p>}
                <div style={{ borderTop: '1px solid #f3f4f6', margin: '10px 0' }}></div>
                <strong style={{ fontSize: '1rem', display: 'block' }}>فاتورة مبيعات</strong>
                <p style={{ margin: '2px 0' }}>#{lastSale.saleId}</p>
                <p style={{ margin: '2px 0', fontSize: '0.8rem', color: '#6b7280' }}>{lastSale.date}</p>
              </div>
              <div style={{ borderTop: '1px dashed #000', margin: '10px 0' }}></div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ textAlign: 'right', fontSize: '0.8rem', color: '#6b7280' }}>
                    <th style={{ paddingBottom: '5px' }}>الصنف</th>
                    <th style={{ textAlign: 'center', paddingBottom: '5px' }}>ك</th>
                    <th style={{ textAlign: 'left', paddingBottom: '5px' }}>س</th>
                  </tr>
                </thead>
                <tbody>
                  {lastSale.items.map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f9fafb' }}>
                      <td style={{ padding: '8px 0', verticalAlign: 'top' }}>{item.name}</td>
                      <td style={{ textAlign: 'center', padding: '8px 0' }}>{item.qty}</td>
                      <td style={{ textAlign: 'left', padding: '8px 0' }}>{(item.price * item.qty).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ borderTop: '1px dashed #000', margin: '15px 0 10px 0' }}></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '5px' }}>
                <span>الإجمالي:</span>
                <span>{lastSale.subtotal.toFixed(2)}</span>
              </div>
              {lastSale.discountAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '5px', color: '#ef4444' }}>
                  <span>الخصم:</span>
                  <span>-{lastSale.discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '1.1rem', marginTop: '10px', padding: '10px 0', borderTop: '1px solid #000' }}>
                <span>المطلوب:</span>
                <span>{lastSale.total.toFixed(2)}</span>
              </div>
              <div style={{ textAlign: 'center', marginTop: '15px', fontSize: '0.8rem' }}>
                <p>{storeSettings.receipt_footer}</p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
              <button onClick={() => setShowReceiptModal(false)} className="btn btn-secondary" style={{ flex: 1, padding: '0.75rem' }}>إغلاق</button>
              <button onClick={() => { printReceipt(); setShowReceiptModal(false); }} className="btn btn-primary" style={{ flex: 1, padding: '0.75rem' }}>🖨️ طباعة</button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Receipt for Printing (Actual Format) */}
      <div id="receipt-print" style={{ display: 'none' }}>
        {lastSale && (
          <>
            <div style={{ textAlign: 'center', marginBottom: '10px', borderBottom: '1px dashed #000', paddingBottom: '10px' }}>
              <h2 style={{ margin: '0 0 5px 0' }}>{storeSettings.store_name}</h2>
              {storeSettings.store_address && <p style={{ margin: '0', fontSize: '0.8rem' }}>{storeSettings.store_address}</p>}
              {storeSettings.store_phone && <p style={{ margin: '0', fontSize: '0.8rem' }}>ت: {storeSettings.store_phone}</p>}
              <div style={{ margin: '10px 0', borderTop: '1px solid #000' }}></div>
              <h3 style={{ margin: '5px 0' }}>فاتورة مبيعات</h3>
              <p style={{ margin: '0', fontSize: '0.9rem' }}>رقم الفاتورة: #{lastSale.saleId}</p>
              <p style={{ margin: '0', fontSize: '0.8rem' }}>التاريخ: {lastSale.date}</p>
            </div>
            
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem', marginBottom: '10px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #000' }}>
                  <th style={{ textAlign: 'right', padding: '5px 0' }}>الصنف</th>
                  <th style={{ textAlign: 'center', padding: '5px 0' }}>كمية</th>
                  <th style={{ textAlign: 'left', padding: '5px 0' }}>سعر</th>
                </tr>
              </thead>
              <tbody>
                {lastSale.items.map((item, idx) => (
                  <tr key={idx}>
                    <td style={{ padding: '5px 0' }}>{item.name}</td>
                    <td style={{ textAlign: 'center' }}>{item.qty}</td>
                    <td style={{ textAlign: 'left' }}>{(item.price * item.qty).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            <div style={{ borderTop: '1px dashed #000', paddingTop: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                <span>الإجمالي الفرعي:</span>
                <span>{lastSale.subtotal.toFixed(2)} ج.م</span>
              </div>
              {lastSale.discountAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                  <span>الخصم:</span>
                  <span>-{lastSale.discountAmount.toFixed(2)} ج.م</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '1.2rem', marginTop: '5px' }}>
                <span>المبلغ المطلوب:</span>
                <span>{lastSale.total.toFixed(2)} ج.م</span>
              </div>
            </div>
            
            <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.8rem', borderTop: '1px solid #000', paddingTop: '10px' }}>
              <p>{storeSettings.receipt_footer}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default POSScreen;
