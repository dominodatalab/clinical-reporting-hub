"""Request-scoped auth context.

The ingress populates the incoming request's ``Authorization`` header; a
middleware stores it in this ContextVar so the Domino client can propagate it
to every downstream call without threading the request through each function.
"""

import contextvars

_incoming_authorization: contextvars.ContextVar[str | None] = contextvars.ContextVar(
    "incoming_authorization", default=None
)


def set_request_auth_header(value: str | None) -> contextvars.Token:
    """Store the forwarded Authorization header for the current request."""
    return _incoming_authorization.set(value)


def reset_request_auth_header(token: contextvars.Token) -> None:
    """Restore the previous auth header value (used by the middleware)."""
    _incoming_authorization.reset(token)


def get_request_auth_header() -> str | None:
    """Return the forwarded Authorization header, or None when absent."""
    return _incoming_authorization.get()
