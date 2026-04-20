# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe import _

class DemandExtension(Document):
	def validate(self):
		self.validate_due_date()
		self.validate_plot_division()

	def on_submit(self):
		try:
			if self.demand_note and self.new_due_date:

				plot_demand = frappe.get_doc("Plot Demand", self.demand_note)

				plot_demand.amount_6_due_date = self.new_due_date

				plot_demand.save(ignore_permissions=True)

		except Exception:
			gun_log_error("Plot Demand Due Date Update Failed", frappe.get_traceback(), self.name)

	def validate_due_date(self):
		if self.new_due_date:
			if self.new_due_date < frappe.utils.today():
				frappe.throw(_("Due Date cannot be in the past date."))

	def validate_plot_division(self):
		
		if self.plot_id and self.division:

			plot_layout = frappe.db.get_value(
				"Plot",
				self.plot_id,
				"layout"
			)

			if not plot_layout:
				frappe.throw(f"Plot {self.plot_id} does not have a Layout assigned.")

			layout_division = frappe.db.get_value(
				"Layout",
				plot_layout,
				"division"
			)

			if layout_division != self.division:
				frappe.throw(
					f"Plot <b>{self.plot_id}</b> belongs to other division."
				)
