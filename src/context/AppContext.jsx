import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState('employee'); // 'employee' or 'admin'
  const [settings, setSettings] = useState({
    currency_symbol: 'ج.م',
    low_stock_threshold: 5,
    store_logo: '',
    store_name: 'اسم المحل'
  });

  // Load products on mount
  const refreshProducts = async () => {
    setLoading(true);
    try {
      const data = await window.api.getProducts();
      if (Array.isArray(data)) {
        setProducts(data);
      }
    } catch (err) {
      console.error("Failed to load products", err);
    } finally {
      setLoading(false);
    }
  };

  const refreshSettings = async () => {
    try {
      const data = await window.api.getSettings();
      if (data) {
        setSettings(prev => ({
          ...prev,
          ...data,
          low_stock_threshold: Number(data.low_stock_threshold || 5)
        }));
      }
    } catch (err) {
      console.error("Failed to load settings", err);
    }
  };

  useEffect(() => {
    refreshProducts();
    refreshSettings();
  }, []);

  // Cart Functions
  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(p => p.id === product.id);
      if (existing) {
        return prev.map(p => p.id === product.id ? { ...p, qty: p.qty + 1 } : p);
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const removeFromCart = (productId) => {
    setCart(prev => prev.filter(p => p.id !== productId));
  };

  const updateCartQty = (productId, qty) => {
    if (qty <= 0) return removeFromCart(productId);
    setCart(prev => prev.map(p => p.id === productId ? { ...p, qty: Number(qty) } : p));
  };

  const clearCart = () => setCart([]);

  useEffect(() => {
    const t = cart.reduce((sum, item) => sum + (item.sell_price * item.qty), 0);
    setTotal(t);
  }, [cart]);

  const checkout = async () => {
    if (cart.length === 0) return { success: false, error: 'السلة فارغة' };
    const saleData = {
      items: cart,
      total,
      payment_type: 'cash'
    };
    
    try {
      const result = await window.api.createSale(saleData);
      if (result.success) {
        setCart([]);
        refreshProducts(); 
        return { success: true };
      }
      return { success: false, error: result.error };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const login = async (pin) => {
    const res = await window.api.verifyAdmin(pin);
    if (res.success) {
       setUserRole('admin');
       return true;
    }
    return false;
  };

  const logout = () => {
    setUserRole('employee');
  };

  // --- Barcode Scanner Logic ---
  const buffer = useRef('');
  const lastKeyTime = useRef(0);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const api = window.api; 
      // Ignore if user is typing in an input field
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      const currentTime = Date.now();
      
      // If time between keys is too long (>100ms), reset buffer (manual typing vs scanner)
      // Scanners are very fast (<20ms). 
      // However, we'll be generous (50ms) to support cheaper scanners.
      if (currentTime - lastKeyTime.current > 100) {
        buffer.current = '';
      }
      lastKeyTime.current = currentTime;

      if (e.key === 'Enter') {
        const code = buffer.current;
        if (code.length > 0) {
          // Find product
          // We need latest products, so we depend on products state or fetch?
          // To avoid stale closures, we can iterate current products or fetch.
          // Since we want speed, we use the local state `products` which might be stale in closure?
          // Actually, in useEffect with empty deps, `products` is stale.
          // Better to use a refs for current products or just invoke searched via buffer.
          
          // Let's search in current products ref
           const found = productsRef.current.find(p => p.barcode === code);
           if (found) {
             addToCart(found);
           } else {
             // Maybe play error sound
             console.log("Product not found:", code);
           }
           buffer.current = '';
        }
      } else if (e.key.length === 1) {
        buffer.current += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []); // Empty deps, but we need fresh products...

  // Ref to keep products fresh in listener
  const productsRef = useRef(products);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);


  return (
    <AppContext.Provider value={{
      products,
      refreshProducts,
      cart,
      addToCart,
      removeFromCart,
      updateCartQty,
      clearCart,
      total,
      checkout,
      loading,
      userRole,
      isAdmin: userRole === 'admin',
      login,
      logout,
      settings,
      refreshSettings
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
