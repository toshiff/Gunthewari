# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class PlotArea(Document):
	def validate(self):
		self.validate_paid_demand()
		self.validate_remaining_area()
		
	def validate_paid_demand(self):

		if not self.plot_id:
			return

		if not frappe.db.exists(
			"Plot Demand",
			{
				"plot_id": self.plot_id,
				"payment_status": "Paid",
				"cleared": 1
			}
		):
			frappe.throw(
				f"No paid demand found for Plot ID: {self.plot_id}. "
				"Advice note cannot be created."
			)
	
	def validate_remaining_area(self):
		plot_area = self.plot_area or 0
		calculated_plot_area = self.calculated_plot_area or 0

		self.rest_plot_area = calculated_plot_area - plot_area