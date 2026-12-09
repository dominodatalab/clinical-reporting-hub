"""Unit tests for report_service: the pure classification/formatting helpers and
an end-to-end PDF render. No Domino calls are involved (the report is built from
client-supplied data).
"""

import re

from app.schemas.report import ReportRequest
from app.services import report_service


def test_get_output_type():
    assert report_service._get_output_type("SDTM datasets") == "SDTM"
    assert report_service._get_output_type("ADaM derivation") == "ADaM"
    assert report_service._get_output_type("TFL tables") == "TFL"
    assert report_service._get_output_type("misc policy") == "Other"
    assert report_service._get_output_type(None) == "Other"


def test_get_risk_level():
    assert report_service._get_risk_level("High risk policy") == "Level 3"
    assert report_service._get_risk_level("Medium policy") == "Level 2"
    assert report_service._get_risk_level("Low touch") == "Level 1"
    assert report_service._get_risk_level("unspecified") == "Level 2"


def test_categorize_attachment():
    assert report_service._categorize_attachment({"identifier": {"filename": "prog/run.sas"}}) == ("prog", "prog")
    assert report_service._categorize_attachment({"identifier": {"filename": "qc/v_check.sas"}}) == ("qc", "qc")
    assert report_service._categorize_attachment({"identifier": {"filename": "out/final.sas7bdat"}}) == (
        "output",
        "out",
    )
    assert report_service._categorize_attachment({"identifier": {}}) == (None, None)


def test_format_date():
    assert report_service._format_date("") == ""
    assert report_service._format_date("2026-01-20T10:00:00Z") == "01/20/2026"
    assert re.fullmatch(r"\d{2}/\d{2}/\d{4}", report_service._format_date(1791557492498))


def test_generate_status_report_returns_pdf():
    req = ReportRequest(
        projectName="Proj",
        bundles=[
            {
                "name": "Deliverable 1",
                "policyName": "SDTM Level 1",
                "state": "Complete",
                "stages": [],
                "_attachments": [{"identifier": {"filename": "prog/run.sas"}}],
            }
        ],
    )
    pdf_bytes, filename = report_service.generate_status_report(req)
    assert isinstance(pdf_bytes, (bytes, bytearray))
    assert pdf_bytes[:4] == b"%PDF"
    assert filename.endswith(".pdf")
    assert "Proj" in filename
