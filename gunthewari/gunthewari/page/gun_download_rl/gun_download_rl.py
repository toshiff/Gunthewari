import frappe
from frappe import _
import openpyxl
from io import BytesIO
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe.query_builder import DocType
from pypika.functions import Count
from frappe.query_builder import functions as fn


@frappe.whitelist()
def get_downloaded_rl(page=1, page_size=20, export_to_excel=False, **kwargs):
	try:
		page = int(page)
		page_size = int(page_size)
		start = (page - 1) * page_size

		is_export = str(export_to_excel) == "true" or export_to_excel is True
		Plot = DocType("Plot")
		Layout = DocType("Layout")

		conditions = [Plot.is_regularized == 1]

		if kwargs.get("plot_id"):
			conditions.append(Plot.name == kwargs["plot_id"])

		if kwargs.get("layout"):
			conditions.append(Plot.layout == kwargs["layout"])

		if kwargs.get("mouza"):
			conditions.append(Layout.mouza == kwargs["mouza"])

		roles = frappe.get_roles()

		if frappe.session.user != "Administrator" and "System Manager" not in roles:

			allowed_divisions_raw = frappe.permissions.get_user_permissions(
				frappe.session.user
			).get("Division", [])

			allowed_divisions = [d["doc"] for d in allowed_divisions_raw]

			if allowed_divisions:
				conditions.append(Layout.division.isin(allowed_divisions))
			else:
				conditions.append(Layout.division == "__no_access__")

		data_query = (
			frappe.qb.from_(Plot)
			.join(Layout).on(Layout.name == Plot.layout)
			.select(
				Plot.name.as_("plot_id"),
				Plot.plot_number,
				Plot.layout,
				Plot.regularization_letter,
				Layout.layout_name_in_eng,
				Layout.mouza_name,
				Layout.division_name,
			)
			.groupby(Plot.name)
		)

		for c in conditions:
			data_query = data_query.where(c)

		if is_export:
			results = data_query.run(as_dict=True)

			for row in results:
				row["workflow_state"] = "Regularized"

			return generate_excel_report("Demand", results)

		results = (
			data_query
			.orderby(Plot.modified, order=frappe.qb.desc)
			.limit(page_size)
			.offset(start)
			.run(as_dict=True)
		)

		count_query = (
			frappe.qb.from_(Plot)
			.join(Layout).on(Layout.name == Plot.layout)
			.select(Count(Plot.name))
		)

		for c in conditions:
			count_query = count_query.where(c)

		total_results = count_query.run()[0][0]

		return {
			"results": results,
			"total_results": total_results
		}

	except Exception:
		gun_log_error("get_downloaded_rl", frappe.get_traceback())

def generate_excel_report(report_type,report_data, filters=None):
	"""
	Generate an Excel report for applicants and trigger file download.
	"""
	if not report_data:
		raise ValueError(frappe._("No data available for report generation"))

	workbook = openpyxl.Workbook()
	sheet = workbook.active
	sheet.title = f"{report_type.capitalize()} Report"
	headers = [
		"Plot ID", "Division", "Mouza", 
		"Layout Number", "Layout Name", "Status"
	]
	sheet.append(headers)

	for row in report_data:
		sheet.append([
			row.get("plot_id", ""),
			row.get("division_name", ""),
			row.get("mouza_name", ""),
			row.get("layout", ""),
			row.get("layout_name_in_eng", ""),
			row.get("workflow_state", "")
		])
	excel_file = BytesIO()
	workbook.save(excel_file)
	excel_file.seek(0)

	frappe.local.response.filename = f"{report_type}_report.xlsx"
	frappe.local.response.filecontent = excel_file.read()
	frappe.local.response.type = "binary"
	frappe.local.response["Content-Disposition"] = f"attachment; filename={frappe.local.response.filename}"
	frappe.local.response.mime_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
	frappe.local.response.type = "download"
	return