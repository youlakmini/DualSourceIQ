import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  DownloadIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  FlaskIcon,
  ShieldCheckIcon
} from './Icons';

const SEVERITY_COLORS = {
  Critical: { bg: '#fde9e4', text: '#963b2e', border: '#f3b8ac', dot: '#d9483b' },
  High: { bg: '#fff4e0', text: '#8f4f0c', border: '#f2c480', dot: '#e07b1a' },
  Medium: { bg: '#fef9de', text: '#7d5f12', border: '#ebd484', dot: '#d9aa26' },
  Low: { bg: '#e2f3e6', text: '#275d39', border: '#a9d9b7', dot: '#4b7f52' }
};

function DashboardView({ setActiveTab, inventory = [], onAccelerateTo, onNotify }) {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & Sub-tabs
  const [viewMode, setViewMode] = useState('risks'); // 'risks' | 'prs'
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');

  // Selected Alert Detail Modal
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [commentInput, setCommentInput] = useState('');
  const [supplierChoice, setSupplierChoice] = useState('Dual-Source (80% Regular / 20% Express)');
  const [reorderQty, setReorderQty] = useState(100);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);

  const fetchRiskDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('http://localhost:8000/api/risk-dashboard');
      if (!res.ok) throw new Error('Failed to load risk monitoring data');
      const data = await res.json();
      setDashboardData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRiskDashboard();
  }, [fetchRiskDashboard, inventory]);

  // Fallback derived items if backend risk endpoint hasn't loaded yet
  const items = useMemo(() => {
    if (dashboardData?.items) return dashboardData.items;
    return inventory.map((item) => {
      const onHand = item.on_hand_stock || 0;
      const reorderPt = item.reorder_point || 50;
      const safetyStk = item.safety_stock || 20;
      const severity =
        onHand <= safetyStk ? 'Critical' : onHand <= reorderPt ? 'High' : 'Low';
      return {
        ...item,
        location: 'Warehouse',
        unit_price: 8.0,
        express_unit_price: 18.0,
        avg_daily_demand: 0,
        days_of_cover: null,
        velocity_label: 'Steady',
        severity,
        risk_type:
          severity === 'Critical' ? 'Stockout Risk' : severity === 'High' ? 'Low Stock' : 'Healthy',
        suggested_reorder_qty: severity === 'Low' ? 0 : item.order_quantity || 100,
        estimated_regular_cost: (item.order_quantity || 100) * 8.0,
        estimated_dual_cost: (item.order_quantity || 100) * 10.0,
        estimated_express_cost: (item.order_quantity || 100) * 18.0,
        recommended_action: 'Review supplier replenishment split.',
        started_at: null,
        comment: ''
      };
    });
  }, [dashboardData, inventory]);

  const summary = useMemo(() => {
    if (dashboardData?.summary) return dashboardData.summary;
    return {
      total_skus: items.length,
      critical_count: items.filter((i) => i.severity === 'Critical').length,
      high_count: items.filter((i) => i.severity === 'High').length,
      medium_count: items.filter((i) => i.severity === 'Medium').length,
      low_count: items.filter((i) => i.severity === 'Low').length,
      non_moving_count: 0,
      fast_moving_count: 0,
      upcoming_critical_spend: items
        .filter((i) => i.severity === 'Critical' || i.severity === 'High')
        .reduce((sum, i) => sum + (i.estimated_dual_cost || 0), 0),
      pending_pr_count: 0
    };
  }, [dashboardData, items]);

  const purchaseRequests = useMemo(() => {
    return dashboardData?.purchase_requests || [];
  }, [dashboardData]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.sku.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCat = categoryFilter === 'ALL' || item.category === categoryFilter;
      const matchesSev = severityFilter === 'ALL' || item.severity === severityFilter;
      return matchesSearch && matchesCat && matchesSev;
    });
  }, [items, searchQuery, categoryFilter, severityFilter]);

  const topVelocityItems = useMemo(() => {
    return [...items]
      .sort((a, b) => (b.avg_daily_demand || 0) - (a.avg_daily_demand || 0))
      .slice(0, 5);
  }, [items]);

  const openAlertModal = (item) => {
    setSelectedAlert(item);
    setCommentInput(item.comment || '');
    const qty = item.suggested_reorder_qty > 0 ? item.suggested_reorder_qty : item.order_quantity || 100;
    setReorderQty(qty);
    setSupplierChoice(
      item.severity === 'Critical'
        ? 'Express Backup (100% Fast, 2d)'
        : 'Dual-Source (80% Regular / 20% Express)'
    );
    setActionMessage(null);
  };

  const getEstimatedCostForChoice = () => {
    const qty = Number(reorderQty) || 0;
    if (supplierChoice.startsWith('Express')) return qty * 18.0;
    if (supplierChoice.startsWith('Regular')) return qty * 8.0;
    return qty * 0.8 * 8.0 + qty * 0.2 * 18.0;
  };

  const handleSaveComment = async () => {
    if (!selectedAlert) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await fetch(
        `http://localhost:8000/api/risk-alerts/${encodeURIComponent(selectedAlert.sku)}/comment`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comment: commentInput })
        }
      );
      if (!res.ok) throw new Error('Failed to save comment');
      setActionMessage('Comment saved.');
      setSelectedAlert((prev) => (prev ? { ...prev, comment: commentInput } : null));
      fetchRiskDashboard();
    } catch (err) {
      setActionMessage(`Error: ${err.message}`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreatePurchaseRequest = async () => {
    if (!selectedAlert || Number(reorderQty) <= 0) return;
    setActionBusy(true);
    setActionMessage(null);
    const estCost = Math.round(getEstimatedCostForChoice() * 100) / 100;
    try {
      const res = await fetch('http://localhost:8000/api/purchase-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: selectedAlert.sku,
          item_name: selectedAlert.name,
          quantity: Number(reorderQty),
          supplier_choice: supplierChoice,
          estimated_cost: estCost,
          comment: commentInput
        })
      });
      if (!res.ok) throw new Error('Failed to create purchase request');
      setActionMessage('Purchase Request created (Pending Approval).');
      if (onNotify) {
        onNotify({
          severity: 'info',
          title: `Purchase Request Created: ${selectedAlert.name}`,
          message: `Requested ${reorderQty} units via ${supplierChoice} ($${estCost.toLocaleString()}).`,
          targetTab: 'dashboard',
          sku: selectedAlert.sku,
          actionLabel: 'Review PRs'
        });
      }
      fetchRiskDashboard();
    } catch (err) {
      setActionMessage(`Error: ${err.message}`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleApprovePR = async (prId) => {
    try {
      const res = await fetch(`http://localhost:8000/api/purchase-requests/${prId}/approve`, {
        method: 'PATCH'
      });
      if (!res.ok) throw new Error('Failed to approve purchase request');
      const approved = purchaseRequests.find((p) => p.id === prId);
      if (onNotify && approved) {
        onNotify({
          severity: 'info',
          title: `PR Approved: ${approved.item_name}`,
          message: `Approved ${approved.quantity} units ($${Number(approved.estimated_cost).toLocaleString()}).`,
          targetTab: 'dashboard'
        });
      }
      fetchRiskDashboard();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleExportRiskCSV = () => {
    const headers = [
      'Item_Name',
      'SKU',
      'Category',
      'Location',
      'On_Hand_Stock',
      'Reorder_Point',
      'Safety_Stock',
      'Avg_Daily_Demand',
      'Days_Of_Cover',
      'Risk_Type',
      'Severity',
      'Suggested_Reorder_Qty',
      'Est_Dual_Source_Cost',
      'Started_At',
      'Recommended_Action',
      'Manager_Comment'
    ];
    const rows = filteredItems.map((i) => [
      `"${i.name}"`,
      i.sku,
      i.category,
      `"${i.location}"`,
      i.on_hand_stock,
      i.reorder_point,
      i.safety_stock,
      i.avg_daily_demand,
      i.days_of_cover !== null ? i.days_of_cover : 'N/A',
      `"${i.risk_type}"`,
      i.severity,
      i.suggested_reorder_qty,
      i.estimated_dual_cost,
      `"${i.started_at || 'N/A'}"`,
      `"${(i.recommended_action || '').replace(/"/g, '""')}"`,
      `"${(i.comment || '').replace(/"/g, '""')}"`
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Inventory_Risk_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (onNotify) {
      onNotify({
        severity: 'info',
        title: 'Risk Report Exported',
        message: `Exported ${filteredItems.length} inventory risk records to CSV.`,
        targetTab: 'dashboard'
      });
    }
  };

  const totalForChart = Math.max(1, summary.total_skus);
  const toggleSeverityWidget = (sev) => {
    setViewMode('risks');
    setSeverityFilter((prev) => (prev === sev ? 'ALL' : sev));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', height: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      {/* Top 5 Traffic-Light Summary Widgets */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '10px', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
        <button
          type="button"
          onClick={() => toggleSeverityWidget('Critical')}
          className="dashboard-card"
          style={{
            padding: '10px 14px',
            textAlign: 'left',
            cursor: 'pointer',
            borderRadius: '12px',
            backgroundColor: severityFilter === 'Critical' ? '#fde9e4' : '#fff7f5',
            borderColor: severityFilter === 'Critical' ? '#d9483b' : '#f3b8ac',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
          }}
          title="Filter Critical stockout risks"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#963b2e', textTransform: 'uppercase' }}>Urgent Stockout</span>
            <span style={{ fontSize: '14px' }}>🚨</span>
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 800, color: '#963b2e', margin: '2px 0' }}>
            {summary.critical_count}
          </div>
          <span style={{ fontSize: '10.5px', color: '#b44c3d' }}>Needs order today</span>
        </button>

        <button
          type="button"
          onClick={() => toggleSeverityWidget('High')}
          className="dashboard-card"
          style={{
            padding: '10px 14px',
            textAlign: 'left',
            cursor: 'pointer',
            borderRadius: '12px',
            backgroundColor: severityFilter === 'High' ? '#fff0d6' : '#fffaf0',
            borderColor: severityFilter === 'High' ? '#e07b1a' : '#f2c480',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
          }}
          title="Filter High priority low-stock & delay risks"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#8f4f0c', textTransform: 'uppercase' }}>Running Low</span>
            <span style={{ fontSize: '14px' }}>⚠️</span>
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 800, color: '#8f4f0c', margin: '2px 0' }}>
            {summary.high_count}
          </div>
          <span style={{ fontSize: '10.5px', color: '#a56218' }}>Order soon to stay safe</span>
        </button>

        <button
          type="button"
          onClick={() => toggleSeverityWidget('Medium')}
          className="dashboard-card"
          style={{
            padding: '10px 14px',
            textAlign: 'left',
            cursor: 'pointer',
            borderRadius: '12px',
            backgroundColor: severityFilter === 'Medium' ? '#fef3bd' : '#fefcf0',
            borderColor: severityFilter === 'Medium' ? '#d9aa26' : '#ebd484',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
          }}
          title="Filter Medium risks (overstock / non-moving)"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#7d5f12', textTransform: 'uppercase' }}>Overstocked</span>
            <span style={{ fontSize: '14px' }}>📦</span>
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 800, color: '#7d5f12', margin: '2px 0' }}>
            {summary.medium_count}
          </div>
          <span style={{ fontSize: '10.5px', color: '#94731e' }}>{summary.non_moving_count} slow-moving items</span>
        </button>

        <button
          type="button"
          onClick={() => toggleSeverityWidget('Low')}
          className="dashboard-card"
          style={{
            padding: '10px 14px',
            textAlign: 'left',
            cursor: 'pointer',
            borderRadius: '12px',
            backgroundColor: severityFilter === 'Low' ? '#dcf0e1' : '#f5faf5',
            borderColor: severityFilter === 'Low' ? '#4b7f52' : '#a9d9b7',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
          }}
          title="Filter Healthy / Low risk SKUs"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#275d39', textTransform: 'uppercase' }}>All Good</span>
            <span style={{ fontSize: '14px' }}>✅</span>
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 800, color: '#275d39', margin: '2px 0' }}>
            {summary.low_count}
          </div>
          <span style={{ fontSize: '10.5px', color: '#4b7f52' }}>Within safe buffers</span>
        </button>

        <div
          className="dashboard-card"
          style={{
            padding: '10px 12px',
            backgroundColor: '#eaf3f5',
            borderColor: '#bdd6dd',
            cursor: 'pointer'
          }}
          onClick={() => setViewMode('prs')}
          title="Estimated cash outflow for Critical & High reorders; click to review Purchase Requests"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '10px', fontWeight: 800, color: '#2e5461', textTransform: 'uppercase' }}>Critical Purchase</span>
            <span style={{ fontSize: '9.5px', fontWeight: 700, padding: '1px 6px', borderRadius: '999px', background: '#ffffff', color: '#2e5461', border: '1px solid #bdd6dd' }}>
              {summary.pending_pr_count} PRs
            </span>
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '21px', fontWeight: 800, color: '#2e5461', margin: '2px 0' }}>
            ${Math.round(summary.upcoming_critical_spend || 0).toLocaleString()}
          </div>
          <span style={{ fontSize: '10.5px', color: '#4a7c8c' }}>Planned cash outflow</span>
        </div>
      </div>

      {/* Middle Row: 2 Simple Graphic Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr', gap: '10px', flexShrink: 0 }}>
        {/* Chart 1: Traffic-Light Risk Severity Breakdown */}
        <div className="dashboard-card" style={{ padding: '10px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h4 className="card-title" style={{ margin: 0, fontSize: '13.5px' }}>Risk Severity Overview</h4>
            <span style={{ fontSize: '11px', color: '#687366' }}>{summary.total_skus} total SKUs</span>
          </div>

          {/* Segmented Horizontal Traffic-Light Bar */}
          <div style={{ display: 'flex', height: '16px', borderRadius: '999px', overflow: 'hidden', backgroundColor: '#f4efe4', border: '1px solid #e7dfd1', marginBottom: '10px' }}>
            {[
              { key: 'Critical', count: summary.critical_count, color: '#d9483b' },
              { key: 'High', count: summary.high_count, color: '#e07b1a' },
              { key: 'Medium', count: summary.medium_count, color: '#d9aa26' },
              { key: 'Low', count: summary.low_count, color: '#4b7f52' }
            ].map((seg) =>
              seg.count > 0 ? (
                <div
                  key={seg.key}
                  style={{
                    width: `${(seg.count / totalForChart) * 100}%`,
                    backgroundColor: seg.color,
                    transition: 'width 0.3s ease'
                  }}
                  title={`${seg.key}: ${seg.count} items (${Math.round((seg.count / totalForChart) * 100)}%)`}
                />
              ) : null
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', fontSize: '11px', fontVariantNumeric: 'tabular-nums' }}>
            {[
              { label: 'Critical', count: summary.critical_count, color: '#d9483b' },
              { label: 'High', count: summary.high_count, color: '#e07b1a' },
              { label: 'Medium', count: summary.medium_count, color: '#d9aa26' },
              { label: 'OK', count: summary.low_count, color: '#4b7f52' }
            ].map((leg) => (
              <div key={leg.label} style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#465045' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: leg.color, flexShrink: 0 }}></span>
                <span>{leg.label}:</span>
                <strong>{leg.count}</strong>
              </div>
            ))}
          </div>
        </div>

        {/* Chart 2: Fast-Moving Items & Stock Coverage */}
        <div className="dashboard-card" style={{ padding: '10px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <h4 className="card-title" style={{ margin: 0, fontSize: '13.5px' }}>Fast-Moving Items &amp; Stock Cover</h4>
            <span style={{ fontSize: '11px', color: '#687366' }}>30-day demand pace</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontVariantNumeric: 'tabular-nums' }}>
            {topVelocityItems.map((item) => {
              const ratio = item.reorder_point > 0 ? Math.min(1, item.on_hand_stock / (item.reorder_point * 1.5)) : 1;
              const sevColor = SEVERITY_COLORS[item.severity]?.dot || '#4b7f52';
              return (
                <div
                  key={item.sku}
                  onClick={() => openAlertModal(item)}
                  style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr 0.7fr', alignItems: 'center', gap: '8px', fontSize: '11px', cursor: 'pointer' }}
                  title="Click to inspect item risk details"
                >
                  <span style={{ fontWeight: 600, color: '#2d352c', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.name}
                  </span>
                  <div style={{ height: '8px', backgroundColor: '#f4efe4', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.max(8, ratio * 100)}%`, height: '100%', backgroundColor: sevColor, borderRadius: '999px' }} />
                  </div>
                  <span style={{ textAlign: 'right', color: '#687366', fontSize: '10.5px', whiteSpace: 'nowrap' }}>
                    {item.avg_daily_demand > 0 ? `${item.avg_daily_demand}/d` : '0/d'} &bull;{' '}
                    <strong style={{ color: sevColor }}>
                      {item.days_of_cover !== null ? `${item.days_of_cover}d` : 'Idle'}
                    </strong>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Section: Prioritized Risk Queue & Purchase Request Approval */}
      <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden', padding: '10px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap', flexShrink: 0 }}>
          {/* Sub-tab Switcher */}
          <div style={{ display: 'inline-flex', gap: '4px', backgroundColor: '#f4efe4', padding: '3px', borderRadius: '999px', border: '1px solid #e7dfd1' }}>
            <button
              type="button"
              onClick={() => setViewMode('risks')}
              style={{
                border: 'none',
                padding: '4px 12px',
                borderRadius: '999px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                backgroundColor: viewMode === 'risks' ? '#4b7f52' : 'transparent',
                color: viewMode === 'risks' ? '#ffffff' : '#586357'
              }}
            >
              Risk Alerts ({filteredItems.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('prs')}
              style={{
                border: 'none',
                padding: '4px 12px',
                borderRadius: '999px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                backgroundColor: viewMode === 'prs' ? '#4b7f52' : 'transparent',
                color: viewMode === 'prs' ? '#ffffff' : '#586357'
              }}
            >
              Purchase Requests ({purchaseRequests.length})
            </button>
          </div>

          {/* Search, Category Filter, Severity Filter & Export */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
            {viewMode === 'risks' && (
              <>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Search item or SKU..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ width: '175px', padding: '4.5px 24px 4.5px 9px', fontSize: '11.5px' }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      style={{ position: 'absolute', right: '6px', background: 'none', border: 'none', cursor: 'pointer', color: '#687366', fontSize: '14px' }}
                      title="Clear search"
                    >
                      &times;
                    </button>
                  )}
                </div>

                <select
                  className="form-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  style={{ padding: '4.5px 8px', fontSize: '11.5px' }}
                >
                  <option value="ALL">All Categories</option>
                  <option value="FOODS">FOODS</option>
                  <option value="HOBBIES">HOBBIES</option>
                  <option value="HOUSEHOLD">HOUSEHOLD</option>
                </select>

                <select
                  className="form-select"
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                  style={{ padding: '4.5px 8px', fontSize: '11.5px' }}
                >
                  <option value="ALL">All Severities</option>
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low (OK)</option>
                </select>
              </>
            )}

            <button
              type="button"
              className="btn-secondary"
              onClick={handleExportRiskCSV}
              style={{ padding: '4.5px 11px', fontSize: '11.5px' }}
              title="Export filtered risk report as CSV"
            >
              <DownloadIcon size={13} />
              <span>Export Report</span>
            </button>
          </div>
        </div>

        {error && (
          <div style={{ fontSize: '11.5px', color: '#963b2e', background: '#fde9e4', padding: '6px 10px', borderRadius: '8px', marginBottom: '6px' }}>
            Could not fetch extended M5 metrics ({error}). Showing live inventory thresholds.
          </div>
        )}

        {/* Table Area */}
        <div style={{ flex: 1, overflowY: 'auto', border: '1.5px solid #e7dfd1', borderRadius: '10px' }}>
          {viewMode === 'risks' ? (
            <table className="modern-table" style={{ fontSize: '11.5px' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 5, backgroundColor: '#f7f3ea' }}>
                <tr>
                  <th style={{ padding: '7px 10px' }}>Item &amp; Location</th>
                  <th style={{ padding: '7px 10px' }}>Risk Type</th>
                  <th style={{ padding: '7px 10px' }}>Stock / Reorder</th>
                  <th style={{ padding: '7px 10px' }}>Velocity</th>
                  <th style={{ padding: '7px 10px' }}>Est. Reorder Cost</th>
                  <th style={{ padding: '7px 10px' }}>Severity</th>
                  <th style={{ padding: '7px 10px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading && !dashboardData ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: '#687366' }}>
                      Loading inventory risk analysis...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: '#687366' }}>
                      No items match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const sevStyle = SEVERITY_COLORS[item.severity] || SEVERITY_COLORS.Low;
                    return (
                      <tr
                        key={item.sku}
                        onClick={() => openAlertModal(item)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td style={{ padding: '7px 10px' }}>
                          <div style={{ fontWeight: 700, color: '#2d352c' }}>{item.name}</div>
                          <div style={{ fontSize: '10px', color: '#687366' }}>
                            {item.location} &bull; {item.category}
                          </div>
                        </td>
                        <td style={{ padding: '7px 10px', fontWeight: 600, color: '#465045' }}>
                          {item.risk_type}
                        </td>
                        <td style={{ padding: '7px 10px' }}>
                          <strong>{item.on_hand_stock}</strong>{' '}
                          <span style={{ color: '#8b9487', fontSize: '10.5px' }}>
                            / {item.reorder_point} rp
                          </span>
                        </td>
                        <td style={{ padding: '7px 10px', color: '#586357' }}>
                          {item.velocity_label} ({item.avg_daily_demand}/d)
                        </td>
                        <td style={{ padding: '7px 10px', fontWeight: 600 }}>
                          {item.suggested_reorder_qty > 0
                            ? `$${item.estimated_dual_cost.toLocaleString()}`
                            : '—'}
                        </td>
                        <td style={{ padding: '7px 10px' }}>
                          <span
                            className="badge-pill"
                            style={{
                              backgroundColor: sevStyle.bg,
                              color: sevStyle.text,
                              border: `1px solid ${sevStyle.border}`
                            }}
                          >
                            <span className="status-dot" style={{ backgroundColor: sevStyle.dot }}></span>
                            {item.severity}
                          </span>
                        </td>
                        <td style={{ padding: '7px 10px' }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openAlertModal(item);
                            }}
                            style={{
                              background: '#eef3ec',
                              border: '1px solid #c5d9c3',
                              borderRadius: '999px',
                              padding: '3px 10px',
                              fontSize: '11px',
                              fontWeight: 700,
                              color: '#275d39',
                              cursor: 'pointer'
                            }}
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="modern-table" style={{ fontSize: '11.5px' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 5, backgroundColor: '#f7f3ea' }}>
                <tr>
                  <th style={{ padding: '7px 10px' }}>Item</th>
                  <th style={{ padding: '7px 10px' }}>Qty</th>
                  <th style={{ padding: '7px 10px' }}>Supplier Plan</th>
                  <th style={{ padding: '7px 10px' }}>Est. Cost</th>
                  <th style={{ padding: '7px 10px' }}>Created</th>
                  <th style={{ padding: '7px 10px' }}>Status</th>
                  <th style={{ padding: '7px 10px' }}>Approval</th>
                </tr>
              </thead>
              <tbody>
                {purchaseRequests.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: '#687366' }}>
                      No purchase requests yet. Click any risk alert and choose Create Purchase Request.
                    </td>
                  </tr>
                ) : (
                  purchaseRequests.map((pr) => (
                    <tr key={pr.id}>
                      <td style={{ padding: '7px 10px' }}>
                        <div style={{ fontWeight: 700 }}>{pr.item_name}</div>
                        {pr.comment && (
                          <div style={{ fontSize: '10px', color: '#687366' }}>Note: {pr.comment}</div>
                        )}
                      </td>
                      <td style={{ padding: '7px 10px', fontWeight: 700 }}>{pr.quantity} units</td>
                      <td style={{ padding: '7px 10px', color: '#465045' }}>{pr.supplier_choice}</td>
                      <td style={{ padding: '7px 10px', fontWeight: 700 }}>
                        ${Number(pr.estimated_cost).toLocaleString()}
                      </td>
                      <td style={{ padding: '7px 10px', color: '#687366', fontSize: '11px' }}>{pr.created_at}</td>
                      <td style={{ padding: '7px 10px' }}>
                        <span
                          className={`badge-pill ${pr.status === 'Approved' ? 'badge-healthy' : 'badge-low-stock'}`}
                        >
                          {pr.status}
                        </span>
                      </td>
                      <td style={{ padding: '7px 10px' }}>
                        {pr.status === 'Pending' ? (
                          <button
                            type="button"
                            className="btn-primary"
                            style={{ padding: '3px 10px', fontSize: '11px' }}
                            onClick={() => handleApprovePR(pr.id)}
                          >
                            Approve PR
                          </button>
                        ) : (
                          <span style={{ color: '#275d39', fontSize: '11px', fontWeight: 700 }}>Approved</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Alert Drill-Down Modal (Q5 + Q7) */}
      {selectedAlert && (
        <div className="modal-overlay" onClick={() => setSelectedAlert(null)}>
          <div className="modal-dialog" style={{ width: '580px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {selectedAlert.severity === 'Low' ? (
                  <CheckCircleIcon size={16} />
                ) : (
                  <AlertTriangleIcon size={16} />
                )}
                <h3>{selectedAlert.name}</h3>
                <span
                  className="badge-pill"
                  style={{
                    backgroundColor: (SEVERITY_COLORS[selectedAlert.severity] || SEVERITY_COLORS.Low).bg,
                    color: (SEVERITY_COLORS[selectedAlert.severity] || SEVERITY_COLORS.Low).text,
                    border: `1px solid ${(SEVERITY_COLORS[selectedAlert.severity] || SEVERITY_COLORS.Low).border}`
                  }}
                >
                  {selectedAlert.severity}
                </span>
              </div>
              <button
                onClick={() => setSelectedAlert(null)}
                style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#687366' }}
              >
                &times;
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Q5 Details Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontVariantNumeric: 'tabular-nums' }}>
                <div style={{ padding: '8px 10px', background: '#faf7f0', borderRadius: '9px', border: '1px solid #e7dfd1' }}>
                  <span style={{ fontSize: '10px', color: '#687366', fontWeight: 700, display: 'block' }}>RISK TYPE</span>
                  <strong style={{ fontSize: '12.5px', color: '#2d352c' }}>{selectedAlert.risk_type}</strong>
                </div>
                <div style={{ padding: '8px 10px', background: '#faf7f0', borderRadius: '9px', border: '1px solid #e7dfd1' }}>
                  <span style={{ fontSize: '10px', color: '#687366', fontWeight: 700, display: 'block' }}>LOCATION</span>
                  <strong style={{ fontSize: '12.5px', color: '#2d352c' }}>{selectedAlert.location}</strong>
                </div>
                <div style={{ padding: '8px 10px', background: '#faf7f0', borderRadius: '9px', border: '1px solid #e7dfd1' }}>
                  <span style={{ fontSize: '10px', color: '#687366', fontWeight: 700, display: 'block' }}>STARTED</span>
                  <strong style={{ fontSize: '12px', color: '#2d352c' }}>{selectedAlert.started_at || 'Healthy / Active'}</strong>
                </div>
                <div style={{ padding: '8px 10px', background: '#faf7f0', borderRadius: '9px', border: '1px solid #e7dfd1' }}>
                  <span style={{ fontSize: '10px', color: '#687366', fontWeight: 700, display: 'block' }}>CURRENT STOCK</span>
                  <strong style={{ fontSize: '12.5px', color: '#2d352c' }}>{selectedAlert.on_hand_stock} units</strong>
                </div>
                <div style={{ padding: '8px 10px', background: '#faf7f0', borderRadius: '9px', border: '1px solid #e7dfd1' }}>
                  <span style={{ fontSize: '10px', color: '#687366', fontWeight: 700, display: 'block' }}>REORDER / SAFETY</span>
                  <strong style={{ fontSize: '12.5px', color: '#2d352c' }}>
                    {selectedAlert.reorder_point} / {selectedAlert.safety_stock}
                  </strong>
                </div>
                <div style={{ padding: '8px 10px', background: '#faf7f0', borderRadius: '9px', border: '1px solid #e7dfd1' }}>
                  <span style={{ fontSize: '10px', color: '#687366', fontWeight: 700, display: 'block' }}>UNIT PRICE (REG / EXP)</span>
                  <strong style={{ fontSize: '12.5px', color: '#2d352c' }}>
                    ${selectedAlert.unit_price} / ${selectedAlert.express_unit_price}
                  </strong>
                </div>
              </div>

              {/* Recommended Corrective Action */}
              <div style={{ padding: '10px 12px', background: '#eef6ef', border: '1.5px solid #a9d9b7', borderRadius: '10px', color: '#275d39', fontSize: '12px', lineHeight: 1.45 }}>
                <strong>Recommended Corrective Action:</strong> {selectedAlert.recommended_action}
              </div>

              {/* Purchase Request & Backup Supplier Form (Q7) */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Suggested Reorder Qty</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={reorderQty}
                    onChange={(e) => setReorderQty(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Supplier / Backup Option</label>
                  <select
                    className="form-select"
                    value={supplierChoice}
                    onChange={(e) => setSupplierChoice(e.target.value)}
                  >
                    <option value="Dual-Source (80% Regular / 20% Express)">Dual-Source (80% Regular / 20% Express)</option>
                    <option value="Express Backup (100% Fast, 2d)">Express Backup (100% Fast, 2d)</option>
                    <option value="Regular Supplier (100% Bulk, 7d)">Regular Supplier (100% Bulk, 7d)</option>
                  </select>
                </div>
              </div>

              {/* Manager Comment */}
              <div className="form-group">
                <label className="form-label">Manager Comments / Notes</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    className="form-input"
                    style={{ flex: 1 }}
                    placeholder="Add note on supplier status or action taken..."
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={actionBusy}
                    onClick={handleSaveComment}
                  >
                    Save Note
                  </button>
                </div>
              </div>

              {actionMessage && (
                <div style={{ fontSize: '11.5px', fontWeight: 600, color: actionMessage.startsWith('Error') ? '#963b2e' : '#275d39' }}>
                  {actionMessage}
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                {onAccelerateTo && (
                  <>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        onAccelerateTo('whatif', selectedAlert.sku);
                        setSelectedAlert(null);
                      }}
                    >
                      <FlaskIcon />
                      <span>Test in What-If</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        onAccelerateTo('rsrf', selectedAlert.sku);
                        setSelectedAlert(null);
                      }}
                    >
                      <ShieldCheckIcon />
                      <span>Recovery Frontier</span>
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                className="btn-primary"
                disabled={actionBusy}
                onClick={handleCreatePurchaseRequest}
              >
                Create Purchase Request (${Math.round(getEstimatedCostForChoice()).toLocaleString()})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardView;
