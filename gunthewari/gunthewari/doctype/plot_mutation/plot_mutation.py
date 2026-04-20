# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class PlotMutation(Document):
	def on_update(self):

		old_doc = self.get_doc_before_save()

		if not old_doc:
			return

		if old_doc.workflow_state == "Approved":
			return

		if self.workflow_state != "Approved":
			return

		if not self.plot_id:
			return

		plot_doc = frappe.get_doc("Plot", self.plot_id)

		for row in plot_doc.owner_details or []:
			row.enabled = 0

		for owner in self.transfer_owner or []:

			f_name = (owner.f_name or "").strip()
			m_name = (owner.m_name or "").strip()
			s_name = (owner.sur_name or "").strip()

			owner_name = " ".join(
				filter(None, [f_name, m_name, s_name])
			).upper()

			plot_doc.append("owner_details", {
				"f_name": f_name,
				"m_name": m_name,
				"sur_name": s_name,
				"owner_name": owner_name,
				"address": owner.address,
				"enabled": 1
			})
			
		plot_doc.mutation = 1
		plot_doc.save(ignore_permissions=True)
