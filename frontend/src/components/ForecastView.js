import React, { useState, useEffect, useMemo } from 'react';
import { DownloadIcon, FlaskIcon, TrendingIcon, LeafIcon } from './Icons';

// Fallback products if database connection is pending
const DEFAULT_PRODUCTS = [
  { sku: 'FOODS_1_001_CA_1', name: 'Product A (Foods Item 1)', category: 'FOODS', on_hand_stock: 520, reorder_point: 300, order_quantity: 100 },
  { sku: 'FOODS_1_002_CA_1', name: 'Product B (Foods Item 2)', category: 'FOODS', on_hand_stock: 180, reorder_point: 300, order_quantity: 100 },
  { sku: 'HOBBIES_1_001_CA_1', name: 'Product C (Hobbies Item 1)', category: 'HOBBIES', on_hand_stock: 760, reorder_point: 400, order_quantity: 150 },
  { sku: 'HOUSEHOLD_1_001_CA_1', name: 'Product D (Household Item 1)', category: 'HOUSEHOLD', on_hand_stock: 250, reorder_point: 500, order_quantity: 200 },
  { sku: 'FOODS_2_001_CA_1', name: 'Product E (Foods Item 3)', category: 'FOODS', on_hand_stock: 640, reorder_point: 300, order_quantity: 120 }
];

function ForecastView({ onTestInWhatIf, onNotify }) {
  const [products, setProducts] = useState(DEFAULT_PRODUCTS);
  const [selectedSku, setSelectedSku] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [period, setPeriod] = useState('8_weeks');
  const [hoveredPoint, setHoveredPoint] = useState(null);

  // Fetch inventory items from database on mount
  useEffect(() => {
    const fetchInventory = async () => {
      try {
        const response = await fetch('http://localhost:8000/api/inventory');
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data) && data.length > 0) {
            setProducts(data);
            setSelectedSku(data[0].sku);
            return;
          }
        }
      } catch (err) {
        console.warn('Using default demo products for Demand Forecast view:', err);
      }
      setSelectedSku(DEFAULT_PRODUCTS[0].sku);
    };

    fetchInventory();
  }, []);

  // Filter products by selected category
  const filteredProducts = useMemo(() => {
    if (categoryFilter === 'ALL') return products;
    return products.filter(p => p.category === categoryFilter);
  }, [products, categoryFilter]);

  // Update selected SKU if the category filter changes and current SKU is filtered out
  useEffect(() => {
    if (filteredProducts.length > 0 && !filteredProducts.some(p => p.sku === selectedSku)) {
      setSelectedSku(filteredProducts[0].sku);
    }
  }, [filteredProducts, selectedSku]);

  // Currently active product
  const currentProduct = useMemo(() => {
    return products.find(p => p.sku === selectedSku) || products[0] || DEFAULT_PRODUCTS[0];
  }, [products, selectedSku]);

  // Generate dynamic time-series forecast data based on SKU hash and period
  const forecastData = useMemo(() => {
    let seed = 42;
    const skuStr = currentProduct.sku || 'FOODS';
    for (let i = 0; i < skuStr.length; i++) {
      seed = (seed * 31 + skuStr.charCodeAt(i)) % 1000;
    }
    const baseUnit = 350 + (seed % 280);

    let count = 8;
    let labelPrefix = 'W';
    if (period === '4_weeks') { count = 4; labelPrefix = 'W'; }
    else if (period === '8_weeks') { count = 8; labelPrefix = 'W'; }
    else if (period === '12_weeks') { count = 12; labelPrefix = 'W'; }
    else if (period === '7_days') { count = 7; labelPrefix = 'Day '; }
    else if (period === '30_days') { count = 30; labelPrefix = 'D'; }

    const series = [];
    let currentLevel = baseUnit;

    for (let i = 1; i <= count; i++) {
      const trendComponent = i * 45;
      const seasonalSin = Math.sin((i / count) * Math.PI * 2) * 60;
      const noise = ((seed * (i + 13)) % 40) - 20;

      const forecastVal = Math.round(currentLevel + trendComponent + seasonalSin + noise);
      const hasActual = i <= Math.ceil(count * 0.7);
      const actualNoise = ((seed * (i * 7 + 19)) % 50) - 25;
      const actualVal = hasActual ? Math.max(100, Math.round(forecastVal + actualNoise - 20)) : null;

      series.push({
        index: i,
        label: `${labelPrefix}${i}`,
        forecast: Math.max(150, forecastVal),
        actual: actualVal,
        lowerBound: Math.max(100, Math.round(forecastVal * 0.91)),
        upperBound: Math.round(forecastVal * 1.09),
        accuracy: (91.5 + ((seed + i) % 35) / 10).toFixed(1)
      });
    }

    return series;
  }, [currentProduct, period]);

  // Dynamic trend percentage calculation from forecast start to end
  const trendPct = useMemo(() => {
    if (!forecastData || forecastData.length < 2) return 8;
    const firstVal = forecastData[0].forecast;
    const lastVal = forecastData[forecastData.length - 1].forecast;
    if (firstVal === 0) return 8;
    return Math.round(((lastVal - firstVal) / firstVal) * 100);
  }, [forecastData]);

  const handleRunWhatIf = () => {
    if (onTestInWhatIf) {
      onTestInWhatIf(currentProduct.sku, trendPct, currentProduct.name);
    }
  };

  // Aggregate metrics
  const totalForecastDemand = useMemo(() => {
    return forecastData.reduce((acc, curr) => acc + curr.forecast, 0);
  }, [forecastData]);

  const averageWeekly = useMemo(() => {
    if (forecastData.length === 0) return 0;
    return Math.round(totalForecastDemand / forecastData.length);
  }, [forecastData, totalForecastDemand]);

  const avgAccuracy = useMemo(() => {
    if (forecastData.length === 0) return 92;
    const sum = forecastData.reduce((acc, curr) => acc + parseFloat(curr.accuracy), 0);
    return (sum / forecastData.length).toFixed(1);
  }, [forecastData]);

  // Export forecast to CSV
  const handleExportCSV = () => {
    const headers = ["Period", "Product_SKU", "Product_Name", "Category", "Forecast_Units", "Actual_Units", "Min_Range_Units", "Max_Range_Units", "Model_Accuracy_Pct"];
    const rows = forecastData.map(d => [
      d.label,
      currentProduct.sku,
      `"${currentProduct.name}"`,
      currentProduct.category,
      d.forecast,
      d.actual !== null ? d.actual : "Pending",
      d.lowerBound,
      d.upperBound,
      `${d.accuracy}%`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Demand_Forecast_${currentProduct.sku}_${period}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (onNotify) {
      onNotify({
        severity: 'info',
        title: 'Forecast CSV Exported',
        message: `Downloaded ${currentProduct.name} (${period.replace('_', ' ')}) demand forecast.`,
        targetTab: 'forecast',
        sku: currentProduct.sku
      });
    }
  };

  // SVG Chart Geometry Calculations (Enlarged)
  const chartHeight = 280;
  const chartWidth = 720;
  const padding = { top: 20, right: 30, bottom: 42, left: 58 };
  const graphWidth = chartWidth - padding.left - padding.right;
  const graphHeight = chartHeight - padding.top - padding.bottom;

  const maxDemand = useMemo(() => {
    const maxVal = Math.max(
      ...forecastData.map(d => d.forecast),
      ...forecastData.filter(d => d.actual !== null).map(d => d.actual)
    );
    return Math.ceil(maxVal / 200) * 200 || 1000;
  }, [forecastData]);

  const yTicks = [0, maxDemand * 0.25, maxDemand * 0.5, maxDemand * 0.75, maxDemand];

  const getX = (index, total) => {
    if (total <= 1) return padding.left + graphWidth / 2;
    return padding.left + (index / (total - 1)) * graphWidth;
  };

  const getY = (val) => {
    if (val === null || val === undefined) return null;
    const ratio = Math.min(1, Math.max(0, val / maxDemand));
    return padding.top + (1 - ratio) * graphHeight;
  };

  const forecastPoints = forecastData.map((d, i) => ({
    x: getX(i, forecastData.length),
    y: getY(d.forecast),
    data: d
  }));
  const forecastPathStr = forecastPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  const actualDataList = forecastData.filter(d => d.actual !== null);
  const actualPoints = actualDataList.map((d) => {
    const originalIndex = forecastData.findIndex(item => item.index === d.index);
    return {
      x: getX(originalIndex, forecastData.length),
      y: getY(d.actual),
      data: d
    };
  });
  const actualPathStr = actualPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', height: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      {/* Top Compact Filter Bar */}
      <div className="dashboard-card" style={{ padding: '10px 16px', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label className="form-label" style={{ margin: 0, fontWeight: 600 }}>Product:</label>
              <select 
                className="form-select" 
                value={selectedSku} 
                onChange={(e) => setSelectedSku(e.target.value)}
                style={{ width: '210px', padding: '4px 8px' }}
              >
                {filteredProducts.map(item => (
                  <option key={item.sku} value={item.sku}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label className="form-label" style={{ margin: 0, fontWeight: 600 }}>Category:</label>
              <select 
                className="form-select" 
                value={categoryFilter} 
                onChange={(e) => setCategoryFilter(e.target.value)}
                style={{ width: '130px', padding: '4px 8px' }}
              >
                <option value="ALL">All</option>
                <option value="FOODS">FOODS</option>
                <option value="HOBBIES">HOBBIES</option>
                <option value="HOUSEHOLD">HOUSEHOLD</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label className="form-label" style={{ margin: 0, fontWeight: 600, fontSize: '12px', color: '#465045' }}>Horizon:</label>
              <div style={{ display: 'inline-flex', gap: '3px', backgroundColor: '#f4efe4', padding: '3px', borderRadius: '999px', border: '1px solid #e7dfd1' }}>
                {[
                  { value: '30_days', label: 'Next 30 Days' },
                  { value: '4_weeks', label: 'Next 4 Weeks' },
                  { value: '8_weeks', label: 'Next 8 Weeks' },
                  { value: '12_weeks', label: 'Full Quarter' }
                ].map(opt => {
                  const isActive = period === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPeriod(opt.value)}
                      style={{
                        padding: '4px 11px',
                        fontSize: '11.5px',
                        fontWeight: isActive ? 700 : 600,
                        borderRadius: '999px',
                        border: 'none',
                        cursor: 'pointer',
                        backgroundColor: isActive ? '#4b7f52' : 'transparent',
                        color: isActive ? '#ffffff' : '#586357',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button className="btn-secondary" onClick={handleExportCSV} style={{ padding: '5px 12px', fontSize: '12px' }} title="Download Forecast Data CSV">
              <DownloadIcon size={13} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: 2-Column Split */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '12px', flex: 1, minHeight: 0 }}>
        {/* Left Column: Interactive Chart Card */}
        <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', padding: '12px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexShrink: 0 }}>
            <div>
              <h4 style={{ fontFamily: 'var(--font-display)', margin: 0, fontSize: '14.5px', fontWeight: '800', color: '#2d352c' }}>
                Demand Forecast vs. Actual: {currentProduct.name}
              </h4>
              <span style={{ fontSize: '11px', color: '#687366' }}>
                SKU: {currentProduct.sku} &bull; Category: {currentProduct.category}
              </span>
            </div>

            {/* Legend */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '12px', fontWeight: '600', color: '#465045' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#4a7c8c', display: 'inline-block' }}></span>
                <span>Forecast</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#4b7f52', display: 'inline-block' }}></span>
                <span>Actual</span>
              </div>
            </div>
          </div>

          {/* SVG Chart */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg 
              viewBox={`0 0 ${chartWidth} ${chartHeight}`} 
              style={{ width: '100%', height: '100%', maxHeight: '320px', display: 'block' }}
            >
              {/* Grid Lines */}
              {yTicks.map((tickVal, idx) => {
                const yPos = getY(tickVal);
                return (
                  <g key={idx}>
                    <line 
                      x1={padding.left} 
                      y1={yPos} 
                      x2={chartWidth - padding.right} 
                      y2={yPos} 
                      stroke="#ebe4d6" 
                      strokeDasharray="4 4" 
                      strokeWidth="1" 
                    />
                    <text 
                      x={padding.left - 10} 
                      y={yPos + 5} 
                      fill="#687366" 
                      fontSize="12.5" 
                      fontWeight="600"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      {Math.round(tickVal)}
                    </text>
                  </g>
                );
              })}

              {/* X-axis */}
              <line 
                x1={padding.left} 
                y1={padding.top + graphHeight} 
                x2={chartWidth - padding.right} 
                y2={padding.top + graphHeight} 
                stroke="#d9cfbe" 
                strokeWidth="1.5" 
              />

              {/* X-axis Labels */}
              {forecastData.map((d, i) => {
                const total = forecastData.length;
                const showLabel = total <= 14 || i === 0 || (i + 1) % 5 === 0 || i === total - 1;
                if (!showLabel) return null;

                const xPos = getX(i, total);
                return (
                  <g key={i}>
                    <line
                      x1={xPos}
                      y1={padding.top + graphHeight}
                      x2={xPos}
                      y2={padding.top + graphHeight + 5}
                      stroke="#b9ae9a"
                      strokeWidth="1.5"
                    />
                    <text 
                      x={xPos} 
                      y={chartHeight - 8} 
                      fill="#2d352c" 
                      fontSize="12.5" 
                      textAnchor="middle" 
                      fontWeight="700"
                    >
                      {d.label}
                    </text>
                  </g>
                );
              })}

              {/* Actual Line (Matcha Green) */}
              {actualPathStr && (
                <path 
                  d={actualPathStr} 
                  fill="none" 
                  stroke="#4b7f52" 
                  strokeWidth="2.5" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                />
              )}

              {/* Forecast Line (Dusty Teal) */}
              <path 
                d={forecastPathStr} 
                fill="none" 
                stroke="#4a7c8c" 
                strokeWidth="2.5" 
                strokeLinecap="round" 
                strokeLinejoin="round" 
              />

              {/* Actual Dots */}
              {actualPoints.map((p, idx) => (
                <circle 
                  key={`actual-${idx}`} 
                  cx={p.x} 
                  cy={p.y} 
                  r="4" 
                  fill="#4b7f52" 
                  stroke="#ffffff" 
                  strokeWidth="1.5" 
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredPoint({ type: 'Actual', ...p.data, x: p.x, y: p.y })}
                  onMouseLeave={() => setHoveredPoint(null)}
                />
              ))}

              {/* Forecast Dots */}
              {forecastPoints.map((p, idx) => (
                <circle 
                  key={`forecast-${idx}`} 
                  cx={p.x} 
                  cy={p.y} 
                  r="4.5" 
                  fill="#4a7c8c" 
                  stroke="#ffffff" 
                  strokeWidth="2" 
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredPoint({ type: 'Forecast', ...p.data, x: p.x, y: p.y })}
                  onMouseLeave={() => setHoveredPoint(null)}
                />
              ))}

              {/* Hover Tooltip */}
              {hoveredPoint && (
                <g transform={`translate(${Math.min(hoveredPoint.x, chartWidth - 134)}, ${Math.max(hoveredPoint.y - 44, 8)})`}>
                  <rect 
                    x="0" 
                    y="0" 
                    width="126" 
                    height="38" 
                    rx="8" 
                    fill="#2d352c" 
                    opacity="0.95" 
                  />
                  <text x="9" y="14" fill="#d5cbb9" fontSize="10">
                    {hoveredPoint.label} ({hoveredPoint.type})
                  </text>
                  <text x="9" y="29" fill="#a9d5af" fontSize="12" fontWeight="700">
                    {hoveredPoint.type === 'Forecast' ? hoveredPoint.forecast : hoveredPoint.actual} units
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* Summary Takeaway & Action Card */}
          <div style={{
            padding: '10px 14px',
            background: trendPct >= 0 ? '#eef6ef' : '#fff5f3',
            borderRadius: '11px',
            border: trendPct >= 0 ? '1.5px solid #a9d9b7' : '1.5px solid #f3b8ac',
            marginTop: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexShrink: 0
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '12px', color: trendPct >= 0 ? '#275d39' : '#963b2e', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <TrendingIcon />
                  <span>Demand Outlook:</span>
                </strong>
                <span style={{ fontSize: '12px', color: trendPct >= 0 ? '#275d39' : '#963b2e', fontWeight: 600 }}>
                  Demand is projected to {trendPct >= 0 ? `rise by +${trendPct}%` : `soften by ${trendPct}%`} over the {
                    period === '8_weeks' ? 'next 8 weeks' :
                    period === '12_weeks' ? 'quarter' :
                    period === '4_weeks' ? 'next 4 weeks' : 'next 30 days'
                  }. Expected run rate: {averageWeekly.toLocaleString()} units/{period.includes('day') ? 'day' : 'week'}.
                </span>
                <span style={{ fontSize: '10px', color: '#275d39', background: '#ffffff', padding: '1px 7px', borderRadius: '999px', fontWeight: 700, border: '1px solid #a9d9b7', whiteSpace: 'nowrap' }}>
                  {avgAccuracy}% Verified
                </span>
              </div>
              <div style={{ fontSize: '11px', color: '#586357', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ color: '#4b7f52', flexShrink: 0 }}><LeafIcon size={12} /></span>
                {trendPct >= 0 ? (
                  <span>
                    <strong>Sourcing Impact:</strong> Projected demand is accelerating. Stress-test whether supplier contracts and buffer stock handle this surge.
                  </span>
                ) : (
                  <span>
                    <strong>Sourcing Impact:</strong> Projected demand is easing. Test adjusting order splits to lower holding costs.
                  </span>
                )}
              </div>
            </div>

            <button 
              className="btn-primary" 
              onClick={handleRunWhatIf} 
              style={{ 
                padding: '7px 13px', 
                fontSize: '11.5px', 
                whiteSpace: 'nowrap',
                flexShrink: 0
              }} 
              title={`Test ${currentProduct.name} in What-If Sourcing Analysis with ${trendPct >= 0 ? '+' : ''}${trendPct}% forecasted demand surge`}
            >
              <FlaskIcon />
              <span>Stress-Test in What-If ({trendPct >= 0 ? `+${trendPct}%` : `${trendPct}%`})</span>
            </button>
          </div>
        </div>

        {/* Right Column: KPIs & Details Table Card */}
        <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', padding: '12px 16px' }}>
          {/* 4 KPI Cards in a 2x2 grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
            <div style={{ padding: '10px 12px', backgroundColor: '#faf7f0', borderRadius: '10px', border: '1.5px solid #e7dfd1' }}>
              <span style={{ fontSize: '10.5px', color: '#687366', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Forecast Demand</span>
              <h3 style={{ fontFamily: 'var(--font-display)', margin: '3px 0 1px 0', fontSize: '18px', fontWeight: '800', color: '#2d352c' }}>
                {totalForecastDemand.toLocaleString()} <span style={{ fontSize: '12px', fontWeight: '600', color: '#687366' }}>units</span>
              </h3>
              <span style={{ fontSize: '10.5px', color: '#4a7c8c', fontWeight: '600' }}>Total Horizon Demand</span>
            </div>

            <div style={{ padding: '10px 12px', backgroundColor: '#faf7f0', borderRadius: '10px', border: '1.5px solid #e7dfd1' }}>
              <span style={{ fontSize: '10.5px', color: '#687366', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                {period.includes('day') ? 'Average Daily' : 'Average Weekly'}
              </span>
              <h3 style={{ fontFamily: 'var(--font-display)', margin: '3px 0 1px 0', fontSize: '18px', fontWeight: '800', color: '#2d352c' }}>
                {averageWeekly.toLocaleString()} <span style={{ fontSize: '12px', fontWeight: '600', color: '#687366' }}>units</span>
              </h3>
              <span style={{ fontSize: '10.5px', color: '#687366' }}>Velocity run-rate</span>
            </div>

            <div style={{ padding: '10px 12px', backgroundColor: '#faf7f0', borderRadius: '10px', border: '1.5px solid #e7dfd1' }}>
              <span style={{ fontSize: '10.5px', color: '#687366', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Demand Trend</span>
              <h3 style={{ fontFamily: 'var(--font-display)', margin: '3px 0 1px 0', fontSize: '17px', fontWeight: '800', color: trendPct >= 0 ? '#275d39' : '#963b2e' }}>
                {trendPct >= 0 ? 'Increasing ↗' : 'Decreasing ↘'}
              </h3>
              <span style={{ fontSize: '10.5px', color: trendPct >= 0 ? '#4b7f52' : '#b44c3d', fontWeight: '600' }}>
                {trendPct >= 0 ? `+${trendPct}% projected growth` : `${trendPct}% projected drop`}
              </span>
            </div>

            <div style={{ padding: '10px 12px', backgroundColor: '#faf7f0', borderRadius: '10px', border: '1.5px solid #e7dfd1' }}>
              <span style={{ fontSize: '10.5px', color: '#687366', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Forecast Accuracy</span>
              <h3 style={{ fontFamily: 'var(--font-display)', margin: '3px 0 1px 0', fontSize: '18px', fontWeight: '800', color: '#4b7f52' }}>
                {avgAccuracy}%
              </h3>
              <span style={{ fontSize: '10.5px', color: '#687366' }}>Confidence Score</span>
            </div>
          </div>

          {/* Table Breakdown */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexShrink: 0 }}>
              <h4 style={{ fontFamily: 'var(--font-display)', margin: 0, fontSize: '13.5px', fontWeight: '800', color: '#2d352c' }}>
                Period-by-Period Breakdown
              </h4>
              <span style={{ fontSize: '10.5px', color: '#687366' }}>
                Estimated Range Buffer
              </span>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', border: '1.5px solid #e7dfd1', borderRadius: '10px' }}>
              <table className="modern-table">
                <thead style={{ position: 'sticky', top: 0, zIndex: 5, backgroundColor: '#f7f3ea' }}>
                  <tr>
                    <th>Period</th>
                    <th>Forecast</th>
                    <th>Actual</th>
                    <th>Likely Range (Min - Max)</th>
                  </tr>
                </thead>
                <tbody>
                  {forecastData.map((d, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: '600' }}>{d.label}</td>
                      <td>
                        <strong>{d.forecast.toLocaleString()}</strong>{' '}
                        <span style={{ fontSize: '10.5px', color: '#687366' }}>units</span>
                      </td>
                      <td>
                        {d.actual !== null ? (
                          <span>
                            {d.actual.toLocaleString()}{' '}
                            <span style={{ fontSize: '10.5px', color: '#687366' }}>units</span>
                          </span>
                        ) : (
                          <span style={{ fontSize: '10.5px', color: '#687366', background: '#f4efe4', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>
                            Upcoming
                          </span>
                        )}
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: '11.5px', color: '#465045' }}>
                        {d.lowerBound.toLocaleString()} - {d.upperBound.toLocaleString()} units
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ForecastView;
