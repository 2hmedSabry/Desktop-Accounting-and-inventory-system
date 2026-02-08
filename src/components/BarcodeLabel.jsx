import React, { forwardRef } from 'react';
import Barcode from 'react-barcode';

const BarcodeLabel = forwardRef(({ product, count = 1 }, ref) => {
  if (!product) return null;

  // Generate array of labels based on count
  const labels = Array(count).fill(product);

  return (
    <div style={{ display: 'none' }}>
      <div ref={ref} className="barcode-sheet">
        <style>
          {`
            @media print {
              @page { size: auto; margin: 0mm; }
              body { margin: 1cm; }
              .barcode-label { 
                border: 1px dotted #ccc; 
                padding: 5px; 
                margin: 5px; 
                display: inline-flex; 
                flex-direction: column; 
                align-items: center; 
                justify-content: center;
                width: 5cm; 
                height: 3cm; 
                text-align: center;
                page-break-inside: avoid;
              }
            }
          `}
        </style>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          {labels.map((p, idx) => (
            <div key={idx} className="barcode-label">
              <h4 style={{ margin: '0 0 5px 0', fontSize: '12px' }}>الـعالـمية 🛠️</h4>
              <strong style={{ fontSize: '14px', marginBottom: '2px' }}>{p.name}</strong>
              <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                {p.sell_price} ج.م
              </div>
              <Barcode 
                value={p.barcode} 
                width={1.5} 
                height={40} 
                fontSize={12} 
                margin={5}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

export default BarcodeLabel;
