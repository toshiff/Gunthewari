# Copyright (c) 2025, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe import _

class Plot(Document):
	def on_update(self):
		self.update_gun_property_plot_id()
		self.sync_plot_reservation()
		self.sync_plot_reserved_to_layout_app_tab()

	def update_gun_property_plot_id(self):
		if not self.applicant_id or not self.plot_number:
			return

		try:
			existing_plot_id = frappe.db.get_value(
				"GUN Property",
				{
					"parenttype": "GUN Application",
					"parent": self.applicant_id,
					"plot_number": self.plot_number
				},
				"plot_id"
			)

			if existing_plot_id:
				return

			frappe.db.set_value(
				"GUN Property",
				{
					"parenttype": "GUN Application",
					"parent": self.applicant_id,
					"plot_number": self.plot_number
				},
				"plot_id",
				self.name,
				update_modified=True
			)

		except Exception:
			gun_log_error("update_gun_property_plot_id", frappe.get_traceback(), self.name)
	
	def sync_plot_reservation(self):
		if not self.applicant_id:
			return

		try:
			gun_property_row = frappe.db.get_value(
				"GUN Property",
				{
					"parenttype": "GUN Application",
					"parent": self.applicant_id,
					"plot_id": self.name
				},
				["name", "is_reserved"],
				as_dict=True
			)

			if not gun_property_row:
				return

			if int(gun_property_row.get("is_reserved") or 0) == int(self.is_reserved or 0):
				return

			frappe.db.set_value(
				"GUN Property",
				gun_property_row.name,
				"is_reserved",
				int(self.is_reserved or 0),
				update_modified=True
			)

		except Exception:
			gun_log_error("sync_plot_reservation", frappe.get_traceback(), self.name)

	def sync_plot_reserved_to_layout_app_tab(self):
		"""Sync Plot.is_reserved to Layout Application -> GUN CT Plot Layout child row"""
		if not self.applicant_id:
			return

		try:
			layout_child = frappe.db.get_value(
				"GUN CT Plot Layout",
				{
					"application_id": self.applicant_id,
					"plot_id": self.name,
					"parenttype": "Layout Application",
				},
				["name", "is_reserved"],
				as_dict=True
			)

			if not layout_child:
				return

			if int(layout_child.get("is_reserved") or 0) == int(self.is_reserved or 0):
				return

			frappe.db.set_value(
				"GUN CT Plot Layout",
				layout_child.name,
				"is_reserved",
				int(self.is_reserved or 0),
				update_modified=True
			)

		except Exception:
			gun_log_error("sync_plot_reserved_to_layout_app_tab", frappe.get_traceback(), self.name)
