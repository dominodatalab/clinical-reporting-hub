"""Shared fixtures for the backend unit tests.

The service layer depends on module-level downstream client singletons; tests
stub those by monkeypatching the singleton's methods with the ``aret`` / ``araise``
factory fixtures below, so no network or Domino host is required.
"""

import pytest


@pytest.fixture
def aret():
    """Return a factory that builds an async function returning a fixed value."""

    def _make(value):
        async def _fn(*args, **kwargs):
            return value

        return _fn

    return _make


@pytest.fixture
def araise():
    """Return a factory that builds an async function that raises a given exception."""

    def _make(exc):
        async def _fn(*args, **kwargs):
            raise exc

        return _fn

    return _make
