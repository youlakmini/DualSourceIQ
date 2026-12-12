import React from 'react';
import {
  DashboardIcon,
  BoxIcon,
  UsersIcon,
  TrendingIcon,
  FlaskIcon,
  FileTextIcon,
  UserIcon,
  ShieldCheckIcon
} from './Icons';

function Sidebar({ activeTab, setActiveTab }) {
  const navItems = [
    { id: 'dashboard', label: 'Risk Dashboard', icon: <DashboardIcon /> },
    { id: 'inventory', label: 'Inventory Data', icon: <BoxIcon /> },
    { id: 'simulation', label: 'Supplier Parameters', icon: <UsersIcon /> },
    { id: 'forecast', label: 'Demand Forecast', icon: <TrendingIcon /> },
    { id: 'whatif', label: 'What-If Analysis', icon: <FlaskIcon /> },
    { id: 'rsrf', label: 'Recovery Frontier', icon: <ShieldCheckIcon /> },
    { id: 'reports', label: 'Reports & Metrics', icon: <FileTextIcon /> },
  ];

  return (
    <aside className="app-sidebar">
      <nav className="sidebar-nav-list">
        {navItems.map((item) => (
          <button
            key={item.id}
            data-tour={`nav-${item.id}`}
            className={`sidebar-nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="user-avatar-circle" style={{ width: '30px', height: '30px' }}>
          <UserIcon />
        </div>
        <div className="sidebar-footer-info">
          <span className="sidebar-footer-name">Operations Desk</span>
          <span className="sidebar-footer-role">M5 Inventory Workspace</span>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
