import frappe

@frappe.whitelist()
def get_workflow_state_data(filters=None):
    conditions = ""
    values = {}

    if filters:
        filters = frappe.parse_json(filters)
        if filters.get("from_date"):
            conditions += " AND creation >= %(from_date)s"
            values["from_date"] = filters["from_date"]
        if filters.get("to_date"):
            conditions += " AND creation <= %(to_date)s"
            values["to_date"] = filters["to_date"]

    data = frappe.db.sql(f"""
        SELECT workflow_state, COUNT(*) as count
        FROM `tabLayout Application`
        WHERE docstatus < 2 {conditions}
        GROUP BY workflow_state
    """, values, as_dict=True)

    labels = [d.workflow_state or "Unknown" for d in data]
    values = [d.count for d in data]

    return {
        "labels": labels,
        "values": values
    }

@frappe.whitelist()
def get_gun_application_kpis():
    data = frappe.db.sql("""
        SELECT
            COUNT(*) as total,
            SUM(CASE WHEN issubmit = 1 THEN 1 ELSE 0 END) as submitted,
            SUM(CASE WHEN is_ack = 1 THEN 1 ELSE 0 END) as acknowledged,
            SUM(CASE WHEN issubmit = 0 THEN 1 ELSE 0 END) as pending
        FROM `tabGUN Application`
        WHERE docstatus < 2
    """, as_dict=True)
    return data[0] if data else {}

@frappe.whitelist()
def get_plot_regularization_kpis():
    data = frappe.db.sql("""
        SELECT
            COUNT(*) as total_plots,
            SUM(CASE WHEN is_regularized = 1 THEN 1 ELSE 0 END) as regularized,
            SUM(CASE WHEN is_regularized = 0 THEN 1 ELSE 0 END) as pending,
            SUM(CASE WHEN is_reserved = 1 THEN 1 ELSE 0 END) as reserved
        FROM `tabPlot`
        WHERE docstatus < 2
    """, as_dict=True)
    return data[0] if data else {}

@frappe.whitelist()
def get_layout_by_division():
    return frappe.db.sql("""
        SELECT
            division_name as division,
            COUNT(name) AS total
        FROM `tabLayout`
        WHERE
            docstatus < 2
            AND division IS NOT NULL
        GROUP BY division
        ORDER BY total DESC
    """, as_dict=True)

@frappe.whitelist()
def get_recent_layout_applications():
    return frappe.get_all("Layout Application",
        fields=["name", "layout_name", "workflow_state", "creation"],
        limit=5,
        order_by="creation desc"
    )

@frappe.whitelist()
def get_recent_regularized_plots():
    return frappe.get_all("Plot",
        fields=["name", "plot_number", "layout_name", "modified"],
        filters={"is_regularized": 1},
        limit=5,
        order_by="modified desc"
    )

@frappe.whitelist()
def get_regularization_by_mouza(division=None):
    conditions = ""
    values = {}

    # Safe filter handling (NO SQL injection)
    if division:
        conditions += " AND m.division = %(division)s"
        values["division"] = division

    # Fetch limited sorted data (performance optimized)
    data = frappe.db.sql(f"""
        SELECT
            m.mouza_in_english AS mouza,
            COUNT(p.name) AS total
        FROM `tabPlot` p
        JOIN `tabMouza` m ON p.mouza = m.name
        WHERE
            p.is_regularized = 1
            AND p.docstatus < 2
            {conditions}
        GROUP BY m.mouza_in_english
        ORDER BY total DESC
        LIMIT 50
    """, values, as_dict=True)

    # Handle empty case
    if not data:
        return []

    # Top N + Others logic
    TOP_N = 10

    if len(data) > TOP_N:
        top_data = data[:TOP_N]
        others_total = sum((d.get("total") or 0) for d in data[TOP_N:])
        
        top_data.append({
            "mouza": "Others",
            "total": others_total
        })

        return top_data

    return data

@frappe.whitelist()
def get_master_counts():
    return {
        "plot_count": frappe.db.count("Plot"),
        "layout_count": frappe.db.count("Layout"),
        "mouza_count": frappe.db.count("Mouza"),
        "division_count": frappe.db.count("Division")
    }

@frappe.whitelist()
def get_plot_layout_data():
    plot_count_with_rl = frappe.db.count("Plot",{
        "is_regularized": 1
    })
    plot_count_without_rl = frappe.db.count("Plot",{
        "is_regularized": 0
    })
    reserved_plots = frappe.db.count("Plot",{
        "is_reserved": 1
    })
    unreserved_plots = frappe.db.count("Plot",{
        "is_reserved": 0
    })
    layout_count = frappe.db.count("Layout", {
        "is_regularized": 1
    })
    unregistered_layout_count = frappe.db.count("Layout", {
        "is_regularized": 0
    })
    reserved_layout_count = frappe.db.count("Layout", {
        "is_reserved": 1
    })
    unreserved_layout_count = frappe.db.count("Layout", {
        "is_reserved": 0
    })
    return {
        "labels": ["Plots With RL", "Plots Without RL", "Reserved Plots", "Unreserved Plots", "Regularized Layouts", "Unregistered Layouts", "Reserved Layouts", "Unreserved Layouts"],
        "values": [plot_count_with_rl, plot_count_without_rl, reserved_plots, unreserved_plots, layout_count, unregistered_layout_count,
        reserved_layout_count,unreserved_layout_count]
    }
