"""拾光校园 FastAPI. Run from repository root: python -m uvicorn backend.main:app"""
import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.getenv("DATA_DIR", ROOT / "data"))
DATA.mkdir(parents=True, exist_ok=True)
ZONE = timezone(timedelta(hours=8))
SIZE_LIMIT = 1_500_000
app = FastAPI(title="拾光校园 API", version="1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[v.strip() for v in os.getenv(
        "FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",") if v.strip()],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)


def connect():
    con = sqlite3.connect(DATA / "campus.sqlite3", timeout=10, check_same_thread=False)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    return con


with closing(connect()) as db:
    if not db.execute("PRAGMA user_version").fetchone()[0]:
        schema = (ROOT / "drizzle/0000_campus.sql").read_text(encoding="utf-8")
        db.executescript("BEGIN;\n" + schema + "\nPRAGMA user_version=1; COMMIT;")


def database():
    with closing(connect()) as conn:
        yield conn


DB = Annotated[sqlite3.Connection, Depends(database)]


def success(data=None):
    return JSONResponse({"data": data}, headers={"Cache-Control": "no-store"})


class Login(BaseModel):
    student_id: str = Field(pattern=r"^[0-9]{6,16}$")
    password: str = Field(min_length=8, max_length=72)


class Registration(Login):
    name: str = Field(min_length=1, max_length=20)


class Score(BaseModel):
    pairs: int = Field(strict=True)
    moves: int = Field(strict=True, le=100000)
    seconds: int = Field(strict=True, ge=1, le=86400)


def derive(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 600000).hex()


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def account(request: Request, db: DB):
    token = request.headers.get("authorization", "")
    if re.fullmatch(r"Bearer [0-9a-f]{64}", token):
        key = token_hash(token[7:])
        user = db.execute(
            "SELECT u.id,u.name,u.student_id FROM users u JOIN sessions s ON u.id=s.uid "
            "WHERE s.token_hash=? AND s.expires>? AND u.scope='local'", (key, int(time.time()))
        ).fetchone()
        if user:
            request.state.key = key
            return user
    raise HTTPException(401, "登录已过期，请重新登录")


User = Annotated[sqlite3.Row, Depends(account)]


@app.get("/api/health")
def health():
    return success({"ok": True})


@app.post("/api/auth/register")
def register(body: Registration, db: DB):
    if not body.name.strip() or not body.password.strip():
        raise HTTPException(422, "姓名和密码不能全为空格")
    salt = secrets.token_hex(16)
    try:
        with db:
            db.execute("INSERT INTO users VALUES (?, 'local', ?, ?, ?, ?)",
                       (secrets.token_hex(16), body.student_id, body.name.strip(), salt,
                        derive(body.password, salt)))
    except sqlite3.IntegrityError:
        raise HTTPException(409, "该学号已注册，请直接登录")
    return success({"student_id": body.student_id})


@app.post("/api/auth/login")
def login(body: Login, db: DB):
    row = db.execute("SELECT * FROM users WHERE student_id=? AND scope='local'",
                     (body.student_id,)).fetchone()
    check = derive(body.password, row["salt"] if row else "00" * 16)
    if not row or not hmac.compare_digest(check, row["verifier"]):
        raise HTTPException(401, "学号或密码错误")
    token = secrets.token_hex(32)
    now = int(time.time())
    with db:
        db.execute("DELETE FROM sessions WHERE expires<=?", (now,))
        db.execute("INSERT INTO sessions VALUES (?,?,?)", (token_hash(token), row["id"], now+86400))
    return success({"access_token": token, "expires_in": 86400})


@app.post("/api/auth/logout")
def logout(request: Request, user: User, db: DB):
    with db:
        db.execute("DELETE FROM sessions WHERE token_hash=?", (request.state.key,))
    return success()


@app.get("/api/home")
def home(user: User, db: DB):
    uid = (user["id"],)
    return success({
        "user": {"name": user["name"], "student_id": user["student_id"]},
        "today": datetime.now(ZONE).date().isoformat(),
        "days": [d[0] for d in db.execute("SELECT day FROM checkins WHERE uid=? ORDER BY day", uid)],
        "scores": [dict(s) for s in db.execute("SELECT pairs,moves,seconds FROM scores WHERE uid=?", uid)],
        "photos": [dict(p) for p in db.execute(
            "SELECT id,title,created FROM photos WHERE uid=? ORDER BY created DESC", uid)],
    })


@app.post("/api/checkins")
def check_in(user: User, db: DB):
    day = datetime.now(ZONE).date().isoformat()
    with db:
        cur = db.execute("INSERT OR IGNORE INTO checkins VALUES (?,?)", (user["id"], day))
    return success({"day": day, "added": bool(cur.rowcount)})


@app.post("/api/scores")
def save_score(body: Score, user: User, db: DB):
    if body.pairs not in [6, 8] or body.moves < body.pairs:
        raise HTTPException(422, "游戏成绩无效")
    with db:
        db.execute("INSERT INTO scores VALUES (?,?,?,?) ON CONFLICT(uid,pairs) DO UPDATE SET "
                   "moves=excluded.moves, seconds=excluded.seconds WHERE excluded.moves<scores.moves "
                   "OR (excluded.moves=scores.moves AND excluded.seconds<scores.seconds)",
                   (user["id"], body.pairs, body.moves, body.seconds))
    return success(dict(db.execute(
        "SELECT pairs,moves,seconds FROM scores WHERE uid=? AND pairs=?", (user["id"], body.pairs)
    ).fetchone()))


def photo_path(photo_id):
    return DATA / (photo_id + ".jpg")


@app.post("/api/photos")
async def upload(title: str, request: Request, user: User, db: DB):
    if not title.strip() or len(title) > 40:
        raise HTTPException(422, "照片标题应为 1 至 40 个字")
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > SIZE_LIMIT:
            raise HTTPException(413, "图片过大")
        raw.extend(chunk)
    if not raw.startswith(b"\xff\xd8\xff") or not raw.endswith(b"\xff\xd9"):
        raise HTTPException(415, "请上传 JPEG 图片")
    pid, now = secrets.token_hex(16), int(time.time()*1000)
    try:
        with db:
            cur = db.execute("INSERT INTO photos SELECT ?,?,?,? WHERE "
                             "(SELECT count(*) FROM photos WHERE uid=?) < 30",
                             (pid, user["id"], title.strip(), now, user["id"]))
            if not cur.rowcount:
                raise HTTPException(409, "最多保留 30 张个人照片")
            photo_path(pid).write_bytes(raw)
    except Exception:
        photo_path(pid).unlink(missing_ok=True)
        raise
    return success({"id": pid, "title": title.strip(), "created": now})


def require_photo(pid, user, db):
    if not db.execute("SELECT 1 FROM photos WHERE id=? AND uid=?", (pid, user["id"])).fetchone():
        raise HTTPException(404, "找不到照片")


@app.get("/api/photos/{pid}")
def photo(pid: str, user: User, db: DB):
    require_photo(pid, user, db)
    return FileResponse(photo_path(pid), media_type="image/jpeg",
                        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"})


@app.delete("/api/photos/{pid}")
def remove_photo(pid: str, user: User, db: DB):
    require_photo(pid, user, db)
    with db:
        db.execute("DELETE FROM photos WHERE id=? AND uid=?", (pid, user["id"]))
    photo_path(pid).unlink(missing_ok=True)
    return success()
