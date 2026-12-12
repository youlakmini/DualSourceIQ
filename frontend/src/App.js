import React, { useState, useEffect, useMemo, useCallback } from 'react';
import './App.css';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import InventoryView from './components/InventoryView';
import SimulationView from './components/SimulationView';
import WhatIfView from './components/WhatIfView';
import ForecastView from './components/ForecastView';
import ReportsView from './components/ReportsView';
import RecoveryFrontierView from './components/RecoveryFrontierView';
import OptiMascot from './components/OptiMascot';
import TourPointer from './components/TourPointer';
import { RefreshIcon } from './components/Icons';

function App() {
  // Navigation State (defaults to 'inventory')
  const [activeTab, setActiveTab] = useState('inventory');
  
  // --- Simulation (Supplier Parameters) State (UC07) ---
  const [simLoading, setSimLoading] = useState(false);
  const [simResults, setSimResults] = useState(null);
  const [simError, setSimError] = useState(null);
  const [simParams, setSimParams] = useState({
    sku: "",
    regular_lead_time_mean: 7,
    regular_lead_time_std: 2.0,
    regular_unit_cost: 8.0,
    emergency_lead_time_mean: 2,
    emergency_lead_time_std: 0.0,
    emergency_unit_cost: 18.0,
    risk_aversion: 0.5,
    demand_modifier_pct: 0,
    min_service_level: 0.95
  });

  // --- What-If Analysis State (UC05) ---
  const [whatIfLoading, setWhatIfLoading] = useState(false);
  const [whatIfResults, setWhatIfResults] = useState(null);
  const [whatIfError, setWhatIfError] = useState(null);
  const [whatIfParams, setWhatIfParams] = useState({
    sku: "",
    regular_lead_time_mean: 7,
    regular_lead_time_std: 2.0,
    regular_unit_cost: 8.0,
    emergency_lead_time_mean: 2,
    emergency_lead_time_std: 0.0,
    emergency_unit_cost: 18.0,
    risk_aversion: 0.5,
    demand_modifier_pct: 0,
    min_service_level: 0.95
  });
  const [forecastBanner, setForecastBanner] = useState(null);

  // Inventory State
  const [inventory, setInventory] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedSku, setHighlightedSku] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormData, setAddFormData] = useState({
    name: "",
    sku: "",
    category: "FOODS",
    on_hand_stock: 0,
    reorder_point: 50,
    safety_stock: 20,
    order_quantity: 100,
    holding_cost: 0.10,
    backorder_cost: 5.00
  });

  // Notification Bell Center State
  const [eventNotifications, setEventNotifications] = useState([]);
  const [readAlertIds, setReadAlertIds] = useState([]);

  // Guided Tour State (auto-shows once on first visit)
  const [showTour, setShowTour] = useState(() => {
    try {
      return !localStorage.getItem('dualsourceiq_tour_seen');
    } catch {
      return false;
    }
  });

  // Recovery Frontier Interactive 4-Step Chart Explainer State
  const [frontierGuideStep, setFrontierGuideStep] = useState(null);
  const [frontierContext, setFrontierContext] = useState(null);

  useEffect(() => {
    if (activeTab !== 'rsrf' && frontierGuideStep !== null) {
      setFrontierGuideStep(null);
    }
  }, [activeTab, frontierGuideStep]);

  const handleCloseTour = useCallback(() => {
    setShowTour(false);
    try {
      localStorage.setItem('dualsourceiq_tour_seen', 'true');
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const pushNotification = useCallback(({
    severity = 'info',
    title,
    message,
    targetTab = 'inventory',
    sku = null,
    actionLabel = null
  }) => {
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const id = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setEventNotifications((prev) => [
      { id, severity, title, message, targetTab, sku, actionLabel, timeLabel, source: 'event', read: false },
      ...prev
    ].slice(0, 20));
  }, []);

  const inventoryNotifications = useMemo(() => {
    const alerts = [];
    inventory.forEach((item) => {
      if (item.on_hand_stock <= item.safety_stock) {
        const id = `stock-risk-${item.sku}`;
        alerts.push({
          id,
          severity: 'critical',
          title: `At Risk: ${item.name}`,
          message: `${item.on_hand_stock} units on hand (at or below safety stock of ${item.safety_stock}).`,
          targetTab: 'inventory',
          sku: item.sku,
          actionLabel: 'Inspect in Inventory',
          timeLabel: 'Live',
          source: 'inventory',
          read: readAlertIds.includes(id)
        });
      } else if (item.on_hand_stock <= item.reorder_point) {
        const id = `stock-low-${item.sku}`;
        alerts.push({
          id,
          severity: 'warning',
          title: `Low Stock: ${item.name}`,
          message: `${item.on_hand_stock} units left (reached reorder level of ${item.reorder_point}).`,
          targetTab: 'simulation',
          sku: item.sku,
          actionLabel: 'Simulate Replenishment',
          timeLabel: 'Live',
          source: 'inventory',
          read: readAlertIds.includes(id)
        });
      }
    });
    return alerts;
  }, [inventory, readAlertIds]);

  const allNotifications = useMemo(() => {
    const rank = { critical: 0, warning: 1, info: 2 };
    const sortedLive = [...inventoryNotifications].sort((a, b) => rank[a.severity] - rank[b.severity]);
    return [...sortedLive, ...eventNotifications];
  }, [inventoryNotifications, eventNotifications]);

  const handleNotificationClick = (notif) => {
    if (notif.source === 'inventory') {
      setReadAlertIds((prev) => (prev.includes(notif.id) ? prev : [...prev, notif.id]));
    } else {
      setEventNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
      );
    }

    if (notif.targetTab === 'inventory' && notif.sku) {
      setSearchQuery("");
      setHighlightedSku(notif.sku);
    } else if (notif.targetTab === 'simulation' && notif.sku) {
      setSimParams((p) => ({ ...p, sku: notif.sku }));
    } else if (notif.targetTab === 'whatif' && notif.sku) {
      setWhatIfParams((p) => ({ ...p, sku: notif.sku }));
    }

    if (notif.targetTab) {
      setActiveTab(notif.targetTab);
    }
  };

  const handleMarkAllRead = () => {
    setReadAlertIds(inventoryNotifications.map((n) => n.id));
    setEventNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleClearUpdates = () => {
    setEventNotifications([]);
  };

  // Fetch Inventory on load
  useEffect(() => {
    fetchInventory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchInventory = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/inventory');
      const data = await response.json();
      setInventory(data);
      if (data.length > 0) {
        setSimParams(p => ({ ...p, sku: p.sku || data[0].sku }));
        setWhatIfParams(p => ({ ...p, sku: p.sku || data[0].sku }));
      }
    } catch (err) {
      console.error("Failed to fetch inventory:", err);
    }
  };

  // --- Independent Simulation Handlers (UC07) ---
  const handleSimChange = (e) => {
    const { name, value } = e.target;
    const parsedValue = name === 'sku' ? value : (value === '' ? '' : parseFloat(value));
    setSimParams(prev => ({ ...prev, [name]: parsedValue }));
  };

  const runSimulation = async () => {
    if (simParams.risk_aversion < 0 || simParams.risk_aversion > 1) {
      alert("Error: Risk Aversion must be between 0 and 1.");
      return;
    }
    if (simParams.regular_unit_cost <= 0 || simParams.emergency_unit_cost <= 0) {
      alert("Error: Supplier Costs must be greater than $0.");
      return;
    }
    if (simParams.regular_lead_time_mean < 0 || simParams.emergency_lead_time_mean < 0) {
      alert("Error: Supplier Lead Times cannot be negative.");
      return;
    }
    if (simParams.regular_lead_time_std < 0 || simParams.emergency_lead_time_std < 0) {
      alert("Error: Standard Deviation cannot be negative.");
      return;
    }

    setSimLoading(true); 
    setSimError(null); 
    setSimResults(null);
    try {
      const response = await fetch('http://localhost:8000/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(simParams),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Simulation failed');
      }
      const data = await response.json();
      setSimResults(data);

      const best = data.best_plan;
      if (best) {
        const regPct = Math.round(best.primary_ratio * 100);
        const emgPct = Math.round((1 - best.primary_ratio) * 100);
        const fillPct = (best.expected_fill_rate * 100).toFixed(1);
        const skuName = inventory.find((i) => i.sku === simParams.sku)?.name || simParams.sku;
        if (data.is_target_met === false) {
          pushNotification({
            severity: 'warning',
            title: `Service Target Unmet: ${skuName}`,
            message: `Best achievable split (${regPct}/${emgPct}) reaches ${fillPct}% fill rate under current delays.`,
            targetTab: 'simulation',
            sku: simParams.sku,
            actionLabel: 'Review Simulation'
          });
        } else if (best.stockout_prob > 0.05) {
          pushNotification({
            severity: 'warning',
            title: `Elevated Stockout Risk: ${skuName}`,
            message: `${(best.stockout_prob * 100).toFixed(1)}% stockout probability with ${regPct}/${emgPct} split.`,
            targetTab: 'simulation',
            sku: simParams.sku,
            actionLabel: 'Review Simulation'
          });
        } else {
          pushNotification({
            severity: 'info',
            title: `Simulation Complete: ${skuName}`,
            message: `Recommended split: ${regPct}% Regular / ${emgPct}% Express (${fillPct}% fill rate).`,
            targetTab: 'simulation',
            sku: simParams.sku,
            actionLabel: 'View Results'
          });
        }
      }
    } catch (err) {
      setSimError(err.message);
    } finally {
      setSimLoading(false);
    }
  };

  // --- Independent What-If Handlers (UC05) ---
  const handleWhatIfChange = (e) => {
    const { name, value } = e.target;
    const parsedValue = name === 'sku' ? value : (value === '' ? '' : parseFloat(value));
    setWhatIfParams(prev => ({ ...prev, [name]: parsedValue }));
  };

  const runWhatIfSimulation = async () => {
    if (whatIfParams.risk_aversion < 0 || whatIfParams.risk_aversion > 1) {
      alert("Error: Risk Aversion must be between 0 and 1.");
      return;
    }
    if (whatIfParams.demand_modifier_pct <= -100) {
      alert("Error: Demand Change cannot be -100% or lower (demand cannot be negative).");
      return;
    }
    if (whatIfParams.demand_modifier_pct > 500) {
      alert("Error: Demand Change is too high. Please keep it under +500%.");
      return;
    }
    if (whatIfParams.regular_unit_cost <= 0 || whatIfParams.emergency_unit_cost <= 0) {
      alert("Error: Supplier Costs must be greater than $0.");
      return;
    }
    if (whatIfParams.regular_lead_time_mean < 0 || whatIfParams.emergency_lead_time_mean < 0) {
      alert("Error: Supplier Lead Times cannot be negative.");
      return;
    }
    if (whatIfParams.regular_lead_time_std < 0 || whatIfParams.emergency_lead_time_std < 0) {
      alert("Error: Standard Deviation cannot be negative.");
      return;
    }

    setWhatIfLoading(true); 
    setWhatIfError(null); 
    setWhatIfResults(null);
    try {
      const response = await fetch('http://localhost:8000/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(whatIfParams),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Simulation failed');
      }
      const data = await response.json();
      setWhatIfResults(data);

      const best = data.best_plan;
      if (best) {
        const regPct = Math.round(best.primary_ratio * 100);
        const emgPct = Math.round((1 - best.primary_ratio) * 100);
        const fillPct = (best.expected_fill_rate * 100).toFixed(1);
        const skuName = inventory.find((i) => i.sku === whatIfParams.sku)?.name || whatIfParams.sku;
        if (data.is_target_met === false) {
          pushNotification({
            severity: 'warning',
            title: `What-If Target Missed: ${skuName}`,
            message: `Stress scenario reaches ${fillPct}% fill rate with ${regPct}/${emgPct} mitigation split.`,
            targetTab: 'whatif',
            sku: whatIfParams.sku,
            actionLabel: 'Inspect What-If'
          });
        } else {
          pushNotification({
            severity: 'info',
            title: `What-If Complete: ${skuName}`,
            message: `Optimal stress split: ${regPct}% Regular / ${emgPct}% Express (${fillPct}% fill rate).`,
            targetTab: 'whatif',
            sku: whatIfParams.sku,
            actionLabel: 'View Comparison'
          });
        }
      }
    } catch (err) {
      setWhatIfError(err.message);
    } finally {
      setWhatIfLoading(false);
    }
  };

  // --- Bridge: Demand Forecast -> What-If Sourcing Strategy (UC05) ---
  const handleTestInWhatIf = (sku, demandModPct, productName) => {
    const item = inventory.find(i => i.sku === sku);
    const updatedParams = {
      ...whatIfParams,
      sku: sku,
      demand_modifier_pct: demandModPct,
      ...(item ? {
        regular_unit_cost: item.unit_cost || whatIfParams.regular_unit_cost,
        emergency_unit_cost: item.unit_cost ? Number((item.unit_cost * 2.2).toFixed(2)) : whatIfParams.emergency_unit_cost,
      } : {})
    };

    setWhatIfParams(updatedParams);
    setForecastBanner({
      sku: sku,
      productName: productName || (item ? item.name : sku),
      trendPct: demandModPct
    });
    setWhatIfResults(null);
    setWhatIfError(null);
    setActiveTab('whatif');
  };

  // --- Inventory Editing & Deleting ---
  const handleEditClick = (item) => {
    setEditingId(item.id);
    setEditFormData(item);
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    const parsedValue = (name === 'sku' || name === 'name' || name === 'category') ? value : parseFloat(value);
    setEditFormData({ ...editFormData, [name]: parsedValue });
  };

  const handleSaveClick = async () => {
    try {
      const response = await fetch(`http://localhost:8000/api/inventory/${editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editFormData),
      });
      if (response.ok) {
        const savedName = editFormData.name || editFormData.sku;
        setEditingId(null);
        fetchInventory();
        pushNotification({
          severity: 'info',
          title: 'Inventory Updated',
          message: `Saved updated stock and threshold settings for ${savedName}.`,
          targetTab: 'inventory',
          sku: editFormData.sku,
          actionLabel: 'View Inventory'
        });
      } else { 
        alert("Failed to save item."); 
      }
    } catch (err) { 
      alert("Error saving item."); 
    }
  };

  const handleCancelClick = () => {
    setEditingId(null);
  };

  const handleDeleteClick = async (id) => {
    if (window.confirm("Are you sure you want to delete this item?")) {
      const deletedItem = inventory.find((i) => i.id === id);
      try {
        await fetch(`http://localhost:8000/api/inventory/${id}`, { method: 'DELETE' });
        fetchInventory();
        pushNotification({
          severity: 'info',
          title: 'Inventory Item Removed',
          message: `${deletedItem ? deletedItem.name : 'Selected item'} was removed from inventory.`,
          targetTab: 'inventory'
        });
      } catch (err) { 
        alert("Error deleting item."); 
      }
    }
  };

  // --- Inventory Adding ---
  const handleAddChange = (e) => {
    const { name, value } = e.target;
    const parsedValue = (name === 'sku' || name === 'name' || name === 'category') ? value : parseFloat(value);
    setAddFormData({ ...addFormData, [name]: parsedValue });
  };

  const handleAddSubmit = async () => {
    if (!addFormData.name.trim() || !addFormData.sku.trim()) {
      alert("Error: Item Name and SKU are required.");
      return;
    }
    if (addFormData.on_hand_stock < 0 || addFormData.reorder_point < 0 || addFormData.safety_stock < 0) {
      alert("Error: Stock levels cannot be negative.");
      return;
    }
    if (addFormData.holding_cost <= 0 || addFormData.backorder_cost <= 0) {
      alert("Error: Holding Cost and Backorder Penalty must be greater than $0.00.");
      return;
    }
    if (addFormData.safety_stock >= addFormData.reorder_point) {
      alert("Error: Reorder Level must be strictly greater than Safety Stock.");
      return;
    }

    try {
      const response = await fetch('http://localhost:8000/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addFormData),
      });
      if (response.ok) {
        const addedName = addFormData.name;
        const addedSku = addFormData.sku;
        setShowAddModal(false);
        fetchInventory();
        pushNotification({
          severity: 'info',
          title: 'New SKU Added',
          message: `${addedName} (${addedSku}) added with ${addFormData.on_hand_stock} units on hand.`,
          targetTab: 'inventory',
          sku: addedSku,
          actionLabel: 'Inspect in Inventory'
        });
      } else { 
        const errorData = await response.json();
        alert(`Error: ${errorData.detail || "Failed to add item."}`); 
      }
    } catch (err) { 
      alert("Error connecting to server."); 
    }
  };

  const filteredInventory = inventory.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    item.sku.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="app-container">
      {/* Top Header Bar */}
      <Navbar
        notifications={allNotifications}
        onNotificationClick={handleNotificationClick}
        onMarkAllRead={handleMarkAllRead}
        onClearUpdates={handleClearUpdates}
        onStartTour={() => setShowTour(true)}
      />

      {/* Main App Body */}
      <div className="app-body">
        {/* Left Sidebar Navigation */}
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

        {/* Content Workspace */}
        <main className="main-content">
          {/* Header Row */}
          <div className="page-header-row">
            <div>
              <h1 className="page-title">
                {activeTab === 'dashboard' && 'Inventory Risk Alert & Monitoring Dashboard'}
                {activeTab === 'inventory' && 'Inventory Data'}
                {activeTab === 'simulation' && 'Supplier Parameters & Risk Simulation'}
                {activeTab === 'whatif' && 'What-If Scenario Analysis'}
                {activeTab === 'rsrf' && 'Disruption Recovery Frontier'}
                {activeTab === 'forecast' && 'Demand Forecast'}
                {activeTab === 'reports' && 'Reports & Performance Metrics'}
              </h1>
              <p className="page-subtitle">
                Monitor stock levels, dual-supplier allocations, and demand forecasts.
              </p>
            </div>
            <div className="header-status-badge">
              <span>Last Updated: {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
              <button className="refresh-button" onClick={fetchInventory} title="Refresh data">
                <RefreshIcon />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Tab Views */}
          {activeTab === 'dashboard' && (
            <DashboardView
              setActiveTab={setActiveTab}
              inventory={inventory}
              onNotify={pushNotification}
              onAccelerateTo={(tab, sku) => {
                if (tab === 'whatif' && sku) setWhatIfParams((p) => ({ ...p, sku }));
                if (tab === 'simulation' && sku) setSimParams((p) => ({ ...p, sku }));
                setActiveTab(tab);
              }}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              filteredInventory={filteredInventory}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              highlightedSku={highlightedSku}
              setHighlightedSku={setHighlightedSku}
              showAddModal={showAddModal}
              setShowAddModal={setShowAddModal}
              addFormData={addFormData}
              handleAddChange={handleAddChange}
              handleAddSubmit={handleAddSubmit}
              editingId={editingId}
              editFormData={editFormData}
              handleEditClick={handleEditClick}
              handleEditChange={handleEditChange}
              handleSaveClick={handleSaveClick}
              handleCancelClick={handleCancelClick}
              handleDeleteClick={handleDeleteClick}
            />
          )}

          {activeTab === 'simulation' && (
            <SimulationView
              params={simParams}
              handleSimChange={handleSimChange}
              runSimulation={runSimulation}
              loading={simLoading}
              error={simError}
              results={simResults}
              inventory={inventory}
            />
          )}

          {activeTab === 'whatif' && (
            <WhatIfView
              params={whatIfParams}
              handleSimChange={handleWhatIfChange}
              runSimulation={runWhatIfSimulation}
              loading={whatIfLoading}
              error={whatIfError}
              results={whatIfResults}
              inventory={inventory}
              forecastBanner={forecastBanner}
              onDismissBanner={() => setForecastBanner(null)}
            />
          )}

          {activeTab === 'rsrf' && (
            <RecoveryFrontierView
              inventory={inventory}
              onNotify={pushNotification}
              guideStep={frontierGuideStep}
              setGuideStep={setFrontierGuideStep}
              onContextChange={setFrontierContext}
            />
          )}

          {activeTab === 'forecast' && (
            <ForecastView onTestInWhatIf={handleTestInWhatIf} onNotify={pushNotification} />
          )}

          {activeTab === 'reports' && (
            <ReportsView />
          )}
        </main>
      </div>

      {/* Opti the Matcha Parcel Buddy - Interactive Guide & Chart Explainer */}
      <OptiMascot
        activeTab={activeTab}
        simLoading={simLoading || whatIfLoading}
        onStartTour={() => setShowTour(true)}
        frontierGuideStep={frontierGuideStep}
        setFrontierGuideStep={setFrontierGuideStep}
        frontierContext={frontierContext}
      />

      {/* Simple Guided Tour Pointer */}
      <TourPointer
        isOpen={showTour}
        onClose={handleCloseTour}
        setActiveTab={setActiveTab}
      />
    </div>
  );
}

export default App;
