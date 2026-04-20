# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe import _
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

class Memo(Document):
	pass

@frappe.whitelist()
def add_memo_to_plot(applicant_id, plot_id, memo_date, event = None, document_attachment=None, memo_proof = None, remarks=None, memo_name=None):
	"""
	Append memo info into Plot -> Plot Memo CT child table
	"""
	try:
		if not frappe.db.exists("Plot", plot_id):
			frappe.throw(_("Plot {0} not found").format(plot_id))

		plot_doc = frappe.get_doc("Plot", plot_id)

		if not remarks:
			frappe.throw(_("Remark is Mandatory."))

		roles = frappe.get_roles()

		if frappe.session.user != "Administrator" and "System Manager" not in roles:

			layout_division = frappe.db.get_value(
				"Layout",
				plot_doc.layout,
				"division"
			)

			allowed_divisions_raw = frappe.permissions.get_user_permissions(
				frappe.session.user
			).get("Division", [])

			allowed_divisions = [d["doc"] for d in allowed_divisions_raw]

			if not allowed_divisions:
				frappe.throw(_("You do not have division permission."))

			if str(layout_division) not in allowed_divisions:
				frappe.throw(_("You are not allowed to add memo for this plot as it is not belongs to your division."))

		if plot_doc.applicant_id != applicant_id:
			frappe.throw(_("Selected Applicant ID does not match Plot Applicant ID."))
		

		plot_doc.append("plot_memo", {
			"memo_date": memo_date,
			"document_attachment": document_attachment,
			"remarks": remarks,
			"memo_proof": memo_proof,
			"event": event,
			"memo_given_by": frappe.session.user
		})
		plot_doc.save(ignore_permissions=True)

		return {"status": "success"}

	except Exception:
			gun_log_error("add_memo_to_plot", frappe.get_traceback()) 