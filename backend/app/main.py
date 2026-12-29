# File aplikasi utama FastAPI untuk platform MeIntervUAI.
# Mengonfigurasi middleware CORS, exception handlers, dan mendaftarkan router API.

import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import starlette.formparsers
from app.routers import auth, csm_publik, profil, pengaturan, cv, simulasi, lowongan
from app.services.lowongan_scheduler_service import loop_penjadwal_lowongan
from app.services.token_scheduler_service import loop_penjadwal_token_harian

# Naikkan batas aman multipart part size menjadi 10MB (mencegah error 'Part exceeded maximum size of 1024KB')
starlette.formparsers.MultiPartParser.max_part_size = 10 * 1024 * 1024
starlette.formparsers.MultiPartParser.max_file_size = 15 * 1024 * 1024

@asynccontextmanager
async def lifespan(_app: FastAPI):
    tugas_penjadwal = asyncio.create_task(loop_penjadwal_lowongan())
    tugas_token = asyncio.create_task(loop_penjadwal_token_harian())
    try:
        yield
    finally:
        tugas_penjadwal.cancel()
        tugas_token.cancel()
        for tugas in (tugas_penjadwal, tugas_token):
            try:
                await tugas
            except asyncio.CancelledError:
                pass

app = FastAPI(
    title="MeIntervUAI Backend API",
    description="Layanan backend untuk simulasi wawancara kerja AI, CV ATS Builder, dan CSM Support.",
    version="1.0.0",
    lifespan=lifespan
)

# Konfigurasi CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Di produksi dapat dibatasi ke domain frontend
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registrasi Router
app.include_router(auth.router)
app.include_router(csm_publik.router)
app.include_router(profil.router)
app.include_router(pengaturan.router)
app.include_router(cv.router)
app.include_router(simulasi.router)
app.include_router(lowongan.router)

@app.get("/")
async def root():
    return {
        "nama_layanan": "MeIntervUAI Gateway",
        "status": "aktif",
        "versi": "1.0.0"
    }

@app.get("/api/kesehatan")
async def cek_kesehatan():
    return {"status": "sehat", "layanan": "MeIntervUAI API"}
