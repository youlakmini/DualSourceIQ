import React, { useState, useEffect, useMemo } from 'react';
import { RefreshIcon, CheckCircleIcon, AlertTriangleIcon, LeafIcon, ShieldCheckIcon } from './Icons';

function RecoveryFrontierView({ inventory, onNotify }) {
  const [selectedSku, setSelectedSku] = useState('');
  const [minServiceLevel, setMinServiceLevel] = useState(0.95);
  const [activeSeverity, setActiveSeverity] = useState('severe'); // 'normal' | 'moderate' | 'severe'
  const [frontierData, setFrontierData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hoveredPoint, setHoveredPoint] = useState(null);

  // Set default SKU on inventory load
  useEffect(() => {
    if (inventory && inventory.length > 0 && !selectedSku) {
      setSelectedSku(inventory[0].sku);
    }
  }, [inventory, selectedSku]);

  // Fetch / Compute Recovery Frontier
  const fetchRecoveryFrontier = async (skuToFetch = selectedSku) => {
    if (!skuToFetch) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('http://localhost:8000/api/recovery-frontier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: skuToFetch,
          regular_unit_cost: 8.0,
          emergency_unit_cost: 18.0,
          regular_lead_time_mean: 7.0,
          regular_lead_time_std: 2.0,
          emergency_lead_time_mean: 2.0,
          emergency_lead_time_std: 0.0,
          min_service_level: parseFloat(minServiceLevel),
          baseline_emergency_ratio: 0.10,
          num_simulations: 50
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to compute recovery frontier');
      }

      const data = await response.json();
      setFrontierData(data);

      if (onNotify && data.scenarios) {
        const productName = data.product_info?.name || skuToFetch;
        const severeSummary = data.scenarios.severe?.recovery_summary;
        const moderateSummary = data.scenarios.moderate?.recovery_summary;
        if (severeSummary?.status === 'INFEASIBLE') {
          onNotify({
            severity: 'critical',
            title: `Recovery Infeasible: ${productName}`,
            message: `Severe +7d delays cannot meet ${Math.round(minServiceLevel * 100)}% service target (max ${severeSummary.restored_fill_rate_pct}%).`,
            targetTab: 'rsrf',
            sku: skuToFetch,
            actionLabel: 'Open Recovery Frontier'
          });
        } else if (severeSummary?.status === 'RECOVERED' || moderateSummary?.status === 'RECOVERED') {
          const activeRec = severeSummary?.status === 'RECOVERED' ? severeSummary : moderateSummary;
          const delta = activeRec.recovery_cost_premium ? `+$${activeRec.recovery_cost_premium.toLocaleString()}` : '$0.00';
          onNotify({
            severity: 'warning',
            title: `Disruption Shift Needed: ${productName}`,
            message: `Recommend ${activeRec.recovery_plan?.label} under delays (${delta} expediting spend).`,
            targetTab: 'rsrf',
            sku: skuToFetch,
            actionLabel: 'Inspect Frontier'
          });
        } else {
          onNotify({
            severity: 'info',
            title: `Recovery Frontier Ready: ${productName}`,
            message: `Baseline allocation maintains ${Math.round(minServiceLevel * 100)}% service target across delay tiers.`,
            targetTab: 'rsrf',
            sku: skuToFetch,
            actionLabel: 'View Frontier'
          });
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Run on first load once SKU is available
  useEffect(() => {
    if (selectedSku) {
      fetchRecoveryFrontier(selectedSku);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSku, minServiceLevel]);

  // Active scenario data
  const currentScenario = useMemo(() => {
    if (!frontierData || !frontierData.scenarios) return null;
    return frontierData.scenarios[activeSeverity] || null;
  }, [frontierData, activeSeverity]);

  const allPoints = useMemo(() => {
    return currentScenario?.all_evaluations || [];
  }, [currentScenario]);

  const paretoPoints = useMemo(() => {
    return currentScenario?.pareto_frontier || [];
  }, [currentScenario]);

  const recoverySummary = currentScenario ? currentScenario.recovery_summary : null;

  // Chart Dimensions & Scaling
  const chartWidth = 560;
  const chartHeight = 290;
  const padding = { top: 25, right: 30, bottom: 42, left: 65 };
  const graphWidth = chartWidth - padding.left - padding.right;
  const graphHeight = chartHeight - padding.top - padding.bottom;

  // Coordinate mappers
  const minCost = useMemo(() => {
    if (allPoints.length === 0) return 0;
    const minVal = Math.min(...allPoints.map(p => p.expected_cost));
    return Math.floor(minVal * 0.95);
  }, [allPoints]);

  const maxCost = useMemo(() => {
    if (allPoints.length === 0) return 10000;
    const maxVal = Math.max(...allPoints.map(p => p.expected_cost));
    return Math.ceil(maxVal * 1.05);
  }, [allPoints]);

  const minFillRate = 0.50; // 50%
  const maxFillRate = 1.00; // 100%

  const getX = (fillRate) => {
    const ratio = Math.max(0, Math.min(1, (fillRate - minFillRate) / (maxFillRate - minFillRate)));
    return padding.left + ratio * graphWidth;
  };

  const getY = (cost) => {
    const range = maxCost - minCost || 1;
    const ratio = Math.max(0, Math.min(1, (cost - minCost) / range));
    return padding.top + (1 - ratio) * graphHeight;
  };

  // Sort pareto points by fill rate for smooth frontier curve
  const sortedPareto = useMemo(() => {
    return [...paretoPoints].sort((a, b) => a.expected_fill_rate - b.expected_fill_rate);
  }, [paretoPoints]);

  const paretoPathStr = sortedPareto.map((p, i) => {
    return `${i === 0 ? 'M' : 'L'} ${getX(p.expected_fill_rate)} ${getY(p.expected_cost)}`;
  }).join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', height: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      {/* Top Filter Bar */}
      <div className="dashboard-card" style={{ padding: '8px 16px', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label className="form-label" style={{ margin: 0, fontWeight: 600 }}>Target Product:</label>
              <select
                className="form-select"
                value={selectedSku}
                onChange={(e) => setSelectedSku(e.target.value)}
                style={{ width: '220px', padding: '4px 8px' }}
              >
                {inventory.map(item => (
                  <option key={item.sku} value={item.sku}>{item.name}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label className="form-label" style={{ margin: 0, fontWeight: 600 }}>Minimum Required Service:</label>
              <select
                className="form-select"
                value={minServiceLevel}
                onChange={(e) => setMinServiceLevel(parseFloat(e.target.value))}
                style={{ width: '105px', padding: '4px 8px' }}
              >
                <option value="0.90">90% Target</option>
                <option value="0.95">95% Target</option>
                <option value="0.98">98% Target</option>
                <option value="0.99">99% Target</option>
              </select>
            </div>

            {/* Delay Severity Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#f4efe4', padding: '3px', borderRadius: '999px', border: '1px solid #e7dfd1' }}>
              <button
                type="button"
                onClick={() => setActiveSeverity('normal')}
                style={{
                  border: 'none',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: activeSeverity === 'normal' ? '#4b7f52' : 'transparent',
                  color: activeSeverity === 'normal' ? '#ffffff' : '#586357',
                  transition: 'all 0.15s'
                }}
              >
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: activeSeverity === 'normal' ? '#ffffff' : '#4b7f52' }}></span>
                Normal (+0d)
              </button>
              <button
                type="button"
                onClick={() => setActiveSeverity('moderate')}
                style={{
                  border: 'none',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: activeSeverity === 'moderate' ? '#d99b26' : 'transparent',
                  color: activeSeverity === 'moderate' ? '#ffffff' : '#586357',
                  transition: 'all 0.15s'
                }}
              >
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: activeSeverity === 'moderate' ? '#ffffff' : '#d99b26' }}></span>
                Moderate (+3d)
              </button>
              <button
                type="button"
                onClick={() => setActiveSeverity('severe')}
                style={{
                  border: 'none',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: activeSeverity === 'severe' ? '#d96b59' : 'transparent',
                  color: activeSeverity === 'severe' ? '#ffffff' : '#586357',
                  transition: 'all 0.15s'
                }}
              >
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: activeSeverity === 'severe' ? '#ffffff' : '#d96b59' }}></span>
                Severe (+7d)
              </button>
            </div>
          </div>

          <button
            className="btn-primary"
            onClick={() => fetchRecoveryFrontier(selectedSku)}
            disabled={loading}
            style={{
              padding: '5px 14px',
              fontSize: '12px'
            }}
          >
            <RefreshIcon />
            <span>{loading ? 'Evaluating Scenarios...' : 'Recompute Strategy'}</span>
          </button>
        </div>
      </div>

      {/* Main Content: 2-Column Split */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: '12px', flex: 1, minHeight: 0 }}>
        {/* Left Column: Interactive Frontier Chart Card */}
        <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', padding: '12px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', flexShrink: 0 }}>
            <div>
              <h3 className="card-title" style={{ margin: 0, fontSize: '15px' }}>
                Disruption Recovery &amp; Supplier Reallocation
              </h3>
              <p className="card-subtitle" style={{ margin: '2px 0 0 0', fontSize: '11.5px' }}>
                Fastest, least-cost supplier shift to prevent empty shelves under <strong>{currentScenario?.metadata?.name || 'supply delays'}</strong>.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: '#687366', flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }} title="Other efficient cost vs fill rate trade-offs along the boundary">
                <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#4a7c8c', display: 'inline-block' }}></span>
                Frontier Curve
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }} title="Your pre-disruption 90/10 operational split">
                <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#d99b26', display: 'inline-block' }}></span>
                Baseline
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }} title="The single best split meeting your minimum service target at lowest cost">
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#4b7f52', display: 'inline-block' }}></span>
                Recommended
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }} title="Discarded candidate allocations with higher cost or lower service">
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#a9a295', display: 'inline-block', opacity: 0.7 }}></span>
                Dominated
              </span>
            </div>
          </div>

          {/* SVG Chart */}
          <div style={{ flex: 1, position: 'relative', minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {loading ? (
              <div style={{ textAlign: 'center', color: '#687366' }}>
                <div style={{ width: '42px', height: '42px', borderRadius: '14px', background: '#e8f1e6', color: '#4b7f52', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '8px' }}>
                  <ShieldCheckIcon />
                </div>
                <div><strong>Evaluating candidate allocations across delay scenarios...</strong></div>
              </div>
            ) : error ? (
              <div style={{ color: '#963b2e', textAlign: 'center', padding: '20px' }}>
                <strong>Error:</strong> {error}
              </div>
            ) : (
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} style={{ width: '100%', height: '100%', overflow: 'visible' }}>
                {/* Grid Lines */}
                {[0.6, 0.7, 0.8, 0.9, 1.0].map((fr, idx) => (
                  <g key={`x-grid-${idx}`}>
                    <line
                      x1={getX(fr)}
                      y1={padding.top}
                      x2={getX(fr)}
                      y2={chartHeight - padding.bottom}
                      stroke="#ebe4d6"
                      strokeWidth="1"
                    />
                    <text
                      x={getX(fr)}
                      y={chartHeight - padding.bottom + 15}
                      fill="#687366"
                      fontSize="9.5"
                      textAnchor="middle"
                    >
                      {Math.round(fr * 100)}%
                    </text>
                  </g>
                ))}

                {[0, 0.25, 0.5, 0.75, 1.0].map((ratio, idx) => {
                  const costVal = minCost + ratio * (maxCost - minCost);
                  return (
                    <g key={`y-grid-${idx}`}>
                      <line
                        x1={padding.left}
                        y1={getY(costVal)}
                        x2={chartWidth - padding.right}
                        y2={getY(costVal)}
                        stroke="#ebe4d6"
                        strokeWidth="1"
                      />
                      <text
                        x={padding.left - 8}
                        y={getY(costVal) + 3}
                        fill="#687366"
                        fontSize="9.5"
                        textAnchor="end"
                      >
                        ${Math.round(costVal).toLocaleString()}
                      </text>
                    </g>
                  );
                })}

                {/* Target Service Level Threshold Line */}
                <line
                  x1={getX(minServiceLevel)}
                  y1={padding.top}
                  x2={getX(minServiceLevel)}
                  y2={chartHeight - padding.bottom}
                  stroke="#d96b59"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <text
                  x={getX(minServiceLevel) - 4}
                  y={padding.top + 10}
                  fill="#b44c3d"
                  fontSize="9.5"
                  fontWeight="bold"
                  textAnchor="end"
                >
                  Min Required ({Math.round(minServiceLevel * 100)}%)
                </text>

                {/* Optimal Sourcing Curve Line */}
                {paretoPathStr && (
                  <path
                    d={paretoPathStr}
                    fill="none"
                    stroke="#4a7c8c"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.9"
                  />
                )}

                {/* Render Candidate Points (Sub-Optimal Splits, dim background) */}
                {allPoints.filter(p => !p.is_pareto).map((p, idx) => (
                  <circle
                    key={`dom-${idx}`}
                    cx={getX(p.expected_fill_rate)}
                    cy={getY(p.expected_cost)}
                    r="3.5"
                    fill="#a9a295"
                    opacity="0.3"
                    style={{ cursor: 'pointer', transition: 'all 0.15s' }}
                    onMouseEnter={() => setHoveredPoint(p)}
                    onMouseLeave={() => setHoveredPoint(null)}
                  />
                ))}

                {/* Render Optimal Frontier Points */}
                {paretoPoints.map((p, idx) => {
                  const isRecovery = recoverySummary?.recovery_plan?.emergency_ratio === p.emergency_ratio;
                  const isBaseline = recoverySummary?.baseline?.emergency_ratio === p.emergency_ratio;

                  return (
                    <g key={`pareto-${idx}`}>
                      <circle
                        cx={getX(p.expected_fill_rate)}
                        cy={getY(p.expected_cost)}
                        r={isRecovery ? "7.5" : isBaseline ? "6.5" : "5"}
                        fill={isRecovery ? "#4b7f52" : isBaseline ? "#d99b26" : "#4a7c8c"}
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        style={{ cursor: 'pointer', transition: 'all 0.15s' }}
                        onMouseEnter={() => setHoveredPoint(p)}
                        onMouseLeave={() => setHoveredPoint(null)}
                      />
                      {isRecovery && (
                        <circle
                          cx={getX(p.expected_fill_rate)}
                          cy={getY(p.expected_cost)}
                          r="11"
                          fill="none"
                          stroke="#4b7f52"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Axis Labels */}
                <text
                  x={padding.left + graphWidth / 2}
                  y={chartHeight - 8}
                  fill="#586357"
                  fontSize="11"
                  fontWeight="600"
                  textAnchor="middle"
                >
                  Customer Service Level (Fill Rate %) →
                </text>
                <text
                  transform={`rotate(-90)`}
                  x={-(padding.top + graphHeight / 2)}
                  y={16}
                  fill="#586357"
                  fontSize="11"
                  fontWeight="600"
                  textAnchor="middle"
                >
                  Expected Cost ($) ↑
                </text>
              </svg>
            )}

            {/* Hover Tooltip */}
            {hoveredPoint && (() => {
              const isRecovery = recoverySummary?.recovery_plan?.emergency_ratio === hoveredPoint.emergency_ratio;
              const isBaseline = recoverySummary?.baseline?.emergency_ratio === hoveredPoint.emergency_ratio;

              let roleTitle = 'Sub-Optimal Candidate';
              let roleColor = '#c5cbbd';
              let roleExplanation = 'Inefficient split: delivers lower service for higher cost.';

              if (isRecovery) {
                roleTitle = 'Recommended Action (Best Target Match)';
                roleColor = '#a9d5af';
                roleExplanation = `Selected plan: satisfies ≥${Math.round(minServiceLevel * 100)}% service target at the lowest expediting spend.`;
              } else if (isBaseline) {
                roleTitle = 'Current Baseline (Pre-Disruption)';
                roleColor = '#f6d88c';
                roleExplanation = 'Your pre-disruption 90/10 operational split before volume shifting.';
              } else if (hoveredPoint.is_pareto) {
                roleTitle = 'Alternative Frontier Option';
                roleColor = '#9ccad6';
                roleExplanation = hoveredPoint.expected_fill_rate < minServiceLevel
                  ? `Efficient, but falls short of your ${Math.round(minServiceLevel * 100)}% service target.`
                  : 'Efficient, but incurs higher expediting costs than necessary.';
              }

              return (
                <div style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  background: 'rgba(45, 53, 44, 0.96)',
                  color: '#faf7f0',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  fontSize: '11px',
                  boxShadow: '0 4px 14px rgba(45, 53, 44, 0.25)',
                  pointerEvents: 'none',
                  zIndex: 10,
                  maxWidth: '260px'
                }}>
                  <div style={{ fontWeight: 700, color: '#a9d5af', marginBottom: '3px' }}>{hoveredPoint.label}</div>
                  <div>Fill Rate: <strong>{hoveredPoint.fill_rate_pct}%</strong></div>
                  <div>Expected Cost: <strong>${hoveredPoint.expected_cost.toLocaleString()}</strong></div>
                  <div>Cost CVaR (95%): <strong>${hoveredPoint.cvar.toLocaleString()}</strong></div>
                  <div style={{ marginTop: '5px', paddingTop: '5px', borderTop: '1px solid rgba(255,255,255,0.15)' }}>
                    Role: <strong style={{ color: roleColor }}>{roleTitle}</strong>
                  </div>
                  <div style={{ fontSize: '10px', color: '#d5cbb9', marginTop: '2px', lineHeight: 1.35 }}>
                    {roleExplanation}
                  </div>
                </div>
              );
            })()}
          </div>

          <div style={{ fontSize: '11px', color: '#586357', marginTop: '4px', borderTop: '1px solid #ebe4d6', paddingTop: '5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ color: '#4b7f52', flexShrink: 0 }}><LeafIcon size={12} /></span>
            <span><strong>Frontier Interpretation:</strong> Points along the curve deliver the highest service level for the lowest operational cost.</span>
          </div>
        </div>

        {/* Right Column: Resilience & Constrained Recovery Decision Panel */}
        <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '10px 14px', overflow: 'hidden' }}>
          <div style={{ flexShrink: 0, marginBottom: '6px' }}>
            <h3 className="card-title" style={{ margin: 0, fontSize: '14.5px' }}>
              Optimal Recovery Action
            </h3>
            <p className="card-subtitle" style={{ margin: '1px 0 0 0', fontSize: '11px' }}>
              Actionable supplier shift to maintain shelf availability under <strong>{currentScenario?.metadata?.name}</strong>
            </p>
          </div>

          {/* 4 Summary Metric Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBottom: '8px', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
            <div style={{ padding: '6px 7px', background: '#faf7f0', borderRadius: '9px', border: '1px solid #e7dfd1' }}>
              <span style={{ fontSize: '8.5px', color: '#687366', fontWeight: 700, textTransform: 'uppercase', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Baseline Service</span>
              <h3 style={{ fontFamily: 'var(--font-display)', margin: '1px 0 0 0', fontSize: '14px', fontWeight: 800, color: (recoverySummary?.baseline_fill_rate_pct || 100) < minServiceLevel * 100 ? '#b44c3d' : '#275d39' }}>
                {recoverySummary ? `${recoverySummary.baseline_fill_rate_pct}%` : '--'}
              </h3>
              <span style={{ fontSize: '8.5px', color: '#687366', display: 'block', whiteSpace: 'nowrap' }}>At 90/10 Baseline</span>
            </div>

            <div style={{ padding: '6px 7px', background: '#faf7f0', borderRadius: '9px', border: '1px solid #e7dfd1' }}>
              <span style={{ fontSize: '8.5px', color: '#687366', fontWeight: 700, textTransform: 'uppercase', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Restored Service</span>
              <h3 style={{ fontFamily: 'var(--font-display)', margin: '1px 0 0 0', fontSize: '14px', fontWeight: 800, color: '#275d39' }}>
                {recoverySummary ? `${recoverySummary.restored_fill_rate_pct}%` : '--'}
              </h3>
              <span style={{ fontSize: '8.5px', color: '#4b7f52', fontWeight: 600, display: 'block', whiteSpace: 'nowrap' }}>Target: &ge; {Math.round(minServiceLevel * 100)}%</span>
            </div>

            <div style={{ padding: '6px 7px', background: '#eaf3f5', borderRadius: '9px', border: '1px solid #bdd6dd' }}>
              <span style={{ fontSize: '8.5px', color: '#2e5461', fontWeight: 700, textTransform: 'uppercase', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Additional Spend (&Delta;C)</span>
              <h3 style={{ fontFamily: 'var(--font-display)', margin: '1px 0 0 0', fontSize: '14px', fontWeight: 800, color: '#356676' }}>
                {recoverySummary?.recovery_cost_premium !== null && recoverySummary?.recovery_cost_premium !== undefined
                  ? recoverySummary.recovery_cost_premium === 0
                    ? '$0.00'
                    : `+$${recoverySummary.recovery_cost_premium.toLocaleString()}`
                  : 'N/A'}
              </h3>
              <span style={{ fontSize: '8.5px', color: '#2e5461', display: 'block', whiteSpace: 'nowrap' }} title="Extra cost to expedite orders">
                Extra cost to expedite
              </span>
            </div>

            <div
              style={{ padding: '6px 7px', background: '#f6faf5', borderRadius: '9px', border: '1px solid #c5d9c3', cursor: 'help' }}
              title="Disaster penalties and lost sales prevented by shifting volume."
            >
              <span style={{ fontSize: '8.5px', color: '#275d39', fontWeight: 700, textTransform: 'uppercase', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Shortage Loss Avoided
              </span>
              <h3 style={{ fontFamily: 'var(--font-display)', margin: '1px 0 0 0', fontSize: '14px', fontWeight: 800, color: '#275d39' }}>
                {recoverySummary?.penalty_avoided
                  ? `-$${Math.round(recoverySummary.penalty_avoided).toLocaleString()}`
                  : '$0.00'}
              </h3>
              <span style={{ fontSize: '8.5px', color: '#4b7f52', display: 'block', whiteSpace: 'nowrap' }}>
                Penalties prevented
              </span>
            </div>
          </div>

          {/* Decision Recommendation Callout */}
          <div style={{
            background: recoverySummary?.is_feasible ? '#eef6ef' : '#fff5f3',
            border: `1.5px solid ${recoverySummary?.is_feasible ? '#a9d9b7' : '#f3b8ac'}`,
            borderRadius: '10px',
            padding: '7px 10px',
            marginBottom: '8px',
            fontSize: '10.5px',
            lineHeight: 1.4,
            color: recoverySummary?.is_feasible ? '#275d39' : '#963b2e',
            flexShrink: 0
          }}>
            <div style={{ fontWeight: 700, marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              {recoverySummary?.is_feasible ? <CheckCircleIcon size={13} /> : <AlertTriangleIcon size={13} />}
              <span>{recoverySummary?.is_feasible ? 'Recovery Recommendation' : 'Infeasibility Alert'}</span>
            </div>
            {recoverySummary?.recommendation_text || 'Evaluating recovery plans...'}
          </div>

          {/* 3-Tier Delay Severity Comparison Table */}
          <div style={{ flexShrink: 0, marginBottom: '4px' }}>
            <h4 style={{ fontFamily: 'var(--font-display)', margin: 0, fontSize: '11.5px', fontWeight: 800, color: '#2d352c' }}>
              Disruption Scenario Comparison
            </h4>
          </div>
          <div style={{ border: '1.5px solid #e7dfd1', borderRadius: '10px', overflow: 'hidden', flexShrink: 0 }}>
            <table className="modern-table" style={{ margin: 0, fontSize: '10.5px', width: '100%' }}>
              <thead style={{ background: '#f7f3ea' }}>
                <tr>
                  <th style={{ padding: '4.5px 6px', fontSize: '10px' }}>Delay Scenario</th>
                  <th style={{ padding: '4.5px 6px', fontSize: '10px' }}>Baseline</th>
                  <th style={{ padding: '4.5px 6px', fontSize: '10px' }}>Recovery Plan</th>
                  <th style={{ padding: '4.5px 6px', fontSize: '10px' }}>Restored</th>
                  <th style={{ padding: '4.5px 6px', fontSize: '10px' }} title="Extra cost to expedite orders">Extra Spend (&Delta;C)</th>
                </tr>
              </thead>
              <tbody>
                {frontierData && Object.keys(frontierData.scenarios).map((scKey) => {
                  const sc = frontierData.scenarios[scKey];
                  const rec = sc.recovery_summary;
                  const isCurrent = scKey === activeSeverity;

                  return (
                    <tr
                      key={scKey}
                      onClick={() => setActiveSeverity(scKey)}
                      style={{
                        background: isCurrent ? '#f2f7f2' : 'transparent',
                        fontWeight: isCurrent ? 600 : 'normal',
                        cursor: 'pointer',
                        borderLeft: isCurrent ? '3.5px solid #4b7f52' : '3.5px solid transparent',
                        transition: 'all 0.15s'
                      }}
                      title="Click to view this scenario on chart"
                    >
                      <td style={{ padding: '4.5px 6px' }}>
                        <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: scKey === 'normal' ? '#4b7f52' : scKey === 'moderate' ? '#d99b26' : '#d96b59', marginRight: '5px' }}></span>
                        {sc.metadata.name}
                      </td>
                      <td style={{ padding: '4.5px 6px', color: rec.baseline_fill_rate_pct < minServiceLevel * 100 ? '#b44c3d' : '#275d39' }}>
                        {rec.baseline_fill_rate_pct}%
                      </td>
                      <td style={{ padding: '4.5px 6px' }}>
                        <strong>{rec.recovery_plan.label}</strong>
                      </td>
                      <td style={{ padding: '4.5px 6px', color: '#275d39', fontWeight: 600 }}>
                        {rec.restored_fill_rate_pct}%
                      </td>
                      <td style={{ padding: '4.5px 6px', fontWeight: 700, color: rec.recovery_cost_premium > 0 ? '#356676' : '#687366' }}>
                        {rec.recovery_cost_premium !== null && rec.recovery_cost_premium !== undefined
                          ? rec.recovery_cost_premium === 0
                            ? '$0.00'
                            : `+$${rec.recovery_cost_premium.toLocaleString()}`
                          : 'Infeasible'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: '5px', fontSize: '9.5px', color: '#687366', flexShrink: 0 }}>
            <em>Click any row above to inspect its Pareto curve on the left.</em>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RecoveryFrontierView;
