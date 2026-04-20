# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe import _
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

class LayoutAttribute(Document):
	@frappe.whitelist()
	def fetch_layout_details(self):
		if not self.layout:
			return

		layout = frappe.get_doc("Layout", self.layout)

		fields_to_copy = [
			"layout_number",
			"layout_name_in_eng",
			"layout_name_in_mar",
			"layout_area",
			"layout_depth",
			"total_no_of_plots",
			"layout_pdf",
			"is_regularized",
			"remarks",
			"division",
			"division_name",
			"mouza",
			"mouza_name",
			"enabled",
		]

		for field in fields_to_copy:
			self.set(field, layout.get(field))

		self.set("khasra", [])
		for row in layout.khasra or []:
			self.append("khasra", {
				"khasra_number": row.khasra_number
			})

		# fetch Layout Owner Table 
		self.set("layout_owners", [])
		for owner in layout.layout_owner or []:
			self.append("layout_owner", {
				"first_name": owner.first_name,
				"middle_name": owner.middle_name,
				"last_name": owner.last_name,
				"owner_address": owner.owner_address
			})

	@frappe.whitelist()
	def update_layout(self):
		try:
			if not self.layout:
				frappe.throw(_("Please select a Layout"))

			layout = frappe.get_doc("Layout", self.layout)

			fields_to_update = [
				"layout_number",
				"layout_name_in_eng",
				"layout_name_in_mar",
				"layout_area",
				"layout_depth",
				"total_no_of_plots",
				"remarks",
				"enabled"
			]

			for field in fields_to_update:
				layout.set(field, self.get(field))

			# Update Layout Owner Table
			layout.set("layout_owner", [])  # clear existing rows
			
			for row in self.layout_owner or []:
				layout.append("layout_owner", {
        	        "first_name": row.first_name,
        	        "middle_name": row.middle_name,
        	        "last_name": row.last_name,
        	        "owner_address": row.owner_address
        	    })

			layout.save(ignore_permissions=True)
			frappe.msgprint(_("Layout updated successfully"))
		except Exception:
			gun_log_error("update_layout", frappe.get_traceback(), self.layout)  