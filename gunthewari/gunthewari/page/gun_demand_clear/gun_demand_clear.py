import frappe
from frappe import _
import openpyxl
from io import BytesIO
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe.utils import nowdate

def build_base_filters(**kwargs):
	filters = {
		"cleared": 0, 
		"is_deposited_amount": 0
	}

	if kwargs.get("company"):
		filters["company"] = kwargs["company"]

	if kwargs.get("plot_id"):
		filters["plot_id"] = kwargs["plot_id"]

	return filters
@frappe.whitelist()
def gun_plot_demand(page=1, page_size=20, **kwargs):
    try:
        page = int(page)
        page_size = int(page_size)

        plot_filters = build_base_filters(**kwargs)

        plot_id = kwargs.get("plot_id")


        roles = frappe.get_roles()

        if plot_id and frappe.session.user != "Administrator" and "System Manager" not in roles:

            plot_layout = frappe.db.get_value("Plot", plot_id, "layout")

            if not plot_layout:
                frappe.throw(_("Plot ID {0} not found").format(plot_id))

            layout_division = frappe.db.get_value("Layout", plot_layout, "division")

            user_permissions = frappe.permissions.get_user_permissions(
                frappe.session.user
            )

            division_permissions = user_permissions.get("Division", [])

            allowed_divisions = [d["doc"] for d in division_permissions]

            if layout_division not in allowed_divisions:
                frappe.throw(
                    _("Plot ID {0} belongs to another division").format(plot_id)
                )

        fields = [
            "name", "plot_id", "plot_number", "demand_generation_id", "demand_verification_id"
        ]

        start = (page - 1) * page_size
        limit_page_length = page_size

        apps = frappe.get_list(
            "Plot Demand",
            filters=plot_filters,
            fields=fields,
            limit_start=start,
            limit_page_length=limit_page_length,
            order_by="modified DESC",
        )

        if not apps:
            return {"results": [], "total_results": 0}

        results = [dict(a) for a in apps]

        total_results = frappe.db.count("Plot Demand", filters=plot_filters)

        return {
            "results": results,
            "total_results": min(total_results, 500)
        }

    except Exception as e:
        gun_log_error(f"gun_plot_demand: {str(e)}", frappe.get_traceback())

@frappe.whitelist()
def clear_plot_demand(plot_demand, plot_demand_id=None, demand_generation_id=None, demand_verification_id=None, remarks=None):
	try:
		if not plot_demand:
			frappe.throw("Plot Demand ID is required")

		existing = frappe.db.exists("Demand Clearance", {"plot_id": plot_demand, "demand_generation_id": demand_generation_id, "workflow_state": "Submitted"})
		if existing:
			frappe.throw("Demand Cancelling Request already exists for this Plot")

		plot_id = plot_demand

		verification_name = frappe.db.get_value(
			"Demand Verification",
			{"plot_id" : plot_id, "workflow_state" : "Approved", "demand_generation_id": demand_generation_id},
			"name"
		)
		if not verification_name:
			frappe.throw("Demand Verification not found for this Plot ID")

		verification_doc = frappe.get_doc("Demand Verification", verification_name)

		clearance_doc = frappe.copy_doc(verification_doc)
		clearance_doc.doctype = "Demand Clearance"
		clearance_doc.workflow_state = "Submitted"

		clearance_doc.insert(ignore_permissions=True)
		
		clearance_doc.db_set({
			"remarks": remarks or "Cancel from Demand Cancel Page",
			"cleared_by": frappe.session.user,
			"clearing_date": frappe.utils.nowdate(),
			"plot_demand_id": plot_demand_id
		})

		return {
			"message": "Demand Cancelling Request Generated Successfully",
			"clearance_doc": clearance_doc.name
		}

	except Exception:
		gun_log_error("clear_plot_demand", frappe.get_traceback())
