"""Typed client for the NetApp ONTAP / remotefs API (/remotefs/v1)."""

from pydantic import TypeAdapter

from app.clients.schemas import volumes as v
from app.core import domino_client as domino

_REMOTEFS = "/remotefs/v1"

_snapshot_list = TypeAdapter(list[v.VolumeSnapshot])


class VolumesClient:
    """Typed accessor for volume snapshots."""

    async def list_snapshots(self, volume_id: str, limit: int = 200) -> list[v.VolumeSnapshot]:
        """
        Lists the snapshots for a specific volume from the NetApp ONTAP / remotefs API.

        Args:
            volume_id (str): The id of the volume for which to retrieve snapshots.
            limit (int): Maximum number of snapshots to return. Default is 200.

        Returns:
            List[v.VolumeSnapshot]: A list of snapshots for the specified volume.
        """
        data = await domino.get(f"{_REMOTEFS}/snapshots", params={"volume_id": volume_id, "limit": limit})
        if isinstance(data, dict):
            data = data.get("data", [])
        return _snapshot_list.validate_python(data)


volumes_client = VolumesClient()
