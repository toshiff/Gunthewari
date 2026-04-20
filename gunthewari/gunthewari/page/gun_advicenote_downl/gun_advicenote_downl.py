import frappe
from frappe import _
from frappe.utils.pdf import get_pdf
from frappe.utils.xlsxutils import make_xlsx
from frappe.utils import formatdate

@frappe.whitelist()
def get_advice_note_list(company=None, mouza=None, layout=None, plot_id=None, from_date=None, to_date=None, page=1, page_size=20, export_to_excel=False):

    # Pagination
    page = int(page or 1)
    page_size = int(page_size or 20)
    start = (page - 1) * page_size

    # Plot Filters
    plot_filters = {}
    if company:
        plot_filters["company"] = company
    if mouza:
        plot_filters["mouza"] = mouza
    if layout:
        plot_filters["layout"] = layout
    if plot_id:
        plot_filters["name"] = plot_id

    # Step 1: Approved Advice Notes
    approved_ids = frappe.get_list(
        "Advice Note Verification",
        filters={"status": "Approved"},
        pluck="advice_note_id"
    )

    if not approved_ids:
        return {"results": [], "total_results": 0}

    # Step 2: Advice Note Filters (WITH DATE FILTER)
    advice_filters = {
        "name": ["in", approved_ids]
    }

    if from_date and to_date:
        advice_filters["creation"] = ["between", [from_date, to_date]]

    # Step 3: Advice Notes
    advice_notes = frappe.get_list(
        "Advice Note",
        filters=advice_filters,
        fields=["name", "plot_id", "creation"],
        order_by="creation desc"
    )

    if not advice_notes:
        return {"results": [], "total_results": 0}

    # Step 4: Latest Advice per Plot
    advice_map = {}
    for d in advice_notes:
        if d.plot_id not in advice_map:
            advice_map[d.plot_id] = d

    valid_plot_ids = list(advice_map.keys())

    # Step 5: Apply Plot Filter
    plot_filters["name"] = ["in", valid_plot_ids]

    total_results = frappe.db.count("Plot", filters=plot_filters)

    # Step 6: Fetch Plots
    plots = frappe.get_list(
        "Plot",
        filters=plot_filters,
        fields=["name as plot_id", "plot_number", "mouza", "layout"],
        order_by="modified desc",
        start=None if export_to_excel else start,
        page_length=None if export_to_excel else page_size
    )

    if not plots:
        return {"results": [], "total_results": 0}

    # Step 7: Layout Bulk
    layout_names = list({p.layout for p in plots if p.layout})

    layout_map = {}
    if layout_names:
        layouts = frappe.get_list(
            "Layout",
            filters={"name": ["in", layout_names]},
            fields=["name", "division_name", "mouza_name", "layout_name_in_eng"]
        )
        layout_map = {l.name: l for l in layouts}

    # Step 8: Plot Demand
    advice_names = [a.name for a in advice_notes]

    demand_map = {}
    if advice_names:
        demands = frappe.get_list(
            "Plot Demand",
            filters={
                "advice_note_id": ["in", advice_names],
                "is_advice_note": 1
            },
            fields=["name", "advice_note_id"],
            order_by="creation desc"
        )

        for d in demands:
            if d.advice_note_id not in demand_map:
                demand_map[d.advice_note_id] = d.name

    # Step 9: Final Merge
    final_data = []

    for p in plots:
        advice = advice_map.get(p.plot_id)
        if not advice:
            continue

        # Layout
        layout_info = layout_map.get(p.layout)
        if layout_info:
            p.update(layout_info)

        p.setdefault("division_name", "")
        p.setdefault("mouza_name", "")
        p.setdefault("layout_name_in_eng", "")

        # Advice
        p["advice_note"] = advice.name
        p["advice_date"] = advice.creation  # raw
        p["advice_date_formatted"] = formatdate(advice.creation, "dd-mm-yyyy")

        # Demand
        p["demand_id"] = demand_map.get(advice.name, "")

        final_data.append(p)

    # Step 10: Excel Export
    if export_to_excel:
        data = [[
            "Plot ID", "Division", "Mouza", "Layout Name",
            "Plot Number", "Advice Note", "Advice Date",
            "Demand ID"
        ]]

        for r in final_data:
            data.append([
                r.get("plot_id"),
                r.get("division_name"),
                r.get("mouza_name"),
                r.get("layout_name_in_eng"),
                r.get("plot_number"),
                r.get("advice_note"),
                r.get("advice_date_formatted"),  
                r.get("demand_id")
            ])

        xlsx = make_xlsx(data, "Advice Note List")

        frappe.response["filename"] = "Advice_Note_List.xlsx"
        frappe.response["filecontent"] = xlsx.getvalue()
        frappe.response["type"] = "binary"
        return

    # Final Response
    return {
        "results": final_data,
        "total_results": total_results
    }


# PDF DOWNLOAD
@frappe.whitelist()
def download_advice_note_pdf(advice_note):

    if not advice_note:
        frappe.throw(_("Advice Note ID is required"))

    # Docs
    advice_doc = frappe.get_doc("Advice Note", advice_note)
    plot_doc = frappe.get_doc("Plot", advice_doc.plot_id) if advice_doc.plot_id else None
    layout_doc = frappe.get_doc("Layout", plot_doc.layout) if plot_doc and plot_doc.layout else None

    # Demand (ONLY NAME)
    demand_names = frappe.get_list(
        "Plot Demand",
        filters={
            "advice_note_id": advice_note,
            "is_advice_note": 1
        },
        fields=["name", "advice_note_id"],
        order_by="creation desc"
    )

    demand_doc = demand_names[0] if demand_names else None

    # Render Template
    html = frappe.get_template(
        "gunthewari/templates/pdf_template/gun_advice_note.html"
    ).render({
        "advice_doc": advice_doc,
        "plot_doc": plot_doc,
        "layout_doc": layout_doc,
        "demand_doc": demand_doc,
        "base_url": frappe.utils.get_url()
    })

    pdf = get_pdf(html, {"page-size": "Legal"})

    frappe.local.response.filename = f"Advice-Note-{advice_note}.pdf"
    frappe.local.response.filecontent = pdf
    frappe.local.response.type = "download"