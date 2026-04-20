# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document

class GUNApplication(Document):
	def validate(self):
		self.update_mouza()
	
	# def on_update(self):
	# 	self.create_plots_from_property_details()

	def update_mouza(self):
		if self.layout_mouza:
			mouza_number = frappe.db.get_value(
				"Mouza",
				{"mouza_in_english": self.layout_mouza},
				"mouza_number"
			)
			if not mouza_number:
				mouza_number = frappe.db.get_value(
					"Mouza",
					{"mouza_in_marathi": self.layout_mouza},
					"mouza_number"
				)

			self.mouza_id = mouza_number

	# def create_plots_from_property_details(self):
	# 	if not self.property_details or len(self.property_details) == 0:
	# 		return

	# 	for row in self.property_details:
	# 		if not row.plot_number:
	# 			continue

	# 		# Avoid duplicate creation (example: check plot_number already exists)
	# 		existing = frappe.db.exists("Plot", {"plot_number": row.plot_number})
	# 		if existing:
	# 			continue

	# 		plot = frappe.new_doc("Plot")
	# 		plot.plot_number = row.plot_number
	# 		plot.plot_area = row.plot_area
	# 		plot.construction_area = row.built_up_area
	# 		plot.enabled = 1

	# 		# Optional: link back to gun property doc
	# 		# plot.gun_property = self.name

	# 		plot.insert(ignore_permissions=True)
