# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe.utils import today

class LayoutApplication(Document):
	def validate(self):
		self.total_number_of_plots = len(self.get("plot_details") or [])
		
	def on_update(self):
		try:
			if self.remarks_by_approvers:
				frappe.db.set_value(
					self.doctype,
					self.name,
					"remarks_by_approvers",
					None
				)
		except Exception:
			gun_log_error("on_update", frappe.get_traceback(), self.name)

		""" When workflow reaches final chairman approval state, update Layout master fields. """
		
		if self.workflow_state != "Approved By Honorable Chairman":
			return

		if not self.layout:
			return

		self.update_layout_master()
	
	def update_layout_master(self):
		try:
			layout_doc = frappe.get_doc("Layout", self.layout)

			division_name = frappe.db.get_value("Division", self.division, "division_name")
			mouza_name = frappe.db.get_value("Mouza", self.mouza, "mouza_in_english")

			division_letter = division_name[0].upper()
			mouza_letter = mouza_name[0].upper()

			layout_number = f"{division_letter}/{mouza_letter}/{self.layout}"

			layout_doc.division = self.division
			layout_doc.mouza = self.mouza
			layout_doc.is_regularized = 1
			layout_doc.layout_number = layout_number
			layout_doc.layout_area = self.layout_area
			layout_doc.layout_depth = self.layout_depth
			layout_doc.total_no_of_plots = self.total_number_of_plots
			layout_doc.layout_pdf = self.layout_demarkation
			layout_doc.regularization_date = today()

			layout_doc.set("khasra", [])
			
			for row in self.get("khasra") or []:
				layout_doc.append("khasra", {
					"khasra_number": row.khasra_number
				})

			layout_doc.save(ignore_permissions=True)

		except Exception:
			gun_log_error("update_layout_master", frappe.get_traceback())
			
@frappe.whitelist()
def get_gun_applications_with_plots(layout=None):
	if not layout:
		return []

	apps = frappe.get_all(
		"GUN Application",
		filters={"docstatus": 0, "layout": layout},
		fields=[
			"name",
			"layout",
			"layout_name_e",
			"layout_mouza",
			"mouza_id",
			"layout_khasra",
			"layout_mouza_khasra"
		],
		order_by="creation desc"
	)

	if not apps:
		return []

	app_names = [a["name"] for a in apps]

	plots = frappe.get_all(
		"GUN Property",
		filters={
			"parenttype": "GUN Application",
			"parent": ["in", app_names],
			"is_reserved": 0
		},
		fields=[
			"parent",
			"plot_id",
			"plot_number",
			"plot_area",
			"built_up_area",
			"is_reserved"
		],
		order_by="idx asc"
	)

	plot_map = {}
	for p in plots:
		plot_map.setdefault(p["parent"], []).append(p)

	result = []
	for app in apps:
		app_plots = plot_map.get(app["name"], [])
		if app_plots:
			app["plots"] = app_plots
			result.append(app)

	return result



