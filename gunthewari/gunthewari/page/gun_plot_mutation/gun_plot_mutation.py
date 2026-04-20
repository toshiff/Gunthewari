import frappe
from frappe import _
import openpyxl
from io import BytesIO
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

def build_base_filters(**kwargs):
	filters = {"docstatus": 0}

	if kwargs.get("company"):
		filters["company"] = kwargs["company"]

	if kwargs.get("plot_id"):
		filters["plot_id"] = kwargs["plot_id"]


	return filters

@frappe.whitelist()
def get_plot_mutation_details(page=1, page_size=20, **kwargs):
	try:
		page = int(page)
		page_size = int(page_size)

		mutation_filters = build_base_filters(**kwargs)

		fields = [
			"name", "plot_id", "workflow_state"
		]

		start = (page - 1) * page_size
		limit_page_length = page_size

		results = frappe.get_list(
			"Plot Mutation",
			filters=mutation_filters,
			fields=fields,
			limit_start=start,
			limit_page_length=limit_page_length,
			order_by="modified DESC",
		)
		if not results:
			return {"results": [], "total_results": 0}

		total_results = frappe.db.count("Plot Mutation", filters=mutation_filters)

		return {
			"results": results,
			"total_results": min(total_results, 500)
		}

	except Exception as e:
		gun_log_error(f"get_plot_mutation_details: {str(e)}",frappe.get_traceback())
		frappe.throw(_("Something went wrong while fetching Plot Mutation data."))