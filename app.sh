#!/bin/bash
# Clinical Reporting Hub - unified startup script
# Usage:
#   ./app.sh              # Combined mode: build frontend + start backend serving everything
#   ./app.sh --backend    # Backend only (API server)
#   ./app.sh --frontend   # Frontend only (Vite dev server)
#   ./app.sh --dev        # Dev mode: backend + Vite dev server with HMR
#   ./app.sh --prod       # Use frontend assets pre-built in the Domino environment
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MODE="${1:---all}"

# Defaults
export HOST=${HOST:-0.0.0.0}
export PORT=${PORT:-8888}
export BACKEND_PORT=${BACKEND_PORT:-8000}
export FRONTEND_PORT=${FRONTEND_PORT:-3000}
export RELOAD=${RELOAD:-true}

SERVICE_DIR="${SCRIPT_DIR}/clinical-reporting-service"
UI_DIR="${SCRIPT_DIR}/clinical-reporting-ui"

# Detect Domino environment
IS_DOMINO=false
if [ -n "$DOMINO_RUN_ID" ] || [ -n "$DOMINO_PROJECT_NAME" ] || [ -n "$DOMINO_PROJECT_ID" ]; then
    IS_DOMINO=true
fi

# ── Helpers ──────────────────────────────────────────────────────────

print_header() {
    echo "=========================================="
    echo "Clinical Reporting Hub - $1"
    echo "=========================================="
}

ensure_node() {
    if command -v npm &> /dev/null; then
        return
    fi
    echo "npm not found, installing Node.js 20..."
    NODE_VERSION="v20.18.1"
    NODE_DIR="/tmp/node-${NODE_VERSION}-linux-x64"
    CURL=$(command -v curl || echo /opt/domino/bin/curl)
    if [ ! -d "$NODE_DIR" ]; then
        $CURL -sSL "https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-linux-x64.tar.xz" -o /tmp/node.tar.xz
        tar -xf /tmp/node.tar.xz -C /tmp
        rm /tmp/node.tar.xz
    fi
    export PATH="${NODE_DIR}/bin:$PATH"
}

ensure_uv() {
    if command -v uv &> /dev/null; then
        return
    fi
    echo "uv not found, installing..."
    local curl_bin; curl_bin=$(command -v curl || echo /opt/domino/bin/curl)
    $curl_bin -LsSf https://astral.sh/uv/install.sh | sh
    export PATH="${HOME}/.local/bin:$PATH"
}

ensure_python_deps() {
    local service_dir="$1"
    [ -f "${service_dir}/pyproject.toml" ] || return 0
    ensure_uv
    echo "Syncing Python dependencies with uv..."
    ( cd "$service_dir" && uv sync --frozen --no-dev )
}

build_frontend() {
    echo "Building frontend..."
    cd "$UI_DIR"
    ensure_node
    echo "Node.js: $(node --version), npm: $(npm --version)"
    # Deterministic install from the committed lockfile (npm ci) so the exact
    # dependency tree — including the pinned rc-util — is reproduced. Falls back
    # to npm install if no lockfile is present.
    if [ -f package-lock.json ]; then
        npm ci
    else
        npm install
    fi
    npm run build
    echo "Frontend built successfully"
    cd "$SCRIPT_DIR"
}

resolve_service_dir() {
    if [ "${SERVE_FROM_IMAGE:-false}" = "true" ] && [ -n "${SERVICE_DIR_IMAGE:-}" ] && [ -d "$SERVICE_DIR_IMAGE" ]; then
        echo "$SERVICE_DIR_IMAGE"
    elif [ -d "/mnt/code/clinical-reporting-service" ]; then
        echo "/mnt/code/clinical-reporting-service"
    else
        echo "$SERVICE_DIR"
    fi
}

start_backend() {
    local port="${1:-$PORT}"
    local service_dir; service_dir="$(resolve_service_dir)"
    ensure_python_deps "$service_dir"
    cd "$service_dir"

    if [ "${RELOAD:-true}" = "true" ]; then
        echo "Starting backend (reload) on port $port from $service_dir..."
        exec uv run --no-sync uvicorn app.main:app --host "$HOST" --port "$port" --reload --log-level info
    else
        echo "Starting backend on port $port from $service_dir..."
        exec uv run --no-sync uvicorn app.main:app --host "$HOST" --port "$port" --log-level info
    fi
}

start_backend_background() {
    local port="${1:-$BACKEND_PORT}"
    local service_dir; service_dir="$(resolve_service_dir)"
    ensure_python_deps "$service_dir"
    cd "$service_dir"
    uv run --no-sync uvicorn app.main:app --host 127.0.0.1 --port "$port" --reload --log-level warning &
    BACKEND_PID=$!
    echo "Backend started (PID: $BACKEND_PID) on port $port"
    cd "$SCRIPT_DIR"
}

resolve_static_dir() {
    for d in \
        "/mnt/code/clinical-reporting-ui/dist" \
        "${UI_DIR}/dist" \
        "${STATIC_DIR_IMAGE:-}"; do
        if [ -n "$d" ] && [ -f "${d}/index.html" ]; then
            export STATIC_DIR="$d"
            return
        fi
    done
    export STATIC_DIR="${UI_DIR}/dist"
}

# ── Modes ────────────────────────────────────────────────────────────

case "$MODE" in
    --backend)
        print_header "Backend Only"
        start_backend "$PORT"
        ;;

    --frontend)
        print_header "Frontend Dev Server"
        cd "$UI_DIR"
        ensure_node
        npm install
        echo "Starting Vite dev server on port $FRONTEND_PORT..."
        exec npm run dev -- --host 0.0.0.0 --port "$FRONTEND_PORT"
        ;;

    --dev)
        print_header "Development Mode"
        start_backend_background "$BACKEND_PORT"
        cd "$UI_DIR"
        ensure_node
        npm install
        echo ""
        echo "Backend:  http://127.0.0.1:$BACKEND_PORT"
        echo "Frontend: http://localhost:$FRONTEND_PORT"
        echo ""
        trap "kill $BACKEND_PID 2>/dev/null; exit 0" SIGTERM SIGINT
        npm run dev -- --host 0.0.0.0 --port "$FRONTEND_PORT"
        ;;

    --prod)
        print_header "Prod Mode"
        # Serve the build baked into the compute-environment image.
        export SERVE_FROM_IMAGE=true
        export STATIC_DIR="${STATIC_DIR_IMAGE:-${UI_DIR}/dist}"
        if [ ! -f "${STATIC_DIR}/index.html" ]; then
            echo "ERROR: no prebuilt frontend at ${STATIC_DIR}."
            echo "Build it first (cd clinical-reporting-ui && npm run build) or run './app.sh' to build and serve."
            exit 1
        fi
        export RELOAD="false"
        echo ""
        echo "Starting Clinical Reporting Hub on http://0.0.0.0:$PORT"
        echo "  API:      /api/v1/*"
        echo "  Frontend: /  (served from $STATIC_DIR)"
        echo ""
        start_backend "$PORT"
        ;;

    --all|*)
        print_header "Combined Mode"
        build_frontend
        resolve_static_dir
        # Serving mode, not a dev server: no auto-reload.
        export RELOAD="false"
        echo ""
        echo "Starting Clinical Reporting Hub on http://0.0.0.0:$PORT"
        echo "  API:      /api/v1/*"
        echo "  Frontend: /  (served from $STATIC_DIR)"
        echo ""
        start_backend "$PORT"
        ;;
esac
