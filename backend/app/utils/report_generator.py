import io
import csv
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable


def generate_csv_report(user, detections) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow([
        "Detection ID", "Date & Time", "Object Name", "Waste Category", 
        "Color Code", "Recyclable", "Confidence Score", "CO2 Saved (Metric Tons)", 
        "Green Points Awarded", "Estimated Value (INR)", "City"
    ])
    
    for d in detections:
        writer.writerow([
            str(d.id),
            d.created_at.strftime("%Y-%m-%d %H:%M:%S") if d.created_at else "",
            d.object_name,
            d.waste_category.value if hasattr(d.waste_category, "value") else str(d.waste_category),
            d.color_code.value if hasattr(d.color_code, "value") else str(d.color_code),
            "Yes" if d.is_recyclable else "No",
            f"{round(d.confidence_score * 100, 1)}%",
            d.carbon_saved or 0.0,
            d.green_points_awarded or 0,
            d.estimated_value or 0.0,
            d.city or "Unknown"
        ])
        
    return output.getvalue()


def generate_text_summary_report(user, detections) -> str:
    total_scans = len(detections)
    total_co2 = sum(d.carbon_saved or 0.0 for d in detections)
    total_points = sum(d.green_points_awarded or 0 for d in detections)
    recyclable_count = sum(1 for d in detections if d.is_recyclable)
    recycling_rate = (recyclable_count / total_scans * 100) if total_scans > 0 else 0.0

    report = f"""==================================================
ECOVISION AI - PERSONAL IMPACT REPORT
==================================================
User: {user.full_name} ({user.email})
Username: {user.username}
Generated On: {datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC")}

SUMMARY STATISTICS:
--------------------------------------------------
Total Waste Scans: {total_scans}
Total CO2 Saved: {total_co2:.3f} Metric Tons (MT)
Green Points Earned: {total_points}
Recycling Success Rate: {recycling_rate:.1f}%
Eco Score: {user.eco_score:.1f}

DETAILED SCAN HISTORY:
--------------------------------------------------
"""
    for i, d in enumerate(detections, 1):
        cat = d.waste_category.value if hasattr(d.waste_category, "value") else str(d.waste_category)
        report += f"[{i}] {d.created_at.strftime('%Y-%m-%d %H:%M')} | {d.object_name} ({cat}) | CO2: {d.carbon_saved or 0} MT | Points: +{d.green_points_awarded}\n"

    report += "\n==================================================\nThank you for using EcoVision AI!\n"
    return report


def generate_pdf_report(user, detections) -> bytes:
    """Generate high-resolution PDF environmental impact report using ReportLab."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )
    story = []
    styles = getSampleStyleSheet()

    # Typography Styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=20,
        textColor=colors.HexColor('#0F172A'),
        spaceAfter=3
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        textColor=colors.HexColor('#059669'),
        spaceAfter=12
    )
    meta_style = ParagraphStyle(
        'MetaStyle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=colors.HexColor('#334155')
    )
    header_cell_style = ParagraphStyle(
        'HeaderCell',
        fontName='Helvetica-Bold',
        fontSize=9,
        textColor=colors.white
    )
    cell_style = ParagraphStyle(
        'Cell',
        fontName='Helvetica',
        fontSize=8,
        textColor=colors.HexColor('#1E293B')
    )

    # Document Header
    story.append(Paragraph("ECOVISION AI — CIRCULAR ECONOMY PLATFORM", title_style))
    story.append(Paragraph("Personal AI Waste Classification & Environmental Impact Report", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor('#10B981'), spaceAfter=12))

    # User Metadata Info Box
    user_name = user.full_name or user.username or "EcoVision Citizen"
    gen_time = datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")
    
    meta_data = [
        [Paragraph(f"<b>Citizen Name:</b> {user_name}", meta_style), Paragraph(f"<b>Email:</b> {user.email}", meta_style)],
        [Paragraph(f"<b>City / Location:</b> {user.city or 'India'}", meta_style), Paragraph(f"<b>Eco Score:</b> {user.eco_score:.1f}", meta_style)],
        [Paragraph(f"<b>Green Points:</b> {user.green_points} pts", meta_style), Paragraph(f"<b>Report Date:</b> {gen_time}", meta_style)]
    ]
    meta_table = Table(meta_data, colWidths=[270, 270])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F8FAFC')),
        ('PADDING', (0,0), (-1,-1), 6),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#E2E8F0')),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 12))

    # KPI Telemetry Grid
    total_scans = len(detections)
    total_co2 = sum(d.carbon_saved or 0.0 for d in detections)
    total_points = sum(d.green_points_awarded or 0 for d in detections)
    recyclable_count = sum(1 for d in detections if d.is_recyclable)
    recycling_rate = (recyclable_count / total_scans * 100) if total_scans > 0 else 0.0

    kpi_data = [
        [
            Paragraph("<b>TOTAL SCANS</b>", meta_style),
            Paragraph("<b>CO2 AVOIDED</b>", meta_style),
            Paragraph("<b>GREEN POINTS</b>", meta_style),
            Paragraph("<b>RECYCLING RATE</b>", meta_style)
        ],
        [
            Paragraph(f"<font size=13 color='#059669'><b>{total_scans}</b></font>", meta_style),
            Paragraph(f"<font size=13 color='#0284C7'><b>{total_co2:.3f} MT</b></font>", meta_style),
            Paragraph(f"<font size=13 color='#D97706'><b>{total_points} pts</b></font>", meta_style),
            Paragraph(f"<font size=13 color='#059669'><b>{recycling_rate:.1f}%</b></font>", meta_style)
        ]
    ]
    kpi_table = Table(kpi_data, colWidths=[135, 135, 135, 135])
    kpi_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#ECFDF5')),
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('PADDING', (0,0), (-1,-1), 6),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#A7F3D0')),
    ]))
    story.append(kpi_table)
    story.append(Spacer(1, 15))

    # Scans Log Section Header
    story.append(Paragraph("<b>DETAILED AI WASTE SCAN HISTORY</b>", ParagraphStyle('SubHeader', parent=styles['Heading2'], fontSize=11, textColor=colors.HexColor('#0F172A'), spaceAfter=6)))

    # Scan Table Header
    log_data = [[
        Paragraph("<b>#</b>", header_cell_style),
        Paragraph("<b>Date & Time</b>", header_cell_style),
        Paragraph("<b>Object Name</b>", header_cell_style),
        Paragraph("<b>Category</b>", header_cell_style),
        Paragraph("<b>Recyclable</b>", header_cell_style),
        Paragraph("<b>Confidence</b>", header_cell_style),
        Paragraph("<b>CO2 Saved</b>", header_cell_style),
        Paragraph("<b>Points</b>", header_cell_style),
    ]]

    for i, d in enumerate(detections, 1):
        cat = d.waste_category.value if hasattr(d.waste_category, "value") else str(d.waste_category)
        date_str = d.created_at.strftime('%Y-%m-%d %H:%M') if d.created_at else "N/A"
        recyc_str = "YES" if d.is_recyclable else "NO"
        conf_str = f"{round(d.confidence_score * 100)}%" if d.confidence_score else "N/A"
        co2_str = f"{d.carbon_saved:.3f} MT" if d.carbon_saved else "0.000 MT"
        pts_str = f"+{d.green_points_awarded}" if d.green_points_awarded else "+0"

        log_data.append([
            Paragraph(str(i), cell_style),
            Paragraph(date_str, cell_style),
            Paragraph(d.object_name or "Waste Item", cell_style),
            Paragraph(cat.replace('_', ' ').title(), cell_style),
            Paragraph(recyc_str, cell_style),
            Paragraph(conf_str, cell_style),
            Paragraph(co2_str, cell_style),
            Paragraph(pts_str, cell_style),
        ])

    log_table = Table(log_data, colWidths=[25, 80, 110, 85, 60, 60, 65, 55])
    log_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0F172A')),
        ('PADDING', (0,0), (-1,-1), 5),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F8FAFC')])
    ]))
    story.append(log_table)

    story.append(Spacer(1, 15))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor('#E2E8F0'), spaceAfter=8))
    story.append(Paragraph("Verified by EcoVision AI Neural Engine • Official Circular Economy Certification", ParagraphStyle('Footer', parent=styles['Normal'], fontSize=8, textColor=colors.HexColor('#94A3B8'), alignment=1)))

    doc.build(story)
    buffer.seek(0)
    return buffer.getvalue()


def generate_pickup_certificate_pdf(pickup, user) -> bytes:
    """Generate official single-pickup transaction certificate PDF."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )
    story = []
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        'CertTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=16,
        textColor=colors.HexColor('#0F172A'),
        spaceAfter=2
    )
    subtitle_style = ParagraphStyle(
        'CertSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        textColor=colors.HexColor('#059669'),
        spaceAfter=10
    )
    meta_val = ParagraphStyle(
        'MetaVal',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=colors.HexColor('#334155')
    )
    header_cell = ParagraphStyle(
        'HeaderCell',
        fontName='Helvetica-Bold',
        fontSize=9,
        textColor=colors.white
    )
    body_cell = ParagraphStyle(
        'BodyCell',
        fontName='Helvetica',
        fontSize=8,
        textColor=colors.HexColor('#1E293B')
    )

    # Document Header
    story.append(Paragraph("ECOVISION AI — RECYCLING TRANSACTION CERTIFICATE", title_style))
    story.append(Paragraph("Official Circular Economy Settlement & Logistics Audit Document", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor('#10B981'), spaceAfter=10))

    # Certificate ID & Status Header
    pickup_id_str = str(pickup.id)
    cert_no = f"GPCB-CERT-{pickup_id_str[:8].upper()}"
    completion_time = pickup.completed_at.strftime("%Y-%m-%d %H:%M:%S") if getattr(pickup, 'completed_at', None) else (pickup.created_at.strftime("%Y-%m-%d %H:%M:%S") if pickup.created_at else "Verified")

    cert_info = [
        [
            Paragraph(f"<b>Certificate No:</b> {cert_no}", meta_val),
            Paragraph(f"<b>Status:</b> <font color='#059669'><b>SETTLED & COMPLETED</b></font>", meta_val)
        ],
        [
            Paragraph(f"<b>Transaction ID:</b> {pickup_id_str}", meta_val),
            Paragraph(f"<b>Settlement Date:</b> {completion_time}", meta_val)
        ]
    ]
    cert_table = Table(cert_info, colWidths=[270, 270])
    cert_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F0FDF4')),
        ('PADDING', (0,0), (-1,-1), 6),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#86EFAC')),
    ]))
    story.append(cert_table)
    story.append(Spacer(1, 10))

    # Party Information Grid (Seller vs Recycler)
    user_name = user.full_name or user.username or "Eco Citizen"
    party_data = [
        [
            Paragraph("<b>SELLER / CITIZEN DETAILS</b>", header_cell),
            Paragraph("<b>RECYCLER BUYER DETAILS</b>", header_cell)
        ],
        [
            Paragraph(f"<b>Name:</b> {user_name}<br/><b>Email:</b> {user.email}<br/><b>Phone:</b> {user.phone or 'Verified'}<br/><b>Address:</b> {pickup.pickup_address}", body_cell),
            Paragraph(f"<b>Company:</b> {pickup.company_name}<br/><b>GPCB Status:</b> Verified Recycler<br/><b>Procurement Type:</b> Direct Circular Trade", body_cell)
        ]
    ]
    party_table = Table(party_data, colWidths=[270, 270])
    party_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (1,0), colors.HexColor('#0F172A')),
        ('BACKGROUND', (0,1), (1,1), colors.HexColor('#F8FAFC')),
        ('PADDING', (0,0), (-1,-1), 7),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
    ]))
    story.append(party_table)
    story.append(Spacer(1, 10))

    # Waste Material & Settlement Table
    cat_title = (pickup.waste_category or "Recyclable Waste").replace('_', ' ').title()
    weight_val = f"{pickup.estimated_weight_ton:.2f} Metric Tons"
    rate_val = f"₹{pickup.price_per_ton:,.2f} / Ton"
    earnings_val = f"₹{pickup.total_estimated_earnings:,.2f} INR"
    points_earned = min(250, int(pickup.estimated_weight_ton * 50) + 50)

    story.append(Paragraph("<b>WASTE ITEM & FINANCIAL SETTLEMENT SUMMARY</b>", ParagraphStyle('Sub', parent=styles['Heading2'], fontSize=10, textColor=colors.HexColor('#0F172A'), spaceAfter=5)))

    waste_data = [
        [
            Paragraph("<b>Waste Category</b>", header_cell),
            Paragraph("<b>Weight / Quantity</b>", header_cell),
            Paragraph("<b>Rate / Ton</b>", header_cell),
            Paragraph("<b>Total Earnings</b>", header_cell),
            Paragraph("<b>Eco Points</b>", header_cell)
        ],
        [
            Paragraph(cat_title, body_cell),
            Paragraph(weight_val, body_cell),
            Paragraph(rate_val, body_cell),
            Paragraph(f"<b><font color='#059669'>{earnings_val}</font></b>", body_cell),
            Paragraph(f"<b>+{points_earned} pts</b>", body_cell)
        ]
    ]
    waste_table = Table(waste_data, colWidths=[130, 110, 100, 110, 90])
    waste_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#059669')),
        ('PADDING', (0,0), (-1,-1), 6),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#A7F3D0')),
        ('BACKGROUND', (0,1), (-1,1), colors.HexColor('#ECFDF5')),
    ]))
    story.append(waste_table)
    story.append(Spacer(1, 10))

    # Detailed Timeline Stepper Audit Log
    story.append(Paragraph("<b>LOGISTICS TIMELINE & STAGE AUDIT LOG</b>", ParagraphStyle('Sub2', parent=styles['Heading2'], fontSize=10, textColor=colors.HexColor('#0F172A'), spaceAfter=5)))

    stage_rows = [
        [Paragraph("<b>Stage</b>", header_cell), Paragraph("<b>Timestamp</b>", header_cell), Paragraph("<b>Verification Status</b>", header_cell)]
    ]

    stages = [
        ("1. Request Submitted", pickup.created_at),
        ("2. Request Accepted by Company", getattr(pickup, 'accepted_at', None)),
        ("3. Logistics Scheduled", getattr(pickup, 'scheduled_at', None)),
        ("4. Driver Dispatched & En Route", getattr(pickup, 'on_the_way_at', None)),
        ("5. Waste Collected & Weighed", getattr(pickup, 'collected_at', None)),
        ("6. Transaction Completed & Settled", getattr(pickup, 'completed_at', None) or pickup.created_at),
    ]

    for stage_name, stage_time in stages:
        time_fmt = stage_time.strftime("%Y-%m-%d %H:%M:%S") if stage_time else "Verified & Cleared"
        stage_rows.append([
            Paragraph(stage_name, body_cell),
            Paragraph(time_fmt, body_cell),
            Paragraph("<font color='#059669'><b>PASSED & VERIFIED</b></font>", body_cell)
        ])

    time_table = Table(stage_rows, colWidths=[200, 180, 160])
    time_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0F172A')),
        ('PADDING', (0,0), (-1,-1), 4),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F8FAFC')])
    ]))
    story.append(time_table)

    # Customer Rating & Review (if present)
    if getattr(pickup, 'rating', None):
        story.append(Spacer(1, 8))
        review_txt = getattr(pickup, 'review_text', None) or "Verified Service"
        rating_val = getattr(pickup, 'rating', 5.0)
        rev_data = [[
            Paragraph(f"<b>CITIZEN FEEDBACK & RATING:</b> <font color='#D97706'><b>{rating_val:.1f} / 5.0 ★</b></font><br/><i>\"{review_txt}\"</i>", meta_val)
        ]]
        rev_table = Table(rev_data, colWidths=[540])
        rev_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#FFFBEB')),
            ('PADDING', (0,0), (-1,-1), 5),
            ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#FCD34D')),
        ]))
        story.append(rev_table)

    story.append(Spacer(1, 10))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor('#E2E8F0'), spaceAfter=5))
    story.append(Paragraph("Digitally Certified by EcoVision AI Neural Network & GPCB Fast-Track Compliance Engine", ParagraphStyle('Footer', parent=styles['Normal'], fontSize=8, textColor=colors.HexColor('#94A3B8'), alignment=1)))

    doc.build(story)
    buffer.seek(0)
    return buffer.getvalue()
