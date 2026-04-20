# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
import re
import json
from frappe import _
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

class PlotGenerationTool(Document):
	pass

@frappe.whitelist()
def get_plot_details(applicants=None, plot_number=None, from_date=None, to_date=None):

	if isinstance(applicants, str):
		applicants = frappe.parse_json(applicants)

	application_ids = []

	if isinstance(applicants, list):
		for row in applicants:
			if isinstance(row, dict) and row.get("applicant_id"):
				application_ids.append(row.get("applicant_id"))

	if not applicants and not plot_number and not (from_date or to_date):
		frappe.throw(_("Please select at least one filter"))

	app_filters = {"is_ack": 1}

	if application_ids:
		app_filters["name"] = ["in", application_ids]

	if from_date and to_date:
		app_filters["trans_date"] = ["between", [from_date, to_date]]
	elif from_date:
		app_filters["trans_date"] = [">=", from_date]
	elif to_date:
		app_filters["trans_date"] = ["<=", to_date]

	ack_application_ids = frappe.get_all(
		"GUN Application",
		filters=app_filters,
		pluck="name"
	)

	if not ack_application_ids:
		return []

	valid_application_ids = []

	for app_id in ack_application_ids:

		exists = frappe.db.exists(
			"GUN Property",
			{
				"parent": app_id,
				"parenttype": "GUN Application",
				"plot_id": ["is", "set"]
			}
		)

		if not exists:
			valid_application_ids.append(app_id)

	if not valid_application_ids:
		return []

	filters = {
		"parenttype": "GUN Application",
		"parent": ["in", valid_application_ids]
	}

	if plot_number:
		filters["plot_number"] = plot_number

	rows = frappe.get_all(
		"GUN Property",
		filters=filters,
		fields=[
			"parent as application_id",
			"plot_number",
			"plot_area",
			"built_up_area",
			"sale_deed_date"
		],
		order_by="creation asc"
	)

	if not rows:
		return []

	parent_data = frappe.get_list(
		"GUN Application",
		filters={"name": ["in", valid_application_ids]},
		fields=["name", "layout_mouza", "layout_name_e"]
	)

	parent_map = {d.name: d for d in parent_data}

	for r in rows:
		app_id = r["application_id"]

		if app_id in parent_map:
			r["layout_mouza"] = parent_map[app_id].layout_mouza
			r["layout_name_e"] = parent_map[app_id].layout_name_e
		else:
			r["layout_mouza"] = None
			r["layout_name_e"] = None

	return rows
	
@frappe.whitelist()
def generate_selected_plots(rows=None):
	try:
		if isinstance(rows, str):
			rows = frappe.parse_json(rows)

		if not rows:
			frappe.throw("Please select at least one Plot row.")

		created = 0
		created_plots = []
		applicant_ids = set()
		plot_numbers = set()

		for r in rows:
			if r.get("applicant_id") and r.get("plot_number"):
				applicant_ids.add(r["applicant_id"])
				plot_numbers.add(r["plot_number"])

		# ---------------- BULK FETCH MOBILE NUMBERS ----------------
		app_mobile_map = {
			d.name: d.mobile_no
			for d in frappe.get_all(
				"GUN Application",
				filters={"name": ["in", list(applicant_ids)]},
				fields=["name", "mobile_no"]
			)
		}

		# ---------------- BULK FETCH GUN PROPERTIES ----------------
		property_map = {}

		properties = frappe.get_all(
			"GUN Property",
			filters={
				"parent": ["in", list(applicant_ids)],
				"plot_number": ["in", list(plot_numbers)]
			},
			fields=["name", "parent", "plot_number"]
		)

		for p in properties:
			property_map[(p.parent, p.plot_number)] = p.name

		# ---------------- BULK FETCH OWNERS ----------------
		owner_map = {}

		if property_map:
			property_ids = list(set(property_map.values()))

			owners = frappe.get_all(
				"GUN Owner",
				filters={
					"property_id": ["in", property_ids]
				},
				fields=["property_id", "f_name", "m_name", "sur_name", "address"]
			)

			for o in owners:
				owner_map.setdefault(o.property_id, []).append(o)
		
		# ---------------- BULK FETCH DEMAND AMOUNTS ----------------
		demand_map = {}

		if property_map:
			property_ids = list(set(property_map.values()))

			demands = frappe.get_all(
				"GUN Web Demand",
				filters={
					"property_id": ["in", property_ids]
				},
				fields=["property_id", "demand_amount"]
			)

			for d in demands:
				demand_map.setdefault(d.property_id, 0)
				demand_map[d.property_id] += (d.demand_amount or 0)

		# ---------------- CREATE PLOTS ----------------
		for r in rows:
			pn = r.get("plot_number")
			app_id = r.get("applicant_id")

			if not pn or not app_id:
				continue

			if frappe.db.exists("Plot", {"plot_number": pn, "applicant_id": app_id}):
				continue
			property_name = property_map.get((app_id, pn))
			owners_list = owner_map.get(property_name, [])
			mobile_no = app_mobile_map.get(app_id)
			demand_amount = demand_map.get(property_name, 0)
			plot = frappe.new_doc("Plot")

			plot.plot_number = pn
			plot.applicant_id = app_id
			plot.enabled = 1

			plot.plot_area = r.get("plot_area")
			plot.sale_deed_date = r.get("sale_deed_date")
			plot.sale_deed_plot_area = r.get("plot_area")
			plot.sale_deed_construction_area = r.get("built_up_area")
			plot.built_up_area = r.get("built_up_area")

			plot.initial_deposit_amount = demand_amount

			# -------- Append Owners to Child Table --------

			for o in owners_list:
				f_name = (o.get("f_name") or "").strip()
				m_name = (o.get("m_name") or "").strip()
				s_name = (o.get("sur_name") or "").strip()

				owner_name = " ".join(
					filter(None, [f_name, m_name, s_name])
				).upper()

				plot.append("owner_details", {
					"f_name": f_name,
					"m_name": m_name,
					"sur_name": s_name,
					"owner_name": owner_name,
					"address": o.get("address"),
					"enabled": 1
				})



			# -------- Mobile --------
			if mobile_no:
				plot.mobile_number = mobile_no
			plot.insert(ignore_permissions=True)
			created += 1

			created_plots.append({
				"applicant_id": app_id,
				"plot_id": plot.name
			})

		if not created_plots:
			return "<p>No new Plot IDs were created.</p>"

		html = f"""
		<div style="margin-bottom:10px;font-weight:600;font-size:16px;">
		Total Plot IDs Generated: {created}
		</div>

		<table style="width:100%;border-collapse:collapse;font-size:14px;">
		<thead>
		<tr style="background:#f5f7fa;">
		<th style="border:1px solid #ddd;padding:8px;text-align:left;">#</th>
		<th style="border:1px solid #ddd;padding:8px;text-align:left;">Applicant ID</th>
		<th style="border:1px solid #ddd;padding:8px;text-align:left;">Plot ID</th>
		</tr>
		</thead>
		<tbody>
		"""

		for i, p in enumerate(created_plots, 1):
			html += f"""
			<tr>
				<td style="border:1px solid #ddd;padding:8px;">{i}</td>
				<td style="border:1px solid #ddd;padding:8px;">{p['applicant_id']}</td>
				<td style="border:1px solid #ddd;padding:8px;font-weight:600;color:#2e7d32;">
					{p['plot_id']}
				</td>
			</tr>
			"""

		html += "</tbody></table>"

		return html

	except Exception:
		gun_log_error("generate_selected_plots", frappe.get_traceback())