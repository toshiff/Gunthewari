# import frappe
# import json
# from pypika.functions import Count

# @frappe.whitelist()
# def search_plots(page=1, page_size=20, **filters):
# 	page = int(page)
# 	page_size = int(page_size)

# 	plot_id_filter = filters.get("name") or filters.get("plot_id")

# 	Plot = frappe.qb.DocType("Plot")

# 	start = (page - 1) * page_size
# 	Layout = frappe.qb.DocType("Layout")

# 	division = filters.get("division")

# 	allowed_fields = ['name', 'mouza', 'layout', 'mobile_number']
# 	conditions = [
# 		Plot.is_reserved == 0,
# 		Plot.enabled == 1
# 	]

# 	for field, value in filters.items():
# 		if value and field in allowed_fields:
# 			conditions.append(getattr(Plot, field) == value)

# 	if not any(filters.values()):
# 		conditions.append(Plot.docstatus == 0)

# 	data_query = (
# 		frappe.qb.from_(Plot)
# 		.join(Layout).on(Layout.name == Plot.layout)
# 		.select(
# 			Plot.name.as_("plot_id"),
# 			Plot.plot_number,
# 			Plot.layout_name,
# 			Plot.mobile_number,
# 			Plot.plot_area,
# 			Plot.built_up_area,
# 			Plot.applicant_id,
# 		)
# 	)
# 	for condition in conditions:
# 		data_query = data_query.where(condition)
# 	if division:
# 		data_query = data_query.where(Layout.division == division)
		
# 	results = (
# 		data_query
# 		.orderby(Plot.modified, order=frappe.qb.desc)
# 		.limit(page_size)
# 		.offset(start)
# 		.run(as_dict=True)
# 	)

# 	filtered_results = []

# 	for row in results:
# 		plot_id = row["plot_id"]

# 		memo_rows = frappe.get_all(
# 			"Plot Memo CT",
# 			filters={
# 				"parent": plot_id,
# 				"parenttype": "Plot"
# 			},
# 			fields=["compliance"]
# 		)

# 		has_uncleared = any(m.compliance == "No" for m in memo_rows)

# 		if has_uncleared:
# 			if plot_id_filter and plot_id_filter == plot_id:
# 				frappe.throw(
# 					f"Uncleared memo pending for Plot ID: {plot_id}"
# 				)

# 			continue

# 		filtered_results.append(row)


# 	count_query = (
# 		frappe.qb.from_(Plot)
# 		.join(Layout).on(Layout.name == Plot.layout)
# 		.select(Count("*"))
# 	)

# 	for condition in conditions:
# 		count_query = count_query.where(condition)

# 	if division:
# 		count_query = count_query.where(Layout.division == division)

# 	total_results = count_query.run()[0][0]

# 	return {
# 		"results": filtered_results,
# 		"total_results": total_results
# 	}
import frappe
from pypika.functions import Count


@frappe.whitelist()
def search_plots(page=1, page_size=20, **filters):

	page = int(page)
	page_size = int(page_size)

	plot_id_filter = filters.get("name") or filters.get("plot_id")
	if plot_id_filter:

		plot_doc = frappe.db.get_value(
			"Plot",
			plot_id_filter,
			["name", "is_reserved", "layout"],
			as_dict=True
		)

		if not plot_doc:
			frappe.throw(f"Plot ID {plot_id_filter} not found")

		# Reserved plot validation
		if plot_doc.is_reserved:
			frappe.throw(f"Plot ID {plot_id_filter} is reserved")

		# Get layout division
		layout_division = frappe.db.get_value(
			"Layout",
			plot_doc.layout,
			"division"
		)
	Plot = frappe.qb.DocType("Plot")
	Layout = frappe.qb.DocType("Layout")

	start = (page - 1) * page_size

	division = filters.get("division")

	allowed_fields = ['name', 'layout', 'mobile_number']

	conditions = [
		Plot.is_reserved == 0,
		Plot.enabled == 1
	]

	for field, value in filters.items():
		if value and field in allowed_fields:
			conditions.append(getattr(Plot, field) == value)

	if not any(filters.values()):
		conditions.append(Plot.docstatus == 0)


	# ---------------------------------------------------
	# DIVISION USER PERMISSION
	# ---------------------------------------------------

	roles = frappe.get_roles()

	allowed_divisions = []

	if frappe.session.user != "Administrator" and "System Manager" not in roles:

		user_permissions = frappe.permissions.get_user_permissions(
			frappe.session.user
		)

		division_permissions = user_permissions.get("Division", [])

		allowed_divisions = [d["doc"] for d in division_permissions]

		# validate only when searching specific plot
		if plot_id_filter:
			if layout_division not in allowed_divisions:
				frappe.throw(
					f"Plot ID {plot_id_filter} belongs to another division."
				)
	# ---------------------------------------------------


	data_query = (
		frappe.qb.from_(Plot)
		.join(Layout).on(Layout.name == Plot.layout)
		.select(
			Plot.name.as_("plot_id"),
			Plot.plot_number,
			Plot.layout_name,
			Plot.mobile_number,
			Plot.plot_area,
			Plot.built_up_area,
			Plot.applicant_id,
		)
	)

	for condition in conditions:
		data_query = data_query.where(condition)


	# Filter by division from UI
	if division:
		data_query = data_query.where(Layout.division == division)


	# Apply user permission division filter
	if allowed_divisions:
		data_query = data_query.where(Layout.division.isin(allowed_divisions))


	results = (
		data_query
		.orderby(Plot.modified, order=frappe.qb.desc)
		.limit(page_size)
		.offset(start)
		.run(as_dict=True)
	)

	filtered_results = []

	for row in results:
		plot_id = row["plot_id"]

		memo_rows = frappe.get_all(
			"Plot Memo CT",
			filters={
				"parent": plot_id,
				"parenttype": "Plot"
			},
			fields=["compliance"]
		)

		has_uncleared = any(m.compliance == "No" for m in memo_rows)

		if has_uncleared:
			if plot_id_filter and plot_id_filter == plot_id:
				frappe.throw(
					f"Uncleared memo pending for Plot ID: {plot_id}"
				)
			continue

		filtered_results.append(row)


	count_query = (
		frappe.qb.from_(Plot)
		.join(Layout).on(Layout.name == Plot.layout)
		.select(Count("*"))
	)

	for condition in conditions:
		count_query = count_query.where(condition)

	if division:
		count_query = count_query.where(Layout.division == division)

	if allowed_divisions:
		count_query = count_query.where(Layout.division.isin(allowed_divisions))


	total_results = count_query.run()[0][0]

	return {
		"results": filtered_results,
		"total_results": total_results
	}