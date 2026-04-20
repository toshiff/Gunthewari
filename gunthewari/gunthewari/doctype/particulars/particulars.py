# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

# import frappe
from frappe.model.document import Document


class Particulars(Document):
	def validate(self):
		particular = (self.particular or "").strip()
		formula = (self.formula or "").strip()

		if particular and formula:
			self.particulars_formula = f"{particular} - {formula}"
		elif particular:
			self.particulars_formula = particular
		elif formula:
			self.particulars_formula = formula
		else:
			self.particulars_formula = ""

