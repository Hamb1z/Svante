from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, field_validator
from typing import List, Optional, Annotated
import uuid
from datetime import datetime, timezone, date, timedelta
import jwt
import bcrypt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# DB
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# Auth
JWT_SECRET = os.environ.get("JWT_SECRET", "dev-secret-change-me-please-32chars-min")
JWT_ALG = "HS256"
JWT_EXPIRE_MIN = 60 * 24 * 7  # 7 days

app = FastAPI()
api = APIRouter(prefix="/api")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# ---------- Models ----------
class SignUpIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    name: str = Field(min_length=1, max_length=80)
    date_of_birth: date

    @field_validator("date_of_birth")
    @classmethod
    def adult_only(cls, dob: date) -> date:
        today = date.today()
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        if age < 18:
            raise ValueError("You must be 18 or older to use this app.")
        return dob


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: EmailStr
    name: str
    bio: Optional[str] = ""
    avatar_url: Optional[str] = ""
    wallet_balance: float = 0.0
    rating_avg: float = 0.0
    rating_count: int = 0
    created_at: datetime


class JobCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(min_length=2, max_length=2000)
    pay: float = Field(gt=0)
    category: str = Field(default="general", max_length=40)
    location_name: str = Field(max_length=200)
    lat: float
    lng: float


class JobOut(BaseModel):
    id: str
    title: str
    description: str
    pay: float
    category: str
    location_name: str
    lat: float
    lng: float
    status: str  # open | accepted | completed | cancelled
    poster_id: str
    poster_name: str
    worker_id: Optional[str] = None
    worker_name: Optional[str] = None
    created_at: datetime


class MessageCreate(BaseModel):
    to_user_id: str
    text: str = Field(min_length=1, max_length=1000)
    job_id: Optional[str] = None


class MessageOut(BaseModel):
    id: str
    from_user_id: str
    to_user_id: str
    text: str
    job_id: Optional[str] = None
    created_at: datetime


class FriendReqIn(BaseModel):
    to_user_id: str


class RatingIn(BaseModel):
    job_id: str
    rating: int = Field(ge=1, le=5)
    review: Optional[str] = Field(default="", max_length=500)


# ---------- Auth helpers ----------
def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_pw(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def make_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=JWT_EXPIRE_MIN)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def current_user(token: Annotated[Optional[str], Depends(oauth2_scheme)]):
    if not token:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        uid = payload.get("sub")
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid token")
    user = await db.users.find_one({"id": uid}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(401, "User not found")
    return user


def user_to_out(u: dict) -> dict:
    return {
        "id": u["id"],
        "email": u["email"],
        "name": u["name"],
        "bio": u.get("bio", ""),
        "avatar_url": u.get("avatar_url", ""),
        "wallet_balance": u.get("wallet_balance", 0.0),
        "rating_avg": u.get("rating_avg", 0.0),
        "rating_count": u.get("rating_count", 0),
        "created_at": u["created_at"],
    }


# ---------- Routes ----------
@api.get("/")
async def root():
    return {"message": "GigLink API"}


@api.post("/auth/signup", response_model=UserOut)
async def signup(body: SignUpIn):
    existing = await db.users.find_one({"email": body.email.lower()})
    if existing:
        raise HTTPException(400, "Email already registered")
    uid = str(uuid.uuid4())
    doc = {
        "id": uid,
        "email": body.email.lower(),
        "name": body.name.strip(),
        "password": hash_pw(body.password),
        "date_of_birth": body.date_of_birth.isoformat(),
        "bio": "",
        "avatar_url": "",
        "wallet_balance": 100.0,  # starter simulated balance
        "rating_avg": 0.0,
        "rating_count": 0,
        "friends": [],
        "friend_requests_in": [],
        "friend_requests_out": [],
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(doc)
    return user_to_out(doc)


@api.post("/auth/login")
async def login(body: LoginIn):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_pw(body.password, user["password"]):
        raise HTTPException(401, "Incorrect email or password")
    token = make_token(user["id"])
    return {"access_token": token, "token_type": "bearer", "user": user_to_out(user)}


@api.get("/auth/me", response_model=UserOut)
async def me(user=Depends(current_user)):
    return user_to_out(user)


@api.patch("/users/me", response_model=UserOut)
async def update_me(updates: dict, user=Depends(current_user)):
    allowed = {k: v for k, v in updates.items() if k in {"name", "bio", "avatar_url"}}
    if allowed:
        await db.users.update_one({"id": user["id"]}, {"$set": allowed})
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password": 0})
    return user_to_out(updated)


@api.get("/users/search")
async def search_users(q: str = "", user=Depends(current_user)):
    cursor = db.users.find(
        {"$or": [{"name": {"$regex": q, "$options": "i"}}, {"email": {"$regex": q, "$options": "i"}}], "id": {"$ne": user["id"]}},
        {"_id": 0, "password": 0},
    ).limit(20)
    res = [user_to_out(u) async for u in cursor]
    return res


@api.get("/users/{uid}", response_model=UserOut)
async def get_user(uid: str, user=Depends(current_user)):
    u = await db.users.find_one({"id": uid}, {"_id": 0, "password": 0})
    if not u:
        raise HTTPException(404, "User not found")
    return user_to_out(u)


# ---- Jobs ----
def job_to_out(j: dict) -> dict:
    return {k: j[k] for k in [
        "id", "title", "description", "pay", "category", "location_name",
        "lat", "lng", "status", "poster_id", "poster_name", "created_at"
    ]} | {"worker_id": j.get("worker_id"), "worker_name": j.get("worker_name")}


@api.post("/jobs", response_model=JobOut)
async def create_job(body: JobCreate, user=Depends(current_user)):
    jid = str(uuid.uuid4())
    doc = {
        "id": jid,
        "title": body.title,
        "description": body.description,
        "pay": body.pay,
        "category": body.category,
        "location_name": body.location_name,
        "lat": body.lat,
        "lng": body.lng,
        "status": "open",
        "poster_id": user["id"],
        "poster_name": user["name"],
        "worker_id": None,
        "worker_name": None,
        "created_at": datetime.now(timezone.utc),
    }
    await db.jobs.insert_one(doc)
    return job_to_out(doc)


@api.get("/jobs", response_model=List[JobOut])
async def list_jobs(status_f: Optional[str] = None, category: Optional[str] = None, user=Depends(current_user)):
    q: dict = {}
    if status_f:
        q["status"] = status_f
    else:
        q["status"] = "open"
    if category and category != "all":
        q["category"] = category
    cursor = db.jobs.find(q, {"_id": 0}).sort("created_at", -1).limit(100)
    return [job_to_out(j) async for j in cursor]


@api.get("/jobs/mine", response_model=List[JobOut])
async def my_jobs(user=Depends(current_user)):
    cursor = db.jobs.find(
        {"$or": [{"poster_id": user["id"]}, {"worker_id": user["id"]}]},
        {"_id": 0},
    ).sort("created_at", -1)
    return [job_to_out(j) async for j in cursor]


@api.get("/jobs/{jid}", response_model=JobOut)
async def get_job(jid: str, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": jid}, {"_id": 0})
    if not j:
        raise HTTPException(404, "Job not found")
    return job_to_out(j)


@api.post("/jobs/{jid}/accept", response_model=JobOut)
async def accept_job(jid: str, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": jid}, {"_id": 0})
    if not j:
        raise HTTPException(404, "Job not found")
    if j["status"] != "open":
        raise HTTPException(400, "Job not available")
    if j["poster_id"] == user["id"]:
        raise HTTPException(400, "Cannot accept your own job")
    await db.jobs.update_one(
        {"id": jid},
        {"$set": {"status": "accepted", "worker_id": user["id"], "worker_name": user["name"]}},
    )
    updated = await db.jobs.find_one({"id": jid}, {"_id": 0})
    return job_to_out(updated)


@api.post("/jobs/{jid}/complete", response_model=JobOut)
async def complete_job(jid: str, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": jid}, {"_id": 0})
    if not j:
        raise HTTPException(404, "Job not found")
    if j["poster_id"] != user["id"]:
        raise HTTPException(403, "Only the poster can mark job complete")
    if j["status"] != "accepted":
        raise HTTPException(400, "Job not in accepted state")
    # Transfer simulated funds
    pay = j["pay"]
    poster = await db.users.find_one({"id": j["poster_id"]})
    if (poster.get("wallet_balance", 0.0) or 0.0) < pay:
        raise HTTPException(400, "Insufficient wallet balance to pay worker")
    await db.users.update_one({"id": j["poster_id"]}, {"$inc": {"wallet_balance": -pay}})
    await db.users.update_one({"id": j["worker_id"]}, {"$inc": {"wallet_balance": pay}})
    await db.jobs.update_one({"id": jid}, {"$set": {"status": "completed", "completed_at": datetime.now(timezone.utc)}})
    # Record txns
    await db.transactions.insert_many([
        {"id": str(uuid.uuid4()), "user_id": j["poster_id"], "amount": -pay, "type": "payment", "job_id": jid, "created_at": datetime.now(timezone.utc)},
        {"id": str(uuid.uuid4()), "user_id": j["worker_id"], "amount": pay, "type": "earning", "job_id": jid, "created_at": datetime.now(timezone.utc)},
    ])
    updated = await db.jobs.find_one({"id": jid}, {"_id": 0})
    return job_to_out(updated)


# ---- Messages ----
@api.post("/messages", response_model=MessageOut)
async def send_message(body: MessageCreate, user=Depends(current_user)):
    mid = str(uuid.uuid4())
    doc = {
        "id": mid,
        "from_user_id": user["id"],
        "to_user_id": body.to_user_id,
        "text": body.text,
        "job_id": body.job_id,
        "created_at": datetime.now(timezone.utc),
    }
    await db.messages.insert_one(doc)
    return {k: doc[k] for k in ["id", "from_user_id", "to_user_id", "text", "job_id", "created_at"]}


@api.get("/messages/threads")
async def list_threads(user=Depends(current_user)):
    uid = user["id"]
    cursor = db.messages.find({"$or": [{"from_user_id": uid}, {"to_user_id": uid}]}, {"_id": 0}).sort("created_at", -1)
    seen = {}
    async for m in cursor:
        other = m["to_user_id"] if m["from_user_id"] == uid else m["from_user_id"]
        if other not in seen:
            seen[other] = m
    # attach names
    out = []
    for other_id, last in seen.items():
        u = await db.users.find_one({"id": other_id}, {"_id": 0, "name": 1, "avatar_url": 1, "id": 1})
        if not u:
            continue
        out.append({
            "user_id": other_id,
            "name": u.get("name", "User"),
            "avatar_url": u.get("avatar_url", ""),
            "last_text": last["text"],
            "last_at": last["created_at"],
        })
    out.sort(key=lambda x: x["last_at"], reverse=True)
    return out


@api.get("/messages/{other_id}", response_model=List[MessageOut])
async def get_thread(other_id: str, user=Depends(current_user)):
    uid = user["id"]
    cursor = db.messages.find(
        {"$or": [
            {"from_user_id": uid, "to_user_id": other_id},
            {"from_user_id": other_id, "to_user_id": uid},
        ]},
        {"_id": 0},
    ).sort("created_at", 1)
    return [{k: m[k] for k in ["id", "from_user_id", "to_user_id", "text", "job_id", "created_at"]} async for m in cursor]


# ---- Friends ----
@api.post("/friends/request")
async def friend_request(body: FriendReqIn, user=Depends(current_user)):
    if body.to_user_id == user["id"]:
        raise HTTPException(400, "Cannot friend yourself")
    other = await db.users.find_one({"id": body.to_user_id})
    if not other:
        raise HTTPException(404, "User not found")
    if user["id"] in other.get("friends", []):
        return {"ok": True, "already": True}
    await db.users.update_one({"id": user["id"]}, {"$addToSet": {"friend_requests_out": body.to_user_id}})
    await db.users.update_one({"id": body.to_user_id}, {"$addToSet": {"friend_requests_in": user["id"]}})
    return {"ok": True}


@api.post("/friends/accept")
async def friend_accept(body: FriendReqIn, user=Depends(current_user)):
    from_id = body.to_user_id  # the one that sent the request
    if from_id not in user.get("friend_requests_in", []):
        raise HTTPException(400, "No such friend request")
    await db.users.update_one({"id": user["id"]}, {
        "$addToSet": {"friends": from_id},
        "$pull": {"friend_requests_in": from_id},
    })
    await db.users.update_one({"id": from_id}, {
        "$addToSet": {"friends": user["id"]},
        "$pull": {"friend_requests_out": user["id"]},
    })
    return {"ok": True}


@api.get("/friends")
async def list_friends(user=Depends(current_user)):
    ids = user.get("friends", [])
    cursor = db.users.find({"id": {"$in": ids}}, {"_id": 0, "password": 0})
    friends = [user_to_out(u) async for u in cursor]
    pending_in_ids = user.get("friend_requests_in", [])
    pending = []
    if pending_in_ids:
        c2 = db.users.find({"id": {"$in": pending_in_ids}}, {"_id": 0, "password": 0})
        pending = [user_to_out(u) async for u in c2]
    return {"friends": friends, "pending": pending}


# ---- Wallet ----
@api.get("/wallet")
async def get_wallet(user=Depends(current_user)):
    cursor = db.transactions.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).limit(50)
    txns = [t async for t in cursor]
    return {"balance": user.get("wallet_balance", 0.0), "transactions": txns}


@api.post("/wallet/topup")
async def topup(amount: float, user=Depends(current_user)):
    if amount <= 0 or amount > 1000:
        raise HTTPException(400, "Invalid amount")
    await db.users.update_one({"id": user["id"]}, {"$inc": {"wallet_balance": amount}})
    await db.transactions.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "amount": amount,
        "type": "topup",
        "job_id": None,
        "created_at": datetime.now(timezone.utc),
    })
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password": 0})
    return {"balance": updated["wallet_balance"]}


# ---- Ratings ----
@api.post("/ratings")
async def add_rating(body: RatingIn, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": body.job_id})
    if not j or j["status"] != "completed":
        raise HTTPException(400, "Job not completed")
    if user["id"] not in (j["poster_id"], j.get("worker_id")):
        raise HTTPException(403, "Not your job")
    rated_id = j["worker_id"] if user["id"] == j["poster_id"] else j["poster_id"]
    existing = await db.ratings.find_one({"job_id": body.job_id, "from_user_id": user["id"]})
    if existing:
        raise HTTPException(400, "Already rated")
    rid = str(uuid.uuid4())
    await db.ratings.insert_one({
        "id": rid,
        "job_id": body.job_id,
        "from_user_id": user["id"],
        "to_user_id": rated_id,
        "rating": body.rating,
        "review": body.review,
        "created_at": datetime.now(timezone.utc),
    })
    # Recalculate user average
    all_r = db.ratings.find({"to_user_id": rated_id})
    total = 0
    count = 0
    async for r in all_r:
        total += r["rating"]
        count += 1
    avg = total / count if count else 0.0
    await db.users.update_one({"id": rated_id}, {"$set": {"rating_avg": avg, "rating_count": count}})
    return {"ok": True}


@api.get("/ratings/{uid}")
async def get_ratings(uid: str, user=Depends(current_user)):
    cursor = db.ratings.find({"to_user_id": uid}, {"_id": 0}).sort("created_at", -1).limit(50)
    out = []
    async for r in cursor:
        from_u = await db.users.find_one({"id": r["from_user_id"]}, {"_id": 0, "name": 1})
        r["from_name"] = from_u.get("name", "User") if from_u else "User"
        out.append(r)
    return out


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.jobs.create_index("status")
    await db.messages.create_index([("from_user_id", 1), ("to_user_id", 1)])


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
