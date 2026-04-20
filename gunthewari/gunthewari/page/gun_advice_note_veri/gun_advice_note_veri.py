import frappe
from frappe import _
import openpyxl
from io import BytesIO
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

def build_base_filters(**kwargs):
	filters = {"workflow_state": "Submitted"}

	if kwargs.get("company"):
		filters["company"] = kwargs["company"]

	return filters

khasra_multi_table = "Khasra Number Table"
khasra_multi_table_field = "khasra_number" 

def _join_khasra(rows):
	"""Convert child rows to readable khasra string."""
	if not rows:
		return ""

	values = [(r.get(khasra_multi_table_field) or "") for r in rows]
	values = [v for v in values if v]
	return ", ".join(values)

@frappe.whitelist()
def get_advice_note_details(page=1, page_size=20, export_to_excel=False, **kwargs):
	try:
		page = int(page)
		page_size = int(page_size)

		demand_filters = build_base_filters(**kwargs)

		fields = [
			"name", "layout_name", "mouza_name",
			"plot_id", "plot_number", "workflow_state"
		]

		start = 0 if export_to_excel else (page - 1) * page_size
		limit_page_length = None if export_to_excel else page_size

		apps = frappe.get_list(
			"Advice Note Verification",
			filters=demand_filters,
			fields=fields,
			limit_start=start,
			limit_page_length=limit_page_length,
			order_by="modified DESC",
		)
		if not apps:
			return {"results": [], "total_results": 0}

		parent_names = [a["name"] for a in apps]

		khasra_rows = frappe.get_all(
			khasra_multi_table,
			filters={
				"parenttype": "Advice Note Verification",
				"parent": ["in", parent_names],
			},
			fields=["parent", khasra_multi_table_field],
			order_by="idx asc"
		)

		khasra_map = {}
		for r in khasra_rows:
			khasra_map.setdefault(r["parent"], []).append(r)

		results = []
		for a in apps:
			row = dict(a)
			row["khasra"] = _join_khasra(khasra_map.get(a["name"]))
			results.append(row)

		if export_to_excel:
			return generate_excel_report("Advice Note Verification", results)

		total_results = frappe.db.count("Advice Note Verification", filters=demand_filters)

		return {
			"results": results,
			"total_results": min(total_results, 500)
		}

	except Exception as e:
		gun_log_error(f"get_advice_note_details: {str(e)}",frappe.get_traceback())
		frappe.throw(_("Something went wrong while fetching Advice Note Verification data."))


def generate_excel_report(report_type, report_data):
	if not report_data:
		frappe.throw(_("No data available for report generation"))

	workbook = openpyxl.Workbook()
	sheet = workbook.active
	sheet.title = (f"{report_type} Report")[:31]

	headers = [
		"Demand ID", "Mouza", "Khasra", "Layout Name", "Plot ID", "Plot Number", "Status"
	]
	sheet.append(headers)

	for row in report_data:
		sheet.append([
			row.get("name", ""),
			row.get("mouza_name", ""),
			row.get("khasra", ""),
			row.get("layout_name", ""),
			row.get("plot_id", ""),
			row.get("plot_number", ""),
			row.get("workflow_state", "")
		])

	excel_file = BytesIO()
	workbook.save(excel_file)
	excel_file.seek(0)

	filename = f"{report_type}_report.xlsx".replace(" ", "_")

	frappe.local.response.filename = filename
	frappe.local.response.filecontent = excel_file.getvalue()
	frappe.local.response.type = "binary"
	frappe.local.response.mime_type = (
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
	)