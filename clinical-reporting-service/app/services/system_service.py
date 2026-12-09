"""System endpoints: Data Explorer URL discovery and whitelabel terminology."""

import logging
import os
from typing import Any

from app.clients.apps_client import apps_client
from app.clients.platform_client import platform_client
from app.core.domino_client import get_domino_host, get_external_host
from app.schemas.system import DataExplorerUrlResponse, TerminologyResponse

logger = logging.getLogger("app")

_data_explorer_cache: dict[str, Any] = {"url": None, "probed": False}


async def get_data_explorer_url() -> DataExplorerUrlResponse:
    """
    Resolves the Data Explorer app URL via the Beta Apps API.

    Honours a DATA_EXPLORER_URL override and caches the probe result.

    Returns:
        DataExplorerUrlResponse: The discovered Data Explorer URL, or None if unavailable.
    """
    override = os.environ.get("DATA_EXPLORER_URL", "").strip()
    if override:
        return DataExplorerUrlResponse(url=override)

    if _data_explorer_cache["probed"]:
        return DataExplorerUrlResponse(url=_data_explorer_cache["url"])

    host = get_domino_host()
    if not host:
        _data_explorer_cache["probed"] = True
        return DataExplorerUrlResponse(url=None)

    try:
        apps = await apps_client.list_apps(limit=100)
        for a in apps:
            name = (a.name or "").lower()
            if "data explorer" in name or "data_explorer" in name or "dataexplorer" in name:
                ext_host = (get_external_host() or host).rstrip("/")
                app_url: str | None
                if a.vanityUrl:
                    app_url = f"{ext_host}/apps/{a.vanityUrl}/"
                else:
                    app_url = a.url
                    if not app_url and a.id:
                        app_url = f"{ext_host}/apps/{a.id}/"
                if app_url:
                    _data_explorer_cache["url"] = app_url
                    _data_explorer_cache["probed"] = True
                    logger.info(f"Data Explorer URL discovered: {app_url}")
                    return DataExplorerUrlResponse(url=app_url)
    except Exception as e:
        logger.warning(f"Data Explorer discovery failed: {e}")

    _data_explorer_cache["probed"] = True
    return DataExplorerUrlResponse(url=None)


async def get_terminology() -> TerminologyResponse:
    """
    Fetches whitelabeled Bundle/Policy terms, falling back to defaults.

    Returns:
        TerminologyResponse: The whitelabeled Bundle and Policy terms, or defaults.
    """
    if not get_domino_host():
        return TerminologyResponse()
    try:
        config = await platform_client.get_whitelabel_configuration()
        govern = config.govern
        if not govern:
            return TerminologyResponse()
        return TerminologyResponse(
            bundle=govern.bundle or "Bundle",
            policy=govern.policy or "Policy",
        )
    except Exception:
        return TerminologyResponse()
