"""P2B SuperApp Terintegrasi — UIN Maulana Malik Ibrahim Malang.

Satu backend FastAPI + SQLAlchemy (SQLite lokal / PostgreSQL produksi) yang
menyatukan:
  1. Web Portal Publik P2B (Profil, 6 Divisi, Marketplace, Berita, PKS, Kontak)
  2. P2B Control Center (PKS, Tagihan, Tugas, Laundry, Rumah Singgah, Kantin,
     Persewaan Aset, Kinerja Divisi, Berita, Pesan Kontak, Pengguna, Audit, Migrasi)
  3. P2B Catering Control (Bagi hasil 10%, Mitra, Katalog, PO, Faktur, Rekonsiliasi)
  4. P2B Ticketing & Travel Control (Komisi 5%, Mitra Travel, Katalog, PO, Issued,
     Faktur, Refund/Reschedule, Rekonsiliasi)
"""

import hashlib
import hmac
import json
import os
import secrets
import time
import uuid
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from typing import Any

import jwt
from fastapi import Depends, FastAPI, Header, HTTPException, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    UniqueConstraint,
    create_engine,
    func,
    select,
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, declarative_base, sessionmaker

DEFAULT_SQLITE = (
    "sqlite:////tmp/p2b_unified.db"
    if os.environ.get("VERCEL")
    else "sqlite:///./p2b_unified.db"
)
DB = os.environ.get("DATABASE_URL", DEFAULT_SQLITE)
if DB.startswith("postgres://"):
    DB = DB.replace("postgres://", "postgresql+psycopg://", 1)
if DB.startswith("postgresql://"):
    DB = DB.replace("postgresql://", "postgresql+psycopg://", 1)

SECRET = os.environ.get(
    "APP_SECRET",
    "p2b_superapp_uin_maliki_2026_secret_key_9f8e7d6c5b4a3210fedcba9876543210",
)
IS_PROD = os.environ.get("APP_ENV", "development") == "production"
if IS_PROD and len(SECRET) < 32:
    raise RuntimeError("APP_SECRET wajib minimal 32 karakter pada production")

engine = create_engine(
    DB,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if DB.startswith("sqlite:") else {},
)
SessionLocal = sessionmaker(engine, expire_on_commit=False)
Base = declarative_base()

UTC = lambda: datetime.now(timezone.utc)
TODAY_WIB = lambda: (datetime.now(timezone.utc) + timedelta(hours=7)).date()

STAFF_ROLES = {
    "kepala",
    "sekretaris",
    "manajer_operasional",
    "manajer_keuangan",
    "manajer_it",
    "kepala_divisi",
    "operator",
    "viewer",
    "ppk",
    "bendahara",
    "perencana",
}
EXTERNAL_ROLES = {"pemesan", "mitra_catering", "mitra_travel"}
ROLES = STAFF_ROLES | EXTERNAL_ROLES
PEMESAN_UNITS = {"Rektorat", "Fakultas", "Pascasarjana", "Unit", "Umum"}

MODULES = {
    "pks",
    "tagihan",
    "tugas",
    "laundry",
    "rumah_reservasi",
    "rumah_transaksi",
    "rumah_stok",
    "kantin",
    "persewaan",
    "pesanan_merch",
    "kinerja_divisi",
    "berita",
    "kontak",
}
DIVS = {
    "komersial",
    "klinik",
    "uin_press",
    "pendidikan",
    "lph",
    "halal_center",
    "p2b",
}
BASE_OPS = {
    "pks",
    "tagihan",
    "tugas",
    "laundry",
    "rumah_reservasi",
    "rumah_transaksi",
    "rumah_stok",
    "kantin",
    "persewaan",
    "pesanan_merch",
    "kinerja_divisi",
}
MODULE_DIV = {
    "laundry": "komersial",
    "rumah_reservasi": "komersial",
    "rumah_transaksi": "komersial",
    "rumah_stok": "komersial",
    "kantin": "komersial",
    "persewaan": "komersial",
    "pesanan_merch": "komersial",
}
SERVICE_MODULES = {"catering": 10, "ticketing": 5}

BAGIAN_GROUPS = [
    {"id": "pimpinan", "label": "Pimpinan & Manajemen P2B"},
    {"id": "divisi", "label": "Kepala Divisi (6 Unit Usaha)"},
    {"id": "anggaran", "label": "Pengelola Anggaran & Audit (SiCAKeP)"},
    {"id": "sicantik", "label": "Layanan SiCanTik (Admin, Pemesan & Mitra)"},
]

BAGIAN_CATALOG: list[dict[str, str]] = [
    # Pimpinan & Manajemen P2B
    {
        "key": "kepala",
        "group": "pimpinan",
        "label": "Kepala P2B",
        "username": "kepala.p2b",
        "name": "Dr. H. Suud Fuadi, S.HI., M.EI (Kepala P2B)",
        "email": "kepala.p2b@uin-malang.ac.id",
        "role": "kepala",
        "division": "p2b",
        "identity": "",
        "sicakep_role": "Kepala P2B",
        "sicantik_role": "Kepala P2B",
        "scope": "Akses penuh: Dashboard, SiCAKeP v1.5, SiCanTik V2.1 & seluruh unit",
    },
    {
        "key": "sekretaris",
        "group": "pimpinan",
        "label": "Sekretaris P2B",
        "username": "sekretaris.p2b",
        "name": "Sekretaris P2B",
        "email": "sekretaris.p2b@uin-malang.ac.id",
        "role": "sekretaris",
        "division": "p2b",
        "identity": "",
        "sicakep_role": "Sekretaris P2B",
        "sicantik_role": "Admin P2B",
        "scope": "Dashboard, SiCAKeP (Sekretaris), SiCanTik (Admin P2B), PKS & Publikasi",
    },
    {
        "key": "manajer_keuangan",
        "group": "pimpinan",
        "label": "Manajer Keuangan & Risiko",
        "username": "keuangan.p2b",
        "name": "Manajer Keuangan & Risiko",
        "email": "keuangan.p2b@uin-malang.ac.id",
        "role": "manajer_keuangan",
        "division": "p2b",
        "identity": "",
        "sicakep_role": "Manajer Keuangan & Risiko",
        "sicantik_role": "Keuangan P2B",
        "scope": "Dashboard, SiCAKeP (Reviu Keuangan), Verifikasi Pembayaran & Setoran SiCanTik",
    },
    {
        "key": "manajer_operasional",
        "group": "pimpinan",
        "label": "Manajer Operasional",
        "username": "operasional.p2b",
        "name": "Manajer Operasional",
        "email": "operasional.p2b@uin-malang.ac.id",
        "role": "manajer_operasional",
        "division": "p2b",
        "identity": "",
        "sicakep_role": "Manajer Operasional",
        "sicantik_role": "Admin P2B",
        "scope": "Dashboard, SiCAKeP (Manajer Operasional), SiCanTik (Admin P2B) & Unit Usaha",
    },
    {
        "key": "manajer_it",
        "group": "pimpinan",
        "label": "Manajer Marketing & IT",
        "username": "it.p2b",
        "name": "Manajer Marketing & IT",
        "email": "it.p2b@uin-malang.ac.id",
        "role": "manajer_it",
        "division": "p2b",
        "identity": "",
        "sicakep_role": "Manajer Marketing & IT",
        "sicantik_role": "Auditor",
        "scope": "Dashboard, SiCAKeP (Marketing & IT), Publikasi Berita & Auditor SiCanTik",
    },
    # Kepala Divisi (6 Unit Usaha)
    {
        "key": "kadiv_komersial",
        "group": "divisi",
        "label": "Kadiv Komersial & Aset",
        "username": "kadiv.komersial",
        "name": "Kadiv Komersial & Aset",
        "email": "kadiv.komersial@uin-malang.ac.id",
        "role": "kepala_divisi",
        "division": "komersial",
        "identity": "",
        "sicakep_role": "Kadiv Komersial & Aset",
        "sicantik_role": "Admin P2B",
        "scope": "Cakupan Divisi Komersial & Aset (SiCAKeP + Operasional + SiCanTik)",
    },
    {
        "key": "kadiv_lph",
        "group": "divisi",
        "label": "Kadiv LPH",
        "username": "kadiv.lph",
        "name": "Kadiv LPH",
        "email": "kadiv.lph@uin-malang.ac.id",
        "role": "kepala_divisi",
        "division": "lph",
        "identity": "",
        "sicakep_role": "Kadiv LPH",
        "sicantik_role": "Admin P2B",
        "scope": "Cakupan Divisi LPH (SiCAKeP + Operasional)",
    },
    {
        "key": "kadiv_halal",
        "group": "divisi",
        "label": "Kadiv Halal Center",
        "username": "kadiv.halal",
        "name": "Kadiv Halal Center",
        "email": "kadiv.halal@uin-malang.ac.id",
        "role": "kepala_divisi",
        "division": "halal_center",
        "identity": "",
        "sicakep_role": "Kadiv Halal Center",
        "sicantik_role": "Admin P2B",
        "scope": "Cakupan Divisi Halal Center (SiCAKeP + Operasional)",
    },
    {
        "key": "kadiv_klinik",
        "group": "divisi",
        "label": "Kadiv Klinik",
        "username": "kadiv.klinik",
        "name": "Kadiv Klinik",
        "email": "kadiv.klinik@uin-malang.ac.id",
        "role": "kepala_divisi",
        "division": "klinik",
        "identity": "",
        "sicakep_role": "Kadiv Klinik",
        "sicantik_role": "Admin P2B",
        "scope": "Cakupan Divisi Klinik Pratama (SiCAKeP + Operasional)",
    },
    {
        "key": "kadiv_pendidikan",
        "group": "divisi",
        "label": "Kadiv Pendidikan & Pelatihan",
        "username": "kadiv.pendidikan",
        "name": "Kadiv Pendidikan & Pelatihan",
        "email": "kadiv.pendidikan@uin-malang.ac.id",
        "role": "kepala_divisi",
        "division": "pendidikan",
        "identity": "",
        "sicakep_role": "Kadiv Pendidikan & Pelatihan",
        "sicantik_role": "Admin P2B",
        "scope": "Cakupan Divisi Pendidikan & Pelatihan (SiCAKeP + Operasional)",
    },
    {
        "key": "kadiv_uinpress",
        "group": "divisi",
        "label": "Kadiv UIN Press",
        "username": "kadiv.uinpress",
        "name": "Kadiv UIN Press",
        "email": "kadiv.uinpress@uin-malang.ac.id",
        "role": "kepala_divisi",
        "division": "uin_press",
        "identity": "",
        "sicakep_role": "Kadiv UIN Press",
        "sicantik_role": "Admin P2B",
        "scope": "Cakupan Divisi UIN Maliki Press (SiCAKeP + Operasional)",
    },
    # Pengelola Anggaran & Audit (SiCAKeP)
    {
        "key": "ppk",
        "group": "anggaran",
        "label": "PPK (Pejabat Pembuat Komitmen)",
        "username": "ppk.p2b",
        "name": "PPK (Pejabat Pembuat Komitmen)",
        "email": "ppk.p2b@uin-malang.ac.id",
        "role": "ppk",
        "division": "p2b",
        "identity": "",
        "sicakep_role": "PPK",
        "sicantik_role": "Auditor",
        "scope": "Otorisasi Usulan Belanja di SiCAKeP + Mode Auditor SiCanTik",
    },
    {
        "key": "bendahara",
        "group": "anggaran",
        "label": "Bendahara Pengeluaran",
        "username": "bendahara.p2b",
        "name": "Bendahara Pengeluaran",
        "email": "bendahara.p2b@uin-malang.ac.id",
        "role": "bendahara",
        "division": "p2b",
        "identity": "",
        "sicakep_role": "Bendahara Pengeluaran",
        "sicantik_role": "Auditor",
        "scope": "Pencatatan Pembayaran di SiCAKeP + Mode Auditor SiCanTik",
    },
    {
        "key": "perencana",
        "group": "anggaran",
        "label": "Perencana / Staf PPK",
        "username": "perencana.p2b",
        "name": "Perencana / Staf PPK",
        "email": "perencana.p2b@uin-malang.ac.id",
        "role": "perencana",
        "division": "p2b",
        "identity": "",
        "sicakep_role": "Perencana / Staf PPK",
        "sicantik_role": "Auditor",
        "scope": "Pengelolaan Pagu, Verifikasi & Rekonsiliasi SiCAKeP + Auditor SiCanTik",
    },
    {
        "key": "auditor",
        "group": "anggaran",
        "label": "Auditor / Pembaca P2B",
        "username": "auditor.p2b",
        "name": "Auditor / Pembaca P2B",
        "email": "auditor.p2b@uin-malang.ac.id",
        "role": "viewer",
        "division": "p2b",
        "identity": "",
        "sicakep_role": "Auditor (Mode Baca)",
        "sicantik_role": "Auditor",
        "scope": "Mode baca & audit lintas modul (SiCAKeP + SiCanTik + Dashboard)",
    },
    # Layanan SiCanTik (Admin, Pemesan & Mitra)
    {
        "key": "admin_p2b",
        "group": "sicantik",
        "label": "Admin P2B / Operator Layanan",
        "username": "admin.p2b",
        "name": "Admin P2B / Operator Layanan",
        "email": "admin.p2b@uin-malang.ac.id",
        "role": "operator",
        "division": "komersial",
        "identity": "",
        "sicakep_role": "Kadiv Komersial & Aset",
        "sicantik_role": "Admin P2B",
        "scope": "Pengelolaan PO, Penawaran, Mitra & Usulan Koreksi SiCanTik",
    },
    {
        "key": "pemesan_fakultas",
        "group": "sicantik",
        "label": "Pemesan (Unit Fakultas)",
        "username": "pemesan.fakultas",
        "name": "Pemesan Unit Fakultas",
        "email": "pemesan.fakultas@uin-malang.ac.id",
        "role": "pemesan",
        "division": "komersial",
        "identity": "Fakultas",
        "sicakep_role": "—",
        "sicantik_role": "Pemesan (Fakultas)",
        "scope": "Pemesanan Catering & Ticketing khusus unit Fakultas",
    },
    {
        "key": "pemesan_rektorat",
        "group": "sicantik",
        "label": "Pemesan (Unit Rektorat)",
        "username": "pemesan.rektorat",
        "name": "Pemesan Unit Rektorat",
        "email": "pemesan.rektorat@uin-malang.ac.id",
        "role": "pemesan",
        "division": "komersial",
        "identity": "Rektorat",
        "sicakep_role": "—",
        "sicantik_role": "Pemesan (Rektorat)",
        "scope": "Pemesanan Catering & Ticketing khusus unit Rektorat",
    },
    {
        "key": "mitra_catering",
        "group": "sicantik",
        "label": "Mitra Catering (M1)",
        "username": "mitra.catering1",
        "name": "Mitra Catering (M1)",
        "email": "mitra.catering1@uin-malang.ac.id",
        "role": "mitra_catering",
        "division": "komersial",
        "identity": "M1",
        "sicakep_role": "—",
        "sicantik_role": "Mitra Catering (M1)",
        "scope": "Portal Mitra Catering: Katalog, Persetujuan PO, Bukti Kirim & Setoran 10%",
    },
    {
        "key": "mitra_travel",
        "group": "sicantik",
        "label": "Mitra Travel / Ticketing (M1)",
        "username": "mitra.travel1",
        "name": "Mitra Travel / Ticketing (M1)",
        "email": "mitra.travel1@uin-malang.ac.id",
        "role": "mitra_travel",
        "division": "komersial",
        "identity": "M1",
        "sicakep_role": "—",
        "sicantik_role": "Mitra Travel (M1)",
        "scope": "Portal Mitra Travel: Katalog, Persetujuan PO, Issued/PNR & Setoran 5%",
    },
]
BAGIAN_BY_KEY = {b["key"]: b for b in BAGIAN_CATALOG}


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    username = Column(String(100), unique=True, nullable=False, index=True)
    email = Column(String(160), nullable=True, index=True)
    name = Column(String(200), nullable=False)
    hash = Column(String(300), nullable=False)
    role = Column(String(40), nullable=False)
    division = Column(String(40), nullable=False, default="p2b")
    identity = Column(String(80), nullable=False, default="")
    active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), default=UTC)


class Record(Base):
    __tablename__ = "records"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    module = Column(String(50), index=True, nullable=False)
    division = Column(String(50), index=True, nullable=False)
    data = Column(JSON, nullable=False)
    created_by = Column(String, ForeignKey("users.id"), nullable=True)
    updated_by = Column(String, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=UTC)
    updated_at = Column(DateTime(timezone=True), default=UTC, index=True)
    __table_args__ = (UniqueConstraint("module", "id", name="uq_record_module_id"),)


class ServiceSetting(Base):
    __tablename__ = "service_settings"
    module = Column(String(30), primary_key=True)
    data = Column(JSON, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=UTC)


class ServicePartner(Base):
    __tablename__ = "service_partners"
    module = Column(String(30), primary_key=True)
    id = Column(String(60), primary_key=True)
    data = Column(JSON, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=UTC, index=True)


class ServiceOrder(Base):
    __tablename__ = "service_orders"
    module = Column(String(30), primary_key=True)
    id = Column(String(60), primary_key=True)
    partner_id = Column(String(60), index=True, nullable=False, default="")
    requester_type = Column(String(40), index=True, nullable=False, default="Umum")
    status = Column(String(30), index=True, nullable=False, default="requested")
    created_by = Column(String(80), index=True, nullable=False, default="")
    data = Column(JSON, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=UTC, index=True)


class ServiceCorrection(Base):
    __tablename__ = "service_corrections"
    module = Column(String(30), primary_key=True)
    id = Column(String(60), primary_key=True)
    status = Column(String(20), index=True, nullable=False, default="pending")
    data = Column(JSON, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=UTC, index=True)


class SicakepState(Base):
    __tablename__ = "sicakep_state"
    id = Column(String(30), primary_key=True, default="main")
    data = Column(JSON, nullable=False)
    updated_by = Column(String(80), nullable=False, default="")
    updated_at = Column(DateTime(timezone=True), default=UTC)


class Audit(Base):
    __tablename__ = "audit"
    id = Column(Integer, primary_key=True, autoincrement=True)
    external_id = Column(String(80), nullable=True, index=True)
    actor = Column(String(120), nullable=False)
    actor_name = Column(String(200), nullable=False, default="")
    action = Column(String(80), nullable=False)
    module = Column(String(50), nullable=False, index=True)
    record_id = Column(String(100), nullable=False)
    at = Column(DateTime(timezone=True), default=UTC, index=True)
    detail = Column(JSON, nullable=False, default=dict)


def make_hash(password: str) -> str:
    salt = secrets.token_bytes(16)
    hashed = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 310000)
    return f"pbkdf2_sha256$310000${salt.hex()}${hashed.hex()}"


def check_hash(password: str, stored: str) -> bool:
    try:
        _, rounds, salt, digest = stored.split("$")
        result = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), bytes.fromhex(salt), int(rounds)
        )
        return hmac.compare_digest(result, bytes.fromhex(digest))
    except Exception:
        return False


def init_db() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if not db.scalar(select(func.count()).select_from(User)):
            uname = os.environ.get("BOOTSTRAP_ADMIN_USERNAME", "kepala.p2b")
            password = os.environ.get("BOOTSTRAP_ADMIN_PASSWORD", "AdminP2B#2026!UIN")
            if uname and len(password) >= 12:
                db.add(
                    User(
                        username=uname,
                        email="kepala.p2b@uin-malang.ac.id",
                        name="Dr. H. Suud Fuadi, S.HI., M.EI (Kepala P2B)",
                        hash=make_hash(password),
                        role="kepala",
                        division="p2b",
                        identity="",
                    )
                )
        if not (IS_PROD and os.environ.get("SEED_DEFAULT_BAGIAN") == "0"):
            bagian_pw = os.environ.get("DEFAULT_BAGIAN_PASSWORD", "P2B#2026!Maliki")
            for b in BAGIAN_CATALOG:
                if b["key"] == "kepala":
                    continue
                if not db.scalar(select(User).where(User.username == b["username"])):
                    db.add(
                        User(
                            username=b["username"],
                            email=b["email"],
                            name=b["name"],
                            hash=make_hash(bagian_pw),
                            role=b["role"],
                            division=b["division"],
                            identity=b["identity"],
                        )
                    )
        for mod, rate in SERVICE_MODULES.items():
            if not db.get(ServiceSetting, mod):
                db.add(
                    ServiceSetting(
                        module=mod,
                        data={
                            "version": 2,
                            "shareRate": rate,
                            "paymentGrace": 7,
                            "shareGrace": 7,
                        },
                    )
                )
        db.commit()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
app = FastAPI(
    title="P2B SuperApp Terintegrasi",
    version="2.0.0",
    lifespan=lifespan,
    docs_url=None if IS_PROD else "/api/docs",
    redoc_url=None,
)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

_DB_READY = False


def dbget():
    global _DB_READY
    if not _DB_READY:
        init_db()
        _DB_READY = True
    with SessionLocal() as db:
        yield db


def serialize_user(u: User) -> dict[str, Any]:
    sicakep_r = ""
    if u.role in STAFF_ROLES:
        if u.role == "viewer":
            sicakep_r = "Auditor (Mode Baca)"
        else:
            sicakep_r = sicakep_role_for(u)
    sicantik_r = ""
    if u.role == "mitra_catering":
        sicantik_r = f"Mitra Catering ({u.identity or 'Mitra'})"
    elif u.role == "mitra_travel":
        sicantik_r = f"Mitra Travel ({u.identity or 'Mitra'})"
    elif u.role == "pemesan":
        sicantik_r = f"Pemesan ({u.identity or 'Umum'})"
    elif u.role in STAFF_ROLES:
        sicantik_r = service_role_for(u, "catering")
    return {
        "id": u.id,
        "username": u.username,
        "email": u.email or "",
        "name": u.name,
        "role": u.role,
        "division": u.division,
        "identity": u.identity or "",
        "active": u.active,
        "is_staff": u.role in STAFF_ROLES,
        "sicakep_role": sicakep_r,
        "sicantik_role": sicantik_r,
    }


def auth(authorization: str | None = Header(None), db: Session = Depends(dbget)) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Login diperlukan")
    try:
        payload = jwt.decode(
            authorization[7:],
            SECRET,
            algorithms=["HS256"],
            options={"require": ["exp", "sub"]},
        )
        user = db.get(User, payload["sub"])
        if not user or not user.active:
            raise ValueError("nonaktif")
        return user
    except Exception:
        raise HTTPException(401, "Sesi kedaluwarsa atau tidak valid")


def admin(user: User = Depends(auth)) -> User:
    if user.role != "kepala":
        raise HTTPException(403, "Hanya Kepala P2B")
    return user


def can(user: User, module: str, division: str, write: bool = False) -> bool:
    if user.role in EXTERNAL_ROLES:
        return False
    if user.role == "kepala":
        return True
    if user.role == "manajer_keuangan":
        return module in BASE_OPS and (
            not write or module not in {"rumah_reservasi", "rumah_stok"}
        )
    if user.role == "sekretaris":
        return module in {"pks", "tugas", "berita", "kontak"} or (
            not write and module in BASE_OPS
        )
    if user.role == "manajer_operasional":
        return module in BASE_OPS or module in {"berita", "kontak"}
    if user.role == "manajer_it":
        return module in {"berita", "kontak"} or (not write and module in MODULES)
    if user.role == "kepala_divisi":
        return (division == user.division and module in BASE_OPS) or (
            not write and module == "berita"
        )
    if user.role == "operator":
        return division == user.division and module in BASE_OPS
    if user.role == "viewer":
        return not write and division == user.division and module in BASE_OPS
    if user.role in {"ppk", "bendahara", "perencana"}:
        return not write and module in BASE_OPS
    return False


def service_role_for(user: User, module: str) -> str:
    """Map unified P2B user role to Catering/Ticketing module role."""
    if user.role == "kepala":
        return "Kepala P2B"
    if user.role in {"manajer_operasional", "kepala_divisi", "operator", "sekretaris"}:
        return "Admin P2B"
    if user.role == "manajer_keuangan":
        return "Keuangan P2B"
    if user.role in {"viewer", "manajer_it", "ppk", "bendahara", "perencana"}:
        return "Auditor"
    if user.role == "pemesan":
        return "Pemesan"
    if user.role == "mitra_catering":
        if module != "catering":
            raise HTTPException(403, "Akun Mitra Catering hanya dapat mengakses modul Catering")
        return "Mitra Catering"
    if user.role == "mitra_travel":
        if module != "ticketing":
            raise HTTPException(403, "Akun Mitra Travel hanya dapat mengakses modul Ticketing")
        return "Mitra Travel"
    raise HTTPException(403, "Peran tidak memiliki akses ke modul ini")


SICAKEP_DIV_MAP = {
    "komersial": "Kadiv Komersial & Aset",
    "lph": "Kadiv LPH",
    "halal_center": "Kadiv Halal Center",
    "klinik": "Kadiv Klinik",
    "pendidikan": "Kadiv Pendidikan & Pelatihan",
    "uin_press": "Kadiv UIN Press",
}


def sicakep_role_for(user: User) -> str:
    if user.role == "kepala":
        return "Kepala P2B"
    if user.role == "sekretaris":
        return "Sekretaris P2B"
    if user.role == "manajer_keuangan":
        return "Manajer Keuangan & Risiko"
    if user.role == "manajer_operasional":
        return "Manajer Operasional"
    if user.role == "manajer_it":
        return "Manajer Marketing & IT"
    if user.role == "ppk":
        return "PPK"
    if user.role == "bendahara":
        return "Bendahara Pengeluaran"
    if user.role == "perencana":
        return "Perencana / Staf PPK"
    if user.role in {"kepala_divisi", "operator", "viewer"}:
        return SICAKEP_DIV_MAP.get(user.division, "Perencana / Staf PPK")
    raise HTTPException(403, "Modul SiCAKeP khusus staf dan pimpinan P2B")


def division_for(module: str, body: dict[str, Any]) -> str:
    if module in MODULE_DIV:
        return MODULE_DIV[module]
    if module in {"pks", "tagihan", "tugas", "kinerja_divisi"}:
        d = body.get("division", "komersial")
        if d not in DIVS:
            raise HTTPException(422, "Divisi tidak valid")
        return d
    if module in {"berita", "kontak"}:
        return "p2b"
    raise HTTPException(404, "Modul tidak diketahui")


def validate_record(module: str, body: dict[str, Any]) -> None:
    if not isinstance(body, dict):
        raise HTTPException(422, "Payload data harus objek")
    if len(json.dumps(body, ensure_ascii=False)) > 120000:
        raise HTTPException(413, "Data terlalu besar")
    if module in {"laundry", "rumah_transaksi", "kantin"}:
        val = body.get("amount", 0)
        if not isinstance(val, (int, float)) or val < 0 or val > 1e13:
            raise HTTPException(422, "Nominal tidak valid")
    if module == "tagihan":
        val = body.get("amount", 0)
        if not isinstance(val, (int, float)) or val < 0 or val > 1e13:
            raise HTTPException(422, "Nilai tagihan tidak valid")
        payments = body.get("payments", [])
        if not isinstance(payments, list) or any(
            not isinstance(p, dict)
            or not isinstance(p.get("amount"), (int, float))
            or p["amount"] <= 0
            for p in payments
        ):
            raise HTTPException(422, "Pembayaran tidak valid")
    if module in {"rumah_reservasi", "persewaan"}:
        if body.get("start", "") >= body.get("end", ""):
            raise HTTPException(422, "Tanggal selesai harus setelah mulai")


def add_audit(
    db: Session,
    user: User | None,
    action: str,
    module: str,
    rid: str,
    detail: dict[str, Any] | None = None,
    external_id: str | None = None,
    actor_label: str | None = None,
) -> None:
    db.add(
        Audit(
            external_id=external_id,
            actor=user.id if user else "public",
            actor_name=actor_label
            or (f"{user.name} (@{user.username})" if user else "Pengunjung Publik"),
            action=action[:80],
            module=module[:50],
            record_id=str(rid)[:100],
            detail=detail or {},
        )
    )


def overlap(db: Session, module: str, body: dict[str, Any], except_id: str | None = None) -> None:
    if module not in {"rumah_reservasi", "persewaan"}:
        return
    if body.get("status") in {"Dibatalkan", "Batal"}:
        return
    aid = body.get("assetId") if module == "rumah_reservasi" else body.get("asset")
    if not aid:
        return
    for row in db.scalars(select(Record).where(Record.module == module)).all():
        if row.id == except_id:
            continue
        d = row.data
        if d.get("status") in {"Dibatalkan", "Batal"}:
            continue
        same = (d.get("assetId") if module == "rumah_reservasi" else d.get("asset")) == aid
        if same and body["start"] < d.get("end", "") and d.get("start", "") < body["end"]:
            raise HTTPException(409, "Fasilitas sudah terpesan untuk periode tersebut")


def calc_service_order_metrics(order: dict[str, Any], rate: int) -> dict[str, float]:
    items = order.get("items") or []
    sub = sum(max(0.0, float(i.get("qty") or 0)) * max(0.0, float(i.get("price") or 0)) for i in items)
    disc = max(0.0, float(order.get("discount") or 0))
    fee = max(0.0, float(order.get("deliveryFee") or 0))
    base = max(0.0, sub - disc)
    total = base + fee
    paid = sum(
        max(0.0, float(p.get("amount") or 0))
        for p in (order.get("payments") or [])
        if isinstance(p, dict) and p.get("status") == "verified"
    )
    remitted = sum(
        max(0.0, float(s.get("amount") or 0))
        for s in (order.get("settlements") or [])
        if isinstance(s, dict) and s.get("status") == "verified"
    )
    status = order.get("status", "requested")
    share_base = 0.0 if status == "cancelled" else base * rate / 100.0
    delivered = bool(order.get("delivery"))
    ratio = min(1.0, paid / total) if total > 0 else 0.0
    share_earned = round(share_base * ratio) if delivered else 0.0
    remaining = max(0.0, total - paid)
    share_remaining = max(0.0, share_earned - remitted)
    return {
        "subtotal": sub,
        "base": base,
        "total": total,
        "paid": paid,
        "remaining": remaining,
        "share_base": share_base,
        "share_earned": share_earned,
        "remitted": remitted,
        "share_remaining": share_remaining,
    }


def summarize_service(db: Session, module: str) -> dict[str, Any]:
    rate = SERVICE_MODULES[module]
    setting_row = db.get(ServiceSetting, module)
    share_grace = int((setting_row.data if setting_row else {}).get("shareGrace", 7))
    partners = db.scalars(select(ServicePartner).where(ServicePartner.module == module)).all()
    orders = db.scalars(select(ServiceOrder).where(ServiceOrder.module == module)).all()

    today_str = TODAY_WIB().isoformat()
    today_dt = TODAY_WIB()
    partner_names = {p.id: p.data.get("name", p.id) for p in partners}
    partners_active = sum(
        1 for p in partners if p.data.get("active", True) and str(p.data.get("expiry", "9999-12-31")) >= today_str
    )

    pending_corr = db.scalar(
        select(func.count())
        .select_from(ServiceCorrection)
        .where(ServiceCorrection.module == module, ServiceCorrection.status == "pending")
    ) or 0

    out: dict[str, Any] = {
        "module": module,
        "rate": rate,
        "partners_total": len(partners),
        "partners_active": partners_active,
        "orders_total": len(orders),
        "orders_active": 0,
        "orders_delivered": 0,
        "orders_pending_quote": 0,
        "gross": 0.0,
        "paid": 0.0,
        "receivables": 0.0,
        "share_earned": 0.0,
        "share_remitted": 0.0,
        "share_remaining": 0.0,
        "pending_verifications": 0,
        "pending_corrections": pending_corr,
        "alerts": [],
    }

    for row in orders:
        o = row.data
        status = o.get("status", "requested")
        if status == "cancelled":
            continue
        out["orders_active"] += 1
        if status in {"requested", "quoted"}:
            out["orders_pending_quote"] += 1
        m = calc_service_order_metrics(o, rate)
        out["gross"] += m["total"]
        if any(p.get("status") == "pending" for p in (o.get("payments") or [])):
            out["pending_verifications"] += 1
        if any(s.get("status") == "pending" for s in (o.get("settlements") or [])):
            out["pending_verifications"] += 1

        inv = o.get("invoice")
        if inv and m["remaining"] > 0:
            out["receivables"] += m["remaining"]
            due = str(inv.get("dueDate") or o.get("dueDate") or "")
            if due and due <= (today_dt + timedelta(days=30)).isoformat():
                out["alerts"].append(
                    {
                        "source": module,
                        "kind": "bill",
                        "title": f"Tagihan {module.title()} {o.get('code', row.id)} • {o.get('unit', '')}",
                        "when": due,
                        "amount": m["remaining"],
                    }
                )

        if o.get("delivery"):
            out["orders_delivered"] += 1
            out["paid"] += m["paid"]
            out["share_earned"] += m["share_earned"]
            out["share_remitted"] += m["remitted"]
            out["share_remaining"] += m["share_remaining"]
            if m["share_remaining"] > 0:
                verified_dates = sorted(
                    str(p.get("at", ""))[:10]
                    for p in (o.get("payments") or [])
                    if p.get("status") == "verified" and p.get("at")
                )
                anchor_str = (
                    verified_dates[-1]
                    if verified_dates
                    else str((inv or {}).get("issuedAt") or today_str)[:10]
                )
                try:
                    due_share = (date.fromisoformat(anchor_str) + timedelta(days=share_grace)).isoformat()
                except Exception:
                    due_share = today_str
                if due_share <= (today_dt + timedelta(days=30)).isoformat():
                    out["alerts"].append(
                        {
                            "source": module,
                            "kind": "share",
                            "title": f"Setoran {rate}% {module.title()} {o.get('code', row.id)} ({partner_names.get(o.get('partnerId'), 'Mitra')})",
                            "when": due_share,
                            "amount": m["share_remaining"],
                        }
                    )

    return out


# ==========================================================================
# Pydantic Schemas
# ==========================================================================
class Credentials(BaseModel):
    username: str
    password: str
    bagian: str = ""


class RegisterInput(BaseModel):
    username: str = Field(min_length=3, max_length=80)
    email: str = Field(default="", max_length=160)
    name: str = Field(min_length=2, max_length=160)
    password: str = Field(min_length=8, max_length=128)
    unit: str = Field(default="Fakultas")


class NewUser(BaseModel):
    username: str = Field(min_length=3, max_length=100)
    email: str = Field(default="", max_length=160)
    name: str = Field(min_length=2, max_length=200)
    password: str = Field(min_length=8, max_length=128)
    role: str
    division: str = "p2b"
    identity: str = ""


class UpdateUser(BaseModel):
    name: str | None = None
    email: str | None = None
    role: str | None = None
    division: str | None = None
    identity: str | None = None
    active: bool | None = None
    password: str | None = None


class RecordInput(BaseModel):
    data: dict[str, Any]


class ImportInput(BaseModel):
    module: str
    rows: list[dict[str, Any]] = Field(max_length=3000)


class PublicContactInput(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=3, max_length=160)
    subject: str = Field(min_length=2, max_length=200)
    message: str = Field(min_length=3, max_length=2000)


class ServiceStateInput(BaseModel):
    settings: dict[str, Any] | None = None
    partners: list[dict[str, Any]] | None = None
    orders: list[dict[str, Any]] | None = None
    corrections: list[dict[str, Any]] | None = None
    audit: list[dict[str, Any]] | None = None


class SicakepStateInput(BaseModel):
    state: dict[str, Any] | None = None


SICAKEP_DIVS = [
    "Komersial & Aset",
    "LPH",
    "Halal Center",
    "Klinik",
    "Pendidikan & Pelatihan",
    "UIN Press",
    "Holding P2B",
]
SICAKEP_IKU = [
    "Revenue Optimization",
    "New Revenue Streams",
    "Asset Productivity",
    "Perencanaan & Penganggaran Berbasis Kinerja",
]
SICAKEP_COLS = (
    "budgets",
    "targets",
    "activities",
    "revenues",
    "expenses",
    "tasks",
    "audit",
    "inventory",
    "stockMoves",
    "assets",
    "assetMoves",
    "contracts",
    "pksBills",
    "pksPayments",
)


def blank_sicakep_state() -> dict[str, Any]:
    out: dict[str, Any] = {"version": 1, "demo": False}
    for col in SICAKEP_COLS:
        out[col] = []
    return out


def normalize_sicakep(raw: dict[str, Any] | None) -> dict[str, Any]:
    if not isinstance(raw, dict):
        return blank_sicakep_state()
    out: dict[str, Any] = {"version": 1, "demo": bool(raw.get("demo", False))}
    for col in SICAKEP_COLS:
        val = raw.get(col)
        out[col] = list(val) if isinstance(val, list) else []
    return out


def default_sicakep_seed() -> dict[str, Any]:
    s = blank_sicakep_state()
    s["demo"] = True
    targets = [14290000000, 9350000000, 5610000000, 5740000000, 1560000000, 950000000, 0]
    caps = [1800000000, 2200000000, 1150000000, 1300000000, 500000000, 350000000, 900000000]
    act_names = [
        "Optimalisasi aset & layanan komersial",
        "Audit dan sertifikasi halal",
        "Pendampingan sertifikasi halal",
        "Peningkatan layanan klinik",
        "Pelatihan & pengembangan kompetensi",
        "Penerbitan dan distribusi buku",
    ]
    act_prog = [78, 84, 65, 75, 55, 92]
    rev_pcts = [0.73, 0.81, 0.69, 0.76, 0.58, 0.83]
    exp_pcts = [0.61, 0.72, 0.54, 0.66, 0.48, 0.7, 0.64]

    for i, d in enumerate(SICAKEP_DIVS):
        s["targets"].append({"id": f"TG{i}", "year": 2026, "division": d, "amount": targets[i]})
        b = {
            "id": f"B{i}",
            "year": 2026,
            "division": d,
            "code": f"52.{i + 1}",
            "name": "Operasional dan pengembangan holding" if i == 6 else f"Operasional & layanan {d}",
            "initial": caps[i],
            "revision": caps[i],
            "note": "Contoh pagu, bukan data RKAT resmi",
        }
        s["budgets"].append(b)
        if i < 6:
            s["activities"].append(
                {
                    "id": f"A{i}",
                    "year": 2026,
                    "division": d,
                    "name": act_names[i],
                    "iku": SICAKEP_IKU[i % 4],
                    "pic": f"Kadiv {d}",
                    "start": "2026-01-01",
                    "due": "2026-12-20",
                    "progress": act_prog[i],
                    "status": "Berjalan",
                    "output": "Laporan capaian dan bukti kegiatan",
                    "note": "Data contoh",
                    "evidence": [],
                    "createdBy": f"Kadiv {d}",
                }
            )
            s["revenues"].append(
                {
                    "id": f"R{i}",
                    "year": 2026,
                    "division": d,
                    "date": "2026-11-30",
                    "name": "Pendapatan layanan s.d. November (contoh)",
                    "amount": round(targets[i] * rev_pcts[i]),
                    "reference": f"DEMO-R-{i + 1}",
                    "status": "Terverifikasi",
                    "note": "Contoh pendapatan kas diterima",
                    "evidence": [],
                    "createdBy": f"Kadiv {d}",
                }
            )
        s["expenses"].append(
            {
                "id": f"E{i}",
                "year": 2026,
                "division": d,
                "budgetId": b["id"],
                "activityId": f"A{i}" if i < 6 else "",
                "date": "2026-11-30",
                "name": "Realisasi belanja s.d. November (contoh)",
                "amount": round(caps[i] * exp_pcts[i]),
                "reference": f"DEMO-B-{i + 1}",
                "paymentRef": f"DEMO-BAYAR-{i + 1}",
                "paidDate": "2026-11-30",
                "status": "Direkonsiliasi",
                "note": "Data contoh",
                "evidence": [],
                "createdBy": f"Kadiv {d}" if i < 6 else "Sekretaris P2B",
            }
        )

    s["expenses"].append(
        {
            "id": "EP",
            "year": 2026,
            "division": SICAKEP_DIVS[6],
            "budgetId": "B6",
            "activityId": "",
            "date": "2026-12-05",
            "name": "Pemeliharaan sistem informasi holding",
            "amount": 45000000,
            "reference": "DEMO-USUL-01",
            "status": "Terverifikasi Perencana",
            "note": "Contoh usulan dalam reviu",
            "evidence": [],
            "createdBy": "Sekretaris P2B",
        }
    )
    s["tasks"].append(
        {
            "id": "T1",
            "year": 2026,
            "division": SICAKEP_DIVS[6],
            "subject": "Rekonsiliasi realisasi November",
            "from": "Kepala P2B",
            "to": "Perencana / Staf PPK",
            "due": "2026-12-10",
            "priority": "Tinggi",
            "status": "Terbuka",
            "note": "Cocokkan dokumen pembayaran dengan register realisasi.",
            "replies": [],
        }
    )
    d0 = SICAKEP_DIVS[0]
    s["inventory"].append(
        {
            "id": "INV-DEMO",
            "year": 2026,
            "division": d0,
            "code": "PS-001",
            "name": "Kantong plastik laundry (contoh)",
            "unit": "pcs",
            "category": "Bahan habis pakai",
            "location": "Gudang laundry",
            "min": 50,
            "price": 500,
            "date": "2026-01-01",
            "note": "Simulasi",
            "createdBy": "Kepala P2B",
        }
    )
    s["stockMoves"].append(
        {
            "id": "SM-DEMO",
            "itemId": "INV-DEMO",
            "year": 2026,
            "division": d0,
            "date": "2026-01-01",
            "kind": "Saldo awal",
            "qty": 120,
            "reference": "DEMO-STOK",
            "note": "Simulasi",
            "createdBy": "Kepala P2B",
            "evidence": [],
        }
    )
    s["assets"].append(
        {
            "id": "BMN-DEMO",
            "year": 2026,
            "division": d0,
            "code": "DEMO-001",
            "nup": "1",
            "name": "Mesin cuci (contoh)",
            "category": "Peralatan dan mesin",
            "date": "2026-01-01",
            "value": 4500000,
            "location": "Laundry",
            "pic": f"Kadiv {d0}",
            "condition": "Baik",
            "reference": "DEMO-BAST",
            "note": "Simulasi, bukan register BMN resmi",
            "createdBy": "Kepala P2B",
            "evidence": [],
        }
    )
    s["contracts"].append(
        {
            "id": "PKS-DEMO",
            "year": 2026,
            "division": d0,
            "number": "DEMO/PKS/001",
            "name": "Sewa ruang usaha (contoh)",
            "partner": "Mitra simulasi",
            "kind": "Sewa",
            "object": "Ruang usaha kampus",
            "location": "Kampus 1",
            "pic": f"Kadiv {d0}",
            "contact": "",
            "start": "2026-01-01",
            "end": "2026-12-31",
            "scheme": "Sewa tetap",
            "value": 12000000,
            "frequency": "Triwulanan",
            "status": "Berlaku",
            "reference": "DEMO-DOK",
            "note": "Data simulasi, bukan kontrak nyata.",
            "evidence": [],
        }
    )
    s["pksBills"].append(
        {
            "id": "TAG-DEMO",
            "contractId": "PKS-DEMO",
            "division": d0,
            "year": 2026,
            "date": "2026-10-01",
            "due": "2026-10-31",
            "number": "DEMO-TAG-01",
            "period": "Triwulan IV",
            "amount": 3000000,
            "status": "Terbit",
            "note": "Contoh tagihan",
            "evidence": [],
        }
    )
    return s


def summarize_sicakep(db: Session) -> dict[str, Any]:
    row = db.get(SicakepState, "main")
    s = normalize_sicakep(row.data) if row else blank_sicakep_state()
    has_data = bool(row) and any(len(s[c]) > 0 for c in SICAKEP_COLS)

    today_dt = TODAY_WIB()
    today_str = today_dt.isoformat()
    years = [
        int(x.get("year") or 0)
        for col in ("budgets", "targets", "activities", "revenues", "expenses")
        for x in s[col]
        if isinstance(x, dict) and str(x.get("year") or "").isdigit()
    ]
    yr = today_dt.year if today_dt.year in years or not years else max(years)
    yr_end = f"{yr}-12-31"
    yr_start = f"{yr}-01-01"
    cut = today_str if today_str < yr_end else yr_end

    def by_year(col: str) -> list[dict[str, Any]]:
        return [x for x in s[col] if isinstance(x, dict) and int(x.get("year") or 0) == yr]

    budgets = by_year("budgets")
    targets = by_year("targets")
    activities = by_year("activities")
    revenues = by_year("revenues")
    expenses = by_year("expenses")
    tasks = by_year("tasks")

    target_total = sum(float(x.get("amount") or 0) for x in targets)
    rev_total = sum(float(x.get("amount") or 0) for x in revenues if x.get("status") == "Terverifikasi")
    rev_pending = sum(float(x.get("amount") or 0) for x in revenues if x.get("status") == "Diajukan")

    budget_init = sum(float(x.get("initial") or 0) for x in budgets)
    budget_rev = sum(float(x.get("revision") or 0) for x in budgets)
    exp_paid = sum(float(x.get("amount") or 0) for x in expenses if x.get("status") in {"Dibayar", "Direkonsiliasi"})
    exp_recon = sum(float(x.get("amount") or 0) for x in expenses if x.get("status") == "Direkonsiliasi")
    exp_commit = sum(float(x.get("amount") or 0) for x in expenses if x.get("status") in {"Disetujui Kepala", "Disetujui PPK"})
    exp_pending = sum(
        float(x.get("amount") or 0)
        for x in expenses
        if x.get("status") in {"Diajukan", "Terverifikasi Perencana", "Direviu Keuangan"}
    )
    budget_avail = budget_rev - exp_paid - exp_commit

    act_done = sum(1 for x in activities if x.get("status") == "Selesai")
    act_avg = round(sum(float(x.get("progress") or 0) for x in activities) / len(activities), 1) if activities else 0.0

    # Chronological stock balance up to yr_end
    inv_items = [x for x in s["inventory"] if isinstance(x, dict) and str(x.get("date") or "") <= yr_end]
    inv_low = 0
    inv_value = 0.0
    low_items: list[dict[str, Any]] = []
    for item in inv_items:
        iid = item.get("id")
        moves = sorted(
            [m for m in s["stockMoves"] if isinstance(m, dict) and m.get("itemId") == iid and str(m.get("date") or "") <= yr_end],
            key=lambda m: str(m.get("date") or ""),
        )
        bal = 0.0
        for m in moves:
            qty = float(m.get("qty") or 0)
            kind = m.get("kind")
            if kind == "Stok opname":
                bal = round(qty, 3)
            elif kind in {"Barang keluar", "Koreksi kurang"}:
                bal = round(bal - qty, 3)
            else:
                bal = round(bal + qty, 3)
        inv_value += bal * float(item.get("price") or 0)
        if bal <= float(item.get("min") or 0):
            inv_low += 1
            low_items.append({"name": item.get("name", ""), "division": item.get("division", ""), "bal": bal, "unit": item.get("unit", "")})

    # BMN snapshot up to yr_end
    bmn_items = [x for x in s["assets"] if isinstance(x, dict) and str(x.get("date") or "") <= yr_end]
    bmn_active = 0
    bmn_value = 0.0
    bmn_damaged = 0
    bmn_pending_disp = 0
    damaged_items: list[dict[str, Any]] = []
    for a in bmn_items:
        aid = a.get("id")
        cond = a.get("condition", "Baik")
        status = "Aktif"
        div_cur = a.get("division", "")
        moves = sorted(
            [m for m in s["assetMoves"] if isinstance(m, dict) and m.get("assetId") == aid and str(m.get("date") or "") <= yr_end],
            key=lambda m: str(m.get("date") or ""),
        )
        for m in moves:
            cond = m.get("condition", cond)
            status = m.get("status", status)
            div_cur = m.get("toDivision", div_cur)
        if status == "Dihapus (dokumen resmi)":
            continue
        bmn_active += 1
        bmn_value += float(a.get("value") or 0)
        if cond != "Baik":
            bmn_damaged += 1
            damaged_items.append({"name": a.get("name", ""), "division": div_cur, "cond": cond})
        if status == "Usulan penghapusan":
            bmn_pending_disp += 1

    # PKS SiCAKeP summary
    verified_rev_map = {
        r.get("id"): r
        for r in s["revenues"]
        if isinstance(r, dict) and r.get("status") == "Terverifikasi"
    }
    pks_bills = [x for x in s["pksBills"] if isinstance(x, dict) and str(x.get("date") or "") <= cut and x.get("status") != "Batal"]
    pks_receivable = 0.0
    pks_overdue = 0.0
    pks_overdue_list: list[dict[str, Any]] = []
    for b in pks_bills:
        bid = b.get("id")
        confirmed = 0.0
        for p in s["pksPayments"]:
            if not isinstance(p, dict) or p.get("billId") != bid or p.get("status") != "Terverifikasi" or str(p.get("date") or "") > cut:
                continue
            r = verified_rev_map.get(p.get("revenueId"))
            if r and r.get("division") == b.get("division") and float(r.get("amount") or 0) == float(p.get("amount") or 0) and r.get("date") == p.get("date"):
                confirmed += float(p.get("amount") or 0)
        left = max(0.0, float(b.get("amount") or 0) - confirmed)
        pks_receivable += left
        if left > 0 and str(b.get("due") or "") < cut:
            pks_overdue += left
            pks_overdue_list.append({"number": b.get("number", ""), "due": b.get("due", ""), "left": left})

    pks_active = 0
    pks_near_90 = 0
    pks_near_list: list[dict[str, Any]] = []
    in_90 = (today_dt + timedelta(days=90)).isoformat()
    for c in s["contracts"]:
        if not isinstance(c, dict):
            continue
        if c.get("status") == "Draf":
            continue
        if c.get("status") == "Diakhiri" and str(c.get("terminationDate") or "") <= cut:
            continue
        if str(c.get("start") or "") <= cut <= str(c.get("end") or ""):
            pks_active += 1
            end = str(c.get("end") or "")
            if end <= in_90:
                pks_near_90 += 1
                pks_near_list.append({"name": c.get("name", ""), "end": end})

    inbox_pending = sum(
        1
        for x in expenses
        if x.get("status") in {"Diajukan", "Terverifikasi Perencana", "Direviu Keuangan", "Disetujui Kepala", "Disetujui PPK", "Dibayar"}
    ) + sum(1 for x in revenues if x.get("status") == "Diajukan")
    tasks_open = sum(1 for x in tasks if x.get("status") != "Ditutup")

    alerts: list[dict[str, Any]] = []
    for a in activities:
        due = str(a.get("due") or "")
        if due and due < today_str and a.get("status") != "Selesai":
            alerts.append({"title": f"Kegiatan lewat tenggat: {a.get('name', '')}", "when": due, "page": "activity", "amount": 0})
    for tk in tasks:
        due = str(tk.get("due") or "")
        if due and due < today_str and tk.get("status") != "Ditutup":
            alerts.append({"title": f"Disposisi lewat tenggat: {tk.get('subject', '')}", "when": due, "page": "coord", "amount": 0})
    for item in low_items[:3]:
        alerts.append({"title": f"Stok minimum Persediaan: {item['name']} ({item['bal']:g} {item['unit']})", "when": today_str, "page": "inventory", "amount": 0})
    for dm in damaged_items[:3]:
        alerts.append({"title": f"BMN {dm['cond']}: {dm['name']} ({dm['division']})", "when": today_str, "page": "assets", "amount": 0})
    for pb in pks_overdue_list[:3]:
        alerts.append({"title": f"Tagihan PKS SiCAKeP jatuh tempo: {pb['number']}", "when": pb["due"], "page": "pks", "amount": pb["left"]})
    for pn in pks_near_list[:3]:
        alerts.append({"title": f"PKS berakhir ≤90 hari: {pn['name']}", "when": pn["end"], "page": "pks", "amount": 0})

    return {
        "year": yr,
        "has_data": has_data,
        "demo": bool(s.get("demo", False)),
        "target": target_total,
        "revenue": rev_total,
        "revenue_pending": rev_pending,
        "revenue_pct": round(100 * rev_total / target_total, 1) if target_total > 0 else 0.0,
        "budget_initial": budget_init,
        "budget_revision": budget_rev,
        "expense_paid": exp_paid,
        "expense_recon": exp_recon,
        "expense_commit": exp_commit,
        "expense_pending": exp_pending,
        "budget_remaining": budget_avail,
        "absorption_pct": round(100 * exp_paid / budget_rev, 1) if budget_rev > 0 else 0.0,
        "activities_total": len(activities),
        "activities_done": act_done,
        "activities_avg_progress": act_avg,
        "inventory_count": len(inv_items),
        "inventory_low": inv_low,
        "inventory_value": round(inv_value),
        "bmn_active": bmn_active,
        "bmn_value": bmn_value,
        "bmn_damaged": bmn_damaged,
        "bmn_pending_disposal": bmn_pending_disp,
        "pks_active": pks_active,
        "pks_near_90": pks_near_90,
        "pks_receivable": pks_receivable,
        "pks_overdue": pks_overdue,
        "tasks_open": tasks_open,
        "inbox_pending": inbox_pending,
        "alerts": alerts,
    }


# ==========================================================================
# HTML Page Routes
# ==========================================================================
@app.get("/")
def home():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


@app.get("/catering")
@app.get("/catering.html")
def catering_page():
    return FileResponse(os.path.join(STATIC_DIR, "catering.html"))


@app.get("/ticketing")
@app.get("/ticketing.html")
def ticketing_page():
    return FileResponse(os.path.join(STATIC_DIR, "ticketing.html"))


@app.get("/integrated-service")
@app.get("/integrated-service.html")
@app.get("/sicantik")
@app.get("/sicantik.html")
def integrated_service_page():
    return FileResponse(os.path.join(STATIC_DIR, "integrated-service.html"))


@app.get("/sicakep")
@app.get("/sicakep.html")
def sicakep_page():
    return FileResponse(os.path.join(STATIC_DIR, "sicakep.html"))


@app.get("/api/health")
def health():
    return {"ok": True, "service": "p2b-superapp", "version": "2.0.0"}


# ==========================================================================
# Auth & User Management Routes
# ==========================================================================
@app.get("/api/auth/bagian")
def list_bagian():
    return {"groups": BAGIAN_GROUPS, "items": BAGIAN_CATALOG}


@app.post("/api/login")
def login(creds: Credentials, response: Response, db: Session = Depends(dbget)):
    ident = creds.username.strip()
    user = db.scalar(
        select(User).where((User.username == ident) | (User.email == ident))
    )
    if not user or not user.active or not check_hash(creds.password, user.hash):
        time.sleep(0.25)
        raise HTTPException(401, "Username/email atau password salah")
    bkey = creds.bagian.strip()
    if bkey:
        expected = BAGIAN_BY_KEY.get(bkey)
        if not expected:
            raise HTTPException(422, "Pilihan bagian login tidak valid")
        role_ok = user.role == expected["role"]
        div_ok = expected["role"] != "kepala_divisi" or user.division == expected["division"]
        if not (role_ok and div_ok):
            raise HTTPException(
                403,
                f"Akun '{user.username}' bukan bagian '{expected['label']}'. Pilih bagian yang sesuai akun Anda.",
            )
    token = jwt.encode(
        {"sub": user.id, "exp": UTC() + timedelta(hours=12)},
        SECRET,
        algorithm="HS256",
    )
    response.headers["Cache-Control"] = "no-store"
    return {"access_token": token, "user": serialize_user(user)}


@app.post("/api/register")
def register(item: RegisterInput, response: Response, db: Session = Depends(dbget)):
    unit = item.unit if item.unit in PEMESAN_UNITS else "Umum"
    uname = item.username.strip()
    if " " in uname:
        raise HTTPException(422, "Username tidak boleh mengandung spasi")
    u = User(
        username=uname,
        email=item.email.strip() or None,
        name=item.name.strip(),
        hash=make_hash(item.password),
        role="pemesan",
        division="komersial",
        identity=unit,
        active=True,
    )
    db.add(u)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Username sudah digunakan, silakan pilih yang lain")
    add_audit(db, u, "register", "users", u.id, {"role": "pemesan", "unit": unit})
    db.commit()
    token = jwt.encode(
        {"sub": u.id, "exp": UTC() + timedelta(hours=12)},
        SECRET,
        algorithm="HS256",
    )
    response.headers["Cache-Control"] = "no-store"
    return {"access_token": token, "user": serialize_user(u)}


@app.get("/api/me")
def me(user: User = Depends(auth)):
    return serialize_user(user)


@app.get("/api/users")
def list_users(_user: User = Depends(admin), db: Session = Depends(dbget)):
    return [serialize_user(u) for u in db.scalars(select(User).order_by(User.username))]


@app.post("/api/users")
def create_user(item: NewUser, user: User = Depends(admin), db: Session = Depends(dbget)):
    if item.role not in ROLES or item.division not in DIVS:
        raise HTTPException(422, "Peran atau divisi tidak valid")
    ident = item.identity.strip()
    if item.role == "pemesan" and ident not in PEMESAN_UNITS:
        ident = "Umum"
    elif item.role in STAFF_ROLES:
        ident = ""
    u = User(
        username=item.username.strip(),
        email=item.email.strip() or None,
        name=item.name.strip(),
        hash=make_hash(item.password),
        role=item.role,
        division=item.division,
        identity=ident,
    )
    db.add(u)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Username telah digunakan")
    add_audit(db, user, "create_user", "users", u.id, {"username": u.username, "role": u.role})
    db.commit()
    return serialize_user(u)


@app.patch("/api/users/{uid}")
def update_user(
    uid: str, item: UpdateUser, user: User = Depends(admin), db: Session = Depends(dbget)
):
    u = db.get(User, uid)
    if not u:
        raise HTTPException(404, "Pengguna tidak ditemukan")
    for f in ("name", "email", "role", "division", "identity", "active"):
        v = getattr(item, f)
        if v is not None:
            if f == "role" and v not in ROLES:
                raise HTTPException(422, "Peran tidak valid")
            if f == "division" and v not in DIVS:
                raise HTTPException(422, "Divisi tidak valid")
            if (
                u.id == user.id
                and f in {"role", "active"}
                and (v != "kepala" if f == "role" else not v)
            ):
                raise HTTPException(
                    422, "Tidak dapat menonaktifkan akses Kepala P2B yang sedang login"
                )
            setattr(u, f, v)
    if u.role == "pemesan" and u.identity not in PEMESAN_UNITS:
        u.identity = "Umum"
    elif u.role in STAFF_ROLES:
        u.identity = ""
    if item.password:
        if len(item.password) < 8:
            raise HTTPException(422, "Password minimal 8 karakter")
        u.hash = make_hash(item.password)
    add_audit(db, user, "update_user", "users", u.id, {"role": u.role, "active": u.active})
    db.commit()
    return serialize_user(u)


# ==========================================================================
# Control Center Records API
# ==========================================================================
@app.get("/api/records/{module}")
def list_records(module: str, user: User = Depends(auth), db: Session = Depends(dbget)):
    if module not in MODULES:
        raise HTTPException(404, "Modul tidak ditemukan")
    rows = db.scalars(
        select(Record)
        .where(Record.module == module)
        .order_by(Record.updated_at.desc())
        .limit(6000)
    ).all()
    return [
        {
            "id": r.id,
            "module": r.module,
            "division": r.division,
            "data": r.data,
            "updated_at": r.updated_at.isoformat() if r.updated_at else None,
        }
        for r in rows
        if can(user, r.module, r.division)
    ]


@app.post("/api/records/{module}")
def create_record(
    module: str, item: RecordInput, user: User = Depends(auth), db: Session = Depends(dbget)
):
    if module not in MODULES:
        raise HTTPException(404, "Modul tidak ditemukan")
    division = division_for(module, item.data)
    if not can(user, module, division, True):
        raise HTTPException(403, "Tidak memiliki hak menulis modul/divisi ini")
    validate_record(module, item.data)
    overlap(db, module, item.data)
    r = Record(
        module=module,
        division=division,
        data=item.data,
        created_by=user.id,
        updated_by=user.id,
    )
    db.add(r)
    db.flush()
    add_audit(db, user, "create", module, r.id)
    db.commit()
    return {"id": r.id}


@app.put("/api/records/{module}/{rid}")
def update_record(
    module: str,
    rid: str,
    item: RecordInput,
    user: User = Depends(auth),
    db: Session = Depends(dbget),
):
    r = db.get(Record, rid)
    if not r or r.module != module:
        raise HTTPException(404, "Data tidak ditemukan")
    division = division_for(module, item.data)
    if not can(user, module, r.division, True) or not can(user, module, division, True):
        raise HTTPException(403, "Hak akses tidak cukup")
    validate_record(module, item.data)
    overlap(db, module, item.data, rid)
    r.data = item.data
    r.division = division
    r.updated_by = user.id
    r.updated_at = UTC()
    add_audit(db, user, "update", module, rid)
    db.commit()
    return {"id": rid}


@app.delete("/api/records/{module}/{rid}")
def delete_record(
    module: str, rid: str, user: User = Depends(auth), db: Session = Depends(dbget)
):
    r = db.get(Record, rid)
    if not r or r.module != module:
        raise HTTPException(404, "Data tidak ditemukan")
    if not can(user, module, r.division, True):
        raise HTTPException(403, "Tidak berwenang")
    if module in {"tagihan", "laundry", "rumah_transaksi", "kantin"} and user.role not in {
        "kepala",
        "manajer_keuangan",
    }:
        raise HTTPException(
            403, "Penghapusan catatan keuangan hanya untuk Kepala/Manajer Keuangan"
        )
    db.delete(r)
    add_audit(db, user, "delete", module, rid)
    db.commit()
    return {"ok": True}


@app.post("/api/import")
def import_legacy(item: ImportInput, user: User = Depends(auth), db: Session = Depends(dbget)):
    if item.module not in MODULES:
        raise HTTPException(404, "Modul tidak ditemukan")
    added = 0
    skipped = 0
    existing = db.scalars(select(Record).where(Record.module == item.module)).all()
    existing_legacy = {r.data.get("_legacy_id") for r in existing if r.data.get("_legacy_id")}
    for body in item.rows:
        division = division_for(item.module, body)
        if not can(user, item.module, division, True):
            raise HTTPException(403, "Tidak berhak mengimpor divisi terkait")
        validate_record(item.module, body)
        legacy = body.get("_legacy_id")
        if legacy and legacy in existing_legacy:
            skipped += 1
            continue
        try:
            overlap(db, item.module, body)
        except HTTPException:
            skipped += 1
            continue
        r = Record(
            module=item.module,
            division=division,
            data=body,
            created_by=user.id,
            updated_by=user.id,
        )
        db.add(r)
        db.flush()
        if legacy:
            existing_legacy.add(legacy)
        add_audit(db, user, "import", item.module, r.id, {"legacy_id": legacy})
        added += 1
    db.commit()
    return {"imported": added, "skipped": skipped}


# ==========================================================================
# Unified Catering & Ticketing Service State APIs
# ==========================================================================
@app.get("/api/service/{module}/state")
def get_service_state(module: str, user: User = Depends(auth), db: Session = Depends(dbget)):
    if module not in SERVICE_MODULES:
        raise HTTPException(404, "Modul layanan tidak ditemukan")
    s_role = service_role_for(user, module)
    rate = SERVICE_MODULES[module]

    setting_row = db.get(ServiceSetting, module)
    settings = dict(setting_row.data) if setting_row else {
        "version": 2,
        "shareRate": rate,
        "paymentGrace": 7,
        "shareGrace": 7,
    }
    settings["shareRate"] = rate

    partners_rows = db.scalars(
        select(ServicePartner)
        .where(ServicePartner.module == module)
        .order_by(ServicePartner.id.asc())
    ).all()
    partners = [p.data for p in partners_rows]

    orders_q = select(ServiceOrder).where(ServiceOrder.module == module)
    if s_role == "Pemesan":
        orders_q = orders_q.where(
            (ServiceOrder.requester_type == user.identity)
            | (ServiceOrder.created_by == user.id)
        )
    elif s_role in {"Mitra Catering", "Mitra Travel"}:
        orders_q = orders_q.where(ServiceOrder.partner_id == user.identity)

    orders_rows = db.scalars(orders_q.order_by(ServiceOrder.updated_at.desc())).all()
    orders = sorted(
        [o.data for o in orders_rows],
        key=lambda x: str(x.get("createdAt") or ""),
        reverse=True,
    )

    audit_q = select(Audit).where(Audit.module == module)
    if s_role in {"Pemesan", "Mitra Catering", "Mitra Travel"}:
        audit_q = audit_q.where(Audit.actor == user.id)
    audit_rows = db.scalars(audit_q.order_by(Audit.id.desc()).limit(300)).all()
    audits = [
        {
            "id": a.external_id or f"A{a.id}",
            "at": (a.detail or {}).get("at") or (a.at.isoformat() if a.at else UTC().isoformat()),
            "actor": (a.detail or {}).get("actor") or a.actor_name or a.actor,
            "action": a.action,
            "target": a.record_id,
            "detail": (a.detail or {}).get("text", ""),
        }
        for a in audit_rows
    ]

    corrections: list[dict[str, Any]] = []
    if s_role in {"Kepala P2B", "Admin P2B", "Auditor"}:
        corr_rows = db.scalars(
            select(ServiceCorrection)
            .where(ServiceCorrection.module == module)
            .order_by(ServiceCorrection.updated_at.desc())
        ).all()
        corrections = sorted(
            [c.data for c in corr_rows],
            key=lambda x: str(x.get("submittedAt") or ""),
            reverse=True,
        )

    return {
        "module": module,
        "role": s_role,
        "identity": user.identity or "",
        "user": serialize_user(user),
        "db": {
            "version": 2,
            "settings": settings,
            "partners": partners,
            "orders": orders,
            "corrections": corrections,
            "audit": audits,
        },
    }


@app.put("/api/service/{module}/state")
def save_service_state(
    module: str,
    payload: ServiceStateInput,
    user: User = Depends(auth),
    db: Session = Depends(dbget),
):
    if module not in SERVICE_MODULES:
        raise HTTPException(404, "Modul layanan tidak ditemukan")
    s_role = service_role_for(user, module)
    if s_role == "Auditor":
        raise HTTPException(403, "Peran Auditor hanya memiliki akses baca")

    rate = SERVICE_MODULES[module]
    is_admin = s_role in {"Kepala P2B", "Admin P2B"}
    is_finance = s_role in {"Kepala P2B", "Keuangan P2B"}
    is_mitra = s_role in {"Mitra Catering", "Mitra Travel"}

    # 1. Settings
    if payload.settings is not None and is_admin:
        st = db.get(ServiceSetting, module)
        clean_st = {
            "version": 2,
            "shareRate": rate,
            "paymentGrace": max(1, min(90, int(payload.settings.get("paymentGrace", 7)))),
            "shareGrace": max(1, min(90, int(payload.settings.get("shareGrace", 7)))),
            "updatedAt": UTC().isoformat(),
            "updatedBy": user.id,
        }
        if st:
            st.data = clean_st
            st.updated_at = UTC()
        else:
            db.add(ServiceSetting(module=module, data=clean_st))

    # 2. Partners
    if payload.partners is not None:
        for p in payload.partners:
            pid = str(p.get("id") or "").strip()
            if not pid:
                continue
            existing = db.get(ServicePartner, (module, pid))
            if is_admin:
                clean_p = dict(p)
                clean_p["id"] = pid
                clean_p["updatedAt"] = UTC().isoformat()
                if existing:
                    existing.data = clean_p
                    existing.updated_at = UTC()
                else:
                    db.add(ServicePartner(module=module, id=pid, data=clean_p))
            elif is_mitra and pid == user.identity and existing:
                updated_p = dict(existing.data)
                updated_p["catalog"] = p.get("catalog", [])
                updated_p["updatedAt"] = UTC().isoformat()
                existing.data = updated_p
                existing.updated_at = UTC()

    # 3. Orders
    if payload.orders is not None:
        for o in payload.orders:
            oid = str(o.get("id") or "").strip()
            if not oid:
                continue
            existing = db.get(ServiceOrder, (module, oid))
            clean_o = dict(o)
            clean_o["id"] = oid
            if module == "ticketing":
                clean_o["rate"] = 5

            if not existing:
                if not (is_admin or s_role == "Pemesan"):
                    continue
                if s_role == "Pemesan":
                    clean_o["type"] = user.identity or "Umum"
                    clean_o["status"] = "requested"
                    clean_o["partnerApproved"] = False
                    clean_o["payments"] = []
                    clean_o["settlements"] = []
                clean_o["createdBy"] = user.id
                db.add(
                    ServiceOrder(
                        module=module,
                        id=oid,
                        partner_id=str(clean_o.get("partnerId") or ""),
                        requester_type=str(clean_o.get("type") or "Umum"),
                        status=str(clean_o.get("status") or "requested"),
                        created_by=user.id,
                        data=clean_o,
                    )
                )
            else:
                prev = existing.data
                # Enforce scope per role
                if s_role == "Pemesan" and not (
                    prev.get("type") == user.identity or existing.created_by == user.id
                ):
                    continue
                if is_mitra and prev.get("partnerId") != user.identity:
                    continue
                # Prevent non-finance roles from self-verifying payments or settlements
                if not is_finance:
                    prev_pay = {p.get("id"): p for p in (prev.get("payments") or []) if isinstance(p, dict)}
                    new_pays = []
                    for p in clean_o.get("payments") or []:
                        pid = p.get("id")
                        if pid in prev_pay:
                            new_pays.append(prev_pay[pid])
                        else:
                            np = dict(p)
                            np["status"] = "pending"
                            np.pop("verifiedBy", None)
                            np.pop("verifiedAt", None)
                            new_pays.append(np)
                    clean_o["payments"] = new_pays

                    prev_set = {s.get("id"): s for s in (prev.get("settlements") or []) if isinstance(s, dict)}
                    new_sets = []
                    for s in clean_o.get("settlements") or []:
                        sid = s.get("id")
                        if sid in prev_set:
                            new_sets.append(prev_set[sid])
                        else:
                            ns = dict(s)
                            ns["status"] = "pending"
                            ns.pop("verifiedBy", None)
                            ns.pop("verifiedAt", None)
                            new_sets.append(ns)
                    clean_o["settlements"] = new_sets
                    if prev.get("status") != "closed" and clean_o.get("status") == "closed":
                        clean_o["status"] = prev.get("status")
                        clean_o["closedAt"] = None

                clean_o["createdBy"] = existing.created_by or user.id
                existing.partner_id = str(clean_o.get("partnerId") or "")
                existing.requester_type = str(clean_o.get("type") or "Umum")
                existing.status = str(clean_o.get("status") or "requested")
                existing.data = clean_o
                existing.updated_at = UTC()

    # 4. Maker-Checker Corrections (SiCanTik V2.1)
    if payload.corrections is not None and s_role in {"Kepala P2B", "Admin P2B"}:
        for c in payload.corrections:
            if not isinstance(c, dict):
                continue
            cid = str(c.get("id") or "").strip()
            if not cid:
                continue
            existing = db.get(ServiceCorrection, (module, cid))
            if s_role == "Kepala P2B":
                clean_c = dict(c)
                clean_c["id"] = cid
                status_val = str(clean_c.get("status") or "pending")
                if status_val not in {"pending", "approved", "rejected"}:
                    status_val = "pending"
                clean_c["status"] = status_val
                if existing:
                    existing.status = status_val
                    existing.data = clean_c
                    existing.updated_at = UTC()
                else:
                    db.add(
                        ServiceCorrection(
                            module=module,
                            id=cid,
                            status=status_val,
                            data=clean_c,
                        )
                    )
            elif s_role == "Admin P2B" and not existing:
                clean_c = dict(c)
                clean_c["id"] = cid
                clean_c["status"] = "pending"
                clean_c.pop("reviewer", None)
                clean_c.pop("decidedAt", None)
                clean_c.pop("note", None)
                db.add(
                    ServiceCorrection(
                        module=module,
                        id=cid,
                        status="pending",
                        data=clean_c,
                    )
                )

    # 5. Append-only Audit Entries
    if payload.audit is not None:
        existing_ext = {
            x
            for x in db.scalars(
                select(Audit.external_id).where(
                    Audit.module == module, Audit.external_id.is_not(None)
                )
            ).all()
        }
        for a in reversed(payload.audit[:100]):
            aid = str(a.get("id") or "").strip()
            if not aid or aid in existing_ext:
                continue
            existing_ext.add(aid)
            add_audit(
                db,
                user,
                str(a.get("action") or "AKSI"),
                module,
                str(a.get("target") or "Sistem"),
                {
                    "text": str(a.get("detail") or "")[:500],
                    "at": str(a.get("at") or UTC().isoformat()),
                    "actor": str(a.get("actor") or f"{s_role} • {user.name}"),
                },
                external_id=aid,
                actor_label=f"{s_role} • {user.name}",
            )

    db.commit()
    return {"ok": True, "saved_at": UTC().isoformat()}


@app.post("/api/service/{module}/seed")
def seed_service_module(
    module: str,
    payload: ServiceStateInput,
    user: User = Depends(auth),
    db: Session = Depends(dbget),
):
    if module not in SERVICE_MODULES:
        raise HTTPException(404, "Modul layanan tidak ditemukan")
    s_role = service_role_for(user, module)
    if s_role not in {"Kepala P2B", "Admin P2B"}:
        raise HTTPException(403, "Hanya Kepala P2B atau Admin P2B yang dapat memuat data contoh")
    return save_service_state(module, payload, user, db)


# ==========================================================================
# SiCAKeP v1.5 State & Seed APIs
# ==========================================================================
@app.get("/api/sicakep/state")
def get_sicakep_state(user: User = Depends(auth), db: Session = Depends(dbget)):
    sc_role = sicakep_role_for(user)
    row = db.get(SicakepState, "main")
    state_data = normalize_sicakep(row.data) if row else blank_sicakep_state()
    has_data = bool(row) and any(len(state_data[c]) > 0 for c in SICAKEP_COLS)
    return {
        "user": serialize_user(user),
        "role": sc_role,
        "can_switch_role": user.role == "kepala",
        "read_only": user.role == "viewer",
        "has_data": has_data,
        "state": state_data,
    }


@app.put("/api/sicakep/state")
def save_sicakep_state(
    payload: SicakepStateInput,
    user: User = Depends(auth),
    db: Session = Depends(dbget),
):
    sc_role = sicakep_role_for(user)
    if user.role == "viewer":
        raise HTTPException(403, "Peran Pembaca / Auditor hanya memiliki akses baca")
    if payload.state is None:
        raise HTTPException(422, "State SiCAKeP wajib dikirim")
    clean_state = normalize_sicakep(payload.state)

    row = db.get(SicakepState, "main")
    if row:
        row.data = clean_state
        row.updated_by = user.id
        row.updated_at = UTC()
    else:
        db.add(SicakepState(id="main", data=clean_state, updated_by=user.id))

    # Append-only Audit Entries from SiCAKeP
    existing_ext = {
        x
        for x in db.scalars(
            select(Audit.external_id).where(
                Audit.module == "sicakep", Audit.external_id.is_not(None)
            )
        ).all()
    }
    for a in reversed(clean_state.get("audit", [])[:100]):
        if not isinstance(a, dict):
            continue
        aid = str(a.get("id") or "").strip()
        if not aid or aid in existing_ext:
            continue
        existing_ext.add(aid)
        add_audit(
            db,
            user,
            str(a.get("action") or "AKSI"),
            "sicakep",
            str(a.get("ref") or a.get("type") or "Sistem"),
            {
                "text": f"{a.get('type', '')} — {a.get('detail', '')}"[:500].strip(" —"),
                "at": str(a.get("time") or UTC().isoformat()),
                "actor": str(a.get("role") or f"{sc_role} • {user.name}"),
            },
            external_id=aid,
            actor_label=f"{sc_role} • {user.name}",
        )

    db.commit()
    return {"ok": True, "saved_at": UTC().isoformat()}


@app.post("/api/sicakep/seed")
def seed_sicakep_state(
    payload: SicakepStateInput | None = None,
    user: User = Depends(auth),
    db: Session = Depends(dbget),
):
    sicakep_role_for(user)
    if user.role not in {"kepala", "perencana"}:
        raise HTTPException(403, "Hanya Kepala P2B atau Perencana yang dapat memuat/mengimpor data SiCAKeP")
    clean_state = (
        normalize_sicakep(payload.state)
        if payload and payload.state is not None
        else default_sicakep_seed()
    )
    row = db.get(SicakepState, "main")
    if row:
        row.data = clean_state
        row.updated_by = user.id
        row.updated_at = UTC()
    else:
        db.add(SicakepState(id="main", data=clean_state, updated_by=user.id))
    add_audit(
        db,
        user,
        "seed_sicakep",
        "sicakep",
        "main",
        {"text": "Data SiCAKeP dimuat ke server", "demo": clean_state.get("demo", False)},
    )
    db.commit()
    return {"ok": True, "state": clean_state}


# ==========================================================================
# Unified Executive Dashboard, Public API & Audit Log
# ==========================================================================
@app.get("/api/dashboard")
def dashboard(user: User = Depends(auth), db: Session = Depends(dbget)):
    if user.role in EXTERNAL_ROLES:
        raise HTTPException(403, "Dashboard eksekutif khusus staf dan pimpinan P2B")

    rows = [
        r
        for r in db.scalars(select(Record).where(Record.module.in_(BASE_OPS))).all()
        if can(user, r.module, r.division)
    ]
    today_dt = TODAY_WIB()
    today_str = today_dt.isoformat()
    in_30 = (today_dt + timedelta(days=30)).isoformat()

    out: dict[str, Any] = {
        "counts": {},
        "income": 0.0,
        "expense": 0.0,
        "receivables": 0.0,
        "overdue": 0.0,
        "contracts_due": [],
        "bills_due": [],
        "rooms_occupied": 0,
        "rooms_booked": 0,
        "laundry_by_site": {},
        "division_summary": {},
        "contacts_count": db.scalar(
            select(func.count()).select_from(Record).where(Record.module == "kontak")
        )
        or 0,
    }

    for r in rows:
        d = r.data
        mod = r.module
        out["counts"][mod] = out["counts"].get(mod, 0) + 1
        div = out["division_summary"].setdefault(
            r.division, {"records": 0, "income": 0.0, "expense": 0.0, "receivables": 0.0}
        )
        div["records"] += 1
        if mod in {"laundry", "rumah_transaksi", "kantin"}:
            amount = float(d.get("amount") or 0)
            direction = d.get("type", "")
            if direction in {"income", "Pendapatan", "Masuk"}:
                out["income"] += amount
                div["income"] += amount
            if direction in {"expense", "Pengeluaran", "Keluar"}:
                out["expense"] += amount
                div["expense"] += amount
            if mod == "laundry":
                site = d.get("site", "lainnya")
                x = out["laundry_by_site"].setdefault(site, {"income": 0.0, "expense": 0.0})
                if direction == "income":
                    x["income"] += amount
                elif direction == "expense":
                    x["expense"] += amount
        if mod == "tagihan":
            amount = float(d.get("amount") or 0)
            paid = sum(
                float(p.get("amount") or 0)
                for p in d.get("payments", [])
                if isinstance(p, dict)
            )
            due = max(0.0, amount - paid)
            out["receivables"] += due
            div["receivables"] += due
            if due and d.get("due", "") < today_str:
                out["overdue"] += due
            if due and d.get("due", "") <= in_30:
                out["bills_due"].append(
                    {"number": d.get("number"), "due": d.get("due"), "amount": due}
                )
        if mod == "pks" and d.get("stage", "active") not in {"draft", "terminated"}:
            end = d.get("end", "")
            if end and end <= in_30:
                out["contracts_due"].append(
                    {"title": d.get("title"), "partner": d.get("partner"), "end": end}
                )
        if mod == "rumah_reservasi" and d.get("start", "") <= today_str < d.get("end", ""):
            if d.get("status") == "Check-in":
                out["rooms_occupied"] += 1
            if d.get("status") == "Dipesan":
                out["rooms_booked"] += 1

    # Aggregate Catering, Ticketing & SiCAKeP live into P2B Executive Dashboard
    catering_sum = summarize_service(db, "catering")
    ticketing_sum = summarize_service(db, "ticketing")
    sicakep_sum = summarize_sicakep(db)
    out["catering"] = catering_sum
    out["ticketing"] = ticketing_sum
    out["sicakep"] = sicakep_sum

    kom = out["division_summary"].setdefault(
        "komersial", {"records": 0, "income": 0.0, "expense": 0.0, "receivables": 0.0}
    )
    kom["records"] += catering_sum["orders_active"] + ticketing_sum["orders_active"]
    kom["income"] += catering_sum["share_remitted"] + ticketing_sum["share_remitted"]
    kom["receivables"] += (
        catering_sum["share_remaining"] + ticketing_sum["share_remaining"]
    )

    out["combined"] = {
        "total_income_including_shares": out["income"]
        + catering_sum["share_remitted"]
        + ticketing_sum["share_remitted"],
        "total_share_earned": catering_sum["share_earned"] + ticketing_sum["share_earned"],
        "total_share_remitted": catering_sum["share_remitted"] + ticketing_sum["share_remitted"],
        "total_share_remaining": catering_sum["share_remaining"] + ticketing_sum["share_remaining"],
        "total_service_gross": catering_sum["gross"] + ticketing_sum["gross"],
        "total_service_receivables": catering_sum["receivables"] + ticketing_sum["receivables"],
        "total_pending_verifications": catering_sum["pending_verifications"]
        + ticketing_sum["pending_verifications"],
        "total_pending_corrections": catering_sum["pending_corrections"]
        + ticketing_sum["pending_corrections"],
    }
    return out


@app.post("/api/demo/seed-all")
def seed_all_demo(user: User = Depends(admin), db: Session = Depends(dbget)):
    """Populate realistic sample data across Control Center, Catering, Ticketing, and SiCAKeP."""
    t = TODAY_WIB()
    d = lambda offset: (t + timedelta(days=offset)).isoformat()
    created_counts = {"records": 0, "catering": 0, "ticketing": 0, "sicakep": 0}

    # Seed Control Center sample records if operational modules are empty
    if not db.scalar(
        select(func.count()).select_from(Record).where(Record.module.in_(BASE_OPS))
    ):
        demo_records = [
            (
                "pks",
                "komersial",
                {
                    "number": "PKS/P2B/2026/001",
                    "title": "Kemitraan Kantin Halal & QRIS Kampus 1",
                    "partner": "Koperasi Syariah Maliki Sejahtera",
                    "division": "komersial",
                    "start": d(-120),
                    "end": d(22),
                    "value": 180000000,
                    "stage": "active",
                    "pic": "Dr. Nihayatu Aslamatis Solekah",
                    "terms": "Bagi hasil 15% per bulan, pembayaran maksimal tanggal 10.",
                    "doc": "",
                },
            ),
            (
                "pks",
                "klinik",
                {
                    "number": "PKS/P2B/2026/002",
                    "title": "Kerja Sama Fasilitas Kesehatan BPJS & MCU Civitas",
                    "partner": "BPJS Kesehatan KC Malang",
                    "division": "klinik",
                    "start": d(-200),
                    "end": d(165),
                    "value": 420000000,
                    "stage": "active",
                    "pic": "dr. Ikrimah",
                    "terms": "Kapitasi bulanan dan layanan MCU berkala dosen/tendik.",
                    "doc": "",
                },
            ),
            (
                "tagihan",
                "komersial",
                {
                    "number": "INV/PKS/2026/014",
                    "contractId": "PKS/P2B/2026/001",
                    "division": "komersial",
                    "amount": 15000000,
                    "due": d(12),
                    "note": "Bagi hasil kantin bulan berjalan",
                    "payments": [{"date": d(-2), "amount": 5000000}],
                },
            ),
            (
                "laundry",
                "komersial",
                {
                    "date": d(-1),
                    "site": "k1p",
                    "type": "income",
                    "category": "Cuci Lipat Ma'had Putera",
                    "amount": 4850000,
                    "method": "QRIS",
                    "note": "Rekap mingguan cabang Kampus 1",
                },
            ),
            (
                "laundry",
                "komersial",
                {
                    "date": d(-1),
                    "site": "k3w",
                    "type": "income",
                    "category": "Cuci Setrika Ma'had Putri",
                    "amount": 6120000,
                    "method": "Transfer",
                    "note": "Rekap mingguan cabang Kampus 3 Putri",
                },
            ),
            (
                "laundry",
                "komersial",
                {
                    "date": d(-1),
                    "site": "k3p",
                    "type": "expense",
                    "category": "Deterjen & Perawatan Mesin",
                    "amount": 1450000,
                    "method": "Transfer",
                    "note": "Pengadaan bahan operasional",
                },
            ),
            (
                "rumah_reservasi",
                "komersial",
                {
                    "assetId": "K09",
                    "guest": "Prof. Dr. H. Ahmad Muzakki (Tamu Konferensi)",
                    "contact": "081234567890",
                    "start": d(-1),
                    "end": d(2),
                    "status": "Check-in",
                    "total": 1050000,
                    "note": "Kamar VIP Narasumber Seminar Nasional",
                },
            ),
            (
                "rumah_reservasi",
                "komersial",
                {
                    "assetId": "HB4",
                    "guest": "Fakultas Ekonomi — Workshop BLU",
                    "contact": "081298765432",
                    "start": d(0),
                    "end": d(1),
                    "status": "Dipesan",
                    "total": 1500000,
                    "note": "Terintegrasi konsumsi P2B Catering",
                },
            ),
            (
                "rumah_transaksi",
                "komersial",
                {
                    "date": d(-1),
                    "type": "Pendapatan",
                    "category": "Sewa Kamar VIP & Hall",
                    "bookingId": "K09",
                    "amount": 2550000,
                    "stage": "Lunas",
                    "note": "Pembayaran tamu konferensi",
                },
            ),
            (
                "kantin",
                "komersial",
                {
                    "date": d(-2),
                    "tenant": "Kantin Sehat Gedung B",
                    "type": "income",
                    "category": "Setoran Bagi Hasil Tenant",
                    "amount": 8750000,
                    "method": "QRIS",
                    "note": "Setoran rutin bulanan",
                },
            ),
            (
                "persewaan",
                "komersial",
                {
                    "asset": "Gedung Serbaguna / Auditorium",
                    "category": "Gedung",
                    "tenant": "Ikatan Alumni & Seminar Nasional",
                    "start": d(5),
                    "end": d(7),
                    "amount": 15000000,
                    "paid": 7500000,
                    "status": "Dipesan",
                    "note": "DP 50% diterima",
                },
            ),
            (
                "berita",
                "p2b",
                {
                    "title": "Layanan Terpadu P2B UIN Malang: Pemesanan Fasilitas, Katering, dan Perjalanan Dinas Online",
                    "date": d(0),
                    "summary": "Sivitas akademika, unit kerja, dan masyarakat kini dapat mengakses informasi layanan enam divisi, reservasi Rumah Singgah, sewa ruang, katering kegiatan, serta perjalanan dinas melalui portal resmi P2B.",
                    "link": "https://uin-malang.ac.id",
                    "published": True,
                },
            ),
            (
                "berita",
                "p2b",
                {
                    "title": "Peningkatan Layanan Rumah Singgah, Maliki Laundry, dan Kemitraan BLU 2026",
                    "date": d(-4),
                    "summary": "Pusat Pengembangan Bisnis terus meningkatkan kualitas layanan penginapan Rumah Singgah, cabang Maliki Laundry, pemesanan katering, serta perjalanan dinas bagi sivitas akademika dan mitra.",
                    "link": "https://uin-malang.ac.id",
                    "published": True,
                },
            ),
        ]
        for mod, div, data in demo_records:
            db.add(
                Record(
                    module=mod,
                    division=div,
                    data=data,
                    created_by=user.id,
                    updated_by=user.id,
                )
            )
            created_counts["records"] += 1

    # Seed Catering demo partners & orders if empty
    if not db.scalar(
        select(func.count())
        .select_from(ServicePartner)
        .where(ServicePartner.module == "catering")
    ):
        cat_partners = [
            {
                "id": "M1",
                "name": "CV Berkah Boga Maliki",
                "pic": "Hj. Siti Rahmawati",
                "phone": "0812-3344-5566",
                "address": "Jl. Dinoyo Permai No. 12, Malang",
                "contract": "PKS/P2B/CTR/2026/01",
                "expiry": d(300),
                "bank": "BSI 7123456789 a.n. CV Berkah Boga",
                "active": True,
                "catalog": [
                    {
                        "id": "C1",
                        "kind": "Paket",
                        "name": "Nasi Kotak VIP Seminar (Ayam Bakar + Empal)",
                        "price": 38000,
                        "unit": "box",
                        "minOrder": 30,
                        "description": "Nasi putih, ayam bakar madu, empal suwir, urap, buah, kerupuk, air mineral.",
                        "active": True,
                    },
                    {
                        "id": "C2",
                        "kind": "Paket",
                        "name": "Snack Box Rapat Pimpinan (3 Kue + Kopi/Teh)",
                        "price": 18000,
                        "unit": "box",
                        "minOrder": 25,
                        "description": "Lemper ayam, risoles mayo, bolu kukus, air mineral.",
                        "active": True,
                    },
                    {
                        "id": "C3",
                        "kind": "Paket",
                        "name": "Prasmanan Tamu Kehormatan / Wisuda",
                        "price": 75000,
                        "unit": "porsi",
                        "minOrder": 50,
                        "description": "Menu lengkap prasmanan, soup, 2 lauk utama, salad, dessert, minuman hangat/dingin.",
                        "active": True,
                    },
                ],
            },
            {
                "id": "M2",
                "name": "Dapur Nusantara Halal Catering",
                "pic": "Ahmad Ridwan",
                "phone": "0856-7788-9900",
                "address": "Jl. Soekarno Hatta No. 45, Malang",
                "contract": "PKS/P2B/CTR/2026/02",
                "expiry": d(260),
                "bank": "BRI 0051-01-002345 a.n. Dapur Nusantara",
                "active": True,
                "catalog": [
                    {
                        "id": "C4",
                        "kind": "Paket",
                        "name": "Nasi Kotak Mahasiswa / Pelatihan",
                        "price": 26000,
                        "unit": "box",
                        "minOrder": 50,
                        "description": "Nasi, ayam krispi/rendang, capcay, sambal, kerupuk, air mineral.",
                        "active": True,
                    },
                    {
                        "id": "C5",
                        "kind": "Menu",
                        "name": "Coffee Break Full Day (2x Snack + Kopi/Teh)",
                        "price": 32000,
                        "unit": "orang",
                        "minOrder": 30,
                        "description": "Layanan coffee break pagi dan sore untuk workshop.",
                        "active": True,
                    },
                ],
            },
        ]
        for p in cat_partners:
            db.add(ServicePartner(module="catering", id=p["id"], data=p))
        cat_orders = [
            {
                "id": "OCAT01",
                "code": f"P2B/CTR/{t.year}/0001",
                "createdAt": UTC().isoformat(),
                "createdBy": user.id,
                "type": "Rektorat",
                "unit": "Biro AUPK & Rektorat",
                "requester": "Bagian Umum Rektorat",
                "contact": "0812-3456-1111",
                "event": "Rapat Kerja Pimpinan BLU 2026",
                "eventDate": d(-5),
                "eventTime": "11:30",
                "address": "Aula Gedung Rektorat Lt. 5",
                "partnerId": "M1",
                "items": [
                    {"id": "I1", "name": "Nasi Kotak VIP Seminar (Ayam Bakar + Empal)", "qty": 120, "price": 38000, "catalogId": "C1"},
                    {"id": "I2", "name": "Snack Box Rapat Pimpinan (3 Kue + Kopi/Teh)", "qty": 120, "price": 18000, "catalogId": "C2"},
                ],
                "discount": 220000,
                "deliveryFee": 100000,
                "terms": "Pembayaran maksimal H+7 setelah faktur terbit.",
                "dueDate": d(2),
                "status": "delivered",
                "partnerApproved": True,
                "approvedAt": UTC().isoformat(),
                "invoice": {"number": f"INV/P2B/{t.year}/0001", "issuedAt": d(-5), "dueDate": d(2)},
                "delivery": {"at": d(-5), "receiver": "Staf Protokol Rektorat", "note": "Terkirim tepat waktu & lengkap"},
                "payments": [
                    {
                        "id": "P1",
                        "amount": 6600000,
                        "at": d(-3),
                        "method": "Transfer",
                        "reference": "TRF-REK-2026001",
                        "status": "verified",
                        "verifiedBy": "Keuangan P2B",
                        "verifiedAt": UTC().isoformat(),
                    }
                ],
                "settlements": [],
                "closedAt": None,
            },
            {
                "id": "OCAT02",
                "code": f"P2B/CTR/{t.year}/0002",
                "createdAt": UTC().isoformat(),
                "createdBy": user.id,
                "type": "Fakultas",
                "unit": "Fakultas Sains & Teknologi",
                "requester": "Panitia Seminar Nasional",
                "contact": "0813-4455-2211",
                "event": "Konferensi Internasional Sains & Islam",
                "eventDate": d(4),
                "eventTime": "09:00",
                "address": "Auditorium Saintek Kampus 1",
                "partnerId": "M2",
                "items": [
                    {"id": "I3", "name": "Nasi Kotak Mahasiswa / Pelatihan", "qty": 250, "price": 26000, "catalogId": "C4"},
                ],
                "discount": 0,
                "deliveryFee": 150000,
                "terms": "DP 50% setelah konfirmasi, pelunasan H+7.",
                "dueDate": d(11),
                "status": "confirmed",
                "partnerApproved": True,
                "approvedAt": UTC().isoformat(),
                "invoice": None,
                "delivery": None,
                "payments": [],
                "settlements": [],
                "closedAt": None,
            },
        ]
        for o in cat_orders:
            db.add(
                ServiceOrder(
                    module="catering",
                    id=o["id"],
                    partner_id=o["partnerId"],
                    requester_type=o["type"],
                    status=o["status"],
                    created_by=user.id,
                    data=o,
                )
            )
            created_counts["catering"] += 1

    # Seed Ticketing demo partners & orders if empty
    if not db.scalar(
        select(func.count())
        .select_from(ServicePartner)
        .where(ServicePartner.module == "ticketing")
    ):
        trv_partners = [
            {
                "id": "M1",
                "name": "PT Maliki Nusantara Tour & Travel",
                "pic": "H. Fajar Hidayat",
                "phone": "0811-3600-8899",
                "address": "Jl. Veteran No. 18, Malang",
                "contract": "PKS/P2B/TRV/2026/01",
                "expiry": d(320),
                "bank": "Mandiri 144-00-9876543-2 a.n. PT Maliki Nusantara",
                "active": True,
                "catalog": [
                    {
                        "id": "T1",
                        "kind": "Tiket Pesawat",
                        "name": "Tiket Pesawat PP Malang/Surabaya – Jakarta (Ekonomi)",
                        "price": 2250000,
                        "unit": "orang",
                        "minOrder": 1,
                        "description": "Termasuk bagasi 20kg, fleksibel jadwal dinas.",
                        "active": True,
                    },
                    {
                        "id": "T2",
                        "kind": "Tiket Kereta",
                        "name": "Tiket Kereta Api Eksekutif Malang – Jakarta / Yogyakarta",
                        "price": 650000,
                        "unit": "orang",
                        "minOrder": 1,
                        "description": "KA Gajayana / Malabar / Malioboro Ekspres kelas eksekutif.",
                        "active": True,
                    },
                    {
                        "id": "T3",
                        "kind": "Tiket Kapal Laut",
                        "name": "Tiket Kapal Laut Surabaya – Makassar / Balikpapan",
                        "price": 550000,
                        "unit": "orang",
                        "minOrder": 1,
                        "description": "Pelayaran PELNI / Dharma Lautan kelas kabin atau ekonomi.",
                        "active": True,
                    },
                    {
                        "id": "T4",
                        "kind": "Tiket Bus",
                        "name": "Tiket Bus Eksekutif Malang – Jakarta / Semarang / Bali",
                        "price": 320000,
                        "unit": "orang",
                        "minOrder": 1,
                        "description": "Armada eksekutif AC, reclining seat, dan layanan makan.",
                        "active": True,
                    },
                    {
                        "id": "T5",
                        "kind": "Voucher Hotel",
                        "name": "Voucher Hotel Bintang 4 Jakarta / Yogyakarta (Deluxe)",
                        "price": 1150000,
                        "unit": "kamar/malam",
                        "minOrder": 1,
                        "description": "Termasuk sarapan untuk 2 orang & Wi-Fi.",
                        "active": True,
                    },
                    {
                        "id": "T6",
                        "kind": "Sewa Kendaraan",
                        "name": "HiAce Commuter + Driver + BBM (Dalam/Luar Kota)",
                        "price": 1650000,
                        "unit": "hari",
                        "minOrder": 1,
                        "description": "Kapasitas 14 kursi, cocok untuk kunjungan kerja / tamu kampus.",
                        "active": True,
                    },
                ],
            }
        ]
        for p in trv_partners:
            db.add(ServicePartner(module="ticketing", id=p["id"], data=p))
        trv_orders = [
            {
                "id": "OTRV01",
                "code": f"P2B/TRV/{t.year}/0001",
                "createdAt": UTC().isoformat(),
                "createdBy": user.id,
                "service": "Tiket Pesawat",
                "origin": "Surabaya (SUB)",
                "travelers": "Tim Akreditasi Pascasarjana (4 Orang)",
                "endDate": d(-1),
                "deadline": f"{d(-6)}T16:00",
                "travelNotes": "Garuda / Citilink pagi, bagasi standar.",
                "rate": 5,
                "bookingRef": "PNR-UIN88X",
                "type": "Pascasarjana",
                "unit": "Sekolah Pascasarjana",
                "requester": "Kasubag TU Pascasarjana",
                "contact": "0812-9000-4455",
                "event": "Rapat Koordinasi Kemenag RI Jakarta",
                "eventDate": d(-4),
                "eventTime": "07:00",
                "address": "Jakarta Pusat (CGK)",
                "partnerId": "M1",
                "items": [
                    {"id": "TI1", "name": "Tiket Pesawat PP Malang/Surabaya – Jakarta (Ekonomi)", "qty": 4, "price": 2250000, "catalogId": "T1"},
                    {"id": "TI2", "name": "Voucher Hotel Bintang 4 Jakarta / Yogyakarta (Deluxe)", "qty": 4, "price": 1150000, "catalogId": "T5"},
                ],
                "discount": 0,
                "deliveryFee": 0,
                "terms": "Pembayaran maksimal H+7 setelah tiket issued.",
                "dueDate": d(3),
                "status": "delivered",
                "partnerApproved": True,
                "approvedAt": UTC().isoformat(),
                "invoice": {"number": f"INV/P2B/TRV/{t.year}/0001", "issuedAt": d(-5), "dueDate": d(3)},
                "delivery": {"at": d(-5), "receiver": "Kasubag TU Pascasarjana", "note": "E-ticket & voucher hotel terkirim"},
                "payments": [
                    {
                        "id": "TP1",
                        "amount": 13600000,
                        "at": d(-2),
                        "method": "Transfer",
                        "reference": "TRF-PASCA-001",
                        "status": "verified",
                        "verifiedBy": "Keuangan P2B",
                        "verifiedAt": UTC().isoformat(),
                    }
                ],
                "settlements": [],
                "closedAt": None,
            }
        ]
        for o in trv_orders:
            db.add(
                ServiceOrder(
                    module="ticketing",
                    id=o["id"],
                    partner_id=o["partnerId"],
                    requester_type=o["type"],
                    status=o["status"],
                    created_by=user.id,
                    data=o,
                )
            )
            created_counts["ticketing"] += 1

    sc_row = db.get(SicakepState, "main")
    sc_has_data = bool(sc_row) and any(
        len((sc_row.data or {}).get(col) or []) > 0 for col in SICAKEP_COLS
    )
    if not sc_has_data:
        seed_sc = default_sicakep_seed()
        if sc_row:
            sc_row.data = seed_sc
            sc_row.updated_by = user.id
            sc_row.updated_at = UTC()
        else:
            db.add(SicakepState(id="main", data=seed_sc, updated_by=user.id))
        created_counts["sicakep"] = 1

    add_audit(db, user, "seed_demo_all", "system", "demo", created_counts)
    db.commit()
    return {"ok": True, "created": created_counts}


@app.get("/api/public")
def public_data(db: Session = Depends(dbget)):
    news = db.scalars(
        select(Record)
        .where(Record.module == "berita")
        .order_by(Record.created_at.desc())
        .limit(20)
    ).all()
    today_str = TODAY_WIB().isoformat()

    def public_catalog(module: str) -> list[dict[str, Any]]:
        rows = db.scalars(
            select(ServicePartner)
            .where(ServicePartner.module == module)
            .order_by(ServicePartner.id.asc())
        ).all()
        out_list = []
        for p in rows:
            d = p.data
            if not d.get("active", True) or str(d.get("expiry", "9999-12-31")) < today_str:
                continue
            active_items = [c for c in (d.get("catalog") or []) if c.get("active", True)]
            out_list.append(
                {
                    "id": p.id,
                    "name": d.get("name", ""),
                    "pic": d.get("pic", ""),
                    "phone": d.get("phone", ""),
                    "contract": d.get("contract", ""),
                    "catalog": active_items,
                }
            )
        return out_list

    return {
        "news": [
            {"id": n.id, **n.data}
            for n in news
            if n.data.get("published", False)
        ],
        "catering_partners": public_catalog("catering"),
        "ticketing_partners": public_catalog("ticketing"),
    }


@app.get("/api/public/availability")
def public_availability(month: str | None = None, db: Session = Depends(dbget)):
    """Return privacy-safe booked/occupied date ranges for public availability calendars."""
    m = (month or TODAY_WIB().isoformat()[:7])[:7]

    def active_ranges(module_name: str, key_field: str) -> list[dict[str, str]]:
        rows = db.scalars(select(Record).where(Record.module == module_name)).all()
        out = []
        for r in rows:
            d = r.data
            st = str(d.get("status") or "")
            if st in {"Dibatalkan", "Batal"}:
                continue
            start = str(d.get("start") or "")[:10]
            end = str(d.get("end") or "")[:10]
            if not start or not end:
                continue
            # Include bookings that overlap the requested month (or all if month invalid)
            if len(m) == 7 and (end <= f"{m}-01" or start > f"{m}-31"):
                continue
            out.append(
                {
                    "key": str(d.get(key_field) or ""),
                    "start": start,
                    "end": end,
                    "status": st,
                }
            )
        return out

    return {
        "month": m,
        "rumah_singgah": active_ranges("rumah_reservasi", "assetId"),
        "persewaan": active_ranges("persewaan", "asset"),
    }


@app.post("/api/public/contact")
def submit_public_contact(item: PublicContactInput, db: Session = Depends(dbget)):
    r = Record(
        module="kontak",
        division="p2b",
        data={
            "date": TODAY_WIB().isoformat(),
            "name": item.name.strip(),
            "email": item.email.strip(),
            "subject": item.subject.strip(),
            "message": item.message.strip(),
            "status": "Baru",
        },
        created_by=None,
        updated_by=None,
    )
    db.add(r)
    db.flush()
    add_audit(db, None, "public_contact", "kontak", r.id, {"subject": item.subject.strip()})
    db.commit()
    return {"ok": True, "id": r.id}


# ==========================================================================
# Public Booking & Order Tracking APIs (No Login Required for Customers)
# ==========================================================================
class PublicRumahBooking(BaseModel):
    roomType: str = Field(min_length=2, max_length=150)
    assetId: str = Field(default="AUTO", max_length=20)
    guest: str = Field(min_length=2, max_length=150)
    contact: str = Field(min_length=6, max_length=60)
    email: str = Field(default="", max_length=160)
    guestsCount: int = Field(default=1, ge=1, le=50)
    roomsCount: int = Field(default=1, ge=1, le=12)
    start: str = Field(min_length=10, max_length=20)
    end: str = Field(min_length=10, max_length=20)
    unitPrice: int = Field(ge=0, le=100000000)
    note: str = Field(default="", max_length=600)


class PublicPersewaanBooking(BaseModel):
    asset: str = Field(min_length=2, max_length=200)
    category: str = Field(default="Ruang", max_length=50)
    tenant: str = Field(min_length=2, max_length=150)
    contact: str = Field(min_length=6, max_length=60)
    email: str = Field(default="", max_length=160)
    eventName: str = Field(default="", max_length=200)
    start: str = Field(min_length=10, max_length=20)
    end: str = Field(min_length=10, max_length=20)
    unitPrice: int = Field(ge=0, le=500000000)
    note: str = Field(default="", max_length=600)


class PublicMerchBooking(BaseModel):
    product: str = Field(min_length=2, max_length=150)
    price: int = Field(ge=0, le=50000000)
    qty: int = Field(ge=1, le=1000)
    variant: str = Field(default="", max_length=100)
    buyer: str = Field(min_length=2, max_length=150)
    contact: str = Field(min_length=6, max_length=60)
    email: str = Field(default="", max_length=160)
    deliveryMethod: str = Field(default="Ambil di Kantor P2B", max_length=80)
    note: str = Field(default="", max_length=600)


class PublicServiceItem(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    qty: int = Field(ge=1, le=100000)
    price: int = Field(ge=0, le=500000000)
    catalogId: str = Field(default="", max_length=60)


class PublicCateringBooking(BaseModel):
    type: str = Field(default="Umum", max_length=40)
    unit: str = Field(min_length=2, max_length=150)
    requester: str = Field(min_length=2, max_length=120)
    contact: str = Field(min_length=6, max_length=60)
    event: str = Field(min_length=2, max_length=200)
    eventDate: str = Field(min_length=10, max_length=20)
    eventTime: str = Field(default="11:30", max_length=20)
    address: str = Field(min_length=2, max_length=300)
    partnerId: str = Field(default="", max_length=60)
    items: list[PublicServiceItem] = Field(min_length=1, max_length=30)
    note: str = Field(default="", max_length=600)


class PublicTicketingBooking(BaseModel):
    type: str = Field(default="Umum", max_length=40)
    unit: str = Field(min_length=2, max_length=150)
    requester: str = Field(min_length=2, max_length=120)
    contact: str = Field(min_length=6, max_length=60)
    service: str = Field(default="Tiket Pesawat", max_length=80)
    origin: str = Field(min_length=2, max_length=150)
    address: str = Field(min_length=2, max_length=300)
    travelers: str = Field(min_length=2, max_length=1000)
    event: str = Field(min_length=2, max_length=200)
    eventDate: str = Field(min_length=10, max_length=20)
    eventTime: str = Field(default="08:00", max_length=20)
    endDate: str = Field(min_length=10, max_length=20)
    partnerId: str = Field(default="", max_length=60)
    items: list[PublicServiceItem] = Field(min_length=1, max_length=30)
    travelNotes: str = Field(default="", max_length=1000)


def _next_record_seq(db: Session, module: str) -> int:
    cnt = db.scalar(select(func.count()).select_from(Record).where(Record.module == module)) or 0
    return cnt + 1


def _next_service_seq(db: Session, module: str) -> int:
    rows = db.scalars(select(ServiceOrder).where(ServiceOrder.module == module)).all()
    max_seq = 0
    for row in rows:
        code = str(row.data.get("code") or "")
        parts = code.split("/")
        if parts and parts[-1].isdigit():
            max_seq = max(max_seq, int(parts[-1]))
    return max(max_seq, len(rows)) + 1


@app.post("/api/public/book/rumah-singgah")
def public_book_rumah_singgah(item: PublicRumahBooking, db: Session = Depends(dbget)):
    try:
        d_start = date.fromisoformat(item.start[:10])
        d_end = date.fromisoformat(item.end[:10])
    except Exception:
        raise HTTPException(422, "Format tanggal tidak valid")
    nights = (d_end - d_start).days
    if nights < 1:
        raise HTTPException(422, "Tanggal check-out harus setelah tanggal check-in")

    # Auto-assign an available room matching the requested room type
    chosen = item.assetId.strip()
    if not chosen or chosen == "AUTO":
        is_vip = "vip" in item.roomType.lower() or "family" in item.roomType.lower()
        candidates = (
            [f"K{i:02d}" for i in range(9, 13)]
            if is_vip
            else [f"K{i:02d}" for i in range(1, 9)]
        )
        chosen = ""
        for cand in candidates:
            try:
                overlap(
                    db,
                    "rumah_reservasi",
                    {"assetId": cand, "start": item.start[:10], "end": item.end[:10], "status": "Dipesan"},
                )
                chosen = cand
                break
            except HTTPException:
                continue
        if not chosen:
            raise HTTPException(
                409,
                "Seluruh kamar untuk tipe dan tanggal tersebut sudah terpesan. Silakan pilih tanggal atau tipe kamar lain.",
            )
    else:
        overlap(
            db,
            "rumah_reservasi",
            {"assetId": chosen, "start": item.start[:10], "end": item.end[:10], "status": "Dipesan"},
        )

    seq = _next_record_seq(db, "rumah_reservasi")
    code = f"RSV-{TODAY_WIB().year}-{seq:04d}"
    total = int(nights * item.unitPrice * item.roomsCount)
    note_parts = [f"Kode: {code}", f"Tipe: {item.roomType}", f"Tamu: {item.guestsCount} orang"]
    if item.roomsCount > 1:
        note_parts.append(f"Jumlah kamar: {item.roomsCount}")
    if item.email.strip():
        note_parts.append(f"Email: {item.email.strip()}")
    if item.note.strip():
        note_parts.append(item.note.strip())

    data = {
        "code": code,
        "assetId": chosen,
        "roomType": item.roomType.strip(),
        "guest": item.guest.strip(),
        "contact": item.contact.strip(),
        "email": item.email.strip(),
        "start": item.start[:10],
        "end": item.end[:10],
        "status": "Dipesan",
        "total": total,
        "source": "Publik",
        "note": " • ".join(note_parts),
    }
    r = Record(module="rumah_reservasi", division="komersial", data=data, created_by=None, updated_by=None)
    db.add(r)
    db.flush()
    add_audit(
        db,
        None,
        "public_booking",
        "rumah_reservasi",
        code,
        {"text": f"Reservasi {chosen} ({item.start[:10]} s/d {item.end[:10]}) oleh {item.guest.strip()}"},
        actor_label=f"Pemesan Publik • {item.guest.strip()}",
    )
    db.commit()
    return {
        "ok": True,
        "code": code,
        "assetId": chosen,
        "nights": nights,
        "total": total,
        "status": "Dipesan",
    }


@app.post("/api/public/book/persewaan")
def public_book_persewaan(item: PublicPersewaanBooking, db: Session = Depends(dbget)):
    try:
        d_start = date.fromisoformat(item.start[:10])
        d_end = date.fromisoformat(item.end[:10])
    except Exception:
        raise HTTPException(422, "Format tanggal tidak valid")
    days = (d_end - d_start).days
    if days < 1:
        raise HTTPException(422, "Tanggal selesai harus setelah tanggal mulai")

    overlap(
        db,
        "persewaan",
        {"asset": item.asset.strip(), "start": item.start[:10], "end": item.end[:10], "status": "Dipesan"},
    )

    seq = _next_record_seq(db, "persewaan")
    code = f"SEWA-{TODAY_WIB().year}-{seq:04d}"
    total = int(days * item.unitPrice)
    note_parts = [f"Kode: {code}", f"Kontak: {item.contact.strip()}"]
    if item.eventName.strip():
        note_parts.append(f"Kegiatan: {item.eventName.strip()}")
    if item.email.strip():
        note_parts.append(f"Email: {item.email.strip()}")
    if item.note.strip():
        note_parts.append(item.note.strip())

    data = {
        "code": code,
        "asset": item.asset.strip(),
        "category": item.category.strip() or "Ruang",
        "tenant": item.tenant.strip(),
        "contact": item.contact.strip(),
        "start": item.start[:10],
        "end": item.end[:10],
        "amount": total,
        "paid": 0,
        "status": "Dipesan",
        "source": "Publik",
        "note": " • ".join(note_parts),
    }
    r = Record(module="persewaan", division="komersial", data=data, created_by=None, updated_by=None)
    db.add(r)
    db.flush()
    add_audit(
        db,
        None,
        "public_booking",
        "persewaan",
        code,
        {"text": f"Sewa {item.asset.strip()} ({item.start[:10]} s/d {item.end[:10]}) oleh {item.tenant.strip()}"},
        actor_label=f"Pemesan Publik • {item.tenant.strip()}",
    )
    db.commit()
    return {"ok": True, "code": code, "days": days, "total": total, "status": "Dipesan"}


@app.post("/api/public/book/merchandise")
def public_book_merchandise(item: PublicMerchBooking, db: Session = Depends(dbget)):
    seq = _next_record_seq(db, "pesanan_merch")
    code = f"MRCH-{TODAY_WIB().year}-{seq:04d}"
    total = int(item.price * item.qty)
    data = {
        "code": code,
        "date": TODAY_WIB().isoformat(),
        "product": item.product.strip(),
        "variant": item.variant.strip() or "Standar",
        "qty": item.qty,
        "price": item.price,
        "total": total,
        "buyer": item.buyer.strip(),
        "contact": item.contact.strip(),
        "email": item.email.strip(),
        "deliveryMethod": item.deliveryMethod.strip(),
        "status": "Menunggu Konfirmasi",
        "note": item.note.strip(),
    }
    r = Record(module="pesanan_merch", division="komersial", data=data, created_by=None, updated_by=None)
    db.add(r)
    db.flush()
    add_audit(
        db,
        None,
        "public_booking",
        "pesanan_merch",
        code,
        {"text": f"Pesanan {item.product.strip()} x{item.qty} oleh {item.buyer.strip()}"},
        actor_label=f"Pemesan Publik • {item.buyer.strip()}",
    )
    db.commit()
    return {"ok": True, "code": code, "total": total, "status": "Menunggu Konfirmasi"}


@app.post("/api/public/book/catering")
def public_book_catering(item: PublicCateringBooking, db: Session = Depends(dbget)):
    req_type = item.type if item.type in PEMESAN_UNITS else "Umum"
    partner_id = item.partnerId.strip()
    if not partner_id:
        first_p = db.scalar(
            select(ServicePartner).where(ServicePartner.module == "catering").order_by(ServicePartner.id.asc())
        )
        partner_id = first_p.id if first_p else "M1"

    seq = _next_service_seq(db, "catering")
    code = f"P2B/CTR/{TODAY_WIB().year}/{seq:04d}"
    oid = "O" + uuid.uuid4().hex[:8].upper()
    try:
        due = (date.fromisoformat(item.eventDate[:10]) + timedelta(days=7)).isoformat()
    except Exception:
        due = (TODAY_WIB() + timedelta(days=10)).isoformat()

    items_list = [
        {
            "id": f"I{idx + 1}",
            "name": it.name.strip(),
            "qty": it.qty,
            "price": it.price,
            "catalogId": it.catalogId.strip(),
        }
        for idx, it in enumerate(item.items)
    ]
    total = sum(it["qty"] * it["price"] for it in items_list)
    order_data = {
        "id": oid,
        "code": code,
        "createdAt": UTC().isoformat(),
        "createdBy": "public",
        "type": req_type,
        "unit": item.unit.strip(),
        "requester": item.requester.strip(),
        "contact": item.contact.strip(),
        "event": item.event.strip(),
        "eventDate": item.eventDate[:10],
        "eventTime": item.eventTime.strip() or "11:30",
        "address": item.address.strip(),
        "partnerId": partner_id,
        "items": items_list,
        "discount": 0,
        "deliveryFee": 0,
        "terms": item.note.strip() or "Harga sesuai menu dan jumlah. Pembayaran sesuai faktur resmi P2B.",
        "dueDate": due,
        "status": "requested",
        "partnerApproved": False,
        "approvedAt": None,
        "invoice": None,
        "delivery": None,
        "payments": [],
        "settlements": [],
        "closedAt": None,
    }
    db.add(
        ServiceOrder(
            module="catering",
            id=oid,
            partner_id=partner_id,
            requester_type=req_type,
            status="requested",
            created_by="public",
            data=order_data,
        )
    )
    add_audit(
        db,
        None,
        "PESANAN PUBLIK",
        "catering",
        oid,
        {
            "text": f"{code}: {item.unit.strip()} • {item.event.strip()} (Rp {total:,})",
            "at": UTC().isoformat(),
            "actor": f"Pemesan Publik • {item.requester.strip()}",
        },
        external_id="A" + uuid.uuid4().hex[:8].upper(),
        actor_label=f"Pemesan Publik • {item.requester.strip()}",
    )
    db.commit()
    return {"ok": True, "code": code, "total": total, "status": "Permintaan baru"}


@app.post("/api/public/book/ticketing")
def public_book_ticketing(item: PublicTicketingBooking, db: Session = Depends(dbget)):
    req_type = item.type if item.type in PEMESAN_UNITS else "Umum"
    if item.endDate[:10] < item.eventDate[:10]:
        raise HTTPException(422, "Tanggal kembali tidak boleh sebelum tanggal berangkat")

    partner_id = item.partnerId.strip()
    if not partner_id:
        first_p = db.scalar(
            select(ServicePartner).where(ServicePartner.module == "ticketing").order_by(ServicePartner.id.asc())
        )
        partner_id = first_p.id if first_p else "M1"

    seq = _next_service_seq(db, "ticketing")
    code = f"P2B/TRV/{TODAY_WIB().year}/{seq:04d}"
    oid = "O" + uuid.uuid4().hex[:8].upper()
    try:
        ev_d = date.fromisoformat(item.eventDate[:10])
        due = (ev_d + timedelta(days=7)).isoformat()
        deadline = f"{(ev_d - timedelta(days=1)).isoformat()}T16:00"
    except Exception:
        due = (TODAY_WIB() + timedelta(days=10)).isoformat()
        deadline = f"{(TODAY_WIB() + timedelta(days=2)).isoformat()}T16:00"

    items_list = [
        {
            "id": f"TI{idx + 1}",
            "name": it.name.strip(),
            "qty": it.qty,
            "price": it.price,
            "catalogId": it.catalogId.strip(),
        }
        for idx, it in enumerate(item.items)
    ]
    total = sum(it["qty"] * it["price"] for it in items_list)
    order_data = {
        "id": oid,
        "code": code,
        "createdAt": UTC().isoformat(),
        "createdBy": "public",
        "service": item.service.strip(),
        "origin": item.origin.strip(),
        "travelers": item.travelers.strip(),
        "endDate": item.endDate[:10],
        "deadline": deadline,
        "travelNotes": item.travelNotes.strip() or "—",
        "rate": 5,
        "bookingRef": "",
        "type": req_type,
        "unit": item.unit.strip(),
        "requester": item.requester.strip(),
        "contact": item.contact.strip(),
        "event": item.event.strip(),
        "eventDate": item.eventDate[:10],
        "eventTime": item.eventTime.strip() or "08:00",
        "address": item.address.strip(),
        "partnerId": partner_id,
        "items": items_list,
        "discount": 0,
        "deliveryFee": 0,
        "terms": "Harga sesuai layanan dan jumlah. Pembayaran sesuai faktur resmi P2B.",
        "dueDate": due,
        "status": "requested",
        "partnerApproved": False,
        "approvedAt": None,
        "invoice": None,
        "delivery": None,
        "payments": [],
        "settlements": [],
        "closedAt": None,
    }
    db.add(
        ServiceOrder(
            module="ticketing",
            id=oid,
            partner_id=partner_id,
            requester_type=req_type,
            status="requested",
            created_by="public",
            data=order_data,
        )
    )
    add_audit(
        db,
        None,
        "PESANAN PUBLIK",
        "ticketing",
        oid,
        {
            "text": f"{code}: {item.service.strip()} • {item.unit.strip()} (Rp {total:,})",
            "at": UTC().isoformat(),
            "actor": f"Pemesan Publik • {item.requester.strip()}",
        },
        external_id="A" + uuid.uuid4().hex[:8].upper(),
        actor_label=f"Pemesan Publik • {item.requester.strip()}",
    )
    db.commit()
    return {"ok": True, "code": code, "total": total, "status": "Permintaan baru"}


@app.get("/api/public/track/{code:path}")
def track_public_order(code: str, db: Session = Depends(dbget)):
    target = code.strip().upper()
    if not target:
        raise HTTPException(400, "Masukkan kode pesanan")

    # Search Record-based bookings
    for mod_name, label in [
        ("rumah_reservasi", "Rumah Singgah"),
        ("persewaan", "Persewaan Ruang / Gedung"),
        ("pesanan_merch", "Merchandise Kampus"),
    ]:
        for r in db.scalars(select(Record).where(Record.module == mod_name)).all():
            d = r.data
            if str(d.get("code") or "").strip().upper() == target:
                return {
                    "found": True,
                    "code": d.get("code"),
                    "category": label,
                    "title": d.get("roomType") or d.get("asset") or d.get("product") or label,
                    "requester": d.get("guest") or d.get("tenant") or d.get("buyer") or "—",
                    "schedule": (
                        f"{d.get('start')} s/d {d.get('end')}"
                        if d.get("start")
                        else d.get("date", "—")
                    ),
                    "total": d.get("total") or d.get("amount") or 0,
                    "status": d.get("status", "Dipesan"),
                    "detail": (
                        f"Kamar {d.get('assetId')}"
                        if mod_name == "rumah_reservasi"
                        else f"Jumlah: {d.get('qty')} ({d.get('variant', 'Standar')})"
                        if mod_name == "pesanan_merch"
                        else d.get("category", "")
                    ),
                }

    # Search Catering & Ticketing PO codes
    status_labels = {
        "requested": "Permintaan baru (Menunggu Penawaran P2B)",
        "quoted": "Penawaran diterbitkan",
        "confirmed": "Dikonfirmasi P2B",
        "preparing": "Sedang diproses mitra",
        "delivered": "Terkirim / Tiket terbit",
        "closed": "Selesai",
        "cancelled": "Dibatalkan",
    }
    for svc_mod, label in [("catering", "Catering Kampus"), ("ticketing", "Ticketing & Travel")]:
        for o in db.scalars(select(ServiceOrder).where(ServiceOrder.module == svc_mod)).all():
            d = o.data
            if str(d.get("code") or "").strip().upper() == target:
                m = calc_service_order_metrics(d, SERVICE_MODULES[svc_mod])
                return {
                    "found": True,
                    "code": d.get("code"),
                    "category": label,
                    "title": d.get("event") or d.get("service") or label,
                    "requester": f"{d.get('requester', '—')} ({d.get('unit', '')})",
                    "schedule": f"{d.get('eventDate', '—')} {d.get('eventTime', '')}".strip(),
                    "total": m["total"],
                    "status": status_labels.get(d.get("status", "requested"), d.get("status")),
                    "detail": (
                        f"Kode Booking: {d.get('bookingRef')}"
                        if d.get("bookingRef")
                        else (f"Faktur: {d['invoice']['number']}" if d.get("invoice") else "Menunggu proses admin P2B")
                    ),
                }

    raise HTTPException(404, "Kode pesanan tidak ditemukan. Periksa kembali kode yang Anda masukkan.")


@app.get("/api/audit")
def audit_log(_user: User = Depends(admin), db: Session = Depends(dbget)):
    rows = db.scalars(select(Audit).order_by(Audit.id.desc()).limit(300)).all()
    return [
        {
            "id": x.id,
            "actor": x.actor_name or x.actor,
            "action": x.action,
            "module": x.module,
            "record_id": x.record_id,
            "detail": (x.detail or {}).get("text", "") if isinstance(x.detail, dict) else "",
            "at": x.at.isoformat() if x.at else "",
        }
        for x in rows
    ]
