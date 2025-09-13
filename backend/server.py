from fastapi import FastAPI, APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: str):
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except:
                # Remove disconnected connections
                if connection in self.active_connections:
                    self.active_connections.remove(connection)

manager = ConnectionManager()

# Data Models
class Product(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    barcode: Optional[str] = None
    cost_price: float
    selling_price: float
    quantity: int
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ProductCreate(BaseModel):
    name: str
    barcode: Optional[str] = None
    cost_price: float
    selling_price: float
    quantity: int

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    barcode: Optional[str] = None
    cost_price: Optional[float] = None
    selling_price: Optional[float] = None
    quantity: Optional[int] = None

class Sale(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    product_id: str
    product_name: str
    quantity_sold: int
    selling_price: float
    total_amount: float
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SaleCreate(BaseModel):
    product_id: str
    quantity_sold: int

class Record(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: str  # "sale" or "product_add" or "product_update"
    description: str
    amount: Optional[float] = None
    quantity: Optional[int] = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Helper function to broadcast updates
async def broadcast_update(update_type: str, data: dict):
    # Convert datetime objects to ISO format strings for JSON serialization
    def convert_datetime(obj):
        if isinstance(obj, dict):
            return {k: convert_datetime(v) for k, v in obj.items()}
        elif isinstance(obj, list):
            return [convert_datetime(item) for item in obj]
        elif isinstance(obj, datetime):
            return obj.isoformat()
        else:
            return obj
    
    serializable_data = convert_datetime(data)
    message = json.dumps({
        "type": update_type,
        "data": serializable_data,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    await manager.broadcast(message)

# WebSocket endpoint
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            # Echo back for connection testing
            await websocket.send_text(f"Message received: {data}")
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# Products endpoints
@api_router.post("/products", response_model=Product)
async def create_product(product: ProductCreate):
    product_dict = product.dict()
    product_obj = Product(**product_dict)
    
    # Insert into database
    await db.products.insert_one(product_obj.dict())
    
    # Create record
    record = Record(
        type="product_add",
        description=f"Added product: {product_obj.name}",
        quantity=product_obj.quantity
    )
    await db.records.insert_one(record.dict())
    
    # Broadcast update
    await broadcast_update("product_created", product_obj.dict())
    
    return product_obj

@api_router.get("/products", response_model=List[Product])
async def get_products():
    products = await db.products.find().to_list(1000)
    return [Product(**product) for product in products]

@api_router.get("/products/{product_id}", response_model=Product)
async def get_product(product_id: str):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return Product(**product)

@api_router.get("/products/barcode/{barcode}", response_model=Product)
async def get_product_by_barcode(barcode: str):
    product = await db.products.find_one({"barcode": barcode})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return Product(**product)

@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, product_update: ProductUpdate):
    existing_product = await db.products.find_one({"id": product_id})
    if not existing_product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    update_data = {k: v for k, v in product_update.dict().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    await db.products.update_one({"id": product_id}, {"$set": update_data})
    
    updated_product = await db.products.find_one({"id": product_id})
    product_obj = Product(**updated_product)
    
    # Create record
    record = Record(
        type="product_update",
        description=f"Updated product: {product_obj.name}"
    )
    await db.records.insert_one(record.dict())
    
    # Broadcast update
    await broadcast_update("product_updated", product_obj.dict())
    
    return product_obj

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    await db.products.delete_one({"id": product_id})
    
    # Create record
    record = Record(
        type="product_delete",
        description=f"Deleted product: {product['name']}"
    )
    await db.records.insert_one(record.dict())
    
    # Broadcast update
    await broadcast_update("product_deleted", {"id": product_id})
    
    return {"message": "Product deleted successfully"}

# Sales endpoints
@api_router.post("/sales", response_model=Sale)
async def create_sale(sale: SaleCreate):
    # Get product details
    product = await db.products.find_one({"id": sale.product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    if product["quantity"] < sale.quantity_sold:
        raise HTTPException(status_code=400, detail="Insufficient stock")
    
    # Calculate total amount
    total_amount = product["selling_price"] * sale.quantity_sold
    
    # Create sale object
    sale_obj = Sale(
        product_id=sale.product_id,
        product_name=product["name"],
        quantity_sold=sale.quantity_sold,
        selling_price=product["selling_price"],
        total_amount=total_amount
    )
    
    # Insert sale
    await db.sales.insert_one(sale_obj.dict())
    
    # Update product quantity
    new_quantity = product["quantity"] - sale.quantity_sold
    await db.products.update_one(
        {"id": sale.product_id}, 
        {"$set": {"quantity": new_quantity, "updated_at": datetime.now(timezone.utc)}}
    )
    
    # Create record
    record = Record(
        type="sale",
        description=f"Sold {sale.quantity_sold} x {product['name']}",
        amount=total_amount,
        quantity=sale.quantity_sold
    )
    await db.records.insert_one(record.dict())
    
    # Broadcast update
    await broadcast_update("sale_created", sale_obj.dict())
    
    return sale_obj

@api_router.get("/sales", response_model=List[Sale])
async def get_sales():
    sales = await db.sales.find().sort("timestamp", -1).to_list(1000)
    return [Sale(**sale) for sale in sales]

@api_router.get("/sales/today")
async def get_today_sales():
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    tomorrow = today.replace(hour=23, minute=59, second=59, microsecond=999999)
    
    sales = await db.sales.find({
        "timestamp": {"$gte": today, "$lte": tomorrow}
    }).to_list(1000)
    
    total_amount = sum(sale["total_amount"] for sale in sales)
    total_quantity = sum(sale["quantity_sold"] for sale in sales)
    
    return {
        "total_sales": len(sales),
        "total_amount": total_amount,
        "total_quantity": total_quantity,
        "sales": [Sale(**sale) for sale in sales]
    }

# Records endpoints
@api_router.get("/records", response_model=List[Record])
async def get_records():
    records = await db.records.find().sort("timestamp", -1).to_list(1000)
    return [Record(**record) for record in records]

@api_router.delete("/records/{record_id}")
async def delete_record(record_id: str):
    result = await db.records.delete_one({"id": record_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Record not found")
    
    # Broadcast update
    await broadcast_update("record_deleted", {"id": record_id})
    
    return {"message": "Record deleted successfully"}

# Profit calculations
@api_router.get("/profit")
async def get_profit():
    sales = await db.sales.find().to_list(1000)
    
    total_profit = 0
    total_revenue = 0
    total_cost = 0
    
    for sale in sales:
        # Get product to calculate cost
        product = await db.products.find_one({"id": sale["product_id"]})
        if product:
            cost = product["cost_price"] * sale["quantity_sold"]
            revenue = sale["total_amount"]
            profit = revenue - cost
            
            total_profit += profit
            total_revenue += revenue
            total_cost += cost
    
    return {
        "total_profit": total_profit,
        "total_revenue": total_revenue,
        "total_cost": total_cost,
        "profit_margin": (total_profit / total_revenue * 100) if total_revenue > 0 else 0
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()