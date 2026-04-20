# import frappe

# @frappe.whitelist()
# def get_doctype_links(doctype):
#     meta = frappe.get_meta(doctype)
#     links = []

#     # Forward links
#     for field in meta.fields:
#         if field.fieldtype == "Link":
#             links.append({
#                 "field": field.fieldname,
#                 "linked_doctype": field.options,
#                 "type": "Link"
#             })

#         elif field.fieldtype == "Table":
#             links.append({
#                 "field": field.fieldname,
#                 "linked_doctype": field.options,
#                 "type": "Child Table"
#             })

#     return links


# @frappe.whitelist()
# def get_module_doctypes(module="Gunthewari"):
#     return frappe.get_all("DocType", filters={"module": module}, pluck="name")
import frappe

@frappe.whitelist()
def get_doctype_links(doctype):
    meta = frappe.get_meta(doctype)
    links = []

    # 🔹 1. Forward Links (existing)
    for field in meta.fields:
        if field.fieldtype == "Link":
            links.append({
                "field": field.fieldname,
                "linked_doctype": field.options,
                "type": "Link"
            })

        elif field.fieldtype == "Table":
            links.append({
                "field": field.fieldname,
                "linked_doctype": field.options,
                "type": "Child Table"
            })

    # 🔥 2. If current doctype is CHILD TABLE → find parent
    if meta.istable:
        parents = frappe.get_all(
            "DocField",
            filters={
                "fieldtype": "Table",
                "options": doctype
            },
            fields=["parent", "fieldname"]
        )

        for p in parents:
            links.append({
                "field": p.fieldname,
                "linked_doctype": p.parent,
                "type": "Parent Table"
            })

    return links


@frappe.whitelist()
def get_module_doctypes(module="Gunthewari"):
    return frappe.get_all("DocType", filters={"module": module}, pluck="name")