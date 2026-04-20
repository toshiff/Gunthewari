# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe import _
import re
import json
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

class LayoutAllotment(Document):
	pass

@frappe.whitelist()
def get_plot_details(company=None, mouza=None, plot_id=None, khasra=None):
	
	plot_id_list = []
	if plot_id:
		if isinstance(plot_id, str):
			try:
				plot_id = json.loads(plot_id)
			except Exception:
				pass

		if isinstance(plot_id, list):
			for row in plot_id:
				if isinstance(row, str) and row.strip():
					plot_id_list.append(row.strip())

				elif isinstance(row, dict) and row.get("plot"):
					plot_id_list.append(str(row.get("plot")).strip())

		elif isinstance(plot_id, str):
			plot_id_list += [p.strip() for p in re.split(r"[,\n]+", plot_id) if p.strip()]

	plot_id_list = list(set(plot_id_list))

	if not mouza and not plot_id_list and not khasra:
		frappe.throw(_("Please select atleast one Filter"))
		return []

	app_ids = None
	if mouza:
		app_ids = set(frappe.get_list(
			"GUN Application",
			filters={"company": company, "mouza_id": mouza},
			pluck="name"
		))

	if khasra:
		khasra_list = [k.strip() for k in re.split(r"[,\n]+", khasra) if k.strip()]
		if khasra_list:
			conditions = []
			values = {}
			for i, k in enumerate(khasra_list):
				key = f"k{i}"
				values[key] = k

				conditions.append(f"""
					(
						layout_khasra = %({key})s
						OR layout_khasra LIKE CONCAT(%({key})s, ',%%')
						OR layout_khasra LIKE CONCAT('%%,', %({key})s)
						OR layout_khasra LIKE CONCAT('%%,', %({key})s, ',%%')
						OR layout_khasra LIKE CONCAT('%%, ', %({key})s)
						OR layout_khasra LIKE CONCAT('%%, ', %({key})s, ',%%')
					)
				""")

			khasra_apps = set(frappe.db.sql_list(f"""
				SELECT name
				FROM `tabGUN Application`
				WHERE ({' OR '.join(conditions)})
			""", values))

			if app_ids is None:
				app_ids = khasra_apps
			else:
				app_ids = app_ids.intersection(khasra_apps)

	if app_ids is not None and not app_ids:
		return []

	filters = {"parenttype": "GUN Application", "is_reserved": 0}

	if plot_id_list:
		filters["plot_id"] = ["in", plot_id_list]
	if app_ids is not None:
		filters["parent"] = ["in", list(app_ids)]

	plots = frappe.get_all(
		"GUN Property",
		filters=filters,
		fields=[
			"plot_id",
			"plot_number",
			"plot_area",
			"built_up_area",
			"parent as application_id"
		]
	)
	if not plots:
		return []

	app_data = frappe.get_list(
		"GUN Application",
		filters={"name": ["in", list(set([p.application_id for p in plots]))]},
		fields=["name", "layout_khasra", "layout_name_e", "layout_mouza", "mouza_id"]
	)
	app_map = {a.name: a for a in app_data}

	for p in plots:
		app = app_map.get(p.application_id)
		p["layout_khasra"] = app.layout_khasra if app else None
		p["layout_name_e"] = app.layout_name_e if app else None
		p["layout_mouza"] = app.layout_mouza if app else None
		p["mouza_id"] = app.mouza_id if app else None

	return plots

@frappe.whitelist()
def create_layout(layout_name_in_eng, mouza):
	try:
		if not layout_name_in_eng and not mouza:
			frappe.throw(_("Layout Name and Mouza both are required"))

		existing = frappe.db.exists("Layout", {"layout_name_in_eng": layout_name_in_eng})
		if existing:
			frappe.throw(_("Layout already exists: {0}").format(existing))

		doc = frappe.get_doc({
			"doctype": "Layout",
			"layout_name_in_eng": layout_name_in_eng,
			"mouza": mouza
		})
		doc.insert(ignore_permissions=True)
		return doc.name

	except Exception:
		gun_log_error("create_layout", frappe.get_traceback())  

@frappe.whitelist()
def set_layout_for_selected_plots(layout, rows):
	try:
		if isinstance(rows, str):
			rows = frappe.parse_json(rows)

		if not layout:
			frappe.throw(_("Layout is required"))

		if not rows:
			frappe.throw(_("No plots selected"))

		updated_apps = set()
		updated_plots = 0

		for r in rows:
			plot_id = r.get("plot_id")
			application_id = r.get("application_id")

			if not plot_id or not application_id:
				continue

			# --- Update GUN Application (only once per app) ---
			if application_id not in updated_apps:
				frappe.db.set_value("GUN Application", application_id, "layout", layout)
				updated_apps.add(application_id)

			# --- Update Plot layout ---
			if frappe.db.exists("Plot", plot_id):
				frappe.db.set_value("Plot", plot_id, "layout", layout)
				updated_plots += 1

		return _("Layout updated for {0} application(s) and {1} plot(s).").format(
			len(updated_apps), updated_plots
		)
	except Exception:
		gun_log_error("set_layout_for_selected_plots", frappe.get_traceback())  