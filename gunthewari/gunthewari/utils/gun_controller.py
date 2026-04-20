import frappe
from frappe.query_builder import Order
import base64
import frappe
from frappe.utils import cint
from frappe.utils import now
from frappe.utils.pdf import get_pdf
from frappe.utils.file_manager import save_file
from frappe.utils import nowdate, now, today,getdate
from frappe import _
import json
import time
from frappe.utils.background_jobs import enqueue

@frappe.whitelist()
def get_filtered_layouts(doctype, txt, searchfield, start, page_len, filters=None):
	"""
	Filter Layout link field based on:
	- division only
	- mouza only
	- both division + mouza
	"""
	filters = frappe._dict(filters or {})
	gun_layout = frappe.qb.DocType("Layout")
	query = (
		frappe.qb.from_(gun_layout)
		.select(
			gun_layout.name,
			gun_layout.layout_name_in_eng,
			gun_layout.mouza
		)
	)
	if txt:
		query = query.where(
			(gun_layout.name.like(f"%{txt}%")) |
			(gun_layout.layout_name_in_eng.like(f"%{txt}%"))
		)
	# if filters.get("mouza"):
	query = query.where(gun_layout.mouza == filters.mouza)
	if filters.get("division"):
		query = query.where(gun_layout.division == filters.division)
	query = (
		query.orderby(gun_layout.modified, order=Order.desc)
		.limit(page_len)
		.offset(start)
	)
	return query.run()

@frappe.whitelist()
def get_filtered_plots(doctype, txt, searchfield, start, page_len, filters=None):
	filters = frappe._dict(filters or {})
	gun_plot = frappe.qb.DocType("Plot")

	query = (
		frappe.qb.from_(gun_plot)
		.select(
			gun_plot.name,
			gun_plot.plot_number,
			gun_plot.layout
		)
	)
	if filters.get("layout"):
		query = query.where(gun_plot.layout == filters.layout)
	if txt:
		query = query.where(
			(gun_plot.name.like(f"%{txt}%")) |
			(gun_plot.plot_number.like(f"%{txt}%"))
		)
	query = (
		query.orderby(gun_plot.modified, order=frappe.qb.desc)
		.limit(page_len)
		.offset(start)
	)
	return query.run()


@frappe.whitelist()
def get_filtered_demands(doctype, txt, searchfield, start, page_len, filters=None):
	filters = frappe._dict(filters or {})
	gun_demand = frappe.qb.DocType("Plot Demand")

	query = (
		frappe.qb.from_(gun_demand)
		.select(
			gun_demand.name,
			gun_demand.plot_number,
			gun_demand.plot_id
		)
		.where(
			(gun_demand.deleted == 0) &
			(gun_demand.is_advice_note == 0) &
			(gun_demand.is_cleared_manually == 0) &
			(gun_demand.is_deposited_amount == 0)
		)
	)
	if filters.get("plot_id"):
		query = query.where(gun_demand.plot_id == filters.plot_id)
	if txt:
		query = query.where(
			(gun_demand.name.like(f"%{txt}%")) |
			(gun_demand.plot_number.like(f"%{txt}%"))
		)
	query = (
		query.orderby(gun_demand.modified, order=frappe.qb.desc)
		.limit(page_len)
		.offset(start)
	)
	return query.run()

@frappe.whitelist()
def get_plots_filtered_by_applicants(doctype, txt, searchfield, start, page_len, filters=None):
	filters = frappe._dict(filters or {})
	gun_plot = frappe.qb.DocType("Plot")

	query = (
		frappe.qb.from_(gun_plot)
		.select(
			gun_plot.name,
			gun_plot.plot_number,
		)
	)
	if filters.get("applicant_id"):
		query = query.where(gun_plot.applicant_id == filters.applicant_id)
	if txt:
		query = query.where(
			(gun_plot.name.like(f"%{txt}%")) |
			(gun_plot.plot_number.like(f"%{txt}%"))
		)
	query = (
		query.orderby(gun_plot.modified, order=frappe.qb.desc)
		.limit(page_len)
		.offset(start)
	)
	return query.run()

@frappe.whitelist()
def get_applicants_filterd_by_plots(doctype, txt, searchfield, start, page_len, filters=None):
	filters = frappe._dict(filters or {})

	if not filters.get("plot_id"):
		return frappe.db.get_list(
			doctype,
			fields=["name"],
			filters=None,
			or_filters={
				"name": ["like", f"%{txt}%"],
			} if txt else None,
			limit_start=start,
			limit_page_length=page_len,
			as_list=True
		)

	gun_plot = frappe.qb.DocType("Plot")

	query = (
		frappe.qb.from_(gun_plot)
		.select(gun_plot.applicant_id)
		.where(gun_plot.name == filters.plot_id)
	)

	if txt:
		query = query.where(
			(gun_plot.applicant_id.like(f"%{txt}%"))
			| (gun_plot.name.like(f"%{txt}%"))
			| (gun_plot.plot_number.like(f"%{txt}%"))
		)

	query = (
		query.orderby(gun_plot.modified, order=frappe.qb.desc)
		.limit(page_len)
		.offset(start)
	)

	return query.run()

@frappe.whitelist()
def generic_link_query(doctype, txt, searchfield, start, page_len, filters=None):

	page_len = 200
	filters = frappe._dict(filters or {})

	search_fields = filters.get("search_fields") or ["name"]
	display_field = filters.get("display_field")

	conditions = []
	values = {
		"txt": f"%{txt}%",
		"start": start,
		"page_len": page_len
	}

	for field in search_fields:
		conditions.append(f"{field} LIKE %(txt)s")

	condition_str = " OR ".join(conditions)

	# dynamic select
	select_fields = "name"
	if display_field:
		select_fields = f"name, {display_field}"

	query = f"""
		SELECT {select_fields}
		FROM `tab{doctype}`
		WHERE ({condition_str})
		ORDER BY modified DESC
		LIMIT %(start)s, %(page_len)s
	"""

	return frappe.db.sql(query, values)
	
@frappe.whitelist()
@frappe.validate_and_sanitize_search_inputs
def get_mouza_filtered_plots(doctype, txt, searchfield, start, page_len, filters):
	mouza_id = filters.get("mouza_id")

	if not mouza_id:
		return []

	return frappe.db.sql("""
		SELECT DISTINCT gp.plot_id
		FROM `tabGUN Property` gp
		INNER JOIN `tabGUN Application` ga ON ga.name = gp.parent
		WHERE gp.parenttype = 'GUN Application'
		  AND gp.parentfield = 'property_details'
		  AND ga.mouza_id = %(mouza_id)s
		  AND gp.plot_id LIKE %(txt)s
		ORDER BY gp.plot_id
		LIMIT %(start)s, %(page_len)s
	""", {
		"mouza_id": mouza_id,
		"txt": f"%{txt}%",
		"start": start,
		"page_len": page_len
	})

def gun_log_error(method=None, error=None, primary_id=None, error_type= "Method"):
	"""Log error to Gunthewari Error Log"""

	gun_log_error = frappe.get_doc(
		doctype="Gunthewari Error Log",
		error=error,
		method=method,
		primary_id=primary_id,
		error_type=error_type
	)

	gun_log_error.flags.ignore_permissions = True
	gun_log_error.insert()

def get_valid_workflow_states():
    return frappe.get_all(
        "Workflow State",
        pluck="name"
    )

@frappe.whitelist()
def get_combined_action_counts():
	result, counts = {}, {}
	roles = frappe.get_roles(frappe.session.user)
	logged_in_user = frappe.session.user
	register_states = get_states_based_on_role(roles)
	workflows = frappe.get_list("Layout Application", filters={"workflow_state": ["in", ["Submitted",
	"Sent For Valuation","Sent to Survey Agency","Sent to City Survey","Sent to Town Planning","Approved By EE",
	"Returned By EE","Forwarded to Executive Engineer","Approved By General Manager","Approved By Honorable Chairman",
	"Rejected","Returned"]]}, fields=["workflow_state"])
 
	if register_states:
		if (
			logged_in_user == "Administrator"
			or "Gunthewari Admin" in roles
			or any(role in roles for role in ["GUN EE", "GUN CEA", "GUN GM", "GUN Chairman"])
		):
			counts = fetch_admin_combined_counts(register_states)
		if "user_actions" in counts:
			result.update(counts["user_actions"])
 
		result.update({state: counts.get(state, 0) for state in register_states})
 
		mappings = {
			"Forwarded to Executive Engineer": "Pending From Executive Engineer",
			"Approved By EE": "Pending From General Manager",
			"Approved By General Manager": "Pending From Honorable Chairman",

			"Returned By EE": "Returned By Executive Engineer",

		}

		for old_state, new_state in mappings.items():
			if old_state in result:
				result[new_state] = result.get(new_state, 0) + result.pop(old_state)
	return result
#--------------------Number Card Labels------------------------#
def get_states_based_on_role(roles):
	if "Gunthewari Admin" in roles or ("System Manager" in roles and frappe.session.user == "Administrator"):
		return [
			"Submitted","Sent For Valuation","Sent to Survey Agency","Sent to City Survey","Sent to Town Planning",
			"Forwarded to Executive Engineer","Approved By EE", "Approved By General Manager", "Approved By Honorable Chairman", 
			"Rejected", "Returned By EE", "Returned"
		]
	role_state_map = {
		"GUN CEA": ["Submitted", "Sent For Valuation", "Sent to Survey Agency","Sent to City Survey","Sent to Town Planning", 
					"Returned By EE", "Resubmitted", "Rejected"],
		"GUN EE": ["Forwarded to Executive Engineer", "Approved By Honorable Chairman", "Returned", "Rejected"],
		"GUN GM": ["Approved By EE", "Approved By Honorable Chairman", "Rejected"],
		"GUN Chairman": ["Approved By General Manager", "Approved By Honorable Chairman", "Rejected"]
	}
	for role, states in role_state_map.items():
		if role in roles:
			return states
	return []

#--------------------------Admin wise Numbar Card--------------------------------#
def fetch_admin_combined_counts(states):
	admin_counts = {}
	counts = frappe.get_list(
		"Layout Application",
		filters={"workflow_state": ["in", states]},
		fields=["workflow_state", "count(name) as state_count"],
		group_by="workflow_state",
	)
	for row in counts:
		admin_counts[row["workflow_state"]] = admin_counts.get(row["workflow_state"], 0) + cint(row["state_count"])
	return admin_counts