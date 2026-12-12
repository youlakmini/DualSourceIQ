import React, { useState } from 'react';
import { FlaskIcon, CheckCircleIcon, AlertTriangleIcon, LeafIcon } from './Icons';

function WhatIfView({
  params,
  handleSimChange,
  runSimulation,
  loading,
  error,
  results,
  inventory,
  forecastBanner,
  onDismissBanner
}) {
  const [activePreset, setActivePreset] = useState(null);

  const onFieldChange = (e) => {
    setActivePreset(null);
    handleSimChange(e);
  };

  const applyPreset = (presetKey, presetValues) => {
    setActivePreset(presetKey);
    Object.keys(presetValues).forEach((fieldName) => {
      handleSimChange({ target: { name: fieldName, value: presetValues[fieldName] } });
    });
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 1.25fr', gap: '14px', height: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      {/* Left Column: What-If Parameters Card */}
      <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto', padding: '14px 18px' }}>
        <div style={{ marginBottom: '8px', flexShrink: 0 }}>
          <h3 className="card-title" style={{ margin: 0, fontSize: '15.5px' }}>
            What-If Scenario Simulation
          </h3>
          <p className="card-subtitle" style={{ margin: '2px 0 0 0', fontSize: '11.5px' }}>
            Simulate dual-sourcing resilience under demand surges and shipping delays
          </p>
        </div>

        {/* Soft Scenario Preset Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', marginBottom: '12px', flexShrink: 0 }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#687366', marginRight: '2px' }}>Presets:</span>
          <button
            type="button"
            onClick={() => applyPreset('normal', {
              demand_modifier_pct: 0,
              regular_lead_time_mean: 7,
              emergency_lead_time_mean: 2,
              risk_aversion: 0.5
            })}
            style={{
              fontSize: '11px',
              padding: '3.5px 10px',
              borderRadius: '999px',
              border: '1.5px solid',
              borderColor: activePreset === 'normal' ? '#4b7f52' : '#d9cfbe',
              background: activePreset === 'normal' ? '#4b7f52' : '#fffefb',
              color: activePreset === 'normal' ? '#ffffff' : '#2d352c',
              cursor: 'pointer',
              fontWeight: 700,
              transition: 'all 0.15s'
            }}
            title="Standard operational baseline (0% surge, 7d lead time, λ=0.5)"
          >
            Normal
          </button>
          <button
            type="button"
            onClick={() => applyPreset('demand_surge', {
              demand_modifier_pct: 25,
              regular_lead_time_mean: 7,
              emergency_lead_time_mean: 2
            })}
            style={{
              fontSize: '11px',
              padding: '3.5px 10px',
              borderRadius: '999px',
              border: '1.5px solid',
              borderColor: activePreset === 'demand_surge' ? '#d99b26' : '#f1d08a',
              background: activePreset === 'demand_surge' ? '#d99b26' : '#fffaf0',
              color: activePreset === 'demand_surge' ? '#ffffff' : '#855814',
              cursor: 'pointer',
              fontWeight: 700,
              transition: 'all 0.15s'
            }}
            title="Sudden +25% market demand spike"
          >
            +25% Demand
          </button>
          <button
            type="button"
            onClick={() => applyPreset('delay', {
              demand_modifier_pct: 0,
              regular_lead_time_mean: 12,
              emergency_lead_time_mean: 2
            })}
            style={{
              fontSize: '11px',
              padding: '3.5px 10px',
              borderRadius: '999px',
              border: '1.5px solid',
              borderColor: activePreset === 'delay' ? '#d96b59' : '#f3b8ac',
              background: activePreset === 'delay' ? '#d96b59' : '#fff5f3',
              color: activePreset === 'delay' ? '#ffffff' : '#963b2e',
              cursor: 'pointer',
              fontWeight: 700,
              transition: 'all 0.15s'
            }}
            title="Supplier delayed by 5 days (12d total)"
          >
            +5d Delay
          </button>
          <button
            type="button"
            onClick={() => applyPreset('severe', {
              demand_modifier_pct: 30,
              regular_lead_time_mean: 14,
              emergency_lead_time_mean: 3,
              risk_aversion: 0.8
            })}
            style={{
              fontSize: '11px',
              padding: '3.5px 10px',
              borderRadius: '999px',
              border: '1.5px solid',
              borderColor: activePreset === 'severe' ? '#963b2e' : '#e6aba0',
              background: activePreset === 'severe' ? '#963b2e' : '#fde9e4',
              color: activePreset === 'severe' ? '#ffffff' : '#7c2e23',
              cursor: 'pointer',
              fontWeight: 700,
              transition: 'all 0.15s'
            }}
            title="Severe crisis: +30% demand, 14 days delay, λ=0.8"
          >
            Severe Crisis
          </button>
          {activePreset === null && (params.demand_modifier_pct !== 0 || params.regular_lead_time_mean !== 7) && (
            <span style={{ fontSize: '10.5px', color: '#687366', fontStyle: 'italic', marginLeft: '3px' }}>
              &bull; Custom Inputs
            </span>
          )}
        </div>

        {/* Integration Banner from Demand Forecast */}
        {forecastBanner && (
          <div style={{
            background: '#eaf3f5',
            border: '1.5px solid #bdd6dd',
            borderRadius: '10px',
            padding: '8px 11px',
            marginBottom: '10px',
            fontSize: '11.5px',
            color: '#2e5461',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            lineHeight: 1.4,
            flexShrink: 0
          }}>
            <div>
              <span style={{ fontWeight: 700, color: '#2b5563' }}>Loaded from Demand Forecast:</span>{' '}
              Applied <strong>{forecastBanner.trendPct >= 0 ? `+${forecastBanner.trendPct}%` : `${forecastBanner.trendPct}%`}</strong> demand surge to{' '}
              <strong>{forecastBanner.productName || forecastBanner.sku}</strong>. Review supplier parameters below and click Compare Sourcing Strategies.
            </div>
            {onDismissBanner && (
              <button
                onClick={onDismissBanner}
                style={{ background: 'none', border: 'none', color: '#4a7c8c', cursor: 'pointer', fontSize: '14px', padding: '0 4px', fontWeight: 'bold' }}
                title="Dismiss"
              >
                ×
              </button>
            )}
          </div>
        )}

        {/* Product & Demand Surge Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '10px', marginBottom: '10px', flexShrink: 0 }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontWeight: 600, fontSize: '11.5px', marginBottom: '3px' }}>Target Product</label>
            <select className="form-select" name="sku" value={params.sku} onChange={handleSimChange} style={{ padding: '6px 8px', fontSize: '12px' }}>
              {inventory.map(item => <option key={item.sku} value={item.sku}>{item.name}</option>)}
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontWeight: 600, fontSize: '11.5px', marginBottom: '3px' }}>
              Demand Surge / Drop (%)
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type="number"
                step="1"
                min="-99"
                max="500"
                className="form-input"
                name="demand_modifier_pct"
                value={params.demand_modifier_pct}
                onChange={onFieldChange}
                placeholder="0"
                style={{ padding: '6px 24px 6px 8px', fontSize: '12px', width: '100%' }}
              />
              <span style={{ position: 'absolute', right: '9px', fontSize: '11.5px', color: '#8b9487', pointerEvents: 'none' }}>
                %
              </span>
            </div>
          </div>
        </div>

        {/* Hybrid Risk Preference */}
        <div style={{ marginBottom: '12px', flexShrink: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
            <label className="form-label" style={{ margin: 0, fontWeight: 600, fontSize: '11.5px' }}>
              Risk Preference (0 – 1)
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ display: 'flex', gap: '5px', flex: 1 }}>
              <button
                type="button"
                onClick={() => {
                  setActivePreset(null);
                  handleSimChange({ target: { name: 'risk_aversion', value: 0.2 } });
                }}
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
                onClick={() => {
                  setActivePreset(null);
                  handleSimChange({ target: { name: 'risk_aversion', value: 0.5 } });
                }}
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
                title="Balanced cost & protection (0.5)"
              >
                Balanced
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePreset(null);
                  handleSimChange({ target: { name: 'risk_aversion', value: 0.8 } });
                }}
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

            <div style={{ display: 'flex', alignItems: 'center' }}>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                className="form-input"
                name="risk_aversion"
                value={params.risk_aversion}
                onChange={onFieldChange}
                style={{ width: '68px', padding: '5px 6px', fontSize: '12px', textAlign: 'center', fontWeight: 700 }}
                title="Custom risk aversion value between 0.0 and 1.0"
                onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }}
              />
            </div>
          </div>
        </div>

        {/* Side-by-Side Supplier Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px', flexShrink: 0 }}>
          {/* Supplier 1: Primary */}
          <div style={{ padding: '9px 11px', background: '#f6faf5', borderRadius: '12px', border: '1.5px solid #c5d9c3' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '7px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#4b7f52' }}></span>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#2d352c' }}>Supplier 1 (Primary)</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <span style={{ fontSize: '10.5px', color: '#687366', display: 'block', marginBottom: '2px' }}>Unit Purchase Cost</span>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '8px', top: '5px', fontSize: '11px', color: '#8b9487' }}>$</span>
                  <input type="number" min="0" className="form-input" name="regular_unit_cost" value={params.regular_unit_cost} onChange={onFieldChange} style={{ padding: '4px 6px 4px 18px', fontSize: '12px', width: '100%' }} />
                </div>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#687366', display: 'block', marginBottom: '2px' }}>Lead Time</span>
                <div style={{ position: 'relative' }}>
                  <input type="number" min="0" className="form-input" name="regular_lead_time_mean" value={params.regular_lead_time_mean} onChange={onFieldChange} style={{ padding: '4px 30px 4px 8px', fontSize: '12px', width: '100%' }} />
                  <span style={{ position: 'absolute', right: '8px', top: '5px', fontSize: '10.5px', color: '#8b9487' }}>days</span>
                </div>
              </div>
            </div>
          </div>

          {/* Supplier 2: Express */}
          <div style={{ padding: '9px 11px', background: '#fffaf0', borderRadius: '12px', border: '1.5px solid #f1d08a' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '7px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#d99b26' }}></span>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#2d352c' }}>Supplier 2 (Express)</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <span style={{ fontSize: '10.5px', color: '#687366', display: 'block', marginBottom: '2px' }}>Unit Purchase Cost</span>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '8px', top: '5px', fontSize: '11px', color: '#8b9487' }}>$</span>
                  <input type="number" min="0" className="form-input" name="emergency_unit_cost" value={params.emergency_unit_cost} onChange={onFieldChange} style={{ padding: '4px 6px 4px 18px', fontSize: '12px', width: '100%' }} />
                </div>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#687366', display: 'block', marginBottom: '2px' }}>Lead Time</span>
                <div style={{ position: 'relative' }}>
                  <input type="number" min="0" className="form-input" name="emergency_lead_time_mean" value={params.emergency_lead_time_mean} onChange={onFieldChange} style={{ padding: '4px 30px 4px 8px', fontSize: '12px', width: '100%' }} />
                  <span style={{ position: 'absolute', right: '8px', top: '5px', fontSize: '10.5px', color: '#8b9487' }}>days</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div style={{ marginTop: 'auto', paddingTop: '4px', flexShrink: 0 }}>
          <button
            className="btn-primary"
            onClick={runSimulation}
            disabled={loading}
            style={{ width: '100%', padding: '8.5px 12px', fontSize: '12.5px' }}
          >
            <FlaskIcon />
            <span>{loading ? 'Simulating Strategy Outcomes...' : 'Compare Sourcing Strategies'}</span>
          </button>
          {error && <p style={{ color: '#963b2e', fontSize: '11.5px', margin: '5px 0 0 0' }}>Error: {error}</p>}
        </div>
      </div>

      {/* Right Column: Compare Sourcing Strategies Table Card */}
      <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', padding: '14px 18px' }}>
        <div style={{ marginBottom: '8px', flexShrink: 0 }}>
          <h3 className="card-title" style={{ margin: 0, fontSize: '15.5px' }}>
            Sourcing Strategy Comparison
          </h3>
          <p className="card-subtitle" style={{ margin: '2px 0 0 0', fontSize: '11.5px' }}>
            Compare performance across single-sourcing baselines and risk-optimized dual-sourcing splits
          </p>
        </div>

        {!results && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#687366', fontSize: '13px', textAlign: 'center', padding: '20px' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '16px', backgroundColor: '#e8f1e6', color: '#4b7f52', border: '1.5px solid #c5d9c3', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '10px' }}>
              <FlaskIcon />
            </div>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: '14.5px', color: '#2d352c' }}>Ready to Compare Sourcing Options</strong>
            <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#687366', maxWidth: '320px', lineHeight: 1.5 }}>
              Select a quick preset on the left or customize lead times, then click <strong>Compare Sourcing Strategies</strong>.
            </p>
          </div>
        )}

        {results && results.all_plans && (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            {/* Recommendation Banner / Advisory Alert */}
            {results.best_plan && (
              results.is_target_met === false ? (
                <div style={{
                  padding: '8px 12px',
                  background: '#fef4d8',
                  border: '1.5px solid #f1d08a',
                  borderRadius: '11px',
                  marginBottom: '8px',
                  fontSize: '11px',
                  lineHeight: 1.4,
                  color: '#855814',
                  flexShrink: 0
                }}>
                  <div style={{ fontWeight: 700, fontSize: '12px', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <AlertTriangleIcon size={14} />
                    <span>Service Target Infeasible Under Extreme Disruption:</span>
                    <span>Best Mitigation: {Math.round(results.best_plan.primary_ratio * 100)}% Regular / {Math.round((1 - results.best_plan.primary_ratio) * 100)}% Fast Backup</span>
                  </div>
                  <div>
                    With a {params.regular_lead_time_mean}-day primary lead time and {params.demand_modifier_pct > 0 ? `+${params.demand_modifier_pct}%` : ''} demand surge, no allocation reaches the {results.target_service_level_pct || 95}% target.
                    The best dual-sourcing mitigation recovers customer fill rate to <strong>{(results.best_plan.expected_fill_rate * 100).toFixed(1)}%</strong>, whereas pure regular supplier collapses to <strong>{(results.all_plans.find(p => p.primary_ratio === 1.0)?.expected_fill_rate * 100).toFixed(1)}%</strong>. Consider raising inventory reorder points to bridge this supply gap.
                  </div>
                </div>
              ) : (
                <div style={{
                  padding: '8px 12px',
                  background: '#eef6ef',
                  border: '1.5px solid #a9d9b7',
                  borderRadius: '11px',
                  marginBottom: '8px',
                  fontSize: '11px',
                  lineHeight: 1.4,
                  color: '#275d39',
                  flexShrink: 0
                }}>
                  <div style={{ fontWeight: 700, fontSize: '12.5px', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <CheckCircleIcon size={14} />
                    <span>Optimal Decision:</span>
                    <span>{Math.round(results.best_plan.primary_ratio * 100)}% Regular / {Math.round((1 - results.best_plan.primary_ratio) * 100)}% Fast Backup</span>
                  </div>
                  <div>
                    Protects customer service at <strong>{(results.best_plan.expected_fill_rate * 100).toFixed(1)}% fill rate</strong> with total expected cost of <strong>${results.best_plan.expected_cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>, cushioning disruptions while minimizing excess holding costs.
                  </div>
                </div>
              )
            )}

            {/* Sourcing Strategy Comparison Table */}
            <div style={{ flex: 1, overflowY: 'auto', border: '1.5px solid #e7dfd1', borderRadius: '10px' }}>
              <table className="modern-table" style={{ margin: 0, fontSize: '11px' }}>
                <thead style={{ position: 'sticky', top: 0, zIndex: 5, backgroundColor: '#f7f3ea' }}>
                  <tr>
                    <th style={{ padding: '7px 8px' }}>Supplier Split</th>
                    <th style={{ padding: '7px 8px' }}>Expected Total Cost</th>
                    <th style={{ padding: '7px 8px' }}>Service Level (Fill Rate)</th>
                    <th style={{ padding: '7px 8px' }} title="Worst-case 5% tail risk scenario">Worst 5% Risk (CVaR)</th>
                    <th style={{ padding: '7px 8px' }}>Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {results.all_plans
                    .filter(p => p.primary_ratio === 1.0 || p.primary_ratio === 0.0 || p.primary_ratio === 0.5 || p.primary_ratio === results.best_plan.primary_ratio)
                    .map((plan, idx) => {
                      const isBest = plan.primary_ratio === results.best_plan.primary_ratio;
                      const name = plan.primary_ratio === 1.0
                        ? '100% Regular (Single Source)'
                        : plan.primary_ratio === 0.0
                        ? '100% Fast Backup (Premium)'
                        : plan.primary_ratio === 0.5
                        ? 'Balanced Split (50% / 50%)'
                        : `Risk-Aware Split (${Math.round(plan.primary_ratio * 100)}% / ${Math.round((1 - plan.primary_ratio) * 100)}%)`;

                      const isFailingService = plan.expected_fill_rate < 0.95;

                      return (
                        <tr
                          key={idx}
                          style={{
                            backgroundColor: isBest ? '#f2f7f2' : 'transparent',
                            fontWeight: isBest ? 600 : 'normal',
                            borderLeft: isBest ? '3.5px solid #4b7f52' : '3.5px solid transparent'
                          }}
                        >
                          <td style={{ padding: '7px 8px', color: isBest ? '#275d39' : '#2d352c' }}>
                            <strong>{name}</strong>
                          </td>
                          <td style={{ padding: '7px 8px' }}>
                            ${plan.expected_cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td style={{ padding: '7px 8px', color: isFailingService ? '#b44c3d' : '#275d39', fontWeight: 600 }}>
                            {(plan.expected_fill_rate * 100).toFixed(1)}%
                            {isFailingService && (
                              <span style={{ display: 'block', fontSize: '9.5px', color: '#b44c3d', fontWeight: 500 }}>
                                Below 95% Target
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '7px 8px', color: '#586357' }}>
                            ${plan.cvar.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td style={{ padding: '7px 8px' }}>
                            {isBest ? (
                              <span
                                className="badge-pill"
                                style={{
                                  fontSize: '10.5px',
                                  backgroundColor: results.is_target_met === false ? '#fef4d8' : '#e2f3e6',
                                  color: results.is_target_met === false ? '#855814' : '#275d39',
                                  border: `1px solid ${results.is_target_met === false ? '#f1d08a' : '#a9d9b7'}`
                                }}
                              >
                                {results.is_target_met === false ? 'Best Mitigation' : 'Recommended'}
                              </span>
                            ) : plan.primary_ratio === 1.0 && isFailingService ? (
                              <span style={{ color: '#963b2e', fontSize: '10.5px', fontWeight: 600 }}>
                                High Stockout Risk
                              </span>
                            ) : plan.primary_ratio === 0.0 ? (
                              <span style={{ color: '#855814', fontSize: '10.5px', fontWeight: 600 }}>
                                High Procurement Cost
                              </span>
                            ) : (
                              <span style={{ color: '#687366', fontSize: '10.5px' }}>
                                Alternative
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: '7px', fontSize: '10.5px', color: '#687366', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '5px', paddingRight: '110px' }}>
              <span style={{ color: '#4b7f52', flexShrink: 0 }}><LeafIcon size={12} /></span>
              <em>Single-sourcing saves on purchase price during calm periods, but causes severe stockouts when delays occur. The recommended split cushions disruptions at minimal extra cost.</em>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default WhatIfView;
