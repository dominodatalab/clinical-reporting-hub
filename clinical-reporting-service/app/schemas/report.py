"""Report domain model: the request body for the PDF status report."""

from typing import Any

from app.schemas.common import DomainModel


class ReportRequest(DomainModel):
    """
    Request to render a PDF status report from data already loaded client-side.

    Attributes:
        projectName (str): The name of the project the report is for.
        bundles (List[Dict[str, Any]]): The bundles to include in the report.
        membersCache (Dict[str, List[Dict[str, Any]]]): A cache of project members keyed for author resolution.
        generatedBy (str): The user who generated the report.
        filtersSummary (str): A human-readable summary of the filters applied.
        scope (str): The scope of the report.
    """

    projectName: str = "Unknown Project"
    bundles: list[dict[str, Any]] = []
    membersCache: dict[str, list[dict[str, Any]]] = {}
    generatedBy: str = ""
    filtersSummary: str = ""
    scope: str = ""
