# Copyright (c) 2025, NIT and contributors
# For license information, please see license.txt

# import frappe
from frappe.model.document import Document
# from gunthewari.utils.dwg_processing import convert_dwg_to_dxf

class Layout(Document):
	pass

# @frappe.whitelist()
# def test_convert(layout_name):
#     layout = frappe.get_doc("Layout", layout_name)

#     dwg_path = frappe.get_site_path(
#         "private", "files", layout.dwg_file
#     )

#     dxf_path = convert_dwg_to_dxf(
#         dwg_path,
#         "/tmp/dxf_output"
#     )

#     return dxf_path
