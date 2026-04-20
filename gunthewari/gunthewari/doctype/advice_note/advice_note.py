# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from gunthewari.gunthewari.utils.gun_formulas import calculate_area_based_amount, calculate_advice_note_amount
from frappe.utils import flt, cint
from datetime import datetime
from frappe.utils import nowtime, nowdate, getdate, add_months
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe.utils import cstr

class AdviceNote(Document):

	def after_insert(self):
		self.create_advice_note_verification()

	def load_enabled_conditions(self):
		"""Load enabled Demand Conditions into child table (server-side)"""

		if self.conditions:
			return

		conditions = frappe.get_all(
			"Demand Conditions",
			filters={"enabled": 1},
			fields=["name", "conditions_in_mar", "conditions_in_eng"],
			order_by="name asc"
		)

		for cond in conditions:
			row = self.append("conditions", {})
			row.condition = cond.name
			row.conditions_in_mar = cond.conditions_in_mar
			row.conditions_in_eng = cond.conditions_in_eng
	
	def create_advice_note_verification(self):
		"""Auto-create Advice Note record"""
		try:
			if frappe.db.exists("Advice Note Verification", {"plot_id": self.plot_id, "workflow_state": "Submitted"}):
				return

			verification = frappe.new_doc("Advice Note Verification")

			verification.advice_note_id = self.name

			fields_to_copy = [
				"plot_id",
				"plot_number",
				"layout_name",
				"layout_number",
				"mouza_name",
				"mobile_number",
				"market_value",
				"land_rate",
				"cts_sheet_no",
				"cts_no",
				"company",
				"applicant_id",
				"plot_area_sq_mtr",
				"previous_plot_area",
				"remaining_plot_area",
				"sale_deed_plot_area",
				"sale_deed_construction_area",
				"construction_area_sq_mtr",
				"login_user_full_name",
				"total_final_amount",
				"basic_rate"
			]

			for field in fields_to_copy:
				if hasattr(self, field) and hasattr(verification, field):
					verification.set(field, self.get(field))

			name_parts = [
				self.get("first_name"),
				self.get("middle_name"),
				self.get("last_name")
			]
			verification.plot_id_barcode = self.plot_id

			if hasattr(self, "khasra") and hasattr(verification, "khasra"):
				for row in self.get("khasra") or []:
					verification.append("khasra", row.as_dict())

			verification.set("selected_conditions", [])


			if hasattr(self, "selected_conditions"):
				for row in self.get("selected_conditions") or []:
					if row.conditions_in_mar:
						verification.append("selected_conditions", {
							"conditions_in_mar": row.conditions_in_mar
						})

			if hasattr(self, "blank_conditions"):
				for row in self.get("blank_conditions") or []:
					if row.conditions:
						verification.append("selected_conditions", {
							"conditions_in_mar": row.conditions
						})

			if hasattr(self, "owner_details") and hasattr(verification, "owner_details"):

				verification.set("owner_details", [])

				for owner in self.owner_details or []:

					f_name = (owner.f_name or "").strip()
					m_name = (owner.m_name or "").strip()
					s_name = (owner.sur_name or "").strip()

					owner_name = " ".join(
						filter(None, [f_name, m_name, s_name])
					).upper()

					verification.append("owner_details", {
						"f_name": f_name,
						"m_name": m_name,
						"sur_name": s_name,
						"owner_name": owner_name,
						"address": owner.address,
						"enabled": owner.enabled
					})

			verification.set("demand_particulars", [])

			# --------------------------------------------------
			# COPY DEMAND PARTICULARS (Child Table)
			# --------------------------------------------------

			if hasattr(self, "demand_particulars") and hasattr(verification, "demand_particulars"):

				verification.set("demand_particulars", [])

				for row in self.demand_particulars or []:
					verification.append("demand_particulars", row.as_dict())


			# --------------------------------------------------
			# COPY PARTICULARS (Child Table)
			# --------------------------------------------------

			if hasattr(self, "particulars") and hasattr(verification, "particulars"):

				verification.set("particulars", [])

				for row in self.particulars or []:
					verification.append("particulars", row.as_dict())

			verification.insert(ignore_permissions=True)

		except Exception:
			gun_log_error("create_advice_note_verification", frappe.get_traceback())

	# -------------------------------------------------
	# PLOT DETAILS
	# -------------------------------------------------

	@frappe.whitelist()
	def set_plot_details(self):
		try:
			if not self.plot_id:
				return

			plot_doc = frappe.get_doc("Plot", self.plot_id)

			# ---------------- BASIC FIELDS ----------------
			self.update({
				"plot_number": plot_doc.plot_number,
				"layout": plot_doc.layout,
				"layout_name": plot_doc.layout_name,
				"applicant_id": plot_doc.applicant_id,
				"mobile_number": plot_doc.mobile_number,
				"sale_deed_date": plot_doc.sale_deed_date,
				"previous_plot_area": plot_doc.plot_area,
				"construction_area_sq_mtr": plot_doc.built_up_area,
				"sale_deed_plot_area": plot_doc.sale_deed_plot_area,
				"sale_deed_construction_area": plot_doc.sale_deed_construction_area,
				"plot_area_sq_ft": flt(self.plot_area_sq_mtr) * 10.7639,
				"previous_plot_area_in_sq_ft": flt(plot_doc.plot_area) * 10.7639,
				"remaining_plot_area_in_sq_ft": flt(self.remaining_plot_area) * 10.7639,
				"construction_area_sq_ft": flt(plot_doc.built_up_area) * 10.7639
			})

			self.set("owner_details", [])

			for owner in plot_doc.owner_details or []:
				if not owner.enabled:
					continue

				row = self.append("owner_details", {})

				row.f_name = owner.f_name
				row.m_name = owner.m_name
				row.sur_name = owner.sur_name
				row.owner_name = owner.owner_name
				row.address = owner.address
				row.enabled = owner.enabled


			# ---------------- LAYOUT INFO ----------------
			if plot_doc.layout:
				self.mouza = frappe.db.get_value("Layout", plot_doc.layout, "mouza")
				self.mouza_name = frappe.db.get_value("Layout", plot_doc.layout, "mouza_name")
				self.layout_number = frappe.db.get_value("Layout", plot_doc.layout, "layout_number")

			# ---------------- KHASRA ----------------
			self.set("khasra", [])

			if plot_doc.layout:
				layout_doc = frappe.get_doc("Layout", plot_doc.layout)
				for k in layout_doc.khasra or []:
					row = self.append("khasra", {})
					row.khasra_number = k.khasra_number

			verification_name = frappe.db.get_value(
				"Demand Verification",
				{
					"plot_id": self.plot_id,
					"workflow_state": "Approved",
					"is_cancelled": 0
				},
				"name",
				order_by="modified desc"   # latest approved
			)

			if verification_name:
				verification_doc = frappe.get_doc("Demand Verification", verification_name)

				# Clear existing rows in Advice Note
				self.set("demand_particulars", [])

				for row in verification_doc.demand_particulars or []:
					self.append("demand_particulars", {
						"particular_name": row.particular_name,
						"final_amount": row.final_amount,
						"final_amount_2": row.final_amount_2,
						"final_amount_3": row.final_amount_3,
						"final_amount_4": row.final_amount_4,
						"final_amount_5": row.final_amount_5,
						"final_amount_6": row.final_amount_6,
					})

			# ---------------- paid DEMAND ----------------
			paid = self.get_paid_plot_demand_amount(self.plot_id)
			self.previous_paid_amount = paid.get("paid_amount", 0) if paid else 0
						

			self.load_enabled_conditions()
			
			return paid

		except Exception:
			gun_log_error("set_plot_details", frappe.get_traceback())

	@frappe.whitelist()
	def get_paid_plot_demand_amount(self, plot_id):
		today = getdate(nowdate())

		demand = frappe.get_all(
			"Plot Demand",
			filters={
				"plot_id": plot_id,
				"cleared": 1,
				"payment_status": "Paid",
			},
			fields=[
				"name", "paid_amount"
			],
			order_by="creation desc",
			limit=1
		)

		if not demand:
			return {}

		return demand[0]
	
	@frappe.whitelist()
	def load_advice_note_particulars(self):

		if not self.basic_rate or not self.mouza:
			return

		rows = frappe.db.sql("""
			SELECT
				pct.particulars,
				pct.particular_name,
				pct.measurement_unit,
				pct.grand_amount,
				pct.amount_per_sq_mtr,
				pct.amount_per_sq_ft,
				pct.base_line_amount,
				pct.ready_reckoner_percent,
				pct.basic_rate,
				pct.enabled,
				pct.particulars_formula,
				pct.is_primary_charge

			FROM `tabParticulars CT` pct
			INNER JOIN `tabPlot Charges Setting` pcs
				ON pcs.name = pct.parent

			WHERE pct.basic_rate = %(basic_rate)s
			AND pcs.mouza = %(mouza)s
			AND pct.enabled = 1
			AND pct.is_advice_note = 1
		""", {
			"basic_rate": self.basic_rate,
			"mouza": self.mouza
		}, as_dict=True)

		self.set("particulars", [])

		for r in rows:

			child = self.append("particulars", {})

			child.particulars = r.particulars
			child.particular_name = r.particular_name
			child.measurement_unit = r.measurement_unit
			child.amount_per_sq_mtr = flt(r.amount_per_sq_mtr)
			child.amount_per_sq_ft = flt(r.amount_per_sq_ft)
			child.base_line_amount = flt(r.base_line_amount)
			child.ready_reckoner_percent = flt(r.ready_reckoner_percent)
			child.grand_amount = flt(r.grand_amount)

			child.final_amount = calculate_advice_note_amount(
				child,
				self.market_value,
				self.previous_plot_area,
				self.plot_area_sq_ft,
				self.plot_area_sq_mtr,
				self.remaining_plot_area_in_sq_ft
			)
		
@frappe.whitelist()
def download_demand_print(document_name, language=None):

	try:
		current_language = frappe.local.lang
		if language:
			frappe.local.lang = language

		today = datetime.today().strftime('%d-%m-%Y')

		doc = frappe.get_doc("Advice Note", document_name)

		plot_id = doc.plot_id or ""
		plot_area = doc.plot_area_sq_mtr or doc.plot_area_sq_ft or 0
		total_amount = doc.total_final_amount or 0

		remarks_list = []

		for row in doc.selected_conditions or []:
			if frappe.local.lang == "mr":
				text = row.conditions_in_mar or ""
			else:
				text = row.conditions_in_eng or ""

			if text.strip():
				remarks_list.append(text.strip())

		extra_conditions = []

		for row in doc.blank_conditions or []:
			text = row.conditions or ""
			if text.strip():
				extra_conditions.append(text.strip())

		html_content = frappe.render_template(
			"gunthewari/templates/pdf_template/gun_advice_note.html",
			{
				"doc": doc,
				"plot_id": plot_id,
				"plot_area": plot_area,
				"total_amount": total_amount,
				"today": today,
				"remarks_list": remarks_list,
				"extra_conditions": extra_conditions,
				"lang": frappe.local.lang
			}
		)

		pdf = frappe.utils.pdf.get_pdf(html_content, {"page-size": "Legal"})

		frappe.local.response.filename = f"Plot_Demand_{document_name}.pdf"
		frappe.local.response.filecontent = pdf
		frappe.local.response.type = "download"

	except Exception:
		gun_log_error("download_demand_print", frappe.get_traceback())
		frappe.throw("PDF Generation Failed. Check error log.")

	finally:
		frappe.local.lang = current_language