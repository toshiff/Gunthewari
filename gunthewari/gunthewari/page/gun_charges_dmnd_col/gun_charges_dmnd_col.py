import frappe
from frappe import _
from datetime import datetime
from io import BytesIO
import openpyxl
from frappe.utils.pdf import get_pdf
from frappe.utils import formatdate

def build_base_filters(**kwargs):
	"""
	Builds base filter conditions based on the given keyword arguments.
	"""
	filters = {"docstatus": 0}

	if kwargs.get("mouza"):
		filters["mouza"] = kwargs["mouza"]

	from_date = kwargs.get("from_date")
	to_date = kwargs.get("to_date")

	if from_date and to_date:
		filters["date_of_posting"] = ("between", [from_date, to_date])
	elif from_date:
		filters["date_of_posting"] = (">=", from_date)
	elif to_date:
		filters["date_of_posting"] = ("<=", to_date)

	return filters

@frappe.whitelist()
def count_transactions(
	mouza=None,
	page=1,
	page_size=20,
	export_to_excel=False,
	**kwargs
):
	"""
	Particular-wise revenue report (with filters + sorting + pagination)
	"""

	base_filters = build_base_filters(mouza=mouza, **kwargs)

	plot_filters = {"payment_status": "Paid"}

	if base_filters.get("mouza"):
		plot_names = frappe.get_all(
			"Plot",
			filters={"mouza": base_filters["mouza"]},
			pluck="name"
		)

		if plot_names:
			plot_filters["plot_id"] = ["in", plot_names]
		else:
			plot_filters["plot_id"] = ["in", []]

	if base_filters.get("date_of_posting"):
		plot_filters["clearing_date"] = base_filters["date_of_posting"]

	all_particulars = frappe.get_all(
		"Particulars",
		fields=["name","particular"]
	)
	revenue_map = {
		p.name: {
			"particular_id": p.name,
			"particular": p.particular,
			"total_revenue": 0
		}
		for p in all_particulars
	}

	plot_demands = frappe.get_all(
		"Plot Demand",
		filters=plot_filters,
		fields=[
			"name",
			"paid_amount",
			"total_final_amount_1",
			"total_final_amount_2",
			"total_final_amount_3",
			"total_final_amount_4",
			"total_final_amount_5"
		]
	)

	if not plot_demands:
		results = list(revenue_map.values())
	else:
		demand_names = [d.name for d in plot_demands]

		child_rows = frappe.get_all(
			"Aggrigate Particulars CT",
			filters={"parent": ["in", demand_names]},
			fields=[
				"parent",
				"particulars",
				"final_amount",
				"final_amount_2",
				"final_amount_3",
				"final_amount_4",
				"final_amount_5"
			]
		)

		child_map = {}
		for row in child_rows:
			child_map.setdefault(row.parent, []).append(row)

		for demand in plot_demands:

			matched_index = None

			for i in range(1, 7):
				total_val = demand.get(f"total_final_amount_{i}") or 0
				paid_val = demand.paid_amount or 0

				if abs(total_val - paid_val) < 1:
					matched_index = i
					break

			if not matched_index:
				matched_index = 1

			rows = child_map.get(demand.name, [])

			for row in rows:
				particular = row.particulars

				amount = row.get(
					"final_amount" if matched_index == 1 else f"final_amount_{matched_index}"
				) or 0

				if not amount:
					amount = row.get("final_amount") or 0

				if particular in revenue_map:
					revenue_map[particular]["total_revenue"] += amount


		results = list(revenue_map.values())
		results = sorted(results, key=lambda x: x["total_revenue"], reverse=True)

	results = sorted(results, key=lambda x: x["total_revenue"], reverse=True)

	page = int(page)
	page_size = int(page_size)

	total_results = len(results)

	is_export = str(export_to_excel) == "true" or export_to_excel is True

	if not is_export:
		start = (page - 1) * page_size
		end = start + page_size
		results = results[start:end]

	if is_export:
		return generate_excel_report("Particulars", results)

	return {
		"results": results,
		"total_results": total_results
	}

def generate_excel_report(report_type, report_data, filters=None):
    """
    Generate an Excel report with formatting, totals, and auto width.
    """
    if not report_data:
        frappe.throw(frappe._("No data available for report generation"))

    from openpyxl import Workbook
    from openpyxl.styles import Font, Alignment
    from io import BytesIO

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = f"{report_type} Report"

    headers = ["Particular", "Total Revenue"]
    sheet.append(headers)

    header_font = Font(bold=True)
    for col_num, header in enumerate(headers, 1):
        cell = sheet.cell(row=1, column=col_num)
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")

    total_revenue_sum = 0

    for row in report_data:
        revenue = row.get("total_revenue") or 0
        total_revenue_sum += revenue

        sheet.append([
            row.get("particular"),
            revenue
        ])

    total_row_index = sheet.max_row + 1
    sheet.cell(row=total_row_index, column=1, value="TOTAL")
    sheet.cell(row=total_row_index, column=2, value=total_revenue_sum)

    for col in range(1, 3):
        cell = sheet.cell(row=total_row_index, column=col)
        cell.font = Font(bold=True)

    for column_cells in sheet.columns:
        max_length = 0
        column_letter = column_cells[0].column_letter

        for cell in column_cells:
            try:
                if cell.value:
                    max_length = max(max_length, len(str(cell.value)))
            except:
                pass

        adjusted_width = max_length + 2
        sheet.column_dimensions[column_letter].width = adjusted_width

    excel_file = BytesIO()
    workbook.save(excel_file)
    excel_file.seek(0)

    frappe.local.response.filename = f"{report_type}_report.xlsx"
    frappe.local.response.filecontent = excel_file.getvalue()
    frappe.local.response.type = "binary"
    frappe.local.response["Content-Disposition"] = f"attachment; filename={frappe.local.response.filename}"
    frappe.local.response.mime_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    frappe.local.response.type = "download"
