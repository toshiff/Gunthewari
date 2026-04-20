import frappe
from .response import table_response, chart_response


def execute_intent(intent):
    intent_name = intent.get("intent")

    # 🔹 COUNT ALL PLOTS
    if intent_name == "plot_count":
        count = frappe.db.count("Plot")
        return {
            "type": "text",
            "message": f"Total number of plots: {count}"
        }

    # 🔹 COUNT RESERVED PLOTS
    if intent_name == "reserved_plot_count":
        count = frappe.db.count("Plot Reservation CT")
        return {
            "type": "text",
            "message": f"Total reserved plots: {count}"
        }

    # 🔹 LAYOUT WISE SUMMARY TABLE
    if intent_name == "layout_plot_summary":
        return layout_wise_plot_count()

    # 🔹 PLOTS IN A SPECIFIC LAYOUT
    if intent_name == "plots_in_layout":
        layout = intent.get("layout")
        plots = frappe.get_all(
            "Plot",
            filters={"layout": layout},
            fields=["name", "status", "area"],
            limit_page_length=20
        )
        return table_response(
            title=f"Plots in Layout {layout}",
            columns=["Plot", "Status", "Area"],
            rows=[[p.name, p.status, p.area] for p in plots]
        )

    # 🔹 PLOT STATUS PIE CHART
    if intent_name == "plot_status_chart":
        data = frappe.db.sql("""
            SELECT plot_status, COUNT(*) AS total
            FROM `tabPlot`
            GROUP BY plot_status
        """, as_dict=True)

        return chart_response(
            title="Plot Status Distribution",
            chart_type="pie",
            labels=[d.plot_status for d in data],
            values=[d.total for d in data]
        )

    # 🔹 LAYOUT APPLICATION STATUS PIE CHART ✅ FIXED INDENTATION
    if intent_name == "layout_application_status_chart":
        data = frappe.db.sql("""
            SELECT workflow_state, COUNT(*) AS total
            FROM `tabLayout Application`
            GROUP BY workflow_state
        """, as_dict=True)

        return chart_response(
            title="Layout Application Status Distribution",
            chart_type="pie",
            labels=[d.workflow_state for d in data],
            values=[d.total for d in data]
        )

    # 🔹 LAYOUT APPLICATION STATUS SUMMARY (TEXT)
    if intent_name == "layout_application_status":
        data = frappe.db.sql("""
            SELECT workflow_state, COUNT(*) AS total
            FROM `tabLayout Application`
            GROUP BY workflow_state
        """, as_dict=True)

        summary = ", ".join(
            f"{d.workflow_state}: {d.total}" for d in data
        )

        return {
            "type": "text",
            "message": f"Layout application status summary → {summary}"
        }

    # 🔹 FALLBACK (ALWAYS LAST)
    return {
        "type": "text",
        "message": "Unsupported intent"
    }


def layout_wise_plot_count():
    data = frappe.db.sql("""
        SELECT layout, COUNT(*) AS total
        FROM `tabPlot`
        GROUP BY layout
        LIMIT 5
    """, as_dict=True)

    return table_response(
        title="Layout wise plot count",
        columns=["Layout", "Plots"],
        rows=[[d.layout, d.total] for d in data]
    )
