import frappe
from frappe.model.document import Document
from gunthewari.gunthewari.utils.gun_formulas import calculate_area_based_amount
from frappe.utils import flt, cint
from datetime import datetime
from frappe.utils import nowtime, nowdate, getdate, add_months
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe.utils import cstr

class DemandGeneration(Document):
	def validate(self):
		self.time_of_posting = nowtime()
		self.set_demand_due_dates()
	
	def before_save(self):
		self.clear_append_new_owner()

	def after_insert(self):
		self.create_demand_verification()
	
	def set_demand_due_dates(self):
		"""Set installment due dates based on penalty_time_period"""
		try:
			today = getdate(nowdate())

			months = 1

			for table in [
				"regularization_particulars",
				"building_particulars",
				"mutation_particulars",
				"merging_particulars",
				"separation_particulars"
			]:
				for row in self.get(table) or []:
					if row.penalty_time_period:
						months = max(months, cint(row.penalty_time_period.split(" ")[0]))

			self.amount_1_due_date = add_months(today, months)
			self.amount_2_due_date = add_months(today, months * 2)
			self.amount_3_due_date = add_months(today, months * 3)
			self.amount_4_due_date = add_months(today, months * 4)
			self.amount_5_due_date = add_months(today, months * 5)
			self.amount_6_due_date = add_months(today, months * 6)

		except Exception:
			gun_log_error("set_demand_due_dates", frappe.get_traceback())  

	def create_demand_verification(self):
		"""Auto-create Demand Verification record"""
		try:
			if frappe.db.exists("Demand Verification", {"plot_id": self.plot_id, "workflow_state": "Submitted"}):
				return

			verification = frappe.new_doc("Demand Verification")

			verification.demand_generation_id = self.name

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
				"sale_deed_plot_area",
				"sale_deed_construction_area",
				"construction_area_sq_mtr",
				"login_user_full_name",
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
				"regularization_charges",
				"building_charges",
				"mutation_charges",
				"merging_charges",
				"separation_charges",
				"mode_of_transfer"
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

			charge_tables = [
				("regularization_charges", "regularization_particulars"),
				("building_charges", "building_particulars"),
				("mutation_charges", "mutation_particulars"),
				("merging_charges", "merging_particulars"),
				("separation_charges", "separation_particulars")
			]

			for checkbox_field, table_field in charge_tables:

				if getattr(self, checkbox_field, 0):

					for row in self.get(table_field) or []:

						amt1 = frappe.utils.flt(row.final_amount)
						amt6 = frappe.utils.flt(row.final_amount_6)

						if amt1 > 0 or amt6 > 0:

							verification.append("demand_particulars", {
								"particulars": row.particulars,
								"particular_name": row.particular_name,
								"final_amount": amt1,
								"final_amount_2": frappe.utils.flt(row.final_amount_2),
								"final_amount_3": frappe.utils.flt(row.final_amount_3),
								"final_amount_4": frappe.utils.flt(row.final_amount_4),
								"final_amount_5": frappe.utils.flt(row.final_amount_5),
								"final_amount_6": amt6,
							})

			verification.insert(ignore_permissions=True)

		except Exception:
			gun_log_error("create_demand_verification", frappe.get_traceback())

	def _calculate_amount(self, row):
		"""Return calculated amount for a row"""
		if flt(row.grand_amount) > 0:
			return flt(row.grand_amount)

		return calculate_area_based_amount(
			row,
			self.market_value,
			self.plot_area_sq_ft,
			self.plot_area_sq_mtr
		)

	def _load_particulars(self, table_field, charge_field):
		"""Generic loader for any charge type table"""
		try:
			if not cint(getattr(self, charge_field)):
				return

			rows = frappe.db.sql(f"""
				SELECT
					pct.particulars,
					pct.particular_name,
					pct.particular_formula,
					pct.measurement_unit,
					pct.is_primary_charge,
					pct.grand_amount,
					pct.amount_per_sq_mtr,
					pct.amount_per_sq_ft,
					pct.base_line_amount,
					pct.ready_reckoner_percent,
					pct.particulars_formula,
					pct.basic_rate,
					pct.enabled,
					pct.regularization_charges,
					pct.mutation_charges,
					pct.merging_charges,
					pct.separation_charges,
					pct.building_charges,
					pen.per_period_rate_addition,
					pen.penalty_percent_per_day,
					pen.penalty_time_period,
					pen.enabled as penalty_enabled

				FROM `tabParticulars CT` pct

				INNER JOIN `tabPlot Charges Setting` pcs
					ON pcs.name = pct.parent

				LEFT JOIN `tabPenalty CT` pen
					ON pen.parent = pcs.name
					AND pen.particulars = pct.particulars
					AND pen.basic_rate = pct.basic_rate
					AND pen.enabled = 1

				WHERE pct.basic_rate = %(basic_rate)s
				AND pcs.mouza = %(mouza)s
				AND pct.enabled = 1
				AND pct.{charge_field} = 1
			""", {
				"basic_rate": self.basic_rate,
				"mouza": self.mouza
			}, as_dict=True)


			if self.get(table_field):
				return

			for r in rows:
				child = self.append(table_field, {})
				child.particulars = r.particulars
				child.particular_name = r.particular_name
				child.particular_formula = r.particular_formula
				child.measurement_unit = r.measurement_unit
				child.is_primary_charge = r.is_primary_charge
				child.grand_amount = flt(r.grand_amount)
				child.amount_per_sq_mtr = flt(r.amount_per_sq_mtr)
				child.amount_per_sq_ft = flt(r.amount_per_sq_ft)
				child.base_line_amount = flt(r.base_line_amount)
				child.ready_reckoner_percent = flt(r.ready_reckoner_percent)
				child.basic_rate = r.basic_rate
				child.enabled = r.enabled
				child.regularization_charges = r.regularization_charges
				child.mutation_charges = r.mutation_charges
				child.merging_charges = r.merging_charges
				child.separation_charges = r.separation_charges
				child.building_charges = r.building_charges
				child.particulars_formula = r.particulars_formula
				if cint(r.penalty_enabled):
					child.per_period_rate_addition = flt(r.per_period_rate_addition)
					child.penalty_percent_per_day = flt(r.penalty_percent_per_day)
					child.penalty_time_period = r.penalty_time_period
				else:
					child.per_period_rate_addition = 0
					child.penalty_percent_per_day = 0
					child.penalty_time_period = None

				if cint(r.is_primary_charge):
					child.final_amount = self._calculate_amount(child)
				else:
					child.final_amount = 0

		except Exception:
			gun_log_error("_load_particulars", frappe.get_traceback())  

	def get_days_from_period(self, period):
		if not period:
			return 0
		months = cint(period.split(" ")[0])
		return months * 30

	def calculate_penalty_totals(self):
		try:
			parent_totals = [0, 0, 0, 0, 0]

			table_map = [
				("regularization_charges", "regularization_particulars"),
				("building_charges", "building_particulars"),
				("mutation_charges", "mutation_particulars"),
				("merging_charges", "merging_particulars"),
				("separation_charges", "separation_particulars")
			]

			for check_field, table_field in table_map:
				if not cint(getattr(self, check_field)):
					continue
				for row in self.get(table_field) or []:

					base_amount = round(row.final_amount or 0)

					if base_amount <= 0:
						row.final_amount_2 = 0
						row.final_amount_3 = 0
						row.final_amount_4 = 0
						row.final_amount_5 = 0
						row.final_amount_6 = 0
						continue

					per_period_add = flt(row.per_period_rate_addition or 0, 2)
					penalty_percent_day = flt(row.penalty_percent_per_day or 0, 2)
					penalty_period = row.penalty_time_period

					if not (per_period_add and penalty_percent_day and penalty_period):
						row.final_amount_2 = base_amount
						row.final_amount_3 = base_amount
						row.final_amount_4 = base_amount
						row.final_amount_5 = base_amount
						row.final_amount_6 = base_amount

						parent_totals[0] += base_amount
						parent_totals[1] += base_amount
						parent_totals[2] += base_amount
						parent_totals[3] += base_amount
						parent_totals[4] += base_amount
						continue

					if row.measurement_unit == "Square Meter":
						plot_area = flt(self.plot_area_sq_mtr, 2)
						base_rate = flt(row.amount_per_sq_mtr, 2)
					else:
						plot_area = flt(self.plot_area_sq_ft, 2)
						base_rate = flt(row.amount_per_sq_ft, 2)

					daily_factor = flt((penalty_percent_day / 100) / 365, 8)
					base_days = self.get_days_from_period(penalty_period)

					for i in range(5):
						level = i + 1

						escalated_rate = flt(base_rate + (level * per_period_add), 2)
						v1 = round(plot_area * escalated_rate)

						escalated_days = base_days * level
						v3 = flt(daily_factor * escalated_days, 8)
						v4 = round(v3 * v1)
						v5 = round(v1 + v4)

						if level == 1:
							row.final_amount_2 = v5
						elif level == 2:
							row.final_amount_3 = v5
						elif level == 3:
							row.final_amount_4 = v5
						elif level == 4:
							row.final_amount_5 = v5
						elif level == 5:
							row.final_amount_6 = v5

						parent_totals[i] += v5

			self.total_final_amount_2 = round(parent_totals[0])
			self.total_final_amount_3 = round(parent_totals[1])
			self.total_final_amount_4 = round(parent_totals[2])
			self.total_final_amount_5 = round(parent_totals[3])
			self.total_final_amount_6 = round(parent_totals[4])


		except Exception:
			gun_log_error("calculate_penalty_totals", frappe.get_traceback()) 
		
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

	def clear_append_new_owner(self):
		if self.mutation_charges == 1:
			if self.new_owner_details and len(self.new_owner_details) > 0:

				for row in self.owner_details or []:
					row.enabled = 0

				for new in self.new_owner_details:

					f_name = (new.f_name or "").strip()
					m_name = (new.m_name or "").strip()
					s_name = (new.sur_name or "").strip()

					owner_name = " ".join(
						filter(None, [f_name, m_name, s_name])
					).upper()

					self.append("owner_details", {
						"f_name": f_name,
						"m_name": m_name,
						"sur_name": s_name,
						"owner_name": owner_name,
						"address": new.address,
						"enabled": 1
					})

				self.set("new_owner_details", [])

		elif self.mutation_charges == 0:
			if self.new_owner_details and len(self.new_owner_details) > 0:
				self.set("new_owner_details", [])


	@frappe.whitelist()
	def calculate_total_demand(self):
		total = 0

		table_map = [
			("regularization_charges", "regularization_particulars"),
			("building_charges", "building_particulars"),
			("mutation_charges", "mutation_particulars"),
			("merging_charges", "merging_particulars"),
			("separation_charges", "separation_particulars")
		]

		for check_field, table_field in table_map:
			if cint(getattr(self, check_field)):
				for row in self.get(table_field) or []:
					total += flt(row.final_amount)

		self.total_final_amount_1 = total

		self.calculate_penalty_totals()

	@frappe.whitelist()
	def set_plot_details(self):
		try:
			if not self.plot_id:
				return

			plot_doc = frappe.get_doc("Plot", self.plot_id)

			self.update({
				"plot_number": plot_doc.plot_number,
				"layout": plot_doc.layout,
				"layout_name": plot_doc.layout_name,
				"applicant_id": plot_doc.applicant_id,
				"mobile_number": plot_doc.mobile_number,
				"sale_deed_date": plot_doc.sale_deed_date,
				"plot_area_sq_mtr": plot_doc.plot_area,
				"construction_area_sq_mtr": plot_doc.built_up_area,
				"sale_deed_plot_area": plot_doc.sale_deed_plot_area,
				"sale_deed_construction_area": plot_doc.sale_deed_construction_area,
				"plot_area_sq_ft": flt(plot_doc.plot_area) * 10.7639,
				"construction_area_sq_ft": flt(plot_doc.built_up_area) * 10.7639,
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

			# ---------------- PENDING DEMAND ----------------		
			pending = self.get_pending_plot_demand_amount(self.plot_id)

			if pending and isinstance(pending, list):
				total = sum([flt(p.get("amount", 0)) for p in pending if not p.get("error")])
				self.pending_installment_amount = total
			else:
				self.pending_installment_amount = 0

			# ==================================HOT FIX===================================

			# if pending and pending.get("amount"):
			# 	self.pending_installment_amount = pending.get("amount")
			# else:
			# 	self.pending_installment_amount = 0

			# ===================================END======================================

			self.load_enabled_conditions()

			return pending

		except Exception:
			gun_log_error("set_plot_details", frappe.get_traceback())

	@frappe.whitelist()
	def get_pending_plot_demand_amount(self, plot_id):

		today = getdate(nowdate())

		demands = frappe.get_all(
			"Plot Demand",
			filters={
				"plot_id": plot_id,
				"cleared": 0,
				"deleted": 0,
			},
			fields=[
				"name",
				"mutation_charges",
				"regularization_charges",
				"building_charges",
				"merging_charges",
				"separation_charges",
				"total_final_amount_1", "amount_1_due_date",
				"total_final_amount_2", "amount_2_due_date",
				"total_final_amount_3", "amount_3_due_date",
				"total_final_amount_4", "amount_4_due_date",
				"total_final_amount_5", "amount_5_due_date",
				"total_final_amount_6", "amount_6_due_date",
			],
			order_by="creation asc"
		)

		result = []

		for demand in demands:

			last_due_date = demand.get("amount_6_due_date")
			if last_due_date and today > getdate(last_due_date):
				return [{
					"error": "Due date exceeded, please clear the demand before generating another demand."
				}]

			for i in range(1, 7):
				due_date = demand.get(f"amount_{i}_due_date")
				amount = demand.get(f"total_final_amount_{i}")

				if due_date and amount and getdate(due_date) >= today:
					charges = []

					if demand.get("mutation_charges"):
						charges.append("Mutation")

					if demand.get("regularization_charges"):
						charges.append("Regularization")

					if demand.get("building_charges"):
						charges.append("Building")

					if demand.get("merging_charges"):
						charges.append("Merging")

					if demand.get("separation_charges"):
						charges.append("Separation")
					result.append({
						"demand": demand.get("name"),
						"installment_no": i,
						"amount": amount,
						"due_date": due_date,
						"charges": ", ".join(charges) if charges else "No Charges"
					})
					break

		return result

	# ============================================HOT FIX================================================

	# @frappe.whitelist()
	# def get_pending_plot_demand_amount(self, plot_id):
	# 	today = getdate(nowdate())

	# 	demand = frappe.get_all(
	# 		"Plot Demand",
	# 		filters={
	# 			"plot_id": plot_id,
	# 			"cleared": 0,
	# 			"deleted": 0,
	# 		},
	# 		fields=[
	# 			"name",
	# 			"total_final_amount_1", "amount_1_due_date",
	# 			"total_final_amount_2", "amount_2_due_date",
	# 			"total_final_amount_3", "amount_3_due_date",
	# 			"total_final_amount_4", "amount_4_due_date",
	# 			"total_final_amount_5", "amount_5_due_date",
	# 			"total_final_amount_6", "amount_6_due_date",
	# 		],
	# 		order_by="creation desc",
	# 		limit=1
	# 	)

	# 	if not demand:
	# 		return {}

	# 	demand = demand[0]

	# 	last_due_date = demand.get("amount_6_due_date")
	# 	if last_due_date and today > getdate(last_due_date):
	# 		return {
	# 			"error": "Due date exceeded, please clear the demand before generating another demand."
	# 		}

	# 	for i in range(1, 7):
	# 		due_date = demand.get(f"amount_{i}_due_date")
	# 		amount = demand.get(f"total_final_amount_{i}")

	# 		if due_date and amount and today <= getdate(due_date):
	# 			return {
	# 				"demand": demand.get("name"),
	# 				"installment_no": i,
	# 				"amount": amount,
	# 				"due_date": due_date
	# 			}

	# 	return {}

	# ==================================================END=================================================

	# LOAD TABLES (MAIN ENTRY)
	@frappe.whitelist()
	def set_demand_calculation_rows(self, table_field=None):

		if not table_field or not self.basic_rate or not self.mouza:
			return

		table_map = {
			"regularization_particulars": "regularization_charges",
			"building_particulars": "building_charges",
			"mutation_particulars": "mutation_charges",
			"merging_particulars": "merging_charges", 
			"separation_particulars": "separation_charges"
		}

		charge_field = table_map.get(table_field)
		if not charge_field:
			return

		self._load_particulars(table_field, charge_field)

	# ROW CALCULATIONS

	@frappe.whitelist()
	def calculate_single_particular(self, row_name, table_field):
		row = next((d for d in self.get(table_field) if d.name == row_name), None)
		if not row:
			return

		row.final_amount = self._calculate_amount(row)

		return {
			"final_amount": row.final_amount,
			"row_name": row.name,
			"table_field": table_field
		}

	@frappe.whitelist()
	def calculate_final_amount_zero(self, row_name, table_field):
		row = next((d for d in self.get(table_field) if d.name == row_name), None)
		if not row:
			return

		row.final_amount = 0

		return {
			"final_amount": 0,
			"row_name": row.name,
			"table_field": table_field
		}

@frappe.whitelist()
def download_demand_print(document_name, language=None):
	from datetime import datetime

	try:
		current_language = frappe.local.lang
		if language:
			frappe.local.lang = language

		today = datetime.today().strftime('%Y-%m-%d')
		doc = frappe.get_doc("Demand Generation", document_name)

		all_rows = []

		def get_checked_rows(child_table):
			rows = []
			for row in child_table:
				if row.get("is_primary_charge") == 1:
					rows.append(row)
					continue

				amounts = [
					row.get("final_amount"),
					row.get("final_amount_2"),
					row.get("final_amount_3"),
					row.get("final_amount_4"),
					row.get("final_amount_5"),
					row.get("final_amount_6"),
				]

				if any((amt or 0) > 0 for amt in amounts):
					rows.append(row)

			return rows

		if doc.regularization_charges:
			all_rows += get_checked_rows(doc.regularization_particulars)

		if doc.building_charges:
			all_rows += get_checked_rows(doc.building_particulars)

		if doc.mutation_charges:
			all_rows += get_checked_rows(doc.mutation_particulars)

		if doc.merging_charges:
			all_rows += get_checked_rows(doc.merging_particulars)

		if doc.separation_charges:
			all_rows += get_checked_rows(doc.separation_particulars)

		remarks_list = []
		for row in doc.selected_conditions or []:
			if frappe.local.lang == "mr":
				text = row.get("conditions_in_mar") or ""
			else:
				text = row.get("conditions_in_eng") or ""

			if text.strip():
				remarks_list.append(text.strip())
				
		extra_conditions = []
		for row in doc.blank_conditions or []:	
			if frappe.local.lang == "mr":
				bl_text = row.get("conditions") or ""
			else:
				bl_text = row.get("conditions") or ""

			if bl_text.strip():
				extra_conditions.append(bl_text.strip())

		html_content = frappe.render_template(
			"gunthewari/templates/pdf_template/gun_demand_print.html",
			{
				"data": doc,
				"today": today,
				"charge_rows": all_rows,
				"remarks_list": remarks_list,
				'extra_conditions':extra_conditions,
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
