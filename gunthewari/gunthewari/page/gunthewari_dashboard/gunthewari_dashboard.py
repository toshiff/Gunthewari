import frappe

@frappe.whitelist()
def get_kpi_counts(filters=None):
    conditions = ""
    values = {}

    if filters:
        filters = frappe.parse_json(filters)

        if filters.get("mouza"):
            conditions += " AND mouza = %(mouza)s"
            values["mouza"] = filters["mouza"]

        if filters.get("from_date"):
            conditions += " AND creation >= %(from_date)s"
            values["from_date"] = filters["from_date"]

        if filters.get("to_date"):
            conditions += " AND creation <= %(to_date)s"
            values["to_date"] = filters["to_date"]

    data = frappe.db.sql(f"""
        SELECT workflow_state, COUNT(*) count
        FROM `tabLayout Application`
        WHERE docstatus < 2 {conditions}
        GROUP BY workflow_state
    """, values, as_dict=True)

    return data

@frappe.whitelist()
def get_layout_by_mouza():
    return frappe.db.sql("""
        SELECT
            mouza_name,
            COUNT(name) AS total
        FROM `tabLayout`
        WHERE
            docstatus < 2
            AND mouza IS NOT NULL
            AND mouza != ''
        GROUP BY mouza
        HAVING COUNT(name) > 0
        ORDER BY total DESC
        LIMIT 10
    """, as_dict=True)
@frappe.whitelist()
def get_plot_kpis():

    # Reserved Plots (from Plot doctype)
    plot_data = frappe.db.sql("""
        SELECT
            SUM(CASE WHEN is_reserved = 1 THEN 1 ELSE 0 END) AS reserved_count
        FROM `tabPlot`
        WHERE docstatus < 2
    """, as_dict=True)

    # Regularized Layouts (from Layout doctype)
    layout_data = frappe.db.sql("""
        SELECT
            SUM(CASE WHEN is_regularized = 1 THEN 1 ELSE 0 END) AS regularized_count
        FROM `tabLayout`
        WHERE docstatus < 2
    """, as_dict=True)

    return {
        "reserved_count": plot_data[0].get("reserved_count", 0) if plot_data else 0,
        "regularized_count": layout_data[0].get("regularized_count", 0) if layout_data else 0
    }
@frappe.whitelist()
def get_master_counts():
    return {
        "plot_count": frappe.db.count("Plot"),
        "layout_count": frappe.db.count("Layout"),
        "mouza_count": frappe.db.count("Mouza"),
        "division_count": frappe.db.count("Division")
    }
