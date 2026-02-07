import React, { useState, useRef } from 'react';
import { useApp } from '../context/AppContext';

const POSScreen = () => {
  const { cart, addToCart, removeFromCart, updateCartQty, total, checkout, products } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [lastSale, setLastSale] = useState(null); // Store last sale for printing

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.barcode.includes(searchTerm)
  );

  const handleCheckout = async () => {
    if (confirm(`تأكيد البيع بمبلغ ${total.toFixed(2)} ج.م ؟`)) {
      const currentCart = [...cart];
      const currentTotal = total;
      
      const res = await checkout();
      
      if (res.success) {
        // Prepare for printing
        setLastSale({
          id: res.saleId || 'NEW', // API might not return ID yet, need to update API to return it
          items: currentCart,
          total: currentTotal,
          date: new Date()
        });
        
        // Short delay to allow state update then print
        setTimeout(() => {
            window.print();
        }, 500);
      } else {
        alert(res.error);
      }
    }
  };

  return (
    <div className="pos-layout">
        {/* Hidden Receipt Component */}
        {lastSale && (
            <div id="printable-area">
                <div className="receipt-header">
                    <h2>الـعالـمية 🛠️</h2>
                    <p>التاريخ: {new Date().toLocaleString('ar-EG')}</p>
                </div>
                <table>
                    <thead>
                        <tr><th>صنف</th><th>عدد</th><th>سعر</th></tr>
                    </thead>
                    <tbody>
                        {lastSale.items.map((item, i) => (
                            <tr key={i}>
                                <td>{item.name}</td>
                                <td>{item.qty}</td>
                                <td>{item.sell_price}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <h3>الإجمالي: {lastSale.total.toFixed(2)} ج.م</h3>
                <p>شكراً لزيارتكم</p>
            </div>
        )}

      {/* Right Section (in LTR, now Left in RTL) - Products */}
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <input 
          type="text" 
          placeholder="بحث عن منتج (اسم أو باركود)..." 
          className="input" 
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
               const val = e.target.value.trim();
               if (!val) return;
               const found = products.find(p => p.barcode === val);
               if (found) {
                 addToCart(found);
                 setSearchTerm('');
               }
            }
          }}
          autoFocus
        />
        <div className="product-grid">
          {filteredProducts.map(p => (
            <div key={p.id} className="product-card" onClick={() => addToCart(p)}>
              <div style={{ fontWeight: 'bold' }}>{p.name}</div>
              <div style={{ color: 'var(--primary)', marginTop: '0.5rem', direction: 'ltr' }}>{p.sell_price} ج.م</div>
              <div style={{ fontSize: '0.8rem', color: p.stock_qty < 5 ? 'red' : '#666' }}>
                المخزون: {p.stock_qty}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Left Section (in LTR, now Right in RTL) - Cart */}
      <div className="pos-cart">
        <h2>🛍️ سلة المبيعات</h2>
        <div className="cart-items">
          {cart.length === 0 ? (
            <p style={{ color: '#9ca3af', textAlign: 'center', marginTop: '2rem' }}>
              امسح الباركود أو اختر منتجاً
            </p>
          ) : (
            cart.map(item => (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem', borderBottom: '1px solid #eee' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 'bold' }}>{item.name}</div>
                  <div style={{ fontSize: '0.8rem', color: '#666' }}>{item.barcode}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button className="btn" onClick={() => updateCartQty(item.id, item.qty - 1)}>-</button>
                  <span>{item.qty}</span>
                  <button className="btn" onClick={() => updateCartQty(item.id, item.qty + 1)}>+</button>
                  <div style={{ width: '60px', textAlign: 'left', direction: 'ltr' }}>{ (item.sell_price * item.qty).toFixed(2) } ج.م</div>
                  <button className="btn btn-danger" onClick={() => removeFromCart(item.id)}>×</button>
                </div>
              </div>
            ))
          )}
        </div>
        <div className="cart-total" style={{textAlign: 'right'}}>
          الإجمالي: <span style={{ direction: 'ltr', display: 'inline-block' }}>{total.toFixed(2)} ج.م</span>
          <button 
            className="btn btn-primary" 
            style={{ width: '100%', marginTop: '1rem', padding: '1rem', fontSize: '1.2rem' }}
            onClick={handleCheckout}
            disabled={cart.length === 0}
          >
            دفع كاش (Enter)
          </button>
        </div>
      </div>
    </div>
  );
};

export default POSScreen;
