# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from gunthewari.gunthewari.utils.gun_controller import gun_log_error


class AdviceNoteVerification(Document):
	def on_update(self):
		self.update_remarks()
		self.handle_approval_actions()
		
	def update_remarks(self):
		try:
			if self.remarks_by_approvers:
				frappe.db.set_value(
					self.doctype,
					self.name,
					"remarks_by_approvers",
					None
				)
		except Exception:
			gun_log_error("update_remarks", frappe.get_traceback(), self.name)

	def handle_approval_actions(self):

		if self.workflow_state != "Approved":
			return

		if self.get_doc_before_save():
			old_state = self.get_doc_before_save().workflow_state
			if old_state == "Approved":
				return

		self.create_plot_demand()
		self.update_plot_area()

	def create_plot_demand(self):
		"""Auto-create Plot Demand record with strict duplicate validation"""
		try:
			if self.workflow_state != "Approved":
				return

			existing = frappe.db.exists("Plot Demand", {
				"plot_id": self.plot_id,
				"total_final_amount_1": self.total_final_amount,
				"cleared": 0,
				"is_advice_note": 1
			})

			if existing:
				return

			plot_demand = frappe.new_doc("Plot Demand")
			plot_demand.advice_note_id = self.advice_note_id
			plot_demand.advice_note_verification_id = self.name

			fields_to_copy = [
				"plot_id",
				"plot_number",
				"market_value",
				"land_rate",
				"applicant_id",
				"company",
			]

			for field in fields_to_copy:
				if hasattr(self, field) and hasattr(plot_demand, field):
					plot_demand.set(field, self.get(field))
					
			plot_demand.plot_id_barcode = self.plot_id
			plot_demand.total_final_amount_1 = self.total_final_amount
			plot_demand.is_advice_note = 1
			plot_demand.insert(ignore_permissions=True)

		except Exception:
			gun_log_error("create_plot_demand", frappe.get_traceback(), self.name)

	def update_plot_area(self):
		"""Update Plot Area from Advice Note Verification"""
		try:
			if not self.plot_id or not self.plot_area_sq_mtr:
				return

			frappe.db.set_value(
				"Plot",
				self.plot_id,
				"plot_area",
				self.plot_area_sq_mtr,
				update_modified=False
			)

		except Exception:
			gun_log_error("update_plot_area", frappe.get_traceback(), self.name)