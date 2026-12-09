"""Typed client for the public Dataset RW API (/api/datasetrw/v1)."""

from pydantic import TypeAdapter

from app.clients.schemas import datasets as d
from app.core import domino_client as domino

_DATASETS = "/api/datasetrw/v1"

_snapshot_list = TypeAdapter(list[d.Snapshot])


class DatasetsClient:
    """Typed accessor for dataset snapshots."""

    async def list_snapshots(self, dataset_id: str, limit: int = 200) -> list[d.Snapshot]:
        """
        Lists the snapshots for a specific dataset from the Domino Dataset RW API.

        Args:
            dataset_id (str): The id of the dataset for which to retrieve snapshots.
            limit (int): Maximum number of snapshots to return. Default is 200.

        Returns:
            List[d.Snapshot]: A list of snapshots for the specified dataset.
        """
        data = await domino.get(f"{_DATASETS}/datasets/{dataset_id}/snapshots", params={"limit": limit})
        if isinstance(data, dict):
            data = data.get("snapshots", [])
        return _snapshot_list.validate_python(data)


datasets_client = DatasetsClient()
