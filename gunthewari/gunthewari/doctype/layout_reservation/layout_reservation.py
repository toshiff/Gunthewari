# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe import _
import re
import json
from frappe.utils import now
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

class LayoutReservation(Document):
	pass

def _parse_rows(rows):
	if isinstance(rows, str):
		return frappe.parse_json(rows)
	return rows or []
def _update_layout_reservation(rows, action):
	"""
	action: "reserve" or "unreserve"

	Updates:
	✔ Layout.is_reserved
	✔ Layout.layout_reservation child table
	✔ Plot.is_reserved for all plots under layout
	✔ Plot.plot_reservation child table
	"""
	try:
		print("\n\n\nHELLL")
		rows = _parse_rows(rows)
		print("\n\n\nHELL1L1")
		if not rows:
			frappe.throw(_("Layout not selected"))

		updated = 0
		print("\n\n\nHELL1L2",rows)
		for r in rows:
			layout_name = r.get("layout")
			print("\n\n\nlayout_name",layout_name)
			if not layout_name:
				continue

			layout_doc = frappe.get_doc("Layout", layout_name)
			print("\n\n\nlayout_doc",layout_doc)
			reason = (r.get("reason") or "").strip()
			reservation_type = r.get("reservation_type")
			unreservation_type = r.get("unreservation_type")

			# ==================================================
			# UPDATE LAYOUT
			# ==================================================

			if action == "reserve":
				layout_doc.is_reserved = 1

				layout_doc.append("layout_reservation", {
					"reservation_type": reservation_type,
					"unreservation_type": None,
					"reason": reason,
					"action_by": frappe.session.user,
					"date_and_time": now(),
				})

			elif action == "unreserve":
				print("\n\n\n\nWORKINH NOT0")
				layout_doc.is_reserved = 0

				layout_doc.append("layout_reservation", {
					"reservation_type": None,
					"unreservation_type": unreservation_type,
					"reason": reason,
					"action_by": frappe.session.user,
					"date_and_time": now(),
				})

			layout_doc.save(ignore_permissions=True)

			# ==================================================
			# UPDATE ALL RELATED PLOTS
			# ==================================================

			plot_names = frappe.get_all(
				"Plot",
				filters={"layout": layout_name},
				pluck="name"
			)

			for plot_name in plot_names:

				plot_doc = frappe.get_doc("Plot", plot_name)

				if action == "reserve":
					plot_doc.is_reserved = 1

					plot_doc.append("plot_reservation", {
						"reservation_type": reservation_type,
						"unreservation_type": None,
						"reason": reason,
						"action_by": frappe.session.user,
						"date_and_time": now(),
					})

				elif action == "unreserve":
					plot_doc.is_reserved = 0

					plot_doc.append("plot_reservation", {
						"reservation_type": None,
						"unreservation_type": unreservation_type,
						"reason": reason,
						"action_by": frappe.session.user,
						"date_and_time": now(),
					})

				plot_doc.save(ignore_permissions=True)

			updated += 1

		# frappe.db.commit()
		return updated

	except Exception:
		gun_log_error("_update_layout_reservation", frappe.get_traceback())
		frappe.throw(_("Something went wrong while updating reservation"))

@frappe.whitelist()
def get_layout_reservation(layout=None, company=None):

	if not layout:
		frappe.throw(_("Please select Layout"))
		return []

	filters = {}
	if layout:
		filters["name"] = layout

	return frappe.get_all(
		"Layout",
		filters=filters,
		fields=[
			"name",
			"layout_name_in_eng",
			"is_reserved"
		],
		order_by="name asc"
	)

@frappe.whitelist()
def reserve_selected_layout(rows=None):
	updated = _update_layout_reservation(rows, action="reserve")
	return _("Layout Reserved Successfully").format(updated)

@frappe.whitelist()
def unreserve_selected_layout(rows=None):
	updated = _update_layout_reservation(rows, action="unreserve")
	return _("Layou Unreserved Successfully").format(updated)
