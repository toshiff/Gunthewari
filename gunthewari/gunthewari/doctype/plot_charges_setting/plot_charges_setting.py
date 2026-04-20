# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class PlotChargesSetting(Document):

	def before_save(self):
		self.sync_penalty_rates()


	def sync_penalty_rates(self):
		# Build a map using (particulars, basic_rate) as key
		particulars_map = {
			(row.particulars, row.basic_rate): row
			for row in self.particulars or []
				if row.particulars
		}

		# Loop through Penalty CT
		for prow in self.penalty or []:
			key = (prow.particulars, prow.basic_rate)

			# Only update when BOTH match
			if key in particulars_map:
				source = particulars_map[key]

				prow.measurement_unit = source.measurement_unit
				prow.amount_per_sq_mtr = source.amount_per_sq_mtr
				prow.amount_per_sq_ft = source.amount_per_sq_ft
