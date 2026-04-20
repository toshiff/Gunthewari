# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe import _

class PlotMerging(Document):
	pass

@frappe.whitelist()
def create_merged_plot(doc):

	doc = frappe.parse_json(doc)

	valid_plots = [
		row for row in doc.get("plot_details", [])
		if row.get("plot_id")
	]
	if len(valid_plots) < 2:
		frappe.throw(_("Select at least two plots to merge."))

	missing = []

	if not doc.mobile_number:
		missing.append("Mobile Number")

	if not doc.sale_deed_date:
		missing.append("Sale Deed Date")

	if not doc.application_id:
		missing.append("Application ID")

	if not doc.remarks:
		missing.append("Remarks")

	if missing:
		frappe.throw(
			_("Please fill mandatory fields: {0}").format(", ".join(missing))
		)

	seen_plots = set()

	for row in doc.get("plot_details", []):
		plot_id = row.get("plot_id")
		if not plot_id:
			continue

		if plot_id in seen_plots:
			frappe.throw(f"Duplicate Plot ID found: <b>{plot_id}</b>")

		seen_plots.add(plot_id)

	plot_ids = []
	total_area = 0
	total_deposit = 0
	sale_deed_plot_area = 0
	plot_numbers = []
	layouts = set()

	for row in doc.get("plot_details", []):
		if not row.get("plot_id"):
			continue

		plot_ids.append(row["plot_id"])
		total_area += row.get("plot_area") or 0
		total_deposit += row.get("initial_deposit_amount") or 0
		sale_deed_plot_area += row.get("sale_deed_plot_area") or 0
		plot_numbers.append(str(row.get("plot_number")))

		if row.get("layout"):
			layouts.add(row["layout"])

	if len(layouts) > 1:
		frappe.throw(
			f"Plots cannot be merged because they belong to different layouts: {', '.join(layouts)}"
		)

	common_layout = next(iter(layouts), None)

	roles = frappe.get_roles()

	if frappe.session.user != "Administrator" and "System Manager" not in roles:

		layout_division = frappe.db.get_value(
			"Layout",
			common_layout,
			"division"
		)

		allowed_divisions_raw = frappe.permissions.get_user_permissions(
			frappe.session.user
		).get("Division", [])

		allowed_divisions = [d["doc"] for d in allowed_divisions_raw]

		if not allowed_divisions:
			frappe.throw(_("You do not have division permission."))

		if str(layout_division) not in allowed_divisions:
			frappe.throw(_("You are not allowed to merge plots in this division."))

	owner_keys = set()

	for owner in doc.get("owner_details", []):
		f = (owner.get("f_name") or "").strip().lower()
		m = (owner.get("m_name") or "").strip().lower()
		s = (owner.get("sur_name") or "").strip().lower()

		composite = f"{f}|{m}|{s}"

		if composite in owner_keys:
			frappe.throw(
				f"Duplicate owner detected: {owner.get('owner_name') or f + ' ' + m + ' ' + s}"
			)

		owner_keys.add(composite)

	owners = doc.get("owner_details") or []
	if not owners:
		frappe.throw(_("Please add at least one owner."))

	plot = frappe.new_doc("Plot")

	plot.plot_area = total_area
	plot.initial_deposit_amount = total_deposit
	plot.sale_deed_plot_area = sale_deed_plot_area
	plot.plot_number = ", ".join(plot_numbers)
	plot.layout = common_layout

	plot.mobile_number = doc.get("mobile_number")
	plot.sale_deed_date = doc.get("sale_deed_date")
	plot.remarks = doc.get("remarks")
	plot.applicant_id = doc.get("application_id")

	plot.is_merged = 1
	
	for owner in doc.get("owner_details", []):
		plot.append("owner_details", {
			"f_name": owner.get("f_name"),
			"m_name": owner.get("m_name"),
			"sur_name": owner.get("sur_name"),
			"owner_name": owner.get("owner_name"),
			"address": owner.get("address"),
			"enabled": owner.get("enabled"),
		})

	plot.insert(ignore_permissions=True)

	for pid in plot_ids:
		frappe.db.set_value(
			"Plot",
			pid,
			{
				"enabled": 0,
				"is_reserved": 1
			}
		)


	return plot.name


@frappe.whitelist()
def get_application_by_plots(doctype, txt, searchfield, start, page_len, filters):

    plot_ids = filters.get("plot_ids") or []

    if not plot_ids:
        return []

    return frappe.db.sql("""
        SELECT DISTINCT applicant_id
        FROM `tabPlot`
        WHERE name IN %(plot_ids)s
        AND applicant_id IS NOT NULL
        AND applicant_id != ''
        AND applicant_id LIKE %(txt)s
        LIMIT %(start)s, %(page_len)s
    """, {
        "plot_ids": tuple(plot_ids),
        "txt": f"%{txt}%",
        "start": start,
        "page_len": page_len
    })
