# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class MemoCompliance(Document):
	pass

@frappe.whitelist()
def get_plot_memo_details(plot_id):
	"""
	Fetch Plot Memo CT rows from Plot
	and return them for Memo Compliance
	"""
	if not plot_id:
		frappe.throw("Please select Plot")

	plot_doc = frappe.get_doc("Plot", plot_id)

	if not plot_doc.plot_memo:
		return []

	rows = []

	for d in plot_doc.plot_memo:
		rows.append({
			"source_row_id": d.name,  # IMPORTANT
			"memo_date": d.memo_date,
			"memo_proof": d.memo_proof,
			"event": d.event,
			"remarks": d.remarks,
			"memo_given_by": d.memo_given_by,
			"compliance": d.compliance,
			"document_attachment": d.document_attachment,
		})


	return rows

@frappe.whitelist()
def update_plot_compliance(plot_id, memo_rows):
	print("\n\n\nupdate_plot_compliance")
	if not plot_id:
		frappe.throw("Plot not selected")

	memo_rows = frappe.parse_json(memo_rows)

	plot_doc = frappe.get_doc("Plot", plot_id)

	# Map Plot child rows by row ID
	row_map = {d.name: d for d in plot_doc.plot_memo}

	updated = 0

	for idx, r in enumerate(memo_rows, start=1):

		source_row_id = r.get("source_row_id")
		compliance = r.get("compliance")
		document_attachment = r.get("document_attachment")

		# ===============================
		# VALIDATION
		# ===============================

		if compliance == "Yes" and not document_attachment:
			frappe.throw(
				f"Row {idx}: Document Attachment is mandatory when Compliance is Yes"
			)

		# ===============================
		# UPDATE MATCHING ROW
		# ===============================

		if source_row_id in row_map:
			row_map[source_row_id].compliance = compliance
			row_map[source_row_id].document_attachment = document_attachment
			updated += 1

	plot_doc.save(ignore_permissions=True)
	frappe.db.commit()

	return f"{updated} record(s) updated successfully"
