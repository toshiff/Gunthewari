# Copyright (c) 2026, NIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe import _
from gunthewari.gunthewari.utils.gun_controller import gun_log_error

class PlotAttribute(Document):
	pass

@frappe.whitelist()
def update_plot_details(
    plot_id,
    plot_type = None,
    plot_number = None,
    sale_deed_date=None,
    plot_area=None,
    built_up_area=None,
    owner_details=None,
    plot_area_sq_ft=None,
    plot_area_sq_mtr=None,
    construction_area_sq_ft=None,
    construction_area_sq_mtr=None):

    try:
        if not plot_id:
            frappe.throw(_("Plot ID is mandatory"))

        # if not frappe.has_permission("Plot", "write"):
        #     frappe.throw(_("You do not have permission to update Plot"))
        
        # ---------------- CHECK ACTIVE DEMANDS ----------------
        existing_demand = frappe.db.exists(
            "Demand Verification",
            {
                "plot_id": plot_id,
                "is_cancelled": 0,
                "workflow_state": ["!=", "Rejected"]
            }
        )

        if existing_demand:
            frappe.throw(_(
                "Plot cannot be updated because an active Demand exists "
                "(Please Cancel the Demand if you wish to update the Plot Attribute)."
            ))

        plot = frappe.get_doc("Plot", plot_id)

        roles = frappe.get_roles()

        if frappe.session.user != "Administrator" and "System Manager" not in roles:

            layout_division = frappe.db.get_value(
                "Layout",
                plot.layout,
                "division"
            )

            allowed_divisions_raw = frappe.permissions.get_user_permissions(
                frappe.session.user
            ).get("Division", [])

            allowed_divisions = [d["doc"] for d in allowed_divisions_raw]

            if not allowed_divisions:
                frappe.throw(_("You do not have division permission."))

            if str(layout_division) not in allowed_divisions:
                frappe.throw(_("You are not allowed to update plots in this division."))

        # ---------------- UPDATE PLOT FIELDS ----------------
        plot.sale_deed_date = sale_deed_date
        plot.plot_number = plot_number
        plot.plot_area = plot_area
        plot.construction_area = built_up_area
        plot.plot_type = plot_type
        plot.sale_deed_plot_area = plot_area_sq_mtr
        plot.sale_deed_construction_area = construction_area_sq_mtr

        if isinstance(owner_details, str):
            owner_details = frappe.parse_json(owner_details)

        plot.set("owner_details", [])

        for row in owner_details or []:
            f_name = (row.get("first_name") or row.get("f_name") or "").strip()
            m_name = (row.get("middle_name") or row.get("m_name") or "").strip()
            s_name = (row.get("last_name") or row.get("sur_name") or "").strip()

            owner_name = " ".join(
                filter(None, [f_name, m_name, s_name])
            ).upper()

            plot.append("owner_details", {
                "f_name": f_name,
                "m_name": m_name,
                "sur_name": s_name,
                "owner_name": owner_name,
                "address": row.get("address")
            })


        plot.save(ignore_permissions=True)

        return {
            "status": "success",
            "message": _("Plot Details Updated Successfully"),
            "plot": plot.name,
        }

    except Exception:
        gun_log_error("update_plot_details", frappe.get_traceback())
        raise 
