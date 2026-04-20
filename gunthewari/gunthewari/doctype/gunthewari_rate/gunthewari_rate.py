# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class GunthewariRate(Document):
	def on_update(self):
		update_plot_charge_rows(self.name, self.enabled)


def update_plot_charge_rows(rate_name, is_enabled):
    value = 1 if is_enabled else 0

    frappe.db.sql("""
        UPDATE `tabParticulars CT`
        SET enabled = %s
        WHERE basic_rate = %s
    """, (value, rate_name))

    frappe.db.sql("""
        UPDATE `tabBasic Rate CT`
        SET enabled = %s
        WHERE basic_rate = %s
    """, (value, rate_name))
