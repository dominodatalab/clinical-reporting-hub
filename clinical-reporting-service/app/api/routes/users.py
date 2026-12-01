"""User endpoints."""

from fastapi import APIRouter

from app.api.error_handler import handle_errors
from app.schemas.users import UserRef
from app.services import user_service

router = APIRouter()


@router.get("/self", response_model=UserRef)
@handle_errors(detail_prefix="Failed to get current user")
async def get_current_user():
    """Fetches the current authenticated user.

    Returns:
        UserRef: A response model containing the current user's information.
    """
    return await user_service.get_current_user()


@router.get("", response_model=list[UserRef])
@handle_errors(detail_prefix="Failed to list users")
async def list_users():
    """Lists all users.

    Returns:
        List[UserRef]: A list of all users.
    """
    return await user_service.list_users()
