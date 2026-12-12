import React, { useEffect, useRef } from 'react';

function InventoryView({
  filteredInventory,
  searchQuery,
  setSearchQuery,
  highlightedSku,
  setHighlightedSku,
  showAddModal,
  setShowAddModal,
  addFormData,
  handleAddChange,
  handleAddSubmit,
  editingId,
  editFormData,
  handleEditClick,
  handleEditChange,
  handleSaveClick,
  handleCancelClick,
  handleDeleteClick
}) {
  const rowRefs = useRef({});

  useEffect(() => {
    if (highlightedSku && rowRefs.current[highlightedSku]) {
      rowRefs.current[highlightedSku].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedSku, filteredInventory]);

  return (
    <div className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 120px)', minHeight: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px', flexShrink: 0 }}>
        <div>
          <h3 className="card-title" style={{ margin: 0 }}>Inventory Stock Overview</h3>
          <span style={{ fontSize: '12px', color: '#687366' }}>Showing {filteredInventory.length} configured inventory items</span>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input 
              type="text" 
              className="form-input"
              placeholder="Search by SKU or Name..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '240px', paddingRight: searchQuery ? '28px' : '10px' }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="Clear search"
                style={{
                  position: 'absolute',
                  right: '7px',
                  background: 'none',
                  border: 'none',
                  color: '#687366',
                  fontSize: '15px',
                  lineHeight: 1,
                  cursor: 'pointer',
                  padding: '2px 4px'
                }}
              >
                &times;
              </button>
            )}
          </div>
          <button className="btn-primary" onClick={() => setShowAddModal(true)}>
            <span>+ Add New Item</span>
          </button>
        </div>
      </div>

      {/* Add Item Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3>Add Inventory Item</h3>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#687366' }}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Item Name</label>
                  <input type="text" className="form-input" name="name" value={addFormData.name} onChange={handleAddChange} />
                </div>
                <div className="form-group">
                  <label className="form-label">SKU</label>
                  <input type="text" className="form-input" name="sku" value={addFormData.sku} onChange={handleAddChange} />
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-select" name="category" value={addFormData.category} onChange={handleAddChange}>
                    <option value="FOODS">FOODS</option>
                    <option value="HOBBIES">HOBBIES</option>
                    <option value="HOUSEHOLD">HOUSEHOLD</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Current Stock</label>
                  <input type="number" min="0" className="form-input" name="on_hand_stock" value={addFormData.on_hand_stock} onChange={handleAddChange} />
                </div>
                <div className="form-group">
                  <label className="form-label">Reorder Level</label>
                  <input type="number" min="0" className="form-input" name="reorder_point" value={addFormData.reorder_point} onChange={handleAddChange} />
                </div>
                <div className="form-group">
                  <label className="form-label">Safety Stock</label>
                  <input type="number" min="0" className="form-input" name="safety_stock" value={addFormData.safety_stock} onChange={handleAddChange} />
                </div>
              </div>

              <h4 style={{ fontSize: '13px', fontWeight: '700', color: '#2d352c', margin: '0 0 10px 0', borderTop: '1px solid #e7dfd1', paddingTop: '12px' }}>
                Simulation & Cost Parameters
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Holding Cost ($/unit/day)</label>
                  <input type="number" step="0.01" min="0" className="form-input" name="holding_cost" value={addFormData.holding_cost} onChange={handleAddChange} />
                </div>
                <div className="form-group">
                  <label className="form-label">Backorder Penalty ($/unit/day)</label>
                  <input type="number" step="0.01" min="0" className="form-input" name="backorder_cost" value={addFormData.backorder_cost} onChange={handleAddChange} />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddSubmit}>Save Item</button>
            </div>
          </div>
        </div>
      )}

      {/* Scrollable Table Viewport with Sticky Header */}
      <div style={{ flex: 1, overflowY: 'auto', border: '1.5px solid #e7dfd1', borderRadius: '10px' }}>
        <table className="modern-table">
          <thead style={{ position: 'sticky', top: 0, zIndex: 5, backgroundColor: '#f7f3ea' }}>
            <tr>
              <th>Item Name</th>
              <th>SKU</th>
              <th>Current Stock</th>
              <th>Reorder Level</th>
              <th>Safety Stock</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredInventory.map((item) => {
              let statusText = "Healthy";
              let badgeClass = "badge-healthy";
              let dotClass = "dot-healthy";
              if (item.on_hand_stock <= item.safety_stock) {
                statusText = "At Risk";
                badgeClass = "badge-at-risk";
                dotClass = "dot-at-risk";
              } else if (item.on_hand_stock <= item.reorder_point) {
                statusText = "Low Stock";
                badgeClass = "badge-low-stock";
                dotClass = "dot-low-stock";
              }

              const isHighlighted = highlightedSku === item.sku;

              return (
                <tr
                  key={item.id}
                  ref={(el) => { rowRefs.current[item.sku] = el; }}
                  onClick={() => { if (isHighlighted && setHighlightedSku) setHighlightedSku(null); }}
                  style={isHighlighted ? { backgroundColor: '#fffaf0', borderLeft: '3.5px solid #d99b26' } : undefined}
                >
                  {editingId === item.id ? (
                    <td colSpan="7" style={{ padding: '12px', backgroundColor: '#faf7ef' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                        <label className="form-group"><span className="form-label">Name</span><input type="text" className="form-input" name="name" value={editFormData.name} onChange={handleEditChange} /></label>
                        <label className="form-group"><span className="form-label">SKU</span><input type="text" className="form-input" name="sku" value={editFormData.sku} onChange={handleEditChange} /></label>
                        <label className="form-group"><span className="form-label">Category</span>
                          <select className="form-select" name="category" value={editFormData.category} onChange={handleEditChange}>
                            <option value="FOODS">FOODS</option>
                            <option value="HOBBIES">HOBBIES</option>
                            <option value="HOUSEHOLD">HOUSEHOLD</option>
                          </select>
                        </label>
                        <label className="form-group"><span className="form-label">Current Stock</span><input type="number" className="form-input" name="on_hand_stock" value={editFormData.on_hand_stock} onChange={handleEditChange} /></label>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px', marginBottom: '10px' }}>
                        <label className="form-group"><span className="form-label">Reorder Level</span><input type="number" className="form-input" name="reorder_point" value={editFormData.reorder_point} onChange={handleEditChange} /></label>
                        <label className="form-group"><span className="form-label">Safety Stock</span><input type="number" className="form-input" name="safety_stock" value={editFormData.safety_stock} onChange={handleEditChange} /></label>
                        <label className="form-group"><span className="form-label">Holding Cost ($)</span><input type="number" step="0.01" className="form-input" name="holding_cost" value={editFormData.holding_cost} onChange={handleEditChange} /></label>
                        <label className="form-group"><span className="form-label">Backorder Penalty ($)</span><input type="number" step="0.01" className="form-input" name="backorder_cost" value={editFormData.backorder_cost} onChange={handleEditChange} /></label>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button className="btn-primary" style={{ padding: '5px 12px', fontSize: '12px' }} onClick={handleSaveClick}>Save</button>
                        <button className="btn-secondary" style={{ padding: '5px 12px', fontSize: '12px' }} onClick={handleCancelClick}>Cancel</button>
                      </div>
                    </td>
                  ) : (
                    <>
                      <td style={{ fontWeight: '600' }}>{item.name}</td>
                      <td style={{ color: '#687366', fontFamily: 'monospace' }}>{item.sku.substring(0, 16)}</td>
                      <td><strong>{item.on_hand_stock}</strong> units</td>
                      <td>{item.reorder_point}</td>
                      <td>{item.safety_stock}</td>
                      <td>
                        <span className={`badge-pill ${badgeClass}`}>
                          <span className={`status-dot ${dotClass}`}></span>
                          {statusText}
                        </span>
                      </td>
                      <td>
                        <button onClick={() => handleEditClick(item)} style={{ background: 'none', border: 'none', color: '#4b7f52', fontWeight: '600', cursor: 'pointer', marginRight: '8px' }}>Edit</button>
                        <span style={{ color: '#d9cfbe' }}>|</span>
                        <button onClick={() => handleDeleteClick(item.id)} style={{ background: 'none', border: 'none', color: '#b44c3d', fontWeight: '600', cursor: 'pointer', marginLeft: '8px' }}>Delete</button>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {filteredInventory.length === 0 && (
          <p style={{ textAlign: 'center', padding: '24px', color: '#687366' }}>No inventory items matched your search query.</p>
        )}
      </div>
    </div>
  );
}

export default InventoryView;
