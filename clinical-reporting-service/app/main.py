"""FastAPI application factory for the Clinical Reporting Hub service."""

import logging
import os

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse

from app.api.middleware import RequestContextMiddleware
from app.api.routes import datasets, governance, jobs, projects, system, users, volumes

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("app")

# The frontend is a Vite app built to clinical-reporting-ui/dist. The launcher
# (app.sh) points STATIC_DIR at the build; if unset we fall back to the sibling
# dist folder so `uvicorn app.main:app` also serves the built UI.
_DEFAULT_STATIC_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "clinical-reporting-ui", "dist")
)
STATIC_DIR = os.environ.get("STATIC_DIR") or _DEFAULT_STATIC_DIR


def _register_static(app: FastAPI) -> None:
    """Serve the built SPA + assets in combined frontend+backend mode."""
    if not os.path.isdir(STATIC_DIR):
        logger.warning(
            "STATIC_DIR %s not found; frontend will not be served. "
            "Build it: cd clinical-reporting-ui && npm install && npm run build",
            STATIC_DIR,
        )
        return

    from fastapi.staticfiles import StaticFiles

    assets_dir = os.path.join(STATIC_DIR, "assets")
    if os.path.isdir(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        # API routes are matched before this catch-all; guard anyway.
        if full_path.startswith(("api", "assets")):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = os.path.join(STATIC_DIR, full_path)
        if full_path and os.path.isfile(candidate):
            real = os.path.realpath(candidate)
            if real.startswith(os.path.realpath(STATIC_DIR)):
                return FileResponse(real)
        resp = FileResponse(os.path.join(STATIC_DIR, "index.html"))
        resp.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        return resp


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    app = FastAPI(title="Clinical Reporting Hub", version="1.0.0")

    # Capture forwarded auth + public host into request context (pure ASGI).
    app.add_middleware(RequestContextMiddleware)

    @app.exception_handler(FileNotFoundError)
    async def file_not_found_handler(request: Request, exc: FileNotFoundError):
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.exception_handler(ValueError)
    async def value_error_handler(request: Request, exc: ValueError):
        return JSONResponse(status_code=400, content={"detail": str(exc)})

    @app.exception_handler(Exception)
    async def generic_exception_handler(request: Request, exc: Exception):
        logger.error(f"Unhandled exception on {request.url}: {exc}", exc_info=True)
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})

    app.include_router(governance.router, prefix="/api/v1/governance", tags=["Governance"])
    app.include_router(jobs.router, prefix="/api/v1/jobs", tags=["Jobs"])
    app.include_router(datasets.router, prefix="/api/v1/datasets", tags=["Datasets"])
    app.include_router(volumes.router, prefix="/api/v1/volumes", tags=["Volumes"])
    app.include_router(projects.router, prefix="/api/v1/projects", tags=["Projects"])
    app.include_router(users.router, prefix="/api/v1/users", tags=["Users"])
    app.include_router(system.router, prefix="/api/v1", tags=["System"])

    # Registered last so API routes take precedence over the SPA catch-all.
    _register_static(app)

    return app


app = create_app()
