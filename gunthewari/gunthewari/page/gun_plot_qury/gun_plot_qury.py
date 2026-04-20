import frappe
from frappe import _
from io import BytesIO
import openpyxl
from frappe.query_builder import DocType
from frappe.query_builder.functions import Count

MAX_RESULTS = 500

def _get_paging(page=1, page_size=20, export_to_excel=False):
	"""Return (start, limit_len, page, page_size)"""
	page = int(page or 1)
	page_size = int(page_size or 20)

	start = 0 if export_to_excel else (page - 1) * page_size
	limit_len = None if export_to_excel else page_size
	return start, limit_len, page, page_size


def _build_base_filters(company=None, layout_name_e=None, mouza_id=None, khasra=None, application_number=None, layout=None, division=None, **kwargs):
	"""Base filters for GUN Application"""
	filters = {"docstatus": 0}

	if company:
		filters["company"] = company

	if layout_name_e:
		filters["layout_name_e"] = ["like", f"%{layout_name_e}%"]
		
	if khasra:
		filters["layout_khasra"] = ["like", f"%{khasra}%"]

	if mouza_id:
		filters["mouza_id"] = mouza_id

	if application_number:
		filters["name"] = application_number

	if layout:
		filters["layout"] = layout
		
	if division:
		filters["division"] = division

	return filters


def _resolve_plot_parent_names(plot_id):
	"""Given plot_id return list of parent application names from GUN Property"""
	if not plot_id:
		return []

	return frappe.get_all(
		"GUN Property",
		filters={
			"plot_id": plot_id,
			"parenttype": "GUN Application",
		},
		pluck="parent",
	)


def _set_excel_response(filename, filecontent: bytes):
	"""Force file download response"""
	frappe.local.response.filename = filename
	frappe.local.response.filecontent = filecontent
	frappe.local.response.type = "binary"
	frappe.local.response["Content-Disposition"] = f"attachment; filename={filename}"
	frappe.local.response.mime_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _generate_excel_report(report_data, report_fields, report_title):
	if not report_data:
		frappe.throw(_("No data available for export"))

	workbook = openpyxl.Workbook()
	sheet = workbook.active
	sheet.title = (report_title or "Report")[:31]

	sheet.append(report_fields)

	for row in report_data:
		sheet.append([row.get(field, "") for field in report_fields])

	excel_file = BytesIO()
	workbook.save(excel_file)
	excel_file.seek(0)

	filename = f"{(report_title or 'Report').replace(' ', '_')}.xlsx"
	_set_excel_response(filename, excel_file.getvalue())

	return None


def _export_if_needed(export_to_excel, results, report_fields, report_title):
	if export_to_excel:
		return _generate_excel_report(results, report_fields, report_title)
	return None



def _count_distinct_layout(filters):
	GA = DocType("GUN Application")

	query = (
		frappe.qb.from_(GA)
		.select(Count(GA.layout_name_e).distinct())
		.where(GA.docstatus == 0)
	)

	for key, val in (filters or {}).items():
		if key == "docstatus":
			continue

		field = getattr(GA, key)

		if isinstance(val, (list, tuple)) and len(val) >= 2 and val[0].lower() == "like":
			query = query.where(field.like(val[1]))
		elif isinstance(val, (list, tuple)) and len(val) >= 2 and val[0].lower() == "in":
			query = query.where(field.isin(val[1]))
		else:
			query = query.where(field == val)

	return query.run()[0][0] or 0


@frappe.whitelist()
def get_plot_master_details(plot_id):

	if not plot_id:
		return {}

	# ------------------ PLOT DATA ------------------
	plot = frappe.db.get_value(
		"Plot",
		plot_id,
		[
			"name",
			"plot_number",
			"layout",
			"layout_name",
			"plot_area",
			"built_up_area",
			"construction_area",
			"is_reserved",
			"sale_deed_date",
			"sale_deed_plot_area",
			"sale_deed_construction_area",
			"applicant_id",
			"mobile_number",
			"initial_deposit_amount"
		],
		as_dict=True
	)

	if not plot:
		frappe.throw(_("Plot not found"))

	# ------------------ OWNERS (Child Table) ------------------
	owners = frappe.get_all(
		"Plot Owner CT",
		filters={
			"parent": plot_id,
			"parenttype": "Plot",
			"enabled": 1
		},
		fields=[
			"f_name",
			"m_name",
			"sur_name",
			"address"
		],
		order_by="idx asc"
	)

	plot["owners"] = [
		{
			"first_name": o.get("f_name"),
			"middle_name": o.get("m_name"),
			"last_name": o.get("sur_name"),
			"address": o.get("address")
		}
		for o in owners
	]

	# ------------------ LATEST RESERVATION ------------------
	reservation = frappe.db.get_value(
		"Plot Reservation CT",
		{"parent": plot_id},
		["reservation_type", "unreservation_type", "reason"],
		order_by="idx desc",
		as_dict=True
	)

	if reservation:
		if plot.is_reserved == 1:
			plot["reservation_type"] = reservation.reservation_type
		else:
			plot["unreservation_type"] = reservation.unreservation_type

		plot["reservation_reason"] = reservation.reason
	else:
		plot["reservation_type"] = ""
		plot["unreservation_type"] = ""
		plot["reservation_reason"] = ""

	# ------------------ LAYOUT DATA ------------------
	layout_doc = frappe.db.get_value(
		"Layout",
		plot.layout,
		["mouza", "mouza_name", "layout_name_in_eng"],
		as_dict=True
	)

	plot["mouza"] = layout_doc.mouza if layout_doc else ""
	plot["mouza_name"] = layout_doc.mouza_name if layout_doc else ""
	plot["layout_name_in_eng"] = layout_doc.layout_name_in_eng if layout_doc else ""

	# ------------------ KHASRA CHILD TABLE ------------------
	khasra_list = frappe.get_all(
		"Khasra Number Table",
		filters={"parent": plot.layout, "parenttype": "Layout"},
		fields=["khasra_number"]
	)

	plot["khasra_numbers"] = ", ".join(
		[k.khasra_number for k in khasra_list]
	) if khasra_list else ""

	# ------------------ MEMO ------------------
	memo_exists = frappe.db.exists(
		"Plot Memo CT",
		{
			"parenttype": "Plot",
			"parent": plot_id
		}
	)

	plot["memo_given"] = 1 if memo_exists else 0
	return plot

@frappe.whitelist()
def count_transactions(page=1, page_size=20, export_to_excel=False, **kwargs):
	"""
	Table 1 API
	Returns grouped layouts with pagination + export
	"""
	filters = _build_base_filters(**kwargs)

	start, limit_len, page, page_size = _get_paging(page, page_size, export_to_excel)

	total_results = 0 if export_to_excel else _count_distinct_layout(filters)

	results = frappe.get_list(
		"GUN Application",
		filters=filters,
		fields=[
			"company",
			"layout_mouza",
			"layout_name_e",
			"layout",
			"mouza_id",
			"layout_mouza_khasra",
			"layout_khasra",
		],
		group_by="layout_name_e",
		order_by="layout_name_e ASC",
		limit_start=start,
		limit_page_length=limit_len,
	)

	export = _export_if_needed(
		export_to_excel,
		results,
		report_fields=[
			"layout_mouza",
			"layout_name_e",
			"layout",
			"mouza_id",
			"layout_mouza_khasra",
			"layout_khasra",
		],
		report_title="Layout Details"
	)
	if export is None and export_to_excel:
		return None

	return {"results": results, "total_results": min(int(total_results or 0), MAX_RESULTS)}

@frappe.whitelist()
def get_applicants(
	layout_name_e=None,
	layout=None,
	mouza_id=None,
	company=None,
	plot=None,
	application_number=None,
	export_to_excel=False,
	page=1,
	page_size=20,
	**kwargs
):
	"""
	Table 2 API
	Parent: GUN Application
	Child : GUN Property
	Return plots of selected layout/application/plot
	"""
	start, limit_len, page, page_size = _get_paging(page, page_size, export_to_excel)

	filters = _build_base_filters(
		company=company,
		layout_name_e=layout_name_e,
		mouza_id=mouza_id,
		application_number=application_number,
		layout=layout
	)

	if plot:
		plot_parent_names = _resolve_plot_parent_names(plot)

		if not plot_parent_names:
			return {"results": [], "total_results": 0}

		if filters.get("name") and filters["name"] not in plot_parent_names:
			return {"results": [], "total_results": 0}

		if not filters.get("name"):
			filters["name"] = ["in", plot_parent_names]

	total_results = frappe.db.count("GUN Application", filters=filters)

	parent_results = frappe.get_list(
		"GUN Application",
		filters=filters,
		fields=[
			"name",
			"layout_name_e",
			"layout",
			"layout_mouza",
			"layout_mouza_khasra",
		],
		order_by="creation desc",
		limit_start=start,
		limit_page_length=limit_len,
	)
	if not parent_results:
		return {"results": [], "total_results": 0}

	parent_names = [d.name for d in parent_results]
	property_rows = frappe.get_all(
		"GUN Property",
		filters={
			"parenttype": "GUN Application",
			"parent": ["in", parent_names],
		},
		fields=[
			"parent",
			"plot_id",
			"plot_number",
			"plot_area",
			"is_reserved"
		],
		order_by="idx asc",
	)
	prop_map = {}
	for p in property_rows:
		prop_map.setdefault(p.parent, []).append(p)

	results = []
	for app in parent_results:
		props = prop_map.get(app.name) or []

		if not props:
			results.append({
				"name": app.name,
				"layout_name_e": app.layout_name_e,
				"layout": app.layout,
				"layout_mouza": app.layout_mouza,
				"layout_mouza_khasra": app.layout_mouza_khasra,
				"plot_id": None,
				"plot_number": None,
				"plot_area": None,
			})
			continue

		for pr in props:
			results.append({
				"name": app.name,
				"layout_name_e": app.layout_name_e,
				"layout": app.layout,
				"layout_mouza": app.layout_mouza,
				"layout_mouza_khasra": app.layout_mouza_khasra,
				"plot_id": pr.plot_id,
				"plot_number": pr.plot_number,
				"plot_area": pr.plot_area,
			})

	results.sort(key=lambda x: (x.get("plot_number") or ""))
	export = _export_if_needed(
		export_to_excel,
		results,
		report_fields=[
			"layout_name_e",
			"layout",
			"layout_mouza",
			"layout_mouza_khasra",
			"plot_id",
			"plot_number",
			"plot_area",
		],
		report_title="Plot Search"
	)
	if export is None and export_to_excel:
		return None

	return {"results": results, "total_results": min(int(total_results or 0), MAX_RESULTS)}

@frappe.whitelist()
def get_plot_applicants(
	layout_name_e=None,
	layout=None,
	mouza_id=None,
	company=None,
	plot_id=None,
	application_number=None,
	f_name=None,
	l_name=None,
	mobile_no=None,
	export_to_excel=False,
	page=1,
	page_size=20,
	**kwargs
):
	"""
	Table 3 API
	Parent: GUN Application
	Child : GUN Property + GUN Owner
	"""
	start, limit_len, page, page_size = _get_paging(page, page_size, export_to_excel)

	filters = _build_base_filters(
		company=company,
		layout_name_e=layout_name_e,
		mouza_id=mouza_id,
		application_number=application_number,
		layout=layout
	)
	if mobile_no:
		filters["mobile_no"] = ["like", f"%{mobile_no}%"]
	# -------------------- OWNER NAME FILTER --------------------

	if f_name or l_name:

		owner_filters = {
			"parenttype": "GUN Application"
		}

		if f_name:
			owner_filters["f_name"] = ["like", f"%{f_name}%"]

		if l_name:
			owner_filters["sur_name"] = ["like", f"%{l_name}%"]

		matching_parents = frappe.get_all(
			"GUN Owner",
			filters=owner_filters,
			fields=["parent"],
			distinct=True
		)

		parent_names_from_owner = [o.parent for o in matching_parents]

		if not parent_names_from_owner:
			return {"results": [], "total_results": 0}

		# Combine with existing filters
		if filters.get("name"):
			if isinstance(filters["name"], list):
				filters["name"][1] = list(set(filters["name"][1]) & set(parent_names_from_owner))
			else:
				if filters["name"] not in parent_names_from_owner:
					return {"results": [], "total_results": 0}
		else:
			filters["name"] = ["in", parent_names_from_owner]

	if plot_id:
		plot_parent_names = _resolve_plot_parent_names(plot_id)

		if not plot_parent_names:
			return {"results": [], "total_results": 0}

		if filters.get("name") and filters["name"] not in plot_parent_names:
			return {"results": [], "total_results": 0}

		filters["name"] = ["in", plot_parent_names]

	total_results = frappe.db.count("GUN Application", filters=filters)

	parents = frappe.get_list(
		"GUN Application",
		filters=filters,
		fields=[
			"name",
			"layout_name_e",
			"layout_mouza",
			"layout_mouza_khasra",
		],
		order_by="creation asc",
		limit_start=start,
		limit_page_length=limit_len,
	)
	if not parents:
		return {"results": [], "total_results": 0}

	parent_names = [p.name for p in parents]

	# -------------------- GUN PROPERTY --------------------
	prop_filters = {
		"parenttype": "GUN Application",
		"parent": ["in", parent_names],
	}
	if plot_id:
		prop_filters["plot_id"] = plot_id

	properties = frappe.get_all(
		"GUN Property",
		filters=prop_filters,
		fields=[
			"name",
			"parent",
			"plot_id",
			"plot_number",
			"plot_area",
			"is_court_case",
			"is_built_up",
			"sale_deed_date",
			"is_reserved"
		],
		order_by="idx asc",
	)
	prop_map = {}
	plot_ids = set()

	for pr in properties:
		prop_map.setdefault(pr.parent, []).append(pr)
		if pr.plot_id:
			plot_ids.add(pr.plot_id)

	# -------------------- COLLECT PROPERTY IDS --------------------
	property_ids = set()

	for pr_list in prop_map.values():
		for pr in pr_list:
			if pr.name:
				property_ids.add(pr.name)

	# -------------------- PLOT RESERVATION (LATEST ROW) --------------------
	reservation_map = {}

	if plot_ids:
		reservations = frappe.get_all(
			"Plot Reservation CT",
			filters={
				"parenttype": "Plot",
				"parent": ["in", list(plot_ids)],
			},
			fields=[
				"parent as plot_id",
				"reservation_type",
				"unreservation_type",
				"reason",
				"idx"
			],
			order_by="parent asc, idx desc"
		)
		for r in reservations:
			if r.plot_id not in reservation_map:
				reservation_map[r.plot_id] = r

	# -------------------- PLOT MEMO (ANY ROW EXISTS) --------------------
	memo_map = {}

	if plot_ids:
		memo_rows = frappe.get_all(
			"Plot Memo CT",
			filters={
				"parenttype": "Plot",
				"parent": ["in", list(plot_ids)],
			},
			fields=["parent"],
			group_by="parent"
		)

		for m in memo_rows:
			memo_map[m.parent] = 1

	# -------------------- GUN WEB DEMAND --------------------
	demand_map = {}

	if property_ids:
		demands = frappe.get_all(
			"GUN Web Demand",
			filters={
				"parenttype": "GUN Application",
				"parent": ["in", parent_names],
				"property_id": ["in", list(property_ids)],
			},
			fields=[
				"property_id",
				"demand_amount"
			],
		)
		for d in demands:
			demand_map.setdefault(d.property_id, 0)
			demand_map[d.property_id] += (d.demand_amount or 0)

	# -------------------- GUN OWNER --------------------
	owners = frappe.get_all(
		"GUN Owner",
		filters={
			"parenttype": "GUN Application",
			"parent": ["in", parent_names],
		},
		fields=[
			"parent",
			"f_name",
			"m_name",
			"sur_name",
			"address",
		],
		order_by="idx asc",
	)

	owner_map = {}
	for ow in owners:
		owner_map.setdefault(ow.parent, []).append(ow)

	# -------------------- BUILD RESULTS --------------------
	results = []

	for app in parents:
		app_props = prop_map.get(app.name) or []
		app_owners = owner_map.get(app.name) or []

		owner_rows = [
			{
				"first_name": ow.f_name,
				"middle_name": ow.m_name,
				"last_name": ow.sur_name,
				"address": ow.address
			}
			for ow in app_owners
		]

		for pr in app_props:

			demand_amount = demand_map.get(pr.name, 0)

			res = reservation_map.get(pr.plot_id)

			reservation_type = None
			unreservation_type = None
			reservation_reason = None

			if res:
				if pr.is_reserved == 1:
					reservation_type = res.reservation_type
					reservation_reason = res.reason
				else:
					unreservation_type = res.unreservation_type
					reservation_reason = res.reason

			results.append({
				"name": app.name,
				"layout_name_e": app.layout_name_e,
				"layout_mouza": app.layout_mouza,
				"layout_mouza_khasra": app.layout_mouza_khasra,

				"plot_id": pr.plot_id,
				"plot_number": pr.plot_number,
				"plot_area": pr.plot_area,
				"is_court_case": pr.is_court_case,
				"is_built_up": pr.is_built_up,
				"sale_deed_date": pr.sale_deed_date,
				"is_reserved": pr.is_reserved,

				"reservation_type": reservation_type,
				"unreservation_type": unreservation_type,
				"reservation_reason": reservation_reason,

				"memo_given": 1 if memo_map.get(pr.plot_id) else 0,
				"owners": owner_rows,
				"initial_deposit_amount": demand_amount,
			})


	results.sort(key=lambda x: (x.get("plot_number") or ""))
	export = _export_if_needed(
		export_to_excel,
		results,
		report_fields=[
		"name",
		"layout_name_e",
		"plot_id",
		"layout_mouza",
		"layout_mouza_khasra",
		"plot_number",
		"plot_area",
		"reservation_type",
		"unreservation_type",
		"reservation_reason",
		"demand_amount",
	],

		report_title="Applicant Plot Search"
	)

	if export is None and export_to_excel:
		return None
	return {
		"results": results,
		"total_results": min(int(total_results or 0), MAX_RESULTS)
	}

@frappe.whitelist()
def get_popup_details(application_name, plot_id):
	"""Popup details API (single row details)"""

	app = frappe.get_doc("GUN Application", application_name)

	# ---------------- PLOT ----------------
	plot = frappe.get_all(
		"GUN Property",
		filters={
			"parent": application_name,
			"parenttype": "GUN Application",
			"plot_id": plot_id
		},
		fields=[
			"name",
			"plot_id",
			"plot_number",
			"plot_area",
			"built_up_area",
			"is_court_case",
			"is_built_up",
			"sale_deed_date",
			"is_reserved",
			"remark",
		],
		order_by="idx asc",
		limit_page_length=1,
	)
	plot = plot[0] if plot else {}

	# ---------------- DEMAND (INITIAL DEPOSIT) ----------------
	demand_amount = 0

	property_id = plot.get("name")

	if property_id:
		demands = frappe.get_all(
			"GUN Web Demand",
			filters={
				"parenttype": "GUN Application",
				"parent": application_name,
				"property_id": property_id,
			},
			fields=["demand_amount"],
		)

		for d in demands:
			demand_amount += (d.demand_amount or 0)

	# ---------------- OWNER ----------------
	owners = frappe.get_all(
		"GUN Owner",
		filters={
			"parent": application_name,
			"parenttype": "GUN Application"
		},
		fields=[
			"f_name",
			"m_name",
			"sur_name",
			"address"
		],
		order_by="idx asc"
	)

	owner_rows = [
		{
			"first_name": o.f_name,
			"middle_name": o.m_name,
			"last_name": o.sur_name,
			"address": o.address
		}
		for o in owners
	]


	# ---------------- RESERVATION (LATEST) ----------------
	reservation_type = None
	unreservation_type = None
	reservation_reason = None

	if plot.get("plot_id"):
		res = frappe.get_all(
			"Plot Reservation CT",
			filters={
				"parenttype": "Plot",
				"parent": plot.get("plot_id"),
			},
			fields=["reservation_type", "unreservation_type", "reason"],
			order_by="idx desc",
			limit_page_length=1,
		)

		if res:
			res = res[0]

			if plot.get("is_reserved") == 1:
				reservation_type = res.get("reservation_type")
				reservation_reason = res.get("reason")

			elif plot.get("is_reserved") == 0:
				unreservation_type = res.get("unreservation_type")
				reservation_reason = res.get("reason")

	# ---------------- PLOT MEMO (ANY ROW EXISTS) ----------------
	memo_given = 0

	if plot.get("plot_id"):
		memo_exists = frappe.db.exists(
			"Plot Memo CT",
			{
				"parenttype": "Plot",
				"parent": plot.get("plot_id"),
			}
		)
		memo_given = 1 if memo_exists else 0
	return {
		# -------- Parent --------
		"name": app.name,
		"layout_name": app.layout_name_e,
		"layout_name_e": app.layout_name_e,
		"layout_mouza": app.layout_mouza,
		"mouza_name": app.layout_mouza,
		"mouza_khasra": app.layout_mouza_khasra,
		"layout_mouza_khasra": app.layout_mouza_khasra,
		"pin_code": app.pin_code,
		"mobile_no": app.mobile_no,
		"issubmit": app.issubmit,
		"is_ack": app.is_ack,
		"status": app.status,
		"c_address": app.c_address,
		"layout_khasra": app.layout_khasra,
		"trans_date": getattr(app, "trans_date", None),

		# -------- Plot --------
		"plot_id": plot.get("plot_id"),
		"plot_number": plot.get("plot_number"),
		"plot_area": plot.get("plot_area"),
		"built_up_area": plot.get("built_up_area"),
		"is_court_case": plot.get("is_court_case"),
		"is_built_up": plot.get("is_built_up"),
		"sale_deed_date": plot.get("sale_deed_date"),
		"is_reserved": plot.get("is_reserved"),
		"remark": plot.get("remark"),
		"initial_deposit_amount": demand_amount,

		# Reservation logic applied
		"reservation_type": reservation_type,
		"unreservation_type": unreservation_type,
		"reservation_reason": reservation_reason,
		"memo_given": memo_given,
		# -------- Owner --------
		"owners": owner_rows,

	}