import './index.css';
import './print.css';
import React from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import POSScreen from './components/POSScreen';
import ProductsScreen from './components/ProductsScreen';
import InventoryScreen from './components/InventoryScreen';
import ReportsScreen from './components/ReportsScreen';
import SettingsScreen from './components/SettingsScreen';
import ExpensesScreen from './components/ExpensesScreen';

const Sidebar = () => (
  <div className="sidebar" style={{ textAlign: 'center' }}>
    <div className="sidebar-header">الـعالـمية 🛠️</div>
    <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
      🛒 نقطة البيع
    </NavLink>
    <NavLink to="/products" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
      🔖 تعريف الأصناف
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
  </div>
);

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
