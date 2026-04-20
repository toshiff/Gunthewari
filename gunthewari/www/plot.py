import frappe

def get_context(context):

    context.no_cache = 1

    name = frappe.request.path.split("/")[-1]

    if not frappe.db.exists("Plot", name):
        context.plot = None
        return

    plot = frappe.get_doc("Plot", name)

    layout = None
    if plot.layout:
        layout = frappe.get_doc("Layout", plot.layout)

    # Fetch demand code
    demand = frappe.db.get_value(
        "Plot Demand",
        {
            "plot_id": plot.name,
            "is_advice_note": 0,
            "is_cleared_manually": 0,
            "is_deposited_amount": 0,
            "deleted": 0,
            "payment_status": "Paid",
            "total_final_amount_6": ["!=", 0]
        },
        "name"
    )

    context.plot = plot
    context.layout = layout
    context.demand_code = demand