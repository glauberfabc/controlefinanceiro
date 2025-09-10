from fastapi import FastAPI, APIRouter, HTTPException, Depends
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime
from bson import ObjectId
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Enums
class TransactionType(str, Enum):
    INCOME = "income"
    EXPENSE = "expense"

class PaymentMethod(str, Enum):
    CASH = "cash"
    CARD = "card"
    PIX = "pix"
    BANK_SLIP = "bank_slip"
    TRANSFER = "transfer"

# Define Models
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class StatusCheckCreate(BaseModel):
    client_name: str

class Category(BaseModel):
    id: Optional[str] = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    icon: str
    color: str
    type: TransactionType  # income or expense
    is_default: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)

class CategoryCreate(BaseModel):
    name: str
    icon: str
    color: str
    type: TransactionType

class Transaction(BaseModel):
    id: Optional[str] = Field(default_factory=lambda: str(uuid.uuid4()))
    amount: float
    description: str
    category_id: str
    type: TransactionType
    payment_method: PaymentMethod
    date: datetime
    is_recurring: bool = False
    recurring_frequency: Optional[str] = None  # monthly, weekly, yearly
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class TransactionCreate(BaseModel):
    amount: float
    description: str
    category_id: str
    type: TransactionType
    payment_method: PaymentMethod
    date: datetime
    is_recurring: bool = False
    recurring_frequency: Optional[str] = None

class TransactionUpdate(BaseModel):
    amount: Optional[float] = None
    description: Optional[str] = None
    category_id: Optional[str] = None
    type: Optional[TransactionType] = None
    payment_method: Optional[PaymentMethod] = None
    date: Optional[datetime] = None
    is_recurring: Optional[bool] = None
    recurring_frequency: Optional[str] = None

# Status check endpoints
@api_router.get("/")
async def root():
    return {"message": "Personal Finance App API"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    _ = await db.status_checks.insert_one(status_obj.dict())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(1000)
    return [StatusCheck(**status_check) for status_check in status_checks]

# Category endpoints
@api_router.post("/categories", response_model=Category)
async def create_category(category: CategoryCreate):
    category_dict = category.dict()
    category_obj = Category(**category_dict)
    result = await db.categories.insert_one(category_obj.dict())
    category_obj.id = str(result.inserted_id)
    return category_obj

@api_router.get("/categories", response_model=List[Category])
async def get_categories():
    categories = await db.categories.find().to_list(1000)
    return [Category(**{**category, "id": str(category["_id"])}) for category in categories]

@api_router.get("/categories/{category_id}", response_model=Category)
async def get_category(category_id: str):
    try:
        category = await db.categories.find_one({"_id": ObjectId(category_id)})
        if not category:
            raise HTTPException(status_code=404, detail="Category not found")
        return Category(**{**category, "id": str(category["_id"])})
    except:
        raise HTTPException(status_code=400, detail="Invalid category ID")

# Transaction endpoints
@api_router.post("/transactions", response_model=Transaction)
async def create_transaction(transaction: TransactionCreate):
    # Verify category exists
    try:
        category = await db.categories.find_one({"_id": ObjectId(transaction.category_id)})
        if not category:
            raise HTTPException(status_code=400, detail="Category not found")
    except:
        raise HTTPException(status_code=400, detail="Invalid category ID")
    
    transaction_dict = transaction.dict()
    transaction_obj = Transaction(**transaction_dict)
    result = await db.transactions.insert_one(transaction_obj.dict())
    transaction_obj.id = str(result.inserted_id)
    return transaction_obj

@api_router.get("/transactions", response_model=List[Transaction])
async def get_transactions(skip: int = 0, limit: int = 100):
    transactions = await db.transactions.find().sort("date", -1).skip(skip).limit(limit).to_list(limit)
    return [Transaction(**{**transaction, "id": str(transaction["_id"])}) for transaction in transactions]

@api_router.get("/transactions/{transaction_id}", response_model=Transaction)
async def get_transaction(transaction_id: str):
    try:
        transaction = await db.transactions.find_one({"_id": ObjectId(transaction_id)})
        if not transaction:
            raise HTTPException(status_code=404, detail="Transaction not found")
        return Transaction(**{**transaction, "id": str(transaction["_id"])})
    except:
        raise HTTPException(status_code=400, detail="Invalid transaction ID")

@api_router.put("/transactions/{transaction_id}", response_model=Transaction)
async def update_transaction(transaction_id: str, transaction_update: TransactionUpdate):
    try:
        # Check if transaction exists
        existing = await db.transactions.find_one({"_id": ObjectId(transaction_id)})
        if not existing:
            raise HTTPException(status_code=404, detail="Transaction not found")
        
        # Update only provided fields
        update_data = {k: v for k, v in transaction_update.dict().items() if v is not None}
        update_data["updated_at"] = datetime.utcnow()
        
        # Verify category if provided
        if "category_id" in update_data:
            category = await db.categories.find_one({"_id": ObjectId(update_data["category_id"])})
            if not category:
                raise HTTPException(status_code=400, detail="Category not found")
        
        result = await db.transactions.update_one(
            {"_id": ObjectId(transaction_id)}, 
            {"$set": update_data}
        )
        
        if result.modified_count == 0:
            raise HTTPException(status_code=400, detail="No changes made")
        
        updated_transaction = await db.transactions.find_one({"_id": ObjectId(transaction_id)})
        return Transaction(**{**updated_transaction, "id": str(updated_transaction["_id"])})
    except HTTPException:
        raise
    except:
        raise HTTPException(status_code=400, detail="Invalid transaction ID")

@api_router.delete("/transactions/{transaction_id}")
async def delete_transaction(transaction_id: str):
    try:
        result = await db.transactions.delete_one({"_id": ObjectId(transaction_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Transaction not found")
        return {"message": "Transaction deleted successfully"}
    except HTTPException:
        raise
    except:
        raise HTTPException(status_code=400, detail="Invalid transaction ID")

# Financial summary endpoints
@api_router.get("/summary")
async def get_financial_summary():
    # Get total income and expenses
    income_pipeline = [
        {"$match": {"type": "income"}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]
    expense_pipeline = [
        {"$match": {"type": "expense"}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]
    
    income_result = await db.transactions.aggregate(income_pipeline).to_list(1)
    expense_result = await db.transactions.aggregate(expense_pipeline).to_list(1)
    
    total_income = income_result[0]["total"] if income_result else 0
    total_expenses = expense_result[0]["total"] if expense_result else 0
    balance = total_income - total_expenses
    
    return {
        "total_income": total_income,
        "total_expenses": total_expenses,
        "balance": balance,
        "currency": "BRL"
    }

# Initialize default categories
@api_router.post("/init-categories")
async def initialize_default_categories():
    default_categories = [
        # Expense categories
        {"name": "Alimentação", "icon": "restaurant", "color": "#FF6B6B", "type": "expense", "is_default": True},
        {"name": "Transporte", "icon": "car", "color": "#4ECDC4", "type": "expense", "is_default": True},
        {"name": "Moradia", "icon": "home", "color": "#45B7D1", "type": "expense", "is_default": True},
        {"name": "Saúde", "icon": "medical", "color": "#96CEB4", "type": "expense", "is_default": True},
        {"name": "Educação", "icon": "school", "color": "#FFEAA7", "type": "expense", "is_default": True},
        {"name": "Lazer", "icon": "happy", "color": "#DDA0DD", "type": "expense", "is_default": True},
        {"name": "Compras", "icon": "bag", "color": "#98D8C8", "type": "expense", "is_default": True},
        {"name": "Contas Fixas", "icon": "receipt", "color": "#F7DC6F", "type": "expense", "is_default": True},
        
        # Income categories
        {"name": "Salário", "icon": "cash", "color": "#82E0AA", "type": "income", "is_default": True},
        {"name": "Freelance", "icon": "briefcase", "color": "#85C1E9", "type": "income", "is_default": True},
        {"name": "Investimentos", "icon": "trending-up", "color": "#F8C471", "type": "income", "is_default": True},
        {"name": "Outros", "icon": "add-circle", "color": "#D2B4DE", "type": "income", "is_default": True},
    ]
    
    # Check if categories already exist
    existing = await db.categories.count_documents({})
    if existing > 0:
        return {"message": "Categories already initialized"}
    
    # Insert default categories
    for cat_data in default_categories:
        category = Category(**cat_data)
        await db.categories.insert_one(category.dict())
    
    return {"message": f"Initialized {len(default_categories)} default categories"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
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