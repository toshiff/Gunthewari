import frappe
import csv
import os


def get_gunthewari_doctypes():
    """
    Get all DocTypes from Gunthewari module
    """
    return frappe.get_all(
        "DocType",
        filters={"module": "Gunthewari"},
        pluck="name"
    )


def get_gunthewari_links(include_external=True):
    """
    Extract relationships (Link + Child Table)
    """
    doctypes = get_gunthewari_doctypes()
    edges = []

    for dt in doctypes:
        try:
            meta = frappe.get_meta(dt)
        except Exception:
            continue

        for field in meta.fields:

            # 🔗 Link fields
            if field.fieldtype == "Link" and field.options:
                if include_external or field.options in doctypes:
                    edges.append({
                        "from": dt,
                        "to": field.options,
                        "type": "Link",
                        "field": field.fieldname
                    })

            # 👶 Child Table
            if field.fieldtype == "Table" and field.options:
                edges.append({
                    "from": dt,
                    "to": field.options,
                    "type": "Child Table",
                    "field": field.fieldname
                })

            # 🔄 Dynamic Link
            if field.fieldtype == "Dynamic Link":
                edges.append({
                    "from": dt,
                    "to": f"Dynamic:{field.options}",
                    "type": "Dynamic Link",
                    "field": field.fieldname
                })

    return edges


def export_gunthewari_links():
    """
    Export relationships to CSV
    """
    data = get_gunthewari_links()

    # Save in site folder
    file_path = os.path.join(frappe.get_site_path(), "public", "files", "gunthewari_links.csv")

    with open(file_path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["from", "to", "type", "field"])
        writer.writeheader()
        writer.writerows(data)

    print("\n✅ File generated at:")
    print(file_path)

    return file_path