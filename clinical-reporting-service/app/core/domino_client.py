"""Async HTTP client for the Domino API.

All outbound calls forward the visiting user's ``Authorization`` header (stored
in the request auth context by the middleware) so Domino enforces its own RBAC.
A fresh ``httpx.AsyncClient`` is used per request because the Domino App proxy
closes idle connections. GET requests are retried on transient upstream status
codes and network errors; writes are not retried.

Callers pass a host-relative path (e.g. ``/api/governance/v1/bundles`` or
``/v4/users/self``); each service owns its own API base path. ``raw_request``
is the lower-level escape hatch for callers that build a full URL and handle
status codes themselves (e.g. the snapshot / discovery probes).
"""

import asyncio
import logging
import os
from typing import Any

import httpx
from fastapi import HTTPException

from app.core.context.auth import get_request_auth_header

logger = logging.getLogger("app")

_RETRYABLE_STATUS_CODES = (408, 502, 503, 504)
_MAX_RETRIES = 3
_DEFAULT_TIMEOUT = 30.0

# External hostname captured from the first inbound browser request. Inside
# Domino the nginx proxy sets X-Forwarded-Host with the real public hostname,
# which the Data Explorer URL discovery needs to build shareable app links.
_external_host_cache: dict = {"host": None}


def get_domino_host() -> str:
    """Return DOMINO_USER_HOST with any trailing slash removed."""
    return os.environ.get("DOMINO_USER_HOST", "").rstrip("/")


def require_domino_host() -> str:
    """Return the Domino host or raise 503 when it is not configured."""
    host = get_domino_host()
    if not host:
        raise HTTPException(status_code=503, detail="DOMINO_USER_HOST not set")
    return host


def get_auth_headers() -> dict:
    """Propagate the caller's Authorization header to Domino.

    The ingress populates it on the incoming request; we forward it verbatim.
    """
    auth = get_request_auth_header()
    if not auth:
        raise HTTPException(status_code=503, detail="Cannot acquire auth token")
    return {"Authorization": auth}


def get_external_host() -> str | None:
    """Return the captured public hostname, if one has been seen."""
    return _external_host_cache["host"]


def capture_external_host(forwarded_host: str | None, scheme: str) -> None:
    """Record the public hostname from an inbound request's forwarded headers."""
    if _external_host_cache["host"] or not forwarded_host:
        return
    fwd = forwarded_host
    if ("domino" in fwd.lower()) or ("." in fwd and "localhost" not in fwd):
        _external_host_cache["host"] = f"{scheme}://{fwd}"
        logger.info(f"Captured external host: {_external_host_cache['host']}")


async def raw_request(
    method: str,
    url: str,
    *,
    params: dict | None = None,
    json: Any = None,
    content: Any = None,
    headers: dict | None = None,
    timeout: float = _DEFAULT_TIMEOUT,
    retry: bool = False,
) -> httpx.Response:
    """Issue a single Domino request to a full URL and return the raw response.

    When ``retry`` is set, transient upstream statuses and network errors are
    retried with a short exponential backoff. Callers own status handling.
    """
    req_headers = get_auth_headers()
    if headers:
        req_headers.update(headers)

    attempts = _MAX_RETRIES if retry else 1
    last_exc: Exception | None = None
    for attempt in range(attempts):
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.request(method, url, params=params, json=json, content=content, headers=req_headers)
            if retry and resp.status_code in _RETRYABLE_STATUS_CODES and attempt < attempts - 1:
                await asyncio.sleep(0.5 * (2**attempt))
                continue
            return resp
        except httpx.HTTPError as exc:
            last_exc = exc
            if retry and attempt < attempts - 1:
                await asyncio.sleep(0.5 * (2**attempt))
                continue
            raise
    if last_exc:
        raise last_exc
    raise RuntimeError("unreachable")


async def _json(
    method: str,
    path: str,
    *,
    params: dict | None = None,
    json: Any = None,
    ok_statuses: tuple = (200,),
    retry: bool = False,
) -> Any:
    """Call a host-relative Domino path and return parsed JSON, raising on error."""
    host = require_domino_host()
    resp = await raw_request(method, f"{host}{path}", params=params, json=json, retry=retry)
    if resp.status_code not in ok_statuses:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    return resp.json()


async def get(path: str, params: dict | None = None) -> Any:
    """GET a host-relative path (retried on transient failures)."""
    return await _json("GET", path, params=params, retry=True)


async def post(path: str, json_body: Any = None) -> Any:
    """POST a host-relative path."""
    return await _json("POST", path, json=json_body, ok_statuses=(200, 201))


async def patch(path: str, json_body: Any = None) -> Any:
    """PATCH a host-relative path."""
    return await _json("PATCH", path, json=json_body)
