from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import os
import pickle
import sqlite3
from datetime import datetime
import numpy as np
import pandas as pd

from src.data_loader import load_m5_product_demand
from src.supplier import Supplier
from src.costs import CostConfig
from src.recommendation_engine import RecommendationEngine
from src.recovery_frontier import RiskServiceRecoveryFrontier
from database import get_db_connection, init_db

# Initialize database on startup
init_db()

app = FastAPI(title="DualSourceIQ API")

# Allow CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class SimulationRequest(BaseModel):
    sku: str
    demand_modifier_pct: int = 0
    regular_lead_time_mean: int = 7
    regular_lead_time_std: float = 2.0
    regular_unit_cost: float = 8.0
    emergency_lead_time_mean: int = 2
    emergency_lead_time_std: float = 0.0
    emergency_unit_cost: float = 18.0
    risk_aversion: float = 0.5
    min_service_level: float = 0.95

class RecoveryFrontierRequest(BaseModel):
    sku: str
    regular_unit_cost: float = 8.0
    emergency_unit_cost: float = 18.0
    regular_lead_time_mean: float = 7.0
    regular_lead_time_std: float = 2.0
    emergency_lead_time_mean: float = 2.0
    emergency_lead_time_std: float = 0.0
    min_service_level: float = 0.95
    baseline_emergency_ratio: float = 0.10
    max_cvar: Optional[float] = None
    num_simulations: int = 100

class InventoryItem(BaseModel):
    sku: str
    name: str
    category: str
    on_hand_stock: int
    reorder_point: int
    safety_stock: int
    order_quantity: int
    holding_cost: float
    backorder_cost: float

@app.get("/")
def read_root():
    return {"status": "API is running"}

@app.get("/api/inventory")
def get_inventory():
    conn = get_db_connection()
    items = conn.execute("SELECT * FROM inventory").fetchall()
    conn.close()
    return [dict(item) for item in items]

@app.post("/api/inventory")
def create_inventory(item: InventoryItem):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO inventory (sku, name, category, on_hand_stock, reorder_point, safety_stock, order_quantity, holding_cost, backorder_cost)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (item.sku, item.name, item.category, item.on_hand_stock, item.reorder_point, item.safety_stock, item.order_quantity, item.holding_cost, item.backorder_cost))
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="SKU already exists")
    conn.close()
    return {"status": "success", "message": "Item created"}

@app.put("/api/inventory/{item_id}")
def update_inventory(item_id: int, item: InventoryItem):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE inventory 
        SET sku=?, name=?, category=?, on_hand_stock=?, reorder_point=?, safety_stock=?, order_quantity=?, holding_cost=?, backorder_cost=?
        WHERE id=?
    """, (item.sku, item.name, item.category, item.on_hand_stock, item.reorder_point, item.safety_stock, item.order_quantity, item.holding_cost, item.backorder_cost, item_id))
    conn.commit()
    
    if cursor.rowcount == 0:
        conn.close()
        raise HTTPException(status_code=404, detail="Item not found")
        
    conn.close()
    return {"status": "success", "message": "Inventory updated"}

@app.delete("/api/inventory/{item_id}")
def delete_inventory(item_id: int):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM inventory WHERE id=?", (item_id,))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Item deleted"}

@app.post("/api/simulate")
def run_simulation(request: SimulationRequest):
    try:
        base_dir = os.path.dirname(os.path.abspath(__file__))
        
        # 1. Fetch parameters from SQLite database based on SKU
        conn = get_db_connection()
        item_row = conn.execute("SELECT holding_cost, backorder_cost, reorder_point, order_quantity FROM inventory WHERE sku=?", (request.sku,)).fetchone()
        conn.close()
        
        if not item_row:
            raise HTTPException(status_code=404, detail=f"Product with SKU {request.sku} not found in database.")
            
        holding_cost = item_row['holding_cost']
        backorder_cost = item_row['backorder_cost']
        reorder_point = item_row['reorder_point']
        order_quantity = item_row['order_quantity']
        
        # Load demand
        data_path = os.path.join(base_dir, 'data', 'raw', 'sales_train_evaluation.csv')
        base_demand, product_info = load_m5_product_demand(data_path, sku=request.sku, number_of_days=365)
        
        # Apply Demand Modifier
        if request.demand_modifier_pct != 0:
            base_demand = base_demand * (1 + (request.demand_modifier_pct / 100.0))
            
        # Load error variance
        model_file = os.path.join(base_dir, 'experiments', 'xgboost_forecast.pkl')
        try:
            with open(model_file, 'rb') as f:
                model_data = pickle.load(f)
                error_var = model_data['error_variance']
        except FileNotFoundError:
            error_var = 10.0
            
        # Configure Suppliers
        suppliers = {
            "regular": Supplier(
                name="Regular", 
                unit_cost=request.regular_unit_cost, 
                base_lead_time=request.regular_lead_time_mean, 
                lead_time_std=request.regular_lead_time_std
            ),
            "emergency": Supplier(
                name="Emergency", 
                unit_cost=request.emergency_unit_cost, 
                base_lead_time=request.emergency_lead_time_mean, 
                lead_time_std=request.emergency_lead_time_std
            )
        }
        
        costs = CostConfig(
            holding_cost_per_unit_per_day=holding_cost, 
            backorder_cost_per_unit_per_day=backorder_cost
        )
        
        # Run Engine
        engine = RecommendationEngine(
            base_demand=base_demand,
            error_variance=error_var,
            suppliers=suppliers,
            cost_config=costs,
            reorder_point=reorder_point,
            order_quantity=order_quantity,
            num_simulations=500,
            risk_aversion=request.risk_aversion,
            min_service_level=request.min_service_level
        )
        
        plans = engine.generate_candidate_plans()
        evaluated_plans = []
        for ratio in plans:
            metrics = engine.evaluate_plan(ratio)
            evaluated_plans.append(metrics)
            
        feasible_plans = [p for p in evaluated_plans if p['is_feasible']]
        
        if feasible_plans:
            ranked_plans = sorted(feasible_plans, key=lambda x: x['risk_adjusted_score'])
            best_plan = ranked_plans[0]
            is_target_met = True
        else:
            # Under extreme disruption (e.g. prolonged lead times + demand surge), no plan reaches min service target.
            # Select the best mitigation plan that maximizes customer service level.
            best_plan = max(evaluated_plans, key=lambda x: (x['expected_fill_rate'], -x['expected_cost']))
            is_target_met = False
            
        return {
            "product_info": product_info,
            "best_plan": best_plan,
            "all_plans": evaluated_plans,
            "is_target_met": is_target_met,
            "target_service_level_pct": round(request.min_service_level * 100, 1)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/recovery-frontier")
def get_recovery_frontier(request: RecoveryFrontierRequest):
    try:
        base_dir = os.path.dirname(os.path.abspath(__file__))
        
        # 1. Fetch parameters from database
        conn = get_db_connection()
        item_row = conn.execute(
            "SELECT holding_cost, backorder_cost, reorder_point, order_quantity, name, category FROM inventory WHERE sku=?",
            (request.sku,)
        ).fetchone()
        conn.close()
        
        if not item_row:
            raise HTTPException(status_code=404, detail=f"Product with SKU {request.sku} not found in database.")
            
        holding_cost = item_row['holding_cost']
        backorder_cost = item_row['backorder_cost']
        reorder_point = item_row['reorder_point']
        order_quantity = item_row['order_quantity']
        product_name = item_row['name']
        
        # 2. Load demand for SKU
        data_path = os.path.join(base_dir, 'data', 'raw', 'sales_train_evaluation.csv')
        base_demand, product_info = load_m5_product_demand(data_path, sku=request.sku, number_of_days=365)
        
        # 3. Load error variance from trained XGBoost model
        model_file = os.path.join(base_dir, 'experiments', 'xgboost_forecast.pkl')
        try:
            with open(model_file, 'rb') as f:
                model_data = pickle.load(f)
                error_var = model_data['error_variance']
        except FileNotFoundError:
            error_var = 10.0
            
        # 4. Instantiate and execute the Risk-Service Recovery Frontier algorithm (Contribution D)
        frontier_engine = RiskServiceRecoveryFrontier(
            base_demand=base_demand,
            error_variance=error_var,
            regular_unit_cost=request.regular_unit_cost,
            emergency_unit_cost=request.emergency_unit_cost,
            base_lead_time_mean=request.regular_lead_time_mean,
            base_lead_time_std=request.regular_lead_time_std,
            emergency_lead_time_mean=request.emergency_lead_time_mean,
            emergency_lead_time_std=request.emergency_lead_time_std,
            holding_cost=holding_cost,
            backorder_cost=backorder_cost,
            reorder_point=reorder_point,
            order_quantity=order_quantity,
            num_simulations=request.num_simulations,
            min_service_level=request.min_service_level,
            baseline_emergency_ratio=request.baseline_emergency_ratio,
            max_cvar=request.max_cvar
        )
        
        results = frontier_engine.execute_recovery_frontier_analysis()
        results["product_info"] = {
            "sku": request.sku,
            "name": product_name,
            "category": item_row['category']
        }
        return results
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================================================
# Inventory Risk Alert & Monitoring Dashboard Endpoints (Additive)
# ==========================================================================

_M5_VELOCITY_CACHE = {}


def _get_m5_velocity_map(skus: list[str]) -> dict[str, float]:
    """Loads 30-day average daily demand from M5 CSV once and caches per SKU."""
    missing = [s for s in skus if s not in _M5_VELOCITY_CACHE]
    if not missing:
        return {s: _M5_VELOCITY_CACHE.get(s, 0.0) for s in skus}

    base_dir = os.path.dirname(os.path.abspath(__file__))
    data_path = os.path.join(base_dir, "data", "raw", "sales_train_evaluation.csv")
    if os.path.exists(data_path):
        try:
            header_cols = list(pd.read_csv(data_path, nrows=0).columns)
            day_cols = sorted(
                [c for c in header_cols if c.startswith("d_")],
                key=lambda x: int(x.split("_")[1]),
            )[-30:]
            df = pd.read_csv(data_path, usecols=["id"] + day_cols)
            matched = df[df["id"].isin(missing)]
            for _, row in matched.iterrows():
                _M5_VELOCITY_CACHE[row["id"]] = round(float(row[day_cols].mean()), 2)
        except Exception:
            pass

    for s in missing:
        if s not in _M5_VELOCITY_CACHE:
            _M5_VELOCITY_CACHE[s] = 0.0

    return {s: _M5_VELOCITY_CACHE.get(s, 0.0) for s in skus}


def _parse_store_location(sku: str) -> str:
    parts = (sku or "").split("_")
    if len(parts) >= 5:
        return f"Store {parts[3]}_{parts[4]}"
    return "Main Warehouse"


class RiskCommentRequest(BaseModel):
    comment: str


class PurchaseRequestCreate(BaseModel):
    sku: str
    item_name: str
    quantity: int
    supplier_choice: str
    estimated_cost: float
    comment: Optional[str] = ""


@app.get("/api/risk-dashboard")
def get_risk_dashboard():
    conn = get_db_connection()
    items = [dict(row) for row in conn.execute("SELECT * FROM inventory").fetchall()]
    notes_rows = conn.execute("SELECT * FROM risk_alert_notes").fetchall()
    notes_map = {r["sku"]: dict(r) for r in notes_rows}
    pr_rows = [
        dict(row)
        for row in conn.execute(
            "SELECT * FROM purchase_requests ORDER BY id DESC LIMIT 50"
        ).fetchall()
    ]

    velocity_map = _get_m5_velocity_map([i["sku"] for i in items])
    now_iso = datetime.now().strftime("%Y-%m-%d %H:%M")

    severity_rank = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
    enriched_items = []
    regular_unit_price = 8.0
    express_unit_price = 18.0

    for item in items:
        sku = item["sku"]
        on_hand = int(item.get("on_hand_stock") or 0)
        reorder_pt = int(item.get("reorder_point") or 0)
        safety_stk = int(item.get("safety_stock") or 0)
        order_qty = int(item.get("order_quantity") or 100)

        avg_daily = velocity_map.get(sku, 0.0)
        days_of_cover = round(on_hand / avg_daily, 1) if avg_daily > 0 else None

        if avg_daily >= 3.0:
            velocity_label = "Fast-Moving"
        elif avg_daily >= 0.3:
            velocity_label = "Steady"
        else:
            velocity_label = "Non-Moving"

        # Classify risk type & 4-tier severity (Critical, High, Medium, Low)
        if on_hand <= safety_stk:
            severity = "Critical"
            risk_type = "Stockout Risk"
            suggested_qty = max(order_qty, (reorder_pt - on_hand) + safety_stk)
            recommended_action = (
                f"Expedite {suggested_qty} units immediately (80% Regular + 20% Express Backup, 2d lead time) to avoid stockout."
            )
        elif on_hand <= reorder_pt:
            severity = "High"
            risk_type = "Low Stock"
            suggested_qty = max(order_qty, reorder_pt - on_hand + safety_stk)
            recommended_action = (
                f"Create Purchase Request for {suggested_qty} units via Dual-Source split (Regular 7d + Express 2d buffer)."
            )
        elif days_of_cover is not None and days_of_cover < 7.0 and avg_daily >= 3.0:
            severity = "High"
            risk_type = "Delivery Delay Risk"
            suggested_qty = order_qty
            recommended_action = (
                f"Fast-moving SKU has only {days_of_cover} days of cover (< 7d regular lead time). Prepare Express Backup order."
            )
        elif on_hand >= max(reorder_pt * 2.2, 450) and avg_daily < 1.0:
            severity = "Medium"
            risk_type = "Overstock / Non-Moving"
            suggested_qty = 0
            recommended_action = (
                "Pause regular reorders and review slow-moving inventory to reduce daily holding cost."
            )
        else:
            severity = "Low"
            risk_type = "Healthy"
            suggested_qty = 0
            recommended_action = "Stock levels are healthy. No immediate purchase needed."

        # Track when active risk started in SQLite
        note_entry = notes_map.get(sku)
        if severity != "Low":
            if not note_entry:
                conn.execute(
                    "INSERT INTO risk_alert_notes (sku, started_at, comment, updated_at) VALUES (?, ?, ?, ?)",
                    (sku, now_iso, "", now_iso),
                )
                started_at = now_iso
                comment = ""
            else:
                started_at = note_entry["started_at"]
                comment = note_entry.get("comment") or ""
        else:
            started_at = None
            comment = note_entry.get("comment") if note_entry else ""

        est_regular_cost = round(suggested_qty * regular_unit_price, 2)
        est_dual_cost = round((suggested_qty * 0.8 * regular_unit_price) + (suggested_qty * 0.2 * express_unit_price), 2)
        est_express_cost = round(suggested_qty * express_unit_price, 2)

        enriched_items.append({
            **item,
            "location": _parse_store_location(sku),
            "unit_price": regular_unit_price,
            "express_unit_price": express_unit_price,
            "avg_daily_demand": avg_daily,
            "days_of_cover": days_of_cover,
            "velocity_label": velocity_label,
            "severity": severity,
            "risk_type": risk_type,
            "suggested_reorder_qty": suggested_qty,
            "estimated_regular_cost": est_regular_cost,
            "estimated_dual_cost": est_dual_cost,
            "estimated_express_cost": est_express_cost,
            "recommended_action": recommended_action,
            "started_at": started_at,
            "comment": comment,
        })

    conn.commit()
    conn.close()

    enriched_items.sort(key=lambda x: (severity_rank[x["severity"]], x["on_hand_stock"]))

    critical_count = sum(1 for x in enriched_items if x["severity"] == "Critical")
    high_count = sum(1 for x in enriched_items if x["severity"] == "High")
    medium_count = sum(1 for x in enriched_items if x["severity"] == "Medium")
    low_count = sum(1 for x in enriched_items if x["severity"] == "Low")
    non_moving_count = sum(1 for x in enriched_items if x["velocity_label"] == "Non-Moving")
    fast_moving_count = sum(1 for x in enriched_items if x["velocity_label"] == "Fast-Moving")
    upcoming_critical_spend = round(
        sum(x["estimated_dual_cost"] for x in enriched_items if x["severity"] in ("Critical", "High")),
        2,
    )
    pending_pr_count = sum(1 for pr in pr_rows if pr["status"] == "Pending")

    return {
        "summary": {
            "total_skus": len(enriched_items),
            "critical_count": critical_count,
            "high_count": high_count,
            "medium_count": medium_count,
            "low_count": low_count,
            "non_moving_count": non_moving_count,
            "fast_moving_count": fast_moving_count,
            "upcoming_critical_spend": upcoming_critical_spend,
            "pending_pr_count": pending_pr_count,
        },
        "items": enriched_items,
        "purchase_requests": pr_rows,
    }


@app.post("/api/risk-alerts/{sku}/comment")
def save_risk_comment(sku: str, req: RiskCommentRequest):
    conn = get_db_connection()
    now_iso = datetime.now().strftime("%Y-%m-%d %H:%M")
    existing = conn.execute("SELECT sku FROM risk_alert_notes WHERE sku=?", (sku,)).fetchone()
    if existing:
        conn.execute(
            "UPDATE risk_alert_notes SET comment=?, updated_at=? WHERE sku=?",
            (req.comment, now_iso, sku),
        )
    else:
        conn.execute(
            "INSERT INTO risk_alert_notes (sku, started_at, comment, updated_at) VALUES (?, ?, ?, ?)",
            (sku, now_iso, req.comment, now_iso),
        )
    conn.commit()
    conn.close()
    return {"status": "success", "comment": req.comment, "updated_at": now_iso}


@app.post("/api/purchase-requests")
def create_purchase_request(req: PurchaseRequestCreate):
    conn = get_db_connection()
    now_iso = datetime.now().strftime("%Y-%m-%d %H:%M")
    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO purchase_requests (sku, item_name, quantity, supplier_choice, estimated_cost, status, comment, created_at)
        VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?)
        """,
        (req.sku, req.item_name, req.quantity, req.supplier_choice, req.estimated_cost, req.comment or "", now_iso),
    )
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return {"status": "success", "id": new_id, "created_at": now_iso}


@app.patch("/api/purchase-requests/{pr_id}/approve")
def approve_purchase_request(pr_id: int):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE purchase_requests SET status='Approved' WHERE id=?", (pr_id,))
    conn.commit()
    if cursor.rowcount == 0:
        conn.close()
        raise HTTPException(status_code=404, detail="Purchase request not found")
    conn.close()
    return {"status": "success", "message": "Purchase request approved"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("api:app", host="0.0.0.0", port=8000, reload=True)
