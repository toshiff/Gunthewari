# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

class DemandClearance(Document):
	def on_update(self):
		self.clear_plot_demand()

	def clear_plot_demand(self):
		try:
			if not self.plot_demand_id:
				frappe.throw("Demand Note is required")

			doc = frappe.get_doc("Plot Demand", self.plot_demand_id)

			if doc.cleared:
				return {"message": "Already Cancelled"}

			doc.cleared = 1
			doc.is_cleared_manually = 1
			doc.deleted = 1
			doc.payment_status = "Unpaid"
			doc.clearing_date = frappe.utils.nowdate()
			doc.remarks = self.remarks
			doc.manually_cleared__by_user = self.cleared_by
			doc.clear_request_approved_by = frappe.session.user
			doc.save(ignore_permissions=True)

			if doc.plot_id and doc.demand_verification_id:

				verification_name = frappe.db.exists(
					"Demand Verification",
					{
						"plot_id": doc.plot_id,
						"name": doc.demand_verification_id
					}
				)

				if verification_name:
					verification_doc = frappe.get_doc(
						"Demand Verification",
						verification_name
					)

					verification_doc.is_cancelled = 1
					verification_doc.save(ignore_permissions=True)

			return {"message": "Demand Cancelled Successfully"}

		except Exception:
				gun_log_error("clear_plot_demand", frappe.get_traceback())
