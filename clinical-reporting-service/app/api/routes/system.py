"""System endpoints: whitelabel terminology and Data Explorer URL discovery."""

from fastapi import APIRouter

from app.api.error_handler import handle_errors
from app.schemas.system import DataExplorerUrlResponse, TerminologyResponse
from app.services import system_service

router = APIRouter()


@router.get("/terminology", response_model=TerminologyResponse)
@handle_errors(detail_prefix="Failed to get terminology")
async def get_terminology():
    """Fetches whitelabel terminology for the system.

    Returns:
        TerminologyResponse: A response model containing the whitelabel terminology.
    """
    return await system_service.get_terminology()


@router.get("/data-explorer-url", response_model=DataExplorerUrlResponse)
@handle_errors(detail_prefix="Failed to resolve Data Explorer URL")
async def get_data_explorer_url():
    """Fetches the Data Explorer URL for the system.

    Returns:
        DataExplorerUrlResponse: A response model containing the Data Explorer URL.
    """
    return await system_service.get_data_explorer_url()
