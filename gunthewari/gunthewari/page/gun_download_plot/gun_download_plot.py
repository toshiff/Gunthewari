import frappe
from frappe.utils.pdf import get_pdf
from frappe import _
from frappe.utils.xlsxutils import make_xlsx

@frappe.whitelist()
def get_plot_list(company=None, mouza=None, layout=None, plot_id=None, page=1, page_size=20, export_to_excel=False):

    # Filters
    filters = {}
    if company:
        filters['company'] = company
    if mouza:
        filters['mouza'] = mouza
    if layout:
        filters['layout'] = layout
    if plot_id:
        filters['name'] = plot_id

    page = int(page)
    page_size = int(page_size)
    start = (page - 1) * page_size

    # COUNT FIRST 
    total_results = frappe.db.count('Plot', filters=filters)

    # BLOCK BULK EXPORT 
    if export_to_excel and total_results > 5000:
        frappe.throw(_("Too much data. Please apply filters."))

    # Fields
    fields = [
        "name as plot_id",
        "plot_number",
        "mouza",
        "layout"
    ]

    # Fetch data
    if export_to_excel:
        plots = frappe.get_list(
            'Plot',
            filters=filters,
            fields=fields,
            order_by='modified desc'
        )
    else:
        plots = frappe.get_list(
            'Plot',
            filters=filters,
            fields=fields,
            start=start,
            page_length=page_size,
            order_by='modified desc'
        )

    # Enrich with Layout data
    for plot in plots:
        if plot.get("layout"):
            layout_info = frappe.db.get_value(
                'Layout',
                plot["layout"],
                ['division_name', 'mouza_name', 'layout_name_in_eng'],
                as_dict=1
            )
            if layout_info:
                plot.update(layout_info)

        plot.setdefault('division_name', '')
        plot.setdefault('mouza_name', '')
        plot.setdefault('layout_name_in_eng', '')

    # Export
    if export_to_excel:
        data = []
        data.append(["Plot ID", "Division", "Mouza", "Layout Name", "Plot Number"])

        for plot in plots:
            data.append([
                plot.get("plot_id"),
                plot.get("division_name"),
                plot.get("mouza_name"),
                plot.get("layout_name_in_eng"),
                plot.get("plot_number")
            ])

        from frappe.utils.xlsxutils import make_xlsx
        xlsx_file = make_xlsx(data, "Plot List")

        frappe.response['filename'] = "Plot_List.xlsx"
        frappe.response['filecontent'] = xlsx_file.getvalue()
        frappe.response['type'] = 'binary'
        return

    return {
        'results': plots,
        'total_results': total_results
    }

@frappe.whitelist()
def download_plot_pdf(plot_id):
    if not plot_id:
        frappe.throw(_("Plot ID is required"))

    # Get Plot
    plot_doc = frappe.get_doc("Plot", plot_id)

    # Get Layout
    layout_doc = None
    if plot_doc.layout:
        layout_doc = frappe.get_doc("Layout", plot_doc.layout)

    # Render HTML
    template_path = "gunthewari/templates/pdf_template/gun_plot_print.html"
    html = frappe.get_template(template_path).render({
        "plot_doc": plot_doc,
        "layout_doc": layout_doc,
        "base_url": frappe.utils.get_url()
    })

    # Generate PDF
    pdf_content = get_pdf(html, {"page-size": "Legal"})

    # Safe filename
    plot_number = (plot_doc.plot_number or plot_doc.name).replace(" ", "_")

    frappe.local.response.filename = f"{"Plot-" + plot_number}.pdf"
    frappe.local.response.filecontent = pdf_content
    frappe.local.response.type = "download"