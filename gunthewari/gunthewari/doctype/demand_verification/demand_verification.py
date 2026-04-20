# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from datetime import datetime

class DemandVerification(Document):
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
		self.create_plot_mutation()

	def create_plot_demand(self):
		"""Auto-create Plot Demand record with strict duplicate validation"""
		try:
			if self.workflow_state != "Approved":
				return

			existing = frappe.db.exists("Plot Demand", {
				"plot_id": self.plot_id,
				"amount_1_due_date": self.amount_1_due_date,
				"total_final_amount_1": self.total_final_amount_1,
				"cleared": 0
			})

			if existing:
				return

			plot_demand = frappe.new_doc("Plot Demand")
			plot_demand.demand_generation_id = self.demand_generation_id
			plot_demand.demand_verification_id = self.name

			fields_to_copy = [
				"plot_id",
				"plot_number",
				"market_value",
				"land_rate",
				"applicant_id",
				"company",
				"total_final_amount_1",
				"total_final_amount_2",
				"total_final_amount_3",
				"total_final_amount_4",
				"total_final_amount_5",
				"total_final_amount_6",
				"amount_1_due_date",
				"amount_2_due_date",
				"amount_3_due_date",
				"amount_4_due_date",
				"amount_5_due_date",
				"amount_6_due_date",
				"login_user_full_name",
				"regularization_charges",
				"building_charges",
				"mutation_charges",
				"merging_charges",
				"separation_charges"
			]

			for field in fields_to_copy:
				if hasattr(self, field) and hasattr(plot_demand, field):
					plot_demand.set(field, self.get(field))
					
			plot_demand.plot_id_barcode = self.plot_id
			
			if hasattr(self, "demand_particulars"):
				for row in self.get("demand_particulars") or []:
					if row.particular_name:
						plot_demand.append("demand_particulars", {
							"particular_name": row.particular_name,
							"particulars": row.particulars,
							"final_amount": row.final_amount,
							"final_amount_2": row.final_amount_2,
							"final_amount_3": row.final_amount_3,
							"final_amount_4": row.final_amount_4,
							"final_amount_5": row.final_amount_5,
							"final_amount_6": row.final_amount_6
						})

			plot_demand.insert(ignore_permissions=True)

		except Exception:
			gun_log_error("create_plot_demand", frappe.get_traceback(), self.name)

	def create_plot_mutation(self):
		try:
			if not self.mutation_charges:
				return
			
			if self.workflow_state != "Approved":
				return

			if not self.plot_id:
				return

			existing_name = frappe.db.get_value(
				"Plot Mutation",
				{"plot_id": self.plot_id, "company": self.company},
				"name"
			)

			if existing_name:
				mutation = frappe.get_doc("Plot Mutation", existing_name)
			else:
				mutation = frappe.new_doc("Plot Mutation")

			mutation.plot_id = self.plot_id
			mutation.company = self.company

			mutation.set("transfer_owner", [])

			for owner in self.owner_details or []:

				if not owner.enabled:
					continue

				f_name = (owner.f_name or "").strip()
				m_name = (owner.m_name or "").strip()
				s_name = (owner.sur_name or "").strip()

				owner_name = " ".join(
					filter(None, [f_name, m_name, s_name])
				).upper()

				mutation.append("transfer_owner", {
					"f_name": f_name,
					"m_name": m_name,
					"sur_name": s_name,
					"owner_name": owner_name,
					"address": owner.address,
					"enabled": 1
				})

			mutation.set("demand_particulars", [])

			for row in self.demand_particulars or []:

				mutation.append("demand_particulars", {
					"particular_name": row.particular_name,
					"final_amount": row.final_amount,
					"final_amount_2": row.final_amount_2,
					"final_amount_3": row.final_amount_3,
					"final_amount_4": row.final_amount_4,
					"final_amount_5": row.final_amount_5,
					"final_amount_6": row.final_amount_6,
				})

			mutation.save(ignore_permissions=True)

		except Exception:
			gun_log_error("create_plot_mutation", frappe.get_traceback(), self.name)

# @frappe.whitelist()
# def download_demand_print(document_name, language=None):
#     current_language = frappe.local.lang

#     try:
#         if language:
#             frappe.local.lang = language

#         today = datetime.today().strftime('%Y-%m-%d')

#         doc = frappe.get_doc("Demand Verification", document_name)

#         all_rows = []

#         def get_checked_rows(child_table):
#             rows = []

#             for row in child_table or []:

#                 if row.get("is_primary_charge") == 1:
#                     rows.append(row)
#                     continue

#                 amounts = [
#                     row.get("final_amount"),
#                     row.get("final_amount_2"),
#                     row.get("final_amount_3"),
#                     row.get("final_amount_4"),
#                     row.get("final_amount_5"),
#                     row.get("final_amount_6"),
#                 ]

#                 if any((amt or 0) > 0 for amt in amounts):
#                     rows.append(row)

#             return rows

#         all_rows = get_checked_rows(doc.get("demand_particulars") or [])

#         remarks_list = []

#         for row in doc.get("selected_conditions") or []:

#             if frappe.local.lang == "mr":
#                 text = row.get("conditions_in_mar") or ""
#             else:
#                 text = row.get("conditions_in_eng") or ""

#             if text.strip():
#                 remarks_list.append(text.strip())

#         html_content = frappe.render_template(
#             "gunthewari/templates/pdf_template/gun_final_demand.html",
#             {
#                 "data": doc,
#                 "today": today,
#                 "charge_rows": all_rows,
#                 "remarks_list": remarks_list,
#                 "lang": frappe.local.lang
#             }
#         )

#         pdf = frappe.utils.pdf.get_pdf(html_content)

#         frappe.local.response.filename = f"Plot_Demand_{document_name}.pdf"
#         frappe.local.response.filecontent = pdf
#         frappe.local.response.type = "download"

#     except Exception:
#         frappe.log_error(frappe.get_traceback(), "download_demand_print")
#         frappe.throw("PDF Generation Failed. Check error log.")

#     finally:
#         frappe.local.lang = current_language
