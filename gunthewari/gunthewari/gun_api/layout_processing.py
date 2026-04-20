import frappe
from gunthewari.gunthewari.plot_diagram_utils.dwg_processing import convert_dwg_to_dxf
from gunthewari.gunthewari.plot_diagram_utils.plot_extractor import extract_plots_from_dxf
import os
import ezdxf
# @frappe.whitelist()
# def test_convert(layout_name):

#     layout = frappe.get_doc("Layout", layout_name)

#     if not layout.dwg_file:
#         frappe.throw("No DWG file attached")

#     # ✅ Convert URL path → actual disk path
#     dwg_path = frappe.get_site_path(
#         "private",
#         "files",
#         os.path.basename(layout.dwg_file)
#     )

#     if not os.path.exists(dwg_path):
#         frappe.throw(f"File not found: {dwg_path}")

#     dxf_path = convert_dwg_to_dxf(
#         dwg_path,
#         "/tmp/dxf_output"
#     )

#     return dxf_path

# import frappe
# import os
# from gunthewari.utils.dwg_processing import convert_dwg_to_dxf
# from gunthewari.utils.plot_extractor import extract_plots_from_dxf

@frappe.whitelist()
def process_layout(layout_name):

    layout = frappe.get_doc("Layout", layout_name)

    if not layout.dwg_file:
        frappe.throw("No DWG file attached")

    # ---- Get actual DWG path ----
    dwg_path = frappe.get_site_path(
        "private",
        "files",
        os.path.basename(layout.dwg_file)
    )

    # ---- Convert to DXF ----
    dxf_path = convert_dwg_to_dxf(
        dwg_path,
        "/tmp/dxf_output"
    )

    # ---- Extract plots ----
    plots = extract_plots_from_dxf(
        dxf_path,
        "/tmp/plots_output"
    )

    updated = []
    not_found = []

    for p in plots:

        plot_no = str(p["plot_number"]).strip()

        # 🔎 Find existing Plot record
        existing_plot = frappe.db.get_value(
            "Plot",
            {
                "layout": layout_name,
                "plot_number": plot_no
            },
            "name"
        )

        if not existing_plot:
            not_found.append(plot_no)
            continue

        # ---- Upload SVG as File ----
        with open(p["svg_path"], "rb") as f:
            content = f.read()

        file_doc = frappe.get_doc({
            "doctype": "File",
            "file_name": f"plot_{plot_no}.svg",
            "is_private": 1,
            "attached_to_doctype": "Plot",
            "attached_to_name": existing_plot,
            "content": content
        }).insert(ignore_permissions=True)

        # ---- Update Plot record ----
        frappe.db.set_value(
            "Plot",
            existing_plot,
            {
                "diagram_file": file_doc.file_url,
                "geometry_wkt": p["geometry_wkt"]
            }
        )

        updated.append(existing_plot)

    frappe.db.commit()

    return {
        "plots_updated": len(updated),
        "plot_ids": updated,
        "not_found_plot_numbers": not_found
    }
