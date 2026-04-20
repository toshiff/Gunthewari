import frappe
from frappe import _
import openpyxl
from io import BytesIO
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe.utils.pdf import get_pdf
from frappe import _

@frappe.whitelist()
def download_memo_as_pdf(file_url):
    if not file_url:
        frappe.throw(_("File URL is required"))

    file_doc = frappe.get_all(
        "File",
        filters={"file_url": file_url},
        fields=["name", "file_name"],
        limit=1
    )

    if not file_doc:
        frappe.throw(_("File not found"))

    doc = frappe.get_doc("File", file_doc[0]["name"])
    content = doc.get_content()

    file_name = doc.file_name or "download"

    if file_name.lower().endswith(".pdf"):
        frappe.local.response.filename = file_name
        frappe.local.response.filecontent = content
        frappe.local.response.type = "download"
        return

    try:
        if isinstance(content, bytes):
            content = content.decode("utf-8", errors="ignore")

        pdf_content = get_pdf(content, {"page-size": "Legal"})

        pdf_filename = file_name.replace(".html", ".pdf")
        if not pdf_filename.endswith(".pdf"):
            pdf_filename += ".pdf"

        frappe.local.response.filename = pdf_filename
        frappe.local.response.filecontent = pdf_content
        frappe.local.response.type = "download"

    except Exception as e:
        frappe.throw(_("Failed to generate PDF: {0}").format(str(e)))

@frappe.whitelist()
def get_memo(page=1, page_size=20, export_to_excel=False, applicant_id=None, plot_id=None):
	"""
	Fetch Plot Memo CT data based on:
	- applicant_id (Plot.applicant_id)
	- plot_id (Plot.name)

	Returns JSON or Excel file.
	"""
	try:
		page = int(page or 1)
		page_size = int(page_size or 20)

		plot_filters = {}

		if applicant_id:
			plot_filters["applicant_id"] = applicant_id

		if plot_id:
			plot_filters["name"] = plot_id

		plot_list = frappe.get_all(
			"Plot",
			filters=plot_filters,
			fields=["name", "applicant_id"]
		)

		if not plot_list:
			return {"results": [], "total_results": 0}

		plot_map = {p.name: p.applicant_id for p in plot_list}
		plot_names = list(plot_map.keys())

		start = 0 if export_to_excel else (page - 1) * page_size
		limit_page_length = None if export_to_excel else page_size

		memo_rows = frappe.get_all(
			"Plot Memo CT",
			filters={
				"parenttype": "Plot",
				"parent": ["in", plot_names]
			},
			fields=[
				"parent as plot_id",
				"event",
				"memo_date",
				"remarks",
				"document_attachment",
				"memo_proof",
				"memo_given_by",
				"modified",
				"compliance"
			],
			order_by="modified desc",
			limit_start=start,
			limit_page_length=limit_page_length
		)

		results = []
		for r in memo_rows:
			row = dict(r)
			row["applicant_id"] = plot_map.get(row.get("plot_id"), "")
			results.append(row)

		if export_to_excel:
			return generate_excel_report_plot_memo(results)

		total_results = frappe.db.count(
			"Plot Memo CT",
			filters={
				"parenttype": "Plot",
				"parent": ["in", plot_names]
			}
		)

		return {
			"results": results,
			"total_results": min(total_results, 500)
		}

	except Exception as e:
		gun_log_error(f"get_plot_memo_ct: {str(e)}", frappe.get_traceback())
		frappe.throw(_("Something went wrong while fetching Plot Memo CT data."))

def generate_excel_report_plot_memo(report_data):
	if not report_data:
		frappe.throw(_("No data available for report generation"))

	workbook = openpyxl.Workbook()
	sheet = workbook.active
	sheet.title = "Plot Memo Report"

	headers = [
		"Plot ID",
		"Applicant ID",
		"Event",
		"Memo Date",
		"Remarks",
		"Document Attachment",
		"Memo Proof",
		"Compliance"
	]
	sheet.append(headers)

	for row in report_data:
		sheet.append([
			row.get("plot_id", ""),
			row.get("applicant_id", ""),
			row.get("event", ""),
			row.get("memo_date", ""),
			row.get("remarks", ""),
			row.get("document_attachment", ""),
			row.get("memo_proof", ""),
			row.get("compliance", "")
		])

	excel_file = BytesIO()
	workbook.save(excel_file)
	excel_file.seek(0)

	filename = "Plot_Memo_Report.xlsx"

	frappe.local.response.filename = filename
	frappe.local.response.filecontent = excel_file.getvalue()
	frappe.local.response.type = "binary"
	frappe.local.response.mime_type = (
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
	)
