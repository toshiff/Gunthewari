# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import now_datetime
from frappe.utils.pdf import get_pdf
from frappe.utils import nowdate
from frappe import render_template
from frappe import _
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

class RegularizationLetter(Document):
	pass

@frappe.whitelist()
def generate_rl(docname):
	try:	
		plot = frappe.get_doc("Plot", docname)
		
		roles = frappe.get_roles()

		if frappe.session.user != "Administrator" and "System Manager" not in roles:

			allowed_divisions_raw = frappe.permissions.get_user_permissions(
				frappe.session.user
			).get("Division", [])

			allowed_divisions = [d["doc"] for d in allowed_divisions_raw]

			layout_division = frappe.db.get_value(
				"Layout",
				plot.layout,
				"division"
			)

			if str(layout_division) not in allowed_divisions:
				frappe.throw(_("You are trying to generate the RL for another division for which you do not have permission."))

		if plot.is_reserved:
			frappe.throw(
				_("RL cannot be generated because this plot is reserved.")
			)
		demand_exists = frappe.db.exists(
			"Plot Demand",
			{
				"plot_id": plot.name,
				"deleted": 0
			}
		)
		if not demand_exists:
			frappe.throw(_("RL cannot be generated because demand has not been generated for this plot."))

		invalid_demand = frappe.db.sql("""
			SELECT name
			FROM `tabPlot Demand`
			WHERE plot_id = %s
			AND deleted = 0
			AND (cleared = 0 OR payment_status = 'Unpaid')
		""", plot.name)

		if invalid_demand:
			frappe.throw(_("RL can only be generated after all pending demands are cleared."))

		pending_dv = frappe.db.exists(
			"Demand Verification",
			{
				"plot_id": plot.name,
				"workflow_state": ["!=", "Approved"]
			}
		)
		if pending_dv:
			frappe.throw(_("RL cannot be generated because some Demands are not approved yet."))

		mutation_required = frappe.db.exists(
			"Demand Verification",
			{
				"plot_id": plot.name,
				"workflow_state": "Approved",
				"mutation_charges": 1
			}
		)
		if mutation_required:
			mutation_doc = frappe.db.get_value(
				"Plot Mutation",
				{
					"plot_id": plot.name,
					"workflow_state": "Approved"
				},
				["name", "plot_id"],
				as_dict=True
			)
			if not mutation_doc:
				frappe.throw(_("RL cannot be generated. Approved Plot Mutation is required."))

			if not mutation_doc.plot_id:
				frappe.throw(_("RL cannot be generated. Mutation charges are not set."))

		uncleared_memo = frappe.db.exists(
			"Plot Memo CT",
			{
				"parent": plot.name,
				"parenttype": "Plot",
				"compliance": "No"
			}
		)

		if uncleared_memo:
			frappe.throw(
				_("RL cannot be generated. Uncleared memo pending for this plot.")
			)

		layout = frappe.get_doc("Layout", plot.layout) if plot.layout else None
		
		rl_layout = frappe.db.get_value(
			"Plot",
			{"name": plot.name},
			["diagram_file"],
			order_by="creation desc"
		)

		paid_amount = frappe.db.sql("""
		    SELECT SUM(paid_amount)
		    FROM `tabPlot Demand`
		    WHERE plot_id = %s
		    AND cleared = 1
		    AND payment_status = 'Paid'
		""", plot.name)[0][0] or 0

		html = render_template(
			"gunthewari/templates/pdf_template/regularization_letter.html",
			{
				"plot": plot,
				"layout": layout,
				"today": nowdate(),
				"layout_image": rl_layout,
				"paid_amount": paid_amount

			}
		)

		pdf = get_pdf(html, {"page-size": "Legal"})

		file_doc = frappe.get_doc({
			"doctype": "File",
			"file_name": f"Regularization_Letter_{plot.name}.pdf",
			"attached_to_doctype": "Regularization Letter",
			"attached_to_name": docname,
			"content": pdf,
			"is_private": 1
		})
		file_doc.insert(ignore_permissions=True)

		plot.regularization_letter = file_doc.file_url
		plot.is_regularized = 1
		plot.save(ignore_permissions=True)

		return {
			"file_url": file_doc.file_url
		}

	except Exception:
		gun_log_error("generate_rl", frappe.get_traceback())