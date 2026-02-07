import React, { forwardRef } from 'react';

const Receipt = forwardRef(({ sale, cart, total }, ref) => {
  const date = new Date().toLocaleString('ar-EG');

  return (
    <div ref={ref} id="printable-receipt" style={{ display: 'none' }}>
      <div className="receipt-container">
        <div className="receipt-header">
          <h2>الـعالـمية 🛠️</h2>
          <h3>قطع غيار سيارات</h3>
          <p>{date}</p>
          <p>رقم الفاتورة: #{sale ? sale.id : '---'}</p>
        </div>
        
        <table className="receipt-table">
          <thead>
            <tr>
              <th>الصنف</th>
              <th>العدد</th>
              <th>السعر</th>
              <th>الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {cart.map((item, idx) => (
              <tr key={idx}>
                <td>{item.name}</td>
                <td>{item.qty}</td>
                <td>{item.sell_price}</td>
                <td>{(item.sell_price * item.qty).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="receipt-footer">
          <p>الإجمالي المطلوب: {total.toFixed(2)} ج.م</p>
          <p>شكراً لزيارتكم!</p>
        </div>
      </div>
    </div>
  );
});

export default Receipt;
