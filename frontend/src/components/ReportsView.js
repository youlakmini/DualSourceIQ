import React from 'react';
import { FileTextIcon } from './Icons';

function ReportsView() {
  return (
    <div className="dashboard-card" style={{ textAlign: 'center', padding: '60px 20px', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ maxWidth: '480px', margin: '0 auto' }}>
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
            margin: '0 auto 16px auto'
          }}
        >
          <FileTextIcon />
        </div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: '#2d352c', margin: '0 0 8px 0' }}>
          Reports &amp; Performance Metrics
        </h2>
        <p style={{ color: '#687366', fontSize: '13.5px', lineHeight: '1.6' }}>
          Exportable audit logs, supplier SLA tracking, and historical CVaR risk reports will be generated from this view.
        </p>
      </div>
    </div>
  );
}

export default ReportsView;
