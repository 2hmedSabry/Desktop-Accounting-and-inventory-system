import './index.css';
import './print.css';
import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import POSScreen from './components/POSScreen';
import ProductsScreen from './components/ProductsScreen';
import InventoryScreen from './components/InventoryScreen';
import ReportsScreen from './components/ReportsScreen';
import SettingsScreen from './components/SettingsScreen';
import ExpensesScreen from './components/ExpensesScreen';

const Sidebar = () => {
  const { isAdmin, login, logout } = useApp();
  const [showPinInput, setShowPinInput] = useState(false);
  const [pin, setPin] = useState('');

  const handleAdminToggle = async () => {
    if (isAdmin) {
      logout();
      setShowPinInput(false);
    } else {
      setShowPinInput(true);
    }
  };

  const handlePinSubmit = async () => {
    const success = await login(pin);
    if (success) {
      setShowPinInput(false);
      setPin('');
    } else {
      alert('❌ رمز الدخول غير صحيح');
    }
  };

  return (
    <div className="sidebar" style={{ textAlign: 'center' }}>
      <div className="sidebar-header">الـعالـمية 🛠️</div>
      <div style={{ marginBottom: '1rem', fontSize: '0.8rem', color: isAdmin ? '#10b981' : '#64748b' }}>
        {isAdmin ? '👤 وضع المدير' : '👷 وضع الموظف'}
      </div>
      
      <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
        🛒 نقطة البيع
      </NavLink>

      {isAdmin && (
        <>
          <NavLink to="/products" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            🔖 اضافة الأصناف
          </NavLink>
          <NavLink to="/inventory" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            📦 حركات المخزن
          </NavLink>
          <NavLink to="/reports" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            📈 التقارير
          </NavLink>
          <NavLink to="/expenses" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            💸 المصروفات
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            ⚙️ الإعدادات
          </NavLink>
        </>
      )}

      <div style={{ marginTop: 'auto', borderTop: '1px solid #1e293b', paddingTop: '1rem' }}>
        {showPinInput && !isAdmin ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <input 
              type="password" 
              placeholder="الرمز السري..." 
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="input"
              style={{ margin: 0, textAlign: 'center', backgroundColor: '#1e293b', color: 'white', border: '1px solid #334155' }}
              onKeyDown={(e) => e.key === 'Enter' && handlePinSubmit()}
              autoFocus
            />
            <div style={{ display: 'flex', gap: '5px' }}>
              <button onClick={handlePinSubmit} className="btn btn-primary" style={{ flex: 1, padding: '5px', fontSize: '0.8rem' }}>دخول</button>
              <button onClick={() => { setShowPinInput(false); setPin(''); }} className="btn btn-secondary" style={{ flex: 1, padding: '5px', fontSize: '0.8rem' }}>إلغاء</button>
            </div>
          </div>
        ) : (
          <button 
            onClick={handleAdminToggle} 
            className="btn" 
            style={{ width: '100%', backgroundColor: isAdmin ? '#374151' : '#4f46e5', color: 'white' }}
          >
            {isAdmin ? '🔴 تسجيل خروج' : '🔐 دخول مدير'}
          </button>
        )}
      </div>
    </div>
  );
};

const App = () => {
  return (
    <AppProvider>
      <Router>
        <div className="app-container">
          <Sidebar />
          <div className="main-content">
            <Routes>
              <Route path="/" element={<POSScreen />} />
              <Route path="/products" element={<ProductsScreen />} />
              <Route path="/inventory" element={<InventoryScreen />} />
              <Route path="/reports" element={<ReportsScreen />} />
              <Route path="/expenses" element={<ExpensesScreen />} />
              <Route path="/settings" element={<SettingsScreen />} />
            </Routes>
          </div>
        </div>
      </Router>
    </AppProvider>
  );
};

export default App;
