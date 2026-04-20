# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe import _
import re
import json
from frappe.utils import now
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe.utils.jinja import render_template
from frappe.utils import nowdate, now

class PlotReservation(Document):
	pass

def _parse_list_input(value):
	"""
	Accepts:
	- list
	- json string list
	- comma/newline separated string
	Returns: list[str]
	"""
	if not value:
		return []

	if isinstance(value, str):
		value = value.strip()
		if not value:
			return []
		try:
			value = json.loads(value)
		except Exception:
			return [v.strip() for v in re.split(r"[,\n]+", value) if v.strip()]

	if isinstance(value, list):
		out = []
		for v in value:
			if isinstance(v, str) and v.strip():
				out.append(v.strip())
			elif isinstance(v, dict):
				plot = v.get("plot") or v.get("plot_id")
				if plot:
					out.append(str(plot).strip())
		return list(set(out))

	return []


def _parse_rows(rows):
	if isinstance(rows, str):
		return frappe.parse_json(rows)
	return rows or []


def generate_rejection_memo_html(plot_doc, reservation_type, reason):

	layout_doc = None

	# Get Layout document
	if plot_doc.layout:
		layout_doc = frappe.get_doc("Layout", plot_doc.layout)


	# Get application date from GUN Application
	application_date = None

	if plot_doc.applicant_id:
		application_date = frappe.db.get_value(
			"GUN Application",
			plot_doc.applicant_id,
			"creation"
		)

	if application_date:
		application_date = frappe.utils.formatdate(application_date, "MMMM d, yyyy")

	context = {
		"plot": plot_doc,
		"layout": layout_doc,
		"application_date": application_date,
		"reservation_type": reservation_type,
		"reason": reason,
		"user": frappe.session.user
	}

	html = render_template(
		"gunthewari/templates/pdf_template/gun_rejected_plot_memo.html",
		context
	)

	return html

def _update_plot_reservation(rows, action, is_rejected=0):
	"""
	action: "reserve" or "unreserve"
	"""
	try:
		rows = _parse_rows(rows)
		is_rejected = int(is_rejected) if is_rejected else 0
		
		if not rows:
			frappe.throw(_("No plots selected"))

		updated = 0

		for r in rows:
			plot_id = r.get("plot_id")
			if not plot_id:
				continue

			plot_doc = frappe.get_doc("Plot", plot_id)

			reason = (r.get("reason") or "").strip()
			reservation_type = r.get("reservation_type")
			unreservation_type = r.get("unreservation_type")

			if action == "reserve":

				plot_doc.is_reserved = 1

				plot_doc.append("plot_reservation", {
					"reservation_type": reservation_type,
					"reason": reason,
					"action_by": frappe.session.user,
					"date_and_time": now(),
				})

				if is_rejected == 1:
					memo_html = generate_rejection_memo_html(
						plot_doc,
						reservation_type,
						reason
					)

					file_doc = frappe.get_doc({
						"doctype": "File",
						"file_name": f"Rejected_Plot_Memo_{plot_doc.name}.html",
						"content": memo_html,
						"attached_to_doctype": "Plot",
						"attached_to_name": plot_doc.name,
						"is_private": 0
					}).insert(ignore_permissions=True)

					plot_doc.append("plot_memo", {
						"memo_date": nowdate(),
						"remarks": reason,
						"event": "Rejected Plot",
						"memo_proof": file_doc.file_url,
						"memo_given_by": frappe.session.user
					})

			elif action == "unreserve":

				layout_name = plot_doc.layout

				if layout_name:
					layout_reserved = frappe.db.get_value(
						"Layout",
						layout_name,
						"is_reserved"
					)

					if layout_reserved:
						frappe.throw(
							_("Layout of this plot is reserved, hence the plot cannot be unreserved")
						)

				plot_doc.is_reserved = 0

				plot_doc.append("plot_reservation", {
					"unreservation_type": unreservation_type,
					"reason": reason,
					"action_by": frappe.session.user,
					"date_and_time": now(),
				})

			plot_doc.save(ignore_permissions=True)
			updated += 1

		return updated

	except Exception:
		gun_log_error("_update_plot_reservation", frappe.get_traceback())

@frappe.whitelist()
def get_plot_details(layout=None, plot_id=None, plot_number=None):

	plot_id_list = _parse_list_input(plot_id)

	if not layout and not plot_id_list and not plot_number:
		frappe.throw(_("Please select atleast one Filter"))
		return []

	filters = {}

	if layout:
		filters["layout"] = layout

	if plot_id_list:
		filters["name"] = ["in", plot_id_list]

	if plot_number:
		filters["plot_number"] = plot_number

	filters["enabled"] = 1
	roles = frappe.get_roles()

	if frappe.session.user != "Administrator" and "System Manager" not in roles:

		allowed_divisions_raw = frappe.permissions.get_user_permissions(
			frappe.session.user
		).get("Division", [])

		allowed_divisions = [d["doc"] for d in allowed_divisions_raw]

		if allowed_divisions:

			allowed_layouts = frappe.get_all(
				"Layout",
				filters={"division": ["in", allowed_divisions]},
				pluck="name"
			)

			if allowed_layouts:
				if layout:
					if layout not in allowed_layouts:
						frappe.throw(_("You are not allowed to access this layout"))
					filters["layout"] = layout

				else:
					filters["layout"] = ["in", allowed_layouts]

			else:
				return []

		else:
			return []

	return frappe.get_list(
		"Plot",
		filters=filters,
		fields=[
			"name as plot_id",
			"applicant_id",
			"plot_number",
			"layout",
			"layout_name",
			"is_reserved"
		],
		order_by="plot_number asc"
	)

@frappe.whitelist()
def reserve_selected_plots(rows=None, is_rejected=0):

    updated = _update_plot_reservation(
        rows,
        action="reserve",
        is_rejected=is_rejected
    )

    return _("Reserved {0} plot(s).").format(updated)

@frappe.whitelist()
def unreserve_selected_plots(rows=None):
	updated = _update_plot_reservation(rows, action="unreserve")
	return _("Unreserved {0} plot(s).").format(updated)


@frappe.whitelist()
def blocking_reason_query(doctype, txt, searchfield, start, page_len, filters):

    page_len = 200  # force limit to 200

    return frappe.db.sql("""
        SELECT name, reason
        FROM `tabBlocking Reason`
        WHERE
            ({key} LIKE %(txt)s OR reason LIKE %(txt)s)
        ORDER BY modified DESC
        LIMIT %(start)s, %(page_len)s
    """.format(key=searchfield), {
        "txt": f"%{txt}%",
        "start": start,
        "page_len": page_len
    })