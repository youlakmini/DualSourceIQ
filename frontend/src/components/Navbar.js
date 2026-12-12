import React from 'react';
import { DualSourceIQLogo, UserIcon } from './Icons';

function Navbar() {
  return (
    <header className="top-navbar">
      <div className="brand-section">
        <DualSourceIQLogo size={32} />
        <div className="brand-text-wrapper">
          <span className="brand-title">
            DualSource<span className="brand-accent">IQ</span>
          </span>
          <span className="brand-divider">|</span>
          <span className="brand-subtitle">Dual-Supplier Inventory &amp; Risk Optimization</span>
        </div>
      </div>
      <div className="navbar-actions">
        <span className="workspace-pill">
          <span className="workspace-pill-dot"></span>
          Monte Carlo &amp; RSRF
        </span>
        <div className="user-profile-widget">
          <div className="user-avatar-circle">
            <UserIcon />
          </div>
          <span className="user-name-text">Operations Desk</span>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
