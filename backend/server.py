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

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ.get("JWT_SECRET", "dev-secret-change-me-please-32chars-min")
JWT_ALG = "HS256"
JWT_EXPIRE_MIN = 60 * 24 * 7

app = FastAPI()
api = APIRouter(prefix="/api")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

CATEGORIES = ["grasklippning", "snoskottning", "flytthjalp", "skraphamtning", "bilrekond", "montering", "fonsterputsning", "ovrigt"]


# ---------- Models ----------
class SignUpIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    name: str = Field(min_length=1, max_length=80)
    username: str = Field(min_length=2, max_length=30)
    date_of_birth: date
    gender: Optional[str] = ""  # man / kvinna / annat / ""
    has_vehicle: bool = False
    vehicle_info: Optional[str] = ""

    @field_validator("date_of_birth")
    @classmethod
    def adult_only(cls, dob: date) -> date:
        today = date.today()
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        if age < 18:
            raise ValueError("Du måste vara 18 år eller äldre för att använda appen.")
        return dob


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    name: Optional[str] = None
    username: Optional[str] = None
    bio: Optional[str] = None
    avatar_b64: Optional[str] = None
    gender: Optional[str] = None
    has_vehicle: Optional[bool] = None
    vehicle_info: Optional[str] = None


class JobCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(min_length=2, max_length=2000)
    pay: float = Field(gt=0)
    category: str
    location_name: str = Field(max_length=200)
    lat: float
    lng: float
    estimated_time: str = Field(max_length=80)
    image_b64: Optional[str] = ""
    is_premium: bool = False

    @field_validator("category")
    @classmethod
    def valid_cat(cls, c: str) -> str:
        if c not in CATEGORIES:
            raise ValueError(f"Ogiltig kategori. Tillåtna: {CATEGORIES}")
        return c


class LocationUpdate(BaseModel):
    lat: float
    lng: float


class MessageCreate(BaseModel):
    to_user_id: str
    text: str = Field(min_length=1, max_length=1000)
    job_id: Optional[str] = None


class FriendReqIn(BaseModel):
    to_user_id: str


class ApplyIn(BaseModel):
    message: Optional[str] = Field(default="", max_length=500)


class RatingIn(BaseModel):
    job_id: str
    rating: int = Field(ge=1, le=5)
    review: Optional[str] = Field(default="", max_length=500)


class ReportIn(BaseModel):
    target_type: str  # "job" or "user"
    target_id: str
    reason: str = Field(min_length=2, max_length=500)


# ---------- Helpers ----------
def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_pw(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def make_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": user_id, "iat": int(now.timestamp()), "exp": int((now + timedelta(minutes=JWT_EXPIRE_MIN)).timestamp())}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def current_user(token: Annotated[Optional[str], Depends(oauth2_scheme)]):
    if not token:
        raise HTTPException(401, "Inte inloggad")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        uid = payload.get("sub")
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Tokenen har gått ut")
    except jwt.PyJWTError:
        raise HTTPException(401, "Ogiltig token")
    user = await db.users.find_one({"id": uid}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(401, "Användare ej hittad")
    return user


def calc_age(dob_str: str) -> int:
    try:
        d = date.fromisoformat(dob_str)
        today = date.today()
        return today.year - d.year - ((today.month, today.day) < (d.month, d.day))
    except Exception:
        return 0


def user_to_out(u: dict) -> dict:
    return {
        "id": u["id"],
        "email": u["email"],
        "name": u["name"],
        "username": u.get("username", ""),
        "bio": u.get("bio", ""),
        "avatar_b64": u.get("avatar_b64", ""),
        "age": calc_age(u.get("date_of_birth", "")),
        "gender": u.get("gender", ""),
        "has_vehicle": u.get("has_vehicle", False),
        "vehicle_info": u.get("vehicle_info", ""),
        "wallet_balance": u.get("wallet_balance", 0.0),
        "rating_avg": u.get("rating_avg", 0.0),
        "rating_count": u.get("rating_count", 0),
        "created_at": u["created_at"],
    }


def job_to_out(j: dict) -> dict:
    return {
        "id": j["id"], "title": j["title"], "description": j["description"], "pay": j["pay"],
        "category": j["category"], "location_name": j["location_name"], "lat": j["lat"], "lng": j["lng"],
        "estimated_time": j.get("estimated_time", ""), "image_b64": j.get("image_b64", ""),
        "is_premium": j.get("is_premium", False),
        "status": j["status"], "poster_id": j["poster_id"], "poster_name": j["poster_name"],
        "worker_id": j.get("worker_id"), "worker_name": j.get("worker_name"),
        "created_at": j["created_at"],
    }


# ---------- Routes ----------
@api.get("/")
async def root():
    return {"message": "Servora API"}


@api.get("/categories")
async def categories():
    return CATEGORIES


@api.post("/auth/signup")
async def signup(body: SignUpIn):
    if await db.users.find_one({"email": body.email.lower()}):
        raise HTTPException(400, "E-postadressen är redan registrerad")
    if await db.users.find_one({"username": body.username.lower()}):
        raise HTTPException(400, "Användarnamnet är redan taget")
    uid = str(uuid.uuid4())
    doc = {
        "id": uid, "email": body.email.lower(), "name": body.name.strip(),
        "username": body.username.lower().strip(), "password": hash_pw(body.password),
        "date_of_birth": body.date_of_birth.isoformat(),
        "gender": body.gender or "", "has_vehicle": body.has_vehicle, "vehicle_info": body.vehicle_info or "",
        "bio": "", "avatar_b64": "", "wallet_balance": 1000.0,  # 1000 SEK starter
        "rating_avg": 0.0, "rating_count": 0, "friends": [],
        "friend_requests_in": [], "friend_requests_out": [],
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(doc)
    token = make_token(uid)
    return {"access_token": token, "token_type": "bearer", "user": user_to_out(doc)}


@api.post("/auth/login")
async def login(body: LoginIn):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_pw(body.password, user["password"]):
        raise HTTPException(401, "Fel e-post eller lösenord")
    token = make_token(user["id"])
    return {"access_token": token, "token_type": "bearer", "user": user_to_out(user)}


@api.get("/auth/me")
async def me(user=Depends(current_user)):
    return user_to_out(user)


@api.patch("/users/me")
async def update_me(updates: UserUpdate, user=Depends(current_user)):
    data = {k: v for k, v in updates.model_dump(exclude_none=True).items()}
    if "username" in data:
        existing = await db.users.find_one({"username": data["username"].lower(), "id": {"$ne": user["id"]}})
        if existing:
            raise HTTPException(400, "Användarnamnet är redan taget")
        data["username"] = data["username"].lower()
    if data:
        await db.users.update_one({"id": user["id"]}, {"$set": data})
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password": 0})
    return user_to_out(updated)


@api.get("/users/search")
async def search_users(q: str = "", user=Depends(current_user)):
    cursor = db.users.find(
        {"$or": [{"name": {"$regex": q, "$options": "i"}}, {"username": {"$regex": q, "$options": "i"}}], "id": {"$ne": user["id"]}},
        {"_id": 0, "password": 0},
    ).limit(20)
    return [user_to_out(u) async for u in cursor]


@api.get("/users/{uid}")
async def get_user(uid: str, user=Depends(current_user)):
    u = await db.users.find_one({"id": uid}, {"_id": 0, "password": 0})
    if not u:
        raise HTTPException(404, "Användare ej hittad")
    out = user_to_out(u)
    out["current_lat"] = u.get("current_lat")
    out["current_lng"] = u.get("current_lng")
    out["location_updated_at"] = u.get("location_updated_at")
    return out


@api.post("/users/me/location")
async def update_location(body: LocationUpdate, user=Depends(current_user)):
    await db.users.update_one({"id": user["id"]}, {"$set": {
        "current_lat": body.lat, "current_lng": body.lng,
        "location_updated_at": datetime.now(timezone.utc),
    }})
    return {"ok": True}


# ---- Jobs ----
@api.post("/jobs")
async def create_job(body: JobCreate, user=Depends(current_user)):
    # Pricing: 20 kr base + 10 kr if premium
    cost = 20.0 + (10.0 if body.is_premium else 0.0)
    if (user.get("wallet_balance", 0.0) or 0.0) < cost:
        raise HTTPException(400, f"Otillräckligt saldo. Det kostar {cost:.0f} kr att publicera{' (premium)' if body.is_premium else ''}.")
    jid = str(uuid.uuid4())
    doc = {
        "id": jid, "title": body.title, "description": body.description, "pay": body.pay,
        "category": body.category, "location_name": body.location_name, "lat": body.lat, "lng": body.lng,
        "estimated_time": body.estimated_time, "image_b64": body.image_b64 or "",
        "is_premium": body.is_premium,
        "status": "open", "poster_id": user["id"], "poster_name": user["name"],
        "worker_id": None, "worker_name": None,
        "created_at": datetime.now(timezone.utc),
    }
    await db.jobs.insert_one(doc)
    # Deduct cost
    await db.users.update_one({"id": user["id"]}, {"$inc": {"wallet_balance": -cost}})
    await db.transactions.insert_one({
        "id": str(uuid.uuid4()), "user_id": user["id"], "amount": -cost,
        "type": "publiceringsavgift" + (" premium" if body.is_premium else ""),
        "job_id": jid, "created_at": datetime.now(timezone.utc),
    })
    return job_to_out(doc)


@api.delete("/jobs/{jid}")
async def delete_job(jid: str, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": jid})
    if not j:
        raise HTTPException(404, "Jobb ej hittat")
    if j["poster_id"] != user["id"]:
        raise HTTPException(403, "Du kan bara ta bort dina egna annonser")
    if j["status"] != "open":
        raise HTTPException(400, "Du kan bara ta bort öppna annonser")
    # Check no pending applications
    app_count = await db.applications.count_documents({"job_id": jid, "status": "pending"})
    if app_count > 0:
        raise HTTPException(400, f"Det finns {app_count} ansökningar — avvisa dem först eller acceptera en")
    await db.jobs.delete_one({"id": jid})
    await db.applications.delete_many({"job_id": jid})
    return {"ok": True}


@api.get("/jobs")
async def list_jobs(status_f: Optional[str] = None, category: Optional[str] = None, user=Depends(current_user)):
    q: dict = {"status": status_f or "open"}
    if category and category != "all":
        q["category"] = category
    cursor = db.jobs.find(q, {"_id": 0}).sort("created_at", -1).limit(100)
    return [job_to_out(j) async for j in cursor]


@api.get("/jobs/mine")
async def my_jobs(user=Depends(current_user)):
    cursor = db.jobs.find({"$or": [{"poster_id": user["id"]}, {"worker_id": user["id"]}]}, {"_id": 0}).sort("created_at", -1)
    return [job_to_out(j) async for j in cursor]


@api.get("/jobs/{jid}")
async def get_job(jid: str, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": jid}, {"_id": 0})
    if not j:
        raise HTTPException(404, "Jobb ej hittat")
    return job_to_out(j)


# ---- Applications ----
@api.post("/jobs/{jid}/apply")
async def apply_to_job(jid: str, body: ApplyIn, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": jid})
    if not j:
        raise HTTPException(404, "Jobb ej hittat")
    if j["status"] != "open":
        raise HTTPException(400, "Jobbet är inte längre öppet")
    if j["poster_id"] == user["id"]:
        raise HTTPException(400, "Du kan inte ansöka om ditt eget jobb")
    existing = await db.applications.find_one({"job_id": jid, "applicant_id": user["id"]})
    if existing:
        raise HTTPException(400, "Du har redan ansökt om detta jobb")
    aid = str(uuid.uuid4())
    await db.applications.insert_one({
        "id": aid, "job_id": jid, "applicant_id": user["id"], "applicant_name": user["name"],
        "message": body.message or "", "status": "pending",
        "created_at": datetime.now(timezone.utc),
    })
    return {"ok": True, "id": aid}


@api.get("/jobs/{jid}/applications")
async def list_applications(jid: str, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": jid})
    if not j:
        raise HTTPException(404, "Jobb ej hittat")
    if j["poster_id"] != user["id"]:
        raise HTTPException(403, "Endast jobbposter kan se ansökningar")
    cursor = db.applications.find({"job_id": jid}, {"_id": 0}).sort("created_at", 1)
    out = []
    async for a in cursor:
        u = await db.users.find_one({"id": a["applicant_id"]}, {"_id": 0, "password": 0})
        out.append({**a, "applicant": user_to_out(u) if u else None})
    return out


@api.get("/applications/mine")
async def my_applications(user=Depends(current_user)):
    cursor = db.applications.find({"applicant_id": user["id"]}, {"_id": 0}).sort("created_at", -1)
    out = []
    async for a in cursor:
        j = await db.jobs.find_one({"id": a["job_id"]}, {"_id": 0})
        out.append({**a, "job": job_to_out(j) if j else None})
    return out


@api.post("/applications/{aid}/accept")
async def accept_application(aid: str, user=Depends(current_user)):
    a = await db.applications.find_one({"id": aid})
    if not a:
        raise HTTPException(404, "Ansökan ej hittad")
    j = await db.jobs.find_one({"id": a["job_id"]})
    if not j or j["poster_id"] != user["id"]:
        raise HTTPException(403, "Inte din annons")
    if j["status"] != "open":
        raise HTTPException(400, "Jobbet är inte öppet")
    applicant = await db.users.find_one({"id": a["applicant_id"]})
    await db.jobs.update_one({"id": j["id"]}, {"$set": {
        "status": "accepted", "worker_id": a["applicant_id"], "worker_name": applicant["name"],
    }})
    await db.applications.update_one({"id": aid}, {"$set": {"status": "accepted"}})
    # Reject all other applications
    await db.applications.update_many(
        {"job_id": j["id"], "id": {"$ne": aid}, "status": "pending"},
        {"$set": {"status": "rejected"}},
    )
    return {"ok": True}


@api.post("/applications/{aid}/reject")
async def reject_application(aid: str, user=Depends(current_user)):
    a = await db.applications.find_one({"id": aid})
    if not a:
        raise HTTPException(404, "Ansökan ej hittad")
    j = await db.jobs.find_one({"id": a["job_id"]})
    if not j or j["poster_id"] != user["id"]:
        raise HTTPException(403, "Inte din annons")
    await db.applications.update_one({"id": aid}, {"$set": {"status": "rejected"}})
    return {"ok": True}


@api.post("/jobs/{jid}/complete")
async def complete_job(jid: str, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": jid})
    if not j:
        raise HTTPException(404, "Jobb ej hittat")
    if j["poster_id"] != user["id"]:
        raise HTTPException(403, "Endast jobbposter kan markera som klart")
    if j["status"] != "accepted":
        raise HTTPException(400, "Jobbet är inte accepterat")
    pay = j["pay"]
    poster = await db.users.find_one({"id": j["poster_id"]})
    if (poster.get("wallet_balance", 0.0) or 0.0) < pay:
        raise HTTPException(400, "Otillräckligt saldo i plånboken")
    await db.users.update_one({"id": j["poster_id"]}, {"$inc": {"wallet_balance": -pay}})
    await db.users.update_one({"id": j["worker_id"]}, {"$inc": {"wallet_balance": pay}})
    await db.jobs.update_one({"id": jid}, {"$set": {"status": "completed", "completed_at": datetime.now(timezone.utc)}})
    await db.transactions.insert_many([
        {"id": str(uuid.uuid4()), "user_id": j["poster_id"], "amount": -pay, "type": "betalning", "job_id": jid, "created_at": datetime.now(timezone.utc)},
        {"id": str(uuid.uuid4()), "user_id": j["worker_id"], "amount": pay, "type": "inkomst", "job_id": jid, "created_at": datetime.now(timezone.utc)},
    ])
    updated = await db.jobs.find_one({"id": jid}, {"_id": 0})
    return job_to_out(updated)


# ---- Messages ----
@api.post("/messages")
async def send_message(body: MessageCreate, user=Depends(current_user)):
    mid = str(uuid.uuid4())
    doc = {"id": mid, "from_user_id": user["id"], "to_user_id": body.to_user_id, "text": body.text, "job_id": body.job_id, "created_at": datetime.now(timezone.utc)}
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
    out = []
    for other_id, last in seen.items():
        u = await db.users.find_one({"id": other_id}, {"_id": 0})
        if not u:
            continue
        out.append({
            "user_id": other_id, "name": u.get("name", "Användare"),
            "avatar_b64": u.get("avatar_b64", ""), "last_text": last["text"], "last_at": last["created_at"],
        })
    out.sort(key=lambda x: x["last_at"], reverse=True)
    return out


@api.get("/messages/{other_id}")
async def get_thread(other_id: str, user=Depends(current_user)):
    uid = user["id"]
    cursor = db.messages.find({"$or": [
        {"from_user_id": uid, "to_user_id": other_id},
        {"from_user_id": other_id, "to_user_id": uid},
    ]}, {"_id": 0}).sort("created_at", 1)
    return [{k: m[k] for k in ["id", "from_user_id", "to_user_id", "text", "job_id", "created_at"]} async for m in cursor]


# ---- Friends ----
@api.post("/friends/request")
async def friend_request(body: FriendReqIn, user=Depends(current_user)):
    if body.to_user_id == user["id"]:
        raise HTTPException(400, "Du kan inte vänansöka dig själv")
    other = await db.users.find_one({"id": body.to_user_id})
    if not other:
        raise HTTPException(404, "Användare ej hittad")
    if user["id"] in other.get("friends", []):
        return {"ok": True, "already": True}
    await db.users.update_one({"id": user["id"]}, {"$addToSet": {"friend_requests_out": body.to_user_id}})
    await db.users.update_one({"id": body.to_user_id}, {"$addToSet": {"friend_requests_in": user["id"]}})
    return {"ok": True}


@api.post("/friends/accept")
async def friend_accept(body: FriendReqIn, user=Depends(current_user)):
    from_id = body.to_user_id
    if from_id not in user.get("friend_requests_in", []):
        raise HTTPException(400, "Ingen sådan vänförfrågan")
    await db.users.update_one({"id": user["id"]}, {"$addToSet": {"friends": from_id}, "$pull": {"friend_requests_in": from_id}})
    await db.users.update_one({"id": from_id}, {"$addToSet": {"friends": user["id"]}, "$pull": {"friend_requests_out": user["id"]}})
    return {"ok": True}


@api.get("/friends")
async def list_friends(user=Depends(current_user)):
    ids = user.get("friends", [])
    friends = [user_to_out(u) async for u in db.users.find({"id": {"$in": ids}}, {"_id": 0, "password": 0})]
    pending_ids = user.get("friend_requests_in", [])
    pending = [user_to_out(u) async for u in db.users.find({"id": {"$in": pending_ids}}, {"_id": 0, "password": 0})] if pending_ids else []
    return {"friends": friends, "pending": pending}


# ---- Wallet ----
@api.get("/wallet")
async def get_wallet(user=Depends(current_user)):
    cursor = db.transactions.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).limit(50)
    return {"balance": user.get("wallet_balance", 0.0), "transactions": [t async for t in cursor]}


@api.post("/wallet/topup")
async def topup(amount: float, user=Depends(current_user)):
    if amount <= 0 or amount > 10000:
        raise HTTPException(400, "Ogiltigt belopp")
    await db.users.update_one({"id": user["id"]}, {"$inc": {"wallet_balance": amount}})
    await db.transactions.insert_one({
        "id": str(uuid.uuid4()), "user_id": user["id"], "amount": amount, "type": "insättning",
        "job_id": None, "created_at": datetime.now(timezone.utc),
    })
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password": 0})
    return {"balance": updated["wallet_balance"]}


# ---- Ratings ----
@api.post("/ratings")
async def add_rating(body: RatingIn, user=Depends(current_user)):
    j = await db.jobs.find_one({"id": body.job_id})
    if not j or j["status"] != "completed":
        raise HTTPException(400, "Jobbet är inte slutfört")
    if user["id"] not in (j["poster_id"], j.get("worker_id")):
        raise HTTPException(403, "Inte ditt jobb")
    rated_id = j["worker_id"] if user["id"] == j["poster_id"] else j["poster_id"]
    existing = await db.ratings.find_one({"job_id": body.job_id, "from_user_id": user["id"]})
    if existing:
        raise HTTPException(400, "Du har redan betygsatt")
    rid = str(uuid.uuid4())
    await db.ratings.insert_one({
        "id": rid, "job_id": body.job_id, "from_user_id": user["id"], "to_user_id": rated_id,
        "rating": body.rating, "review": body.review, "created_at": datetime.now(timezone.utc),
    })
    total = 0; count = 0
    async for r in db.ratings.find({"to_user_id": rated_id}):
        total += r["rating"]; count += 1
    avg = total / count if count else 0.0
    await db.users.update_one({"id": rated_id}, {"$set": {"rating_avg": avg, "rating_count": count}})
    return {"ok": True}


@api.get("/ratings/{uid}")
async def get_ratings(uid: str, user=Depends(current_user)):
    cursor = db.ratings.find({"to_user_id": uid}, {"_id": 0}).sort("created_at", -1).limit(50)
    out = []
    async for r in cursor:
        from_u = await db.users.find_one({"id": r["from_user_id"]}, {"_id": 0, "name": 1, "username": 1})
        r["from_name"] = (from_u or {}).get("name", "Användare")
        out.append(r)
    return out


# ---- Reports ----
@api.post("/reports")
async def create_report(body: ReportIn, user=Depends(current_user)):
    if body.target_type not in ("job", "user"):
        raise HTTPException(400, "Ogiltig rapporttyp")
    rid = str(uuid.uuid4())
    await db.reports.insert_one({
        "id": rid, "target_type": body.target_type, "target_id": body.target_id,
        "reason": body.reason, "reporter_id": user["id"],
        "status": "pending", "created_at": datetime.now(timezone.utc),
    })
    return {"ok": True, "id": rid}


app.include_router(api)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("username", unique=True)
    await db.jobs.create_index("status")
    await db.applications.create_index([("job_id", 1), ("applicant_id", 1)], unique=True)


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
