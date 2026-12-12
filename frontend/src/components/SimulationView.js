import React from 'react';
import { FlaskIcon, CheckCircleIcon, AlertTriangleIcon } from './Icons';

function SimulationView({
  params,
  handleSimChange,
  runSimulation,
  loading,
  error,
  results,
  inventory
}) {
  // Calculation helpers for results
  const bestPlan = results?.best_plan;
  const regPct = bestPlan ? Math.round(bestPlan.primary_ratio * 100) : 0;
  const emgPct = bestPlan ? Math.round((1 - bestPlan.primary_ratio) * 100) : 0;
  const fillRatePct = bestPlan ? (bestPlan.expected_fill_rate * 100).toFixed(1) : '0';

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 1.25fr', gap: '14px', height: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      {/* Parameters Column */}
      <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto', padding: 0 }}>
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', padding: '14px 18px', boxSizing: 'border-box' }}>
          <div style={{ marginBottom: '10px', flexShrink: 0 }}>
            <h3 className="card-title" style={{ margin: 0, fontSize: '15.5px' }}>Supplier Risk Parameters</h3>
            <p className="card-subtitle" style={{ margin: '2px 0 0 0', fontSize: '11.5px' }}>
              Configure supplier reliability, lead times, and risk appetite
            </p>
          </div>

          {/* Target Product (Full Width) */}
          <div className="form-group" style={{ marginBottom: '10px', flexShrink: 0, width: '100%' }}>
            <label className="form-label" style={{ fontWeight: 600, fontSize: '11.5px', marginBottom: '3px' }}>Target Product</label>
            <select className="form-select" name="sku" value={params.sku} onChange={handleSimChange} style={{ width: '100%', padding: '6px 10px', fontSize: '12px', boxSizing: 'border-box' }}>
              {inventory.map(item => (
                <option key={item.sku} value={item.sku}>{item.name}</option>
              ))}
            </select>
          </div>

          {/* Risk Preference (Full Width) */}
          <div style={{ marginBottom: '12px', flexShrink: 0, width: '100%', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
              <label className="form-label" style={{ margin: 0, fontWeight: 600, fontSize: '11.5px' }}>
                Risk Preference (0 - 1)
              </label>
              <span style={{
                fontSize: '10.5px',
                color: params.risk_aversion <= 0.3 ? '#4a7c8c' : params.risk_aversion >= 0.7 ? '#275d39' : '#855814',
                fontWeight: 700,
                background: params.risk_aversion <= 0.3 ? '#eaf3f5' : params.risk_aversion >= 0.7 ? '#e2f3e6' : '#fef4d8',
                padding: '1px 8px',
                borderRadius: '999px',
                border: `1px solid ${params.risk_aversion <= 0.3 ? '#bdd6dd' : params.risk_aversion >= 0.7 ? '#a9d9b7' : '#f1d08a'}`
              }}>
                {params.risk_aversion <= 0.3 ? 'Cost Saver' : params.risk_aversion >= 0.7 ? 'Safe Buffer' : 'Balanced'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' }}>
              <div style={{ display: 'flex', gap: '5px', flex: 1 }}>
                <button
                  type="button"
                  onClick={() => handleSimChange({ target: { name: 'risk_aversion', value: 0.2 } })}
                  style={{
                    flex: 1,
                    fontSize: '11px',
                    padding: '5px 4px',
                    borderRadius: '999px',
                    border: '1.5px solid',
                    borderColor: params.risk_aversion <= 0.3 ? '#4b7f52' : '#d9cfbe',
                    background: params.risk_aversion <= 0.3 ? '#e8f1e6' : '#fffefb',
                    color: params.risk_aversion <= 0.3 ? '#275d39' : '#586357',
                    fontWeight: params.risk_aversion <= 0.3 ? 700 : 600,
                    cursor: 'pointer',
                    transition: 'all 0.15s'
                  }}
                  title="Prioritize low purchasing cost (0.2)"
                >
                  Cost Saver
                </button>
                <button
                  type="button"
                  onClick={() => handleSimChange({ target: { name: 'risk_aversion', value: 0.5 } })}
                  style={{
                    flex: 1,
                    fontSize: '11px',
                    padding: '5px 4px',
                    borderRadius: '999px',
                    border: '1.5px solid',
                    borderColor: params.risk_aversion > 0.3 && params.risk_aversion < 0.7 ? '#4b7f52' : '#d9cfbe',
                    background: params.risk_aversion > 0.3 && params.risk_aversion < 0.7 ? '#e8f1e6' : '#fffefb',
                    color: params.risk_aversion > 0.3 && params.risk_aversion < 0.7 ? '#275d39' : '#586357',
                    fontWeight: params.risk_aversion > 0.3 && params.risk_aversion < 0.7 ? 700 : 600,
                    cursor: 'pointer',
                    transition: 'all 0.15s'
                  }}
                  title="Balanced risk-cost trade-off (0.5)"
                >
                  Balanced
                </button>
                <button
                  type="button"
                  onClick={() => handleSimChange({ target: { name: 'risk_aversion', value: 0.8 } })}
                  style={{
                    flex: 1,
                    fontSize: '11px',
                    padding: '5px 4px',
                    borderRadius: '999px',
                    border: '1.5px solid',
                    borderColor: params.risk_aversion >= 0.7 ? '#4b7f52' : '#d9cfbe',
                    background: params.risk_aversion >= 0.7 ? '#e8f1e6' : '#fffefb',
                    color: params.risk_aversion >= 0.7 ? '#275d39' : '#586357',
                    fontWeight: params.risk_aversion >= 0.7 ? 700 : 600,
                    cursor: 'pointer',
                    transition: 'all 0.15s'
                  }}
                  title="Maximum protection against stockouts (0.8)"
                >
                  Safe Buffer
                </button>
              </div>

              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                className="form-input"
                name="risk_aversion"
                value={params.risk_aversion}
                onChange={handleSimChange}
                style={{ width: '68px', padding: '5px 6px', fontSize: '12px', textAlign: 'center', fontWeight: 700, boxSizing: 'border-box' }}
                title="Custom risk aversion value between 0.0 and 1.0"
                onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }}
              />
            </div>
          </div>

          {/* Side-by-Side Supplier Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '10px',
            marginBottom: '12px',
            flexShrink: 0,
            width: '100%',
            boxSizing: 'border-box'
          }}>
            {/* Supplier 1: Regular / Bulk */}
            <div style={{
              backgroundColor: '#f6faf5',
              border: '1.5px solid #c5d9c3',
              borderRadius: '12px',
              padding: '9px 11px',
              boxSizing: 'border-box'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#4b7f52', display: 'inline-block', flexShrink: 0 }}></span>
                  <strong style={{ fontSize: '11.5px', color: '#2d352c' }}>Supplier 1 (Regular)</strong>
                </div>
                <span style={{ fontSize: '9px', color: '#275d39', backgroundColor: '#ffffff', padding: '1px 6px', borderRadius: '999px', fontWeight: 700, border: '1px solid #c5d9c3', whiteSpace: 'nowrap' }}>
                  Low Cost &bull; Bulk
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div>
                  <span style={{ fontSize: '10px', color: '#687366', display: 'block', marginBottom: '1px' }}>Unit Purchase Cost</span>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '8px', top: '5px', fontSize: '11px', color: '#8b9487' }}>$</span>
                    <input type="number" min="0" className="form-input" name="regular_unit_cost" value={params.regular_unit_cost} onChange={handleSimChange} onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }} style={{ padding: '3px 6px 3px 18px', fontSize: '11.5px', height: '28px', boxSizing: 'border-box', width: '100%' }} />
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '10px', color: '#687366', display: 'block', marginBottom: '1px' }}>Average Lead Time</span>
                  <div style={{ position: 'relative' }}>
                    <input type="number" min="0" className="form-input" name="regular_lead_time_mean" value={params.regular_lead_time_mean} onChange={handleSimChange} onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }} style={{ padding: '3px 30px 3px 8px', fontSize: '11.5px', height: '28px', boxSizing: 'border-box', width: '100%' }} />
                    <span style={{ position: 'absolute', right: '8px', top: '5px', fontSize: '10px', color: '#8b9487' }}>days</span>
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '10px', color: '#687366', display: 'block', marginBottom: '1px' }}>Delivery Uncertainty</span>
                  <div style={{ position: 'relative' }}>
                    <input type="number" step="0.5" min="0" className="form-input" name="regular_lead_time_std" value={params.regular_lead_time_std} onChange={handleSimChange} onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }} style={{ padding: '3px 36px 3px 8px', fontSize: '11.5px', height: '28px', boxSizing: 'border-box', width: '100%' }} />
                    <span style={{ position: 'absolute', right: '8px', top: '5px', fontSize: '10px', color: '#8b9487' }}>&plusmn; days</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Supplier 2: Emergency / Express */}
            <div style={{
              backgroundColor: '#fffaf0',
              border: '1.5px solid #f1d08a',
              borderRadius: '12px',
              padding: '9px 11px',
              boxSizing: 'border-box'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#d99b26', display: 'inline-block', flexShrink: 0 }}></span>
                  <strong style={{ fontSize: '11.5px', color: '#2d352c' }}>Supplier 2 (Express)</strong>
                </div>
                <span style={{ fontSize: '9px', color: '#855814', backgroundColor: '#ffffff', padding: '1px 6px', borderRadius: '999px', fontWeight: 700, border: '1px solid #f1d08a', whiteSpace: 'nowrap' }}>
                  Rapid &bull; Buffer
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div>
                  <span style={{ fontSize: '10px', color: '#687366', display: 'block', marginBottom: '1px' }}>Unit Purchase Cost</span>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '8px', top: '5px', fontSize: '11px', color: '#8b9487' }}>$</span>
                    <input type="number" min="0" className="form-input" name="emergency_unit_cost" value={params.emergency_unit_cost} onChange={handleSimChange} onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }} style={{ padding: '3px 6px 3px 18px', fontSize: '11.5px', height: '28px', boxSizing: 'border-box', width: '100%' }} />
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '10px', color: '#687366', display: 'block', marginBottom: '1px' }}>Average Lead Time</span>
                  <div style={{ position: 'relative' }}>
                    <input type="number" min="0" className="form-input" name="emergency_lead_time_mean" value={params.emergency_lead_time_mean} onChange={handleSimChange} onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }} style={{ padding: '3px 30px 3px 8px', fontSize: '11.5px', height: '28px', boxSizing: 'border-box', width: '100%' }} />
                    <span style={{ position: 'absolute', right: '8px', top: '5px', fontSize: '10px', color: '#8b9487' }}>days</span>
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '10px', color: '#687366', display: 'block', marginBottom: '1px' }}>Delivery Uncertainty</span>
                  <div style={{ position: 'relative' }}>
                    <input type="number" step="0.5" min="0" className="form-input" name="emergency_lead_time_std" value={params.emergency_lead_time_std} onChange={handleSimChange} onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }} style={{ padding: '3px 36px 3px 8px', fontSize: '11.5px', height: '28px', boxSizing: 'border-box', width: '100%' }} />
                    <span style={{ position: 'absolute', right: '8px', top: '5px', fontSize: '10px', color: '#8b9487' }}>&plusmn; days</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Button & Error */}
          <div style={{ marginTop: 'auto', paddingTop: '6px', flexShrink: 0 }}>
            <button
              className="btn-primary"
              onClick={runSimulation}
              disabled={loading}
              style={{ width: '100%', padding: '9px', fontSize: '13px' }}
            >
              <FlaskIcon />
              <span>{loading ? 'Simulating 500 Disruption Scenarios...' : 'Run Risk Simulation'}</span>
            </button>
            {error && <p style={{ color: '#963b2e', fontSize: '12px', margin: '6px 0 0 0' }}>Error: {error}</p>}
          </div>
        </div>
      </div>

      {/* Recommendation Results Column */}
      <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto', padding: 0 }}>
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', padding: '14px 18px', boxSizing: 'border-box' }}>
          <div style={{ marginBottom: '10px', flexShrink: 0 }}>
            <h3 className="card-title" style={{ margin: 0, fontSize: '15.5px' }}>Sourcing Strategy Recommendation</h3>
            <p className="card-subtitle" style={{ margin: '2px 0 0 0', fontSize: '11.5px' }}>
              Risk-optimized dual-sourcing allocation output
            </p>
          </div>

          {!results && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#8b9487', textAlign: 'center', padding: '20px' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '16px', backgroundColor: '#e8f1e6', color: '#4b7f52', border: '1.5px solid #c5d9c3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FlaskIcon />
              </div>
              <h4 style={{ fontFamily: 'var(--font-display)', margin: '12px 0 4px 0', fontSize: '14.5px', color: '#2d352c', fontWeight: 800 }}>Ready to Simulate</h4>
              <p style={{ margin: 0, fontSize: '12px', color: '#687366', maxWidth: '340px', lineHeight: 1.5 }}>
                Configure your supplier costs, lead times, and uncertainty on the left, then click <strong>Run Risk Simulation</strong> to compute the optimal split.
              </p>
            </div>
          )}

          {results && bestPlan && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {/* Recommendation Summary Banner */}
              <div style={{
                padding: '9px 12px',
                backgroundColor: '#eef6ef',
                borderRadius: '11px',
                border: '1.5px solid #a9d9b7',
                color: '#275d39',
                lineHeight: '1.45'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '3px' }}>
                  <strong style={{ color: '#275d39', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <CheckCircleIcon size={14} />
                    <span>Recommended Sourcing Strategy</span>
                  </strong>
                  <span style={{ fontSize: '9.5px', color: '#275d39', background: '#ffffff', padding: '1px 7px', borderRadius: '999px', fontWeight: 700, border: '1px solid #a9d9b7' }}>
                    Optimal Decision
                  </span>
                </div>
                <div style={{ fontSize: '11.5px' }}>
                  {regPct === 100
                    ? `Order 100% from Supplier 1 (Regular) to maximize bulk procurement savings. Under standard shipping, this achieves ${fillRatePct}% service level.`
                    : emgPct === 100
                    ? `Allocate 100% to Supplier 2 (Local Express) to prioritize delivery speed and eliminate stockouts (${fillRatePct}% fill rate).`
                    : `Order ${regPct}% from Supplier 1 (Regular) for bulk savings, and allocate ${emgPct}% to Supplier 2 (Local Express) as safety buffer. This achieves ${fillRatePct}% fill rate while minimizing holding cost and stockout penalties.`}
                </div>
              </div>

              {/* Infeasibility Advisory Banner */}
              {results.is_target_met === false && (
                <div style={{
                  padding: '8px 11px',
                  background: '#fef4d8',
                  borderRadius: '10px',
                  border: '1px solid #f1d08a',
                  borderLeft: '3.5px solid #d99b26',
                  fontSize: '11px',
                  color: '#855814',
                  lineHeight: '1.4',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '7px'
                }}>
                  <span style={{ marginTop: '1px', flexShrink: 0 }}><AlertTriangleIcon size={14} /></span>
                  <div>
                    <strong>Notice:</strong> Under the severe delivery delays specified, no allocation reaches the standard 95% service target. Showing the best achievable resilience split ({fillRatePct}% fill rate).
                  </div>
                </div>
              )}

              {/* Hero Allocation Card (1x4 KPIs) */}
              <div style={{ padding: '10px 12px', backgroundColor: '#f6faf5', borderRadius: '12px', border: '1.5px solid #c5d9c3' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                  <span style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#4b7f52', fontWeight: '800' }}>
                    Target Allocation Split
                  </span>
                  <span style={{ fontSize: '10.5px', color: '#275d39', fontWeight: 700 }}>
                    {regPct}% Regular / {emgPct}% Express
                  </span>
                </div>

                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '15px', fontWeight: 800, color: '#2d352c', margin: '0 0 8px 0' }}>
                  Optimal Split: {regPct}% Supplier 1 &bull; {emgPct}% Supplier 2
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px', fontVariantNumeric: 'tabular-nums' }}>
                  <div style={{ backgroundColor: '#ffffff', padding: '7px 8px', borderRadius: '9px', border: '1px solid #d9e6d8' }}>
                    <span style={{ color: '#687366', fontSize: '9.5px', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>Expected Cost</span>
                    <p style={{ margin: '2px 0 1px 0', fontWeight: '700', fontSize: '13px', color: '#2d352c', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      ${bestPlan.expected_cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <span style={{ fontSize: '9px', color: '#687366', display: 'block', whiteSpace: 'nowrap' }}>Total operational</span>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: '7px 8px', borderRadius: '9px', border: '1px solid #d9e6d8' }}>
                    <span style={{ color: '#687366', fontSize: '9.5px', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>Service Level</span>
                    <p style={{ margin: '2px 0 1px 0', fontWeight: '700', fontSize: '13px', color: bestPlan.expected_fill_rate >= 0.95 ? '#275d39' : '#855814', whiteSpace: 'nowrap' }}>
                      {(bestPlan.expected_fill_rate * 100).toFixed(2)}%
                    </p>
                    <span style={{ fontSize: '9px', color: '#687366', display: 'block', whiteSpace: 'nowrap' }}>Demand fulfilled</span>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: '7px 8px', borderRadius: '9px', border: '1px solid #d9e6d8' }}>
                    <span style={{ color: '#687366', fontSize: '9.5px', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>Worst 5% Risk</span>
                    <p style={{ margin: '2px 0 1px 0', fontWeight: '700', fontSize: '13px', color: '#2d352c', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      ${bestPlan.cvar.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <span style={{ fontSize: '9px', color: '#687366', display: 'block', whiteSpace: 'nowrap' }}>CVaR exposure</span>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: '7px 8px', borderRadius: '9px', border: '1px solid #d9e6d8' }}>
                    <span style={{ color: '#687366', fontSize: '9.5px', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>Efficiency</span>
                    <p style={{ margin: '2px 0 1px 0', fontWeight: '700', fontSize: '12.5px', color: '#4b7f52', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      Rank 1 (Best)
                    </p>
                    <span style={{ fontSize: '9px', color: '#687366', display: 'block', whiteSpace: 'nowrap' }}>Optimal trade-off</span>
                  </div>
                </div>
              </div>

              {/* Warm Butter Stress-Test Insights */}
              <div style={{ padding: '10px 12px', backgroundColor: '#fffaf0', borderRadius: '12px', border: '1.5px solid #f1d08a' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <h4 style={{ fontFamily: 'var(--font-display)', margin: 0, fontSize: '12px', color: '#855814', fontWeight: 800 }}>
                    Resilience &amp; Disruption Stress-Test
                  </h4>
                  <span style={{ fontSize: '9.5px', color: '#855814', backgroundColor: '#ffffff', padding: '1px 7px', borderRadius: '999px', border: '1px solid #f1d08a', fontWeight: 700 }}>
                    500 Monte Carlo Runs
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px', color: '#6f4a12', fontVariantNumeric: 'tabular-nums' }}>
                  <div style={{ backgroundColor: '#ffffff', padding: '7px 8px', borderRadius: '9px', border: '1px solid #f5e2b8' }}>
                    <span style={{ color: '#855814', fontSize: '9.5px', textTransform: 'uppercase', display: 'block', fontWeight: 700 }}>Annual Demand</span>
                    <div style={{ fontWeight: '700', fontSize: '12.5px', color: '#5c3d0e', marginTop: '2px', whiteSpace: 'nowrap' }}>
                      {Math.round(bestPlan.average_yearly_demand).toLocaleString()} <span style={{ fontSize: '9.5px', fontWeight: 500 }}>units/yr</span>
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: '7px 8px', borderRadius: '9px', border: '1px solid #f5e2b8' }}>
                    <span style={{ color: '#855814', fontSize: '9.5px', textTransform: 'uppercase', display: 'block', fontWeight: 700 }}>Stockout Risk</span>
                    <div style={{ fontWeight: '700', fontSize: '12.5px', color: bestPlan.stockout_prob > 0.05 ? '#b44c3d' : '#275d39', marginTop: '2px', whiteSpace: 'nowrap' }}>
                      {(bestPlan.stockout_prob * 100).toFixed(1)}% <span style={{ fontSize: '9.5px', fontWeight: 500 }}>prob</span>
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: '7px 8px', borderRadius: '9px', border: '1px solid #f5e2b8' }}>
                    <span style={{ color: '#855814', fontSize: '9.5px', textTransform: 'uppercase', display: 'block', fontWeight: 700 }}>Max Delay (S1)</span>
                    <div style={{ fontWeight: '700', fontSize: '12.5px', color: '#5c3d0e', marginTop: '2px', whiteSpace: 'nowrap' }}>
                      {bestPlan.max_regular_delay} <span style={{ fontSize: '9.5px', fontWeight: 500 }}>days</span>
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: '7px 8px', borderRadius: '9px', border: '1px solid #f5e2b8' }}>
                    <span style={{ color: '#855814', fontSize: '9.5px', textTransform: 'uppercase', display: 'block', fontWeight: 700 }}>Max Delay (S2)</span>
                    <div style={{ fontWeight: '700', fontSize: '12.5px', color: '#5c3d0e', marginTop: '2px', whiteSpace: 'nowrap' }}>
                      {bestPlan.max_emergency_delay} <span style={{ fontSize: '9.5px', fontWeight: 500 }}>days</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SimulationView;
