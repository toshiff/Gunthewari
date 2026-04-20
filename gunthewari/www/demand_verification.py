import frappe

def get_context(context):

    name = frappe.request.path.split("/")[-1]

    demand = frappe.db.get_value(
        "Demand Verification",
        name,
        ["name", "plot_id", "plot_area_sq_mtr"],
        as_dict=True
    )

    if not demand:
        context.plot = None
        return context

    plot = frappe.get_doc("Plot", demand.plot_id)

    layout = frappe.get_doc("Layout", plot.layout)

    context.plot = plot
    context.demand = demand
    context.name = name
    context.layout = layout