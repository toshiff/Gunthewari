# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt
from frappe.utils import nowdate
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

class PlotDemand(Document):
	def validate(self):
		self.validate_paid_amount()
		self.set_penalty()
		self.create_journal_entry()
		self.create_initial_deposit_jv()

	# def after_insert(self):
	# 	self.create_customer()

	def validate_paid_amount(self):

		if self.cleared == 1 and self.payment_status == "Paid":

			if not self.paid_amount:
				frappe.throw(_("Paid Amount is mandatory when payment status is Paid and demand is cleared."))

			valid_amounts = [
				self.total_final_amount_1,
				self.total_final_amount_2,
				self.total_final_amount_3,
				self.total_final_amount_4,
				self.total_final_amount_5,
				self.total_final_amount_6
			]

			valid_amounts = [amt for amt in valid_amounts if amt]

			if self.paid_amount not in valid_amounts:
				frappe.throw(_(
					"Paid Amount must match one of the Total Final Amount values."
				))

	# def create_customer(self):
	# 	try:
	# 		if not frappe.db.exists("Customer", self.plot_id):
	# 			customer = frappe.new_doc("Customer")
	# 			customer.customer_name = self.plot_id
	# 			customer.customer_type = "Company"
	# 			customer.flags.ignore_permissions = True
	# 			customer.insert()
	# 	except Exception:
	# 		gun_log_error("create_customer", frappe.get_traceback(), self.plot_id)

	def set_penalty(self):
		base_amount = flt(self.total_final_amount_1)
		paid_amount = flt(self.paid_amount)

		if paid_amount > base_amount:
			self.penalty = 1
		else:
			self.penalty = 0

	def create_journal_entry(self):

		if not (self.cleared == 1 and self.payment_status == "Paid" and self.is_deposited_amount == 0):
			return

		if self.get("journal_entry"):
			return

		plot = frappe.get_doc("Plot", self.plot_id)

		if not plot.mouza:
			frappe.msgprint(_("Mouza not found in Plot"))
			return

		config_name = frappe.db.get_value(
			"Accounting Configuration",
			{"mouza": plot.mouza},
			"name"
		)

		if not config_name:
			frappe.msgprint(_("Accounting not configured for Mouza: {0}").format(plot.mouza))
			return

		config = frappe.get_doc("Accounting Configuration", config_name)
		config_map = {}
		enabled_count = 0

		for row in config.particulars_head:
			if not row.enable_finance_impact:
				continue

			enabled_count += 1

			config_map[row.particulars] = {
				"income_account": row.particulars_gl_code_credit,
				"penalty_account": row.penalty_gl_code_credit,
				"cost_center": row.cost_center
			}

		if enabled_count == 0:
			frappe.msgprint(_("No finance impact enabled in Accounting Configuration"))
			return

		debit_account = None

		if self.cash:
			debit_account = config.cash_account
		elif self.netbanking:
			debit_account = config.netbanking_account
		elif self.card:
			debit_account = config.card_account

		if not debit_account:
			frappe.msgprint(_("Mode of payment not selected"))
			return
		installment_map = {
			1: flt(self.total_final_amount_1),
			2: flt(self.total_final_amount_2),
			3: flt(self.total_final_amount_3),
			4: flt(self.total_final_amount_4),
			5: flt(self.total_final_amount_5),
			6: flt(self.total_final_amount_6),
		}

		selected_installment = None
		for key, val in installment_map.items():
			if flt(self.paid_amount) == val:
				selected_installment = key
				break

		if not selected_installment:
			frappe.msgprint(_("Unable to identify installment"))
			return

		existing_je = frappe.db.exists(
			"Journal Entry",
			{
				"custom_reference_doctype": "Plot Demand",
				"custom_reference_docname": self.name,
				"docstatus": ["!=", 2]
			}
		)

		if existing_je:
			frappe.throw(_("Journal Entry already exists for this Plot Demand: {0}").format(existing_je))
			
		je = frappe.new_doc("Journal Entry")
		je.voucher_type = "Journal Entry"
		je.company = config.company
		je.posting_date = nowdate()
		je.custom_reference_module = "Gunthewari"
		je.custom_reference_doctype = "Plot Demand"
		je.custom_reference_docname = self.name

		paid_amount = flt(self.paid_amount)

		je.append("accounts", {
			"account": debit_account,
			"debit_in_account_currency": paid_amount
		})

		total_credit = 0
		for row in self.demand_particulars:
			particular = row.particulars
			if particular not in config_map:
				continue

			account_details = config_map[particular]

			income_account = account_details.get("income_account")
			penalty_account = account_details.get("penalty_account")
			cost_center = account_details.get("cost_center")

			base_amount = flt(row.final_amount)

			if selected_installment == 1:
				due_amount = flt(row.final_amount)
			else:
				due_field = f"final_amount_{selected_installment}"
				due_amount = flt(row.get(due_field))

			if due_amount <= 0:
				continue

			base_credit = min(base_amount, due_amount)
			penalty_credit = due_amount - base_amount if due_amount > base_amount else 0

			if base_credit > 0 and income_account:
				je.append("accounts", {
					"account": income_account,
					"credit_in_account_currency": base_credit,
					"cost_center": cost_center
				})
				total_credit += base_credit

			if penalty_credit > 0 and penalty_account:
				je.append("accounts", {
					"account": penalty_account,
					"credit_in_account_currency": penalty_credit,
					"cost_center": cost_center
				})
				total_credit += penalty_credit

		if total_credit == 0:
			frappe.msgprint(_("No valid finance entries found. JV not created"))
			return

		if flt(total_credit) != flt(paid_amount):
			frappe.throw(_("Debit and Credit mismatch in Journal Entry"))

		je.insert()
		je.submit()

		self.db_set("journal_voucher", je.name)

	def create_initial_deposit_jv(self):

		if not (self.cleared == 1 and self.payment_status == "Paid" and self.is_deposited_amount == 1):
			return

		if self.get("initial_deposit_jv"):
			return

		plot = frappe.get_doc("Plot", self.plot_id)

		if not plot.mouza:
			frappe.msgprint(_("Mouza not found in Plot"))
			return

		config_name = frappe.db.get_value(
			"Accounting Configuration",
			{"mouza": plot.mouza},
			"name"
		)

		if not config_name:
			frappe.msgprint(_("Accounting not configured for Mouza: {0}").format(plot.mouza))
			return

		config = frappe.get_doc("Accounting Configuration", config_name)

		debit_account = None

		if self.cash:
			debit_account = config.cash_account
		elif self.netbanking:
			debit_account = config.netbanking_account
		elif self.card:
			debit_account = config.card_account

		if not debit_account:
			frappe.msgprint(_("Mode of payment not selected"))
			return

		credit_account = config.initial_deposit_account

		if not credit_account:
			frappe.msgprint(_("Initial Deposit Account not set in Accounting Configuration"))
			return

		amount = flt(self.deposted_amount or self.paid_amount)

		if not amount:
			frappe.msgprint(_("Deposit amount is required"))
			return

		existing_je = frappe.db.exists(
			"Journal Entry",
			{
				"custom_reference_doctype": "Plot Demand",
				"custom_reference_docname": self.name,
				"docstatus": ["!=", 2]
			}
		)

		if existing_je:
			frappe.throw(_("Journal Entry already exists for this Plot Demand: {0}").format(existing_je))

		je = frappe.new_doc("Journal Entry")
		je.voucher_type = "Journal Entry"
		je.company = config.company
		je.posting_date = self.clearing_date or nowdate()
		je.custom_reference_module = "Gunthewari"
		je.custom_reference_doctype = "Plot Demand"
		je.custom_reference_docname = self.name

		je.append("accounts", {
			"account": debit_account,
			"debit_in_account_currency": amount
		})

		je.append("accounts", {
			"account": credit_account,
			"credit_in_account_currency": amount
		})

		je.insert()
		je.submit()

		self.db_set("initial_deposit_jv", je.name)