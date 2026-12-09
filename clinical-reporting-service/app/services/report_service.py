"""PDF status report rendering.

Pure rendering + aggregation from data the frontend already loaded; no Domino
calls. generate_status_report returns (pdf_bytes, filename) for the route to
wrap in a response.
"""

import io
import json
import logging
from datetime import datetime
from typing import Any

from fastapi import HTTPException
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A3, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer, TableStyle
from reportlab.platypus import Table as RLTable

from app.schemas.report import ReportRequest

logger = logging.getLogger("app")


def _format_date(iso_str):
    """
    Formats an ISO date string or epoch-milliseconds value as an MM/DD/YYYY string.

    Args:
        iso_str: An ISO-8601 date string or epoch-milliseconds number to format; falsy values yield an empty string.

    Returns:
        str: The formatted MM/DD/YYYY date, an empty string for falsy input, or a
            best-effort truncated string if parsing fails.
    """
    if not iso_str:
        return ""
    try:
        # Handle both "2026-01-20T10:00:00Z" and epoch-ms integers
        if isinstance(iso_str, (int, float)):
            dt = datetime.utcfromtimestamp(iso_str / 1000)
        else:
            s = iso_str.replace("Z", "+00:00")
            dt = datetime.fromisoformat(s)
        return dt.strftime("%m/%d/%Y")
    except Exception:
        return str(iso_str)[:10]


def _get_output_type(policy_name):
    """
    Classifies a policy name into an output type (SDTM, ADaM, TFL, or Other).

    Args:
        policy_name (str): The policy name to classify.

    Returns:
        str: The output type: "SDTM", "ADaM", "TFL", or "Other".
    """
    up = (policy_name or "").upper()
    if "SDTM" in up:
        return "SDTM"
    if "ADAM" in up:
        return "ADaM"
    if "TFL" in up or "TABLE" in up or "FIGURE" in up or "LISTING" in up:
        return "TFL"
    return "Other"


def _get_risk_level(policy_name):
    """
    Derives the risk level (Level 1, Level 2, or Level 3) from a policy name.

    Args:
        policy_name (str): The policy name to inspect.

    Returns:
        str: The risk level: "Level 1", "Level 2", or "Level 3", defaulting to "Level 2".
    """
    low = (policy_name or "").lower()
    if "high" in low or "level 3" in low or "level3" in low:
        return "Level 3"
    if "medium" in low or "level 2" in low or "level2" in low:
        return "Level 2"
    if "low" in low or "level 1" in low or "level1" in low:
        return "Level 1"
    return "Level 2"


def _get_rationale(policy_name):
    """
    Resolves the risk-level rationale text corresponding to a policy name.

    Args:
        policy_name (str): The policy name used to select the rationale.

    Returns:
        str: The rationale describing the programming and review approach for the derived risk level.
    """
    low = (policy_name or "").lower()
    if "high" in low or "level 3" in low or "level3" in low:
        return (
            "Full independent programming of datasets supporting new or critical "
            "analyses where no validated code exists"
        )
    if "low" in low or "level 1" in low or "level1" in low:
        return "Self-QC with study lead review; prior validated code available as reference"
    # Medium / default
    return "Partial independent programming with peer review; some validated reference code available"


def _categorize_attachment(att):
    """
    Categorizes an attachment by its filename into a program, QC, or output artifact and return its directory path.

    Args:
        att (dict): The attachment object, expected to carry an "identifier" with a filename.

    Returns:
        Tuple[Optional[str], Optional[str]]: The category ("prog", "qc", "output",
            or "qc_output") and the attachment's directory path, or (None, None)
            for files that are not categorized.
    """
    ident = att.get("identifier") or {}
    fname = (ident.get("filename") or ident.get("name") or "").strip()
    if not fname:
        return None, None

    low = fname.lower()
    if "/" in fname:
        dir_path = fname.rsplit("/", 1)[0]
    else:
        dir_path = ""

    base = fname.rsplit("/", 1)[-1].lower()

    in_qc_path = (
        any(seg in low for seg in ["/qc/", "/validation/", "/verif/", "/verify/", "/tfl_qc/", "/qc_", "_qc/", "_val/"])
        or any(base.startswith(pfx) for pfx in ["v-", "v_", "vld_", "qc_", "chk_"])
        or "_qc." in base
        or "_val." in base
    )

    # Dataset / table outputs (real deliverables, never QC artifacts)
    if any(base.endswith(ext) for ext in (".sas7bdat", ".xpt", ".csv", ".xlsx", ".rtf")):
        return ("qc_output" if in_qc_path else "output"), dir_path

    # PDFs: qc path → qc artifact, else output report
    if base.endswith(".pdf") and not base.endswith("_pgm.pdf"):
        return ("qc_output" if in_qc_path else "output"), dir_path

    # Programs
    if base.endswith(".sas") or base.endswith(".r") or base.endswith(".py"):
        if in_qc_path:
            return "qc", dir_path
        return "prog", dir_path

    # Logs and other auxiliary files — ignored for the report
    return None, None


def _build_status_report_pdf(project_name, sections, meta, debug_info):
    """
    Renders a landscape A3 QC status report PDF from the aggregated sections and metadata.

    Args:
        project_name (str): The project name used for the report scope and subtitle.
        sections (dict): The per-output-type sections, each holding rows and path information.
        meta (dict): Report metadata such as generatedBy, filtersSummary, and scope.
        debug_info: Optional debug data appended as an appendix, or None to omit it.

    Returns:
        bytes: The rendered PDF document as bytes.
    """
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=landscape(A3),
        leftMargin=10 * mm,
        rightMargin=10 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
    )

    styles = getSampleStyleSheet()
    cell_style = ParagraphStyle("Cell", parent=styles["Normal"], fontSize=7, fontName="Helvetica", leading=9)
    hdr_style = ParagraphStyle(
        "Hdr",
        parent=styles["Normal"],
        fontSize=7,
        fontName="Helvetica-Bold",
        textColor=colors.white,
        leading=9,
        alignment=TA_CENTER,
    )
    debug_style = ParagraphStyle("Debug", parent=styles["Normal"], fontSize=6, fontName="Courier", leading=8)

    DOMINO_PURPLE = colors.HexColor("#2D2B6B")
    DOMINO_ACCENT = colors.HexColor("#6B68B8")
    DOMINO_LIGHT = colors.HexColor("#EEEDF7")
    ALT_ROW = colors.HexColor("#F5F5FA")

    section_style = ParagraphStyle(
        "Section",
        parent=styles["Normal"],
        fontSize=12,
        fontName="Helvetica-Bold",
        textColor=DOMINO_PURPLE,
        spaceBefore=10,
        spaceAfter=3,
        borderPadding=4,
        leftIndent=0,
    )
    meta_label_style = ParagraphStyle(
        "MetaLabel", parent=styles["Normal"], fontSize=8, fontName="Helvetica-Bold", textColor=DOMINO_PURPLE, leading=10
    )
    meta_value_style = ParagraphStyle(
        "MetaValue", parent=styles["Normal"], fontSize=8, fontName="Helvetica", leading=10
    )
    footnote_style = ParagraphStyle(
        "Footnote",
        parent=styles["Normal"],
        fontSize=7,
        fontName="Helvetica-Oblique",
        textColor=colors.HexColor("#555555"),
        leading=9,
        spaceBefore=2,
        spaceAfter=6,
    )

    # Column widths (mm) — 13 cols, must sum to ≤ 400mm usable width on A3 landscape
    col_widths = [
        36 * mm,  # Deliverable Name
        30 * mm,  # Program Name
        30 * mm,  # Dataset Output File Name
        26 * mm,  # Programmer Email
        16 * mm,  # Execution Date
        44 * mm,  # Risk Level (full policy name)
        56 * mm,  # Rationale
        30 * mm,  # Verification Program Name
        26 * mm,  # Verifier Email
        16 * mm,  # QC Date
        26 * mm,  # Final Review Email
        16 * mm,  # Final Review Date
        16 * mm,  # Program Freeze Date
    ]

    headers = [
        "Deliverable\nName",
        "Program\nName",
        "Dataset Output\nFile Name",
        "Programmer\nEmail",
        "Execution\nDate",
        "Risk Level\n(Policy)",
        "Rationale for Risk Level\nAssignment",
        "Verification\nProgram Name",
        "Verifier\nEmail",
        "QC\nDate",
        "Final Review\nEmail",
        "Final Review\nDate",
        "Program\nFreeze Date",
    ]

    def make_table(data_rows):
        header_row = [Paragraph(h, hdr_style) for h in headers]
        table_data = [header_row]
        for row in data_rows:
            table_data.append([Paragraph(str(v or ""), cell_style) for v in row])

        tbl = RLTable(table_data, colWidths=col_widths, repeatRows=1)
        style_cmds = [
            ("BACKGROUND", (0, 0), (-1, 0), DOMINO_PURPLE),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 7),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#CCCCCC")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ALT_ROW]),
            ("LEFTPADDING", (0, 0), (-1, -1), 3),
            ("RIGHTPADDING", (0, 0), (-1, -1), 3),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ]
        tbl.setStyle(TableStyle(style_cmds))
        return tbl

    story = []
    meta = meta or {}

    # Title bar — Domino purple band
    title_style_v2 = ParagraphStyle(
        "TitleBand",
        parent=styles["Normal"],
        fontSize=14,
        fontName="Helvetica-Bold",
        textColor=colors.white,
        alignment=TA_CENTER,
        leading=18,
    )
    subtitle_style_v2 = ParagraphStyle(
        "SubBand",
        parent=styles["Normal"],
        fontSize=9,
        fontName="Helvetica",
        textColor=colors.white,
        alignment=TA_CENTER,
        leading=11,
    )
    scope_label_meta = (meta.get("scope") or project_name).strip()
    # If scope covers multiple projects, use a compact subtitle; full list appears in the metadata block.
    if scope_label_meta.lower().startswith(tuple(str(n) + " projects" for n in range(2, 100))):
        try:
            n_projects = int(scope_label_meta.split(" ", 1)[0])
            subtitle_text = f"{n_projects} Projects"
        except Exception:
            subtitle_text = "Multiple Projects"
    else:
        subtitle_text = scope_label_meta
    title_cell = [
        Paragraph("QC Status Report", title_style_v2),
        Paragraph(subtitle_text, subtitle_style_v2),
    ]
    title_tbl = RLTable([[title_cell]], colWidths=[380 * mm])
    title_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), DOMINO_PURPLE),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(title_tbl)
    story.append(Spacer(1, 4 * mm))

    # Metadata block — who / when / filters
    gen_time = datetime.utcnow().strftime("%B %d, %Y %H:%M UTC")
    total = sum(len(s["rows"]) for s in sections.values())

    generated_by = meta.get("generatedBy") or "—"
    filters_summary = meta.get("filtersSummary") or "None (all deliverables in scope)"
    scope_label = meta.get("scope") or project_name

    meta_rows = [
        [
            Paragraph("Generated", meta_label_style),
            Paragraph(gen_time, meta_value_style),
            Paragraph("Generated By", meta_label_style),
            Paragraph(generated_by, meta_value_style),
        ],
        [
            Paragraph("Scope", meta_label_style),
            Paragraph(scope_label, meta_value_style),
            Paragraph("Deliverables", meta_label_style),
            Paragraph(str(total), meta_value_style),
        ],
        [Paragraph("Active Filters", meta_label_style), Paragraph(filters_summary, meta_value_style), "", ""],
    ]
    meta_tbl = RLTable(meta_rows, colWidths=[30 * mm, 140 * mm, 30 * mm, 180 * mm])
    meta_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), DOMINO_LIGHT),
                ("LINEBELOW", (0, 0), (-1, -2), 0.3, colors.white),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("SPAN", (1, 2), (3, 2)),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("LINEABOVE", (0, 0), (-1, 0), 2, DOMINO_ACCENT),
            ]
        )
    )
    story.append(meta_tbl)
    story.append(Spacer(1, 6 * mm))

    # Per-section rendering — table directly under the headline, paths as footnote below.
    for section_name in ["SDTM", "ADaM", "TFL", "Other"]:
        sec = sections.get(section_name)
        if not sec or not sec["rows"]:
            continue

        label = section_name + " Datasets" if section_name != "Other" else "Other Deliverables"
        story.append(Paragraph(label, section_style))
        story.append(make_table(sec["rows"]))

        path_bits = []
        if sec.get("prog_path"):
            path_bits.append(f"<b>Program:</b> {sec['prog_path']}")
        if sec.get("output_path"):
            path_bits.append(f"<b>Output:</b> {sec['output_path']}")
        if sec.get("qc_path"):
            path_bits.append(f"<b>Validation:</b> {sec['qc_path']}")
        if path_bits:
            story.append(Paragraph("  •  ".join(path_bits), footnote_style))
        story.append(Spacer(1, 4 * mm))

    # Debug appendix
    if debug_info:
        story.append(HRFlowable(width="100%", thickness=0.5, color=colors.grey))
        story.append(Paragraph("Debug Appendix", section_style))
        debug_text = json.dumps(debug_info, indent=2, default=str)
        # Split into chunks to avoid ReportLab overflow
        for line in debug_text.splitlines():
            story.append(Paragraph(line.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"), debug_style))

    doc.build(story)
    return buf.getvalue()


def generate_status_report(req: ReportRequest):
    """
    Aggregate the client-supplied bundles into sections and render the status report PDF.

    Args:
        req (ReportRequest): The report request carrying bundles, member cache, and report metadata.

    Returns:
        Tuple[bytes, str]: the PDF bytes and the generated filename.
    """
    project_name = req.projectName or "Unknown Project"
    bundles_data = req.bundles or []
    members_cache = req.membersCache or {}
    generated_by = req.generatedBy or ""
    filters_summary = req.filtersSummary or ""
    scope_label = req.scope or project_name

    # Build user_id → email map from the membersCache the frontend already has
    user_map = {}
    for members in members_cache.values():
        for m in members or []:
            uid = m.get("id") or m.get("userId") or ""
            if not uid:
                continue
            email = (m.get("email") or m.get("emailAddress") or "").strip()
            uname = m.get("userName") or m.get("username") or ""
            if not email and "@" in uname:
                email = uname
            if uid not in user_map:
                user_map[uid] = email

    def resolve_email(assignee):
        if not assignee:
            return ""
        uid = assignee.get("id") or ""
        return user_map.get(uid) or assignee.get("userName") or ""

    def find_stage(stages, *keywords):
        for s in stages or []:
            sname = ((s.get("stage") or {}).get("name") or "").lower()
            if any(kw in sname for kw in keywords):
                return s
        return None

    sections: dict[str, dict[str, Any]] = {
        "SDTM": {"rows": [], "prog_path": "", "output_path": "", "qc_path": ""},
        "ADaM": {"rows": [], "prog_path": "", "output_path": "", "qc_path": ""},
        "TFL": {"rows": [], "prog_path": "", "output_path": "", "qc_path": ""},
        "Other": {"rows": [], "prog_path": "", "output_path": "", "qc_path": ""},
    }

    for b in bundles_data:
        policy = b.get("policyName") or ""
        stages = b.get("stages") or []
        atts = b.get("_attachments") or []

        output_type = _get_output_type(policy)
        rationale = _get_rationale(policy)
        deliverable_name = b.get("name") or ""

        # Rank candidates so the row picks the most meaningful attachment per slot.
        # Output rank (lower = preferred): dataset binaries > text tables > report PDFs
        output_ext_rank = {
            ".sas7bdat": 0,
            ".xpt": 1,
            ".csv": 2,
            ".xlsx": 3,
            ".rtf": 4,
            ".pdf": 5,
        }
        buckets: dict[str, list[tuple]] = {"prog": [], "qc": [], "output": []}
        for att in atts:
            cat, dir_p = _categorize_attachment(att)
            if cat not in buckets:
                continue  # qc_output, logs, unknown types are intentionally excluded
            fname_full = (att.get("identifier") or {}).get("filename") or ""
            fname_base = fname_full.rsplit("/", 1)[-1]
            ext = "." + fname_base.rsplit(".", 1)[-1].lower() if "." in fname_base else ""
            ext_rank = output_ext_rank.get(ext, 99) if cat == "output" else 0
            buckets[cat].append((ext_rank, fname_base, dir_p))

        def pick(bucket):
            if not bucket:
                return "", ""
            best = sorted(bucket, key=lambda t: (t[0], t[1]))[0]
            return best[1], best[2]

        prog_file, prog_path = pick(buckets["prog"])
        qc_file, qc_path = pick(buckets["qc"])
        out_file, out_path = pick(buckets["output"])

        # Collect all paths seen across this section for smarter path aggregation
        prog_stage = find_stage(stages, "self", "author", "production", "programmer") or (stages[0] if stages else None)
        qc_stage = find_stage(stages, "double", "independent", "verif", "qc")
        review_stage = find_stage(stages, "study lead", "review", "final")

        prog_email = resolve_email(prog_stage.get("assignee") if prog_stage else None)
        exec_date = _format_date((prog_stage or {}).get("assignedAt") or b.get("createdAt"))
        qc_email = resolve_email(qc_stage.get("assignee") if qc_stage else None)
        qc_date = _format_date((qc_stage or {}).get("assignedAt")) if qc_stage else ""
        review_email = resolve_email(review_stage.get("assignee") if review_stage else None)
        review_date = _format_date((review_stage or {}).get("assignedAt")) if review_stage else ""
        freeze_date = _format_date(b.get("updatedAt")) if b.get("state") == "Complete" else ""

        if output_type not in sections:
            continue
        sec = sections[output_type]
        sec["rows"].append(
            [
                deliverable_name,
                prog_file,
                out_file,
                prog_email,
                exec_date,
                policy,
                rationale,
                qc_file,
                qc_email,
                qc_date,
                review_email,
                review_date,
                freeze_date,
            ]
        )
        # Keep the longest path seen (more specific = more useful)
        if prog_path and len(prog_path) > len(sec["prog_path"]):
            sec["prog_path"] = prog_path
        if out_path and len(out_path) > len(sec["output_path"]):
            sec["output_path"] = out_path
        if qc_path and len(qc_path) > len(sec["qc_path"]):
            sec["qc_path"] = qc_path

    logger.info(f"[StatusReport] Sections: { {k: len(v['rows']) for k, v in sections.items()} }")

    # ── Step 5: Render PDF ────────────────────────────────────────
    try:
        meta = {
            "generatedBy": generated_by,
            "filtersSummary": filters_summary,
            "scope": scope_label,
        }
        pdf_bytes = _build_status_report_pdf(project_name, sections, meta, None)
    except Exception as e:
        logger.error(f"[StatusReport] PDF render failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {e}") from e

    total_count = sum(len(s["rows"]) for s in sections.values())
    multi_project = scope_label.startswith(tuple(str(n) + " projects" for n in range(2, 100)))
    scope_for_name = "MultiProject" if multi_project else project_name
    safe_name = "".join(c if c.isalnum() or c in "-_" else "_" for c in scope_for_name)
    date_stamp = datetime.utcnow().strftime("%Y-%m-%d_%H%MUTC")
    filename = f"QC_Status_Report_{safe_name}_{date_stamp}_{total_count}deliverables.pdf"
    logger.info(f"[StatusReport] PDF generated: {len(pdf_bytes)} bytes, file={filename}")

    return pdf_bytes, filename
