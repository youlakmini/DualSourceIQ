import React from 'react';
import { BoxIcon, FlaskIcon, ShieldCheckIcon, TrendingIcon } from './Icons';

function DashboardView({ setActiveTab, inventory = [] }) {
  const totalCount = inventory.length;
  const atRiskCount = inventory.filter(i => i.on_hand_stock <= i.safety_stock).length;
  const lowStockCount = inventory.filter(i => i.on_hand_stock > i.safety_stock && i.on_hand_stock <= i.reorder_point).length;
  const healthyCount = totalCount - atRiskCount - lowStockCount;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', height: '100%', overflowY: 'auto' }}>
      {/* Live Inventory Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px' }}>
        <div className="dashboard-card" style={{ padding: '14px 16px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#687366', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Tracked SKUs</span>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '26px', fontWeight: 800, color: '#2d352c', margin: '4px 0 2px 0', fontVariantNumeric: 'tabular-nums' }}>
            {totalCount}
          </div>
          <span style={{ fontSize: '11.5px', color: '#687366' }}>Active in database</span>
        </div>

        <div className="dashboard-card" style={{ padding: '14px 16px', backgroundColor: '#f5faf5', borderColor: '#c5d9c3' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#275d39', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Healthy Stock</span>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '26px', fontWeight: 800, color: '#275d39', margin: '4px 0 2px 0', fontVariantNumeric: 'tabular-nums' }}>
            {healthyCount}
          </div>
          <span style={{ fontSize: '11.5px', color: '#4b7f52' }}>Above reorder point</span>
        </div>

        <div className="dashboard-card" style={{ padding: '14px 16px', backgroundColor: '#fffaf0', borderColor: '#f1d08a' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#855814', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Low Stock</span>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '26px', fontWeight: 800, color: '#855814', margin: '4px 0 2px 0', fontVariantNumeric: 'tabular-nums' }}>
            {lowStockCount}
          </div>
          <span style={{ fontSize: '11.5px', color: '#a06c1b' }}>Below reorder level</span>
        </div>

        <div className="dashboard-card" style={{ padding: '14px 16px', backgroundColor: '#fff5f3', borderColor: '#f3b8ac' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#963b2e', textTransform: 'uppercase', letterSpacing: '0.03em' }}>At Risk</span>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '26px', fontWeight: 800, color: '#963b2e', margin: '4px 0 2px 0', fontVariantNumeric: 'tabular-nums' }}>
            {atRiskCount}
          </div>
          <span style={{ fontSize: '11.5px', color: '#b44c3d' }}>At or below safety stock</span>
        </div>
      </div>

      {/* Quick Navigation Workspace Card */}
      <div className="dashboard-card" style={{ padding: '26px 24px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
        <div
          style={{
            width: '54px',
            height: '54px',
            backgroundColor: '#e8f1e6',
            color: '#4b7f52',
            border: '1.5px solid #c5d9c3',
            borderRadius: '18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '14px'
          }}
        >
          <BoxIcon />
        </div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: '#2d352c', margin: '0 0 8px 0' }}>
          Dual-Sourcing Decision Desk
        </h2>
        <p style={{ color: '#687366', fontSize: '13.5px', lineHeight: '1.6', maxWidth: '520px', margin: '0 0 22px 0' }}>
          Review inventory thresholds, run 500-path Monte Carlo risk simulations, inspect demand projections, or evaluate your Pareto recovery frontier under supplier delays.
        </p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn-primary" onClick={() => setActiveTab('inventory')}>
            <BoxIcon />
            <span>Manage Inventory</span>
          </button>
          <button className="btn-secondary" onClick={() => setActiveTab('whatif')}>
            <FlaskIcon />
            <span>What-If Analysis</span>
          </button>
          <button className="btn-secondary" onClick={() => setActiveTab('rsrf')}>
            <ShieldCheckIcon />
            <span>Recovery Frontier</span>
          </button>
          <button className="btn-secondary" onClick={() => setActiveTab('forecast')}>
            <TrendingIcon />
            <span>Demand Forecast</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default DashboardView;
