"""Request-context ASGI middleware.

Captures the forwarded Authorization header into a ContextVar and records the
public hostname. Implemented as pure ASGI (rather than BaseHTTPMiddleware) so
the auth ContextVar is reliably visible in both async and threadpool handlers.
"""

from app.core.context.auth import reset_request_auth_header, set_request_auth_header
from app.core.domino_client import capture_external_host


class RequestContextMiddleware:
    """ASGI middleware to capture request context (auth header, public hostname)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        auth = None
        fwd_host = None
        host_hdr = None
        proto = "https"
        for name, value in scope.get("headers", []):
            if name == b"authorization":
                auth = value.decode("utf-8")
            elif name == b"x-forwarded-host":
                fwd_host = value.decode("utf-8")
            elif name == b"host":
                host_hdr = value.decode("utf-8")
            elif name == b"x-forwarded-proto":
                proto = value.decode("utf-8")

        capture_external_host(fwd_host or host_hdr, proto)

        token = set_request_auth_header(auth)
        try:
            await self.app(scope, receive, send)
        finally:
            reset_request_auth_header(token)
