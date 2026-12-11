
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.privacy import router as privacy_router
import psutil
from app.api.intelligence import router as intelligence_router
from app.api.projects import router as projects_router
from app.api.graph import router as graph_router
from app.api.blindspots import router as blindspots_router
from app.api.questions import router as questions_router
from app.api.discovery import router as discovery_router


app = FastAPI(
    title="BlindSpot API",
    description="Private Discovery Intelligence",
    version="0.1.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


app.include_router(projects_router)
app.include_router(privacy_router)
app.include_router(intelligence_router)
app.include_router(graph_router)
app.include_router(blindspots_router)
app.include_router(questions_router)
app.include_router(discovery_router)

@app.get("/")
def root():

    return {
        "application": "BlindSpot",
        "version": "0.1.0",
        "tagline": (
            "Discover what you don't know. "
            "Protect what you already know."
        )
    }


@app.get("/health")
def health():

    return {
        "status": "ok",
        "service": "blindspot-api"
    }


@app.get("/api/system/resources")
def system_resources():

    memory = psutil.virtual_memory()

    return {
        "total_ram_gb": round(
            memory.total / 1024**3, 2
        ),
        "available_ram_gb": round(
            memory.available / 1024**3, 2
        ),
        "cpu_count": psutil.cpu_count(),
        "memory_usage_percent": memory.percent
    }
