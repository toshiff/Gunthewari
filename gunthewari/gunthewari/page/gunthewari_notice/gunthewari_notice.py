import frappe
from frappe.utils.pdf import get_pdf
import json

@frappe.whitelist()
def generate_pdf(subject, reference, notice_name=None, rows=None, notice_date=None):
    
    if not notice_name:
        frappe.throw("Notice Name not received from frontend")

    if isinstance(rows, str):
        rows = json.loads(rows)

    # Fetch Layout Application
    doc = frappe.get_doc("Layout Application", notice_name)

    # Khasra (Table MultiSelect)
    khasra_str = ", ".join([k.khasra_number for k in doc.khasra])

    # Mouza Marathi
    mouza_marathi = frappe.db.get_value(
        "Mouza",
        doc.mouza,
        "mouza_in_marathi"
    )

    # Layout Marathi
    layout_marathi = frappe.db.get_value(
        "Layout",
        doc.layout,
        "layout_name_in_mar"
    )

    # Render PDF HTML
    html = frappe.render_template(
        "gunthewari/templates/pdf/gunthewari_notice_pdf.html",
        {
            "subject": subject,
            "reference": reference,
            "notice_date": notice_date,
            "rows": rows,
            "mouza": mouza_marathi or doc.mouza_name,
            "khasra": khasra_str,
            "layout": layout_marathi or doc.layout_name,
            "total_plots": doc.total_number_of_plots
        }
    )

    pdf = get_pdf(html)

    file = frappe.get_doc({
        "doctype": "File",
        "file_name": f"{notice_name}_Notesheet.pdf",
        "attached_to_doctype": "Layout Application",
        "attached_to_name": notice_name,
        "is_private": 0,
        "content": pdf
    }).insert(ignore_permissions=True)

    frappe.db.set_value(
        "Layout Application",
        notice_name,
        "note_sheet",
        file.file_url
    )

    return file.file_url

@frappe.whitelist()
def load_notice_template(notice_name=None):
    if not notice_name:
        frappe.throw("Notice Name missing")

    doc = frappe.get_doc("Layout Application", notice_name)

    # Khasra (Table MultiSelect)
    khasra_str = ", ".join([k.khasra_number for k in doc.khasra])

    # Fetch Mouza Marathi
    mouza_marathi = frappe.db.get_value(
        "Mouza",
        doc.mouza,
        "mouza_in_marathi"
    )

    # Fetch Layout Marathi
    layout_marathi = frappe.db.get_value(
        "Layout",
        doc.layout,
        "layout_name_in_mar"
    )

    return frappe.render_template(
        "gunthewari/templates/pages/gunthewari_notice.html",
        {
            "mouza": mouza_marathi or doc.mouza_name,
            "khasra": khasra_str,
            "layout": layout_marathi or doc.layout_name,
            "total_plots": doc.total_number_of_plots
        }
    )
