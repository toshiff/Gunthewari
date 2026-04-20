import frappe


@frappe.whitelist()
def get_application_progress(applicant_id):

    plots = frappe.db.get_all(
        "Plot",
        filters={"applicant_id": applicant_id, "enabled": 1},
        fields=["name", "layout", "is_reserved", "is_regularized"]
    )

    if not plots:
        return []

    result = []

    for plot in plots:
        steps = get_plot_progress(plot)

        result.append({
            "plot_id": plot.name,
            "steps": steps
        })

    return result


# ======================================================
# PER PLOT PROGRESS
# ======================================================

def get_plot_progress(plot):

    steps = [
        {"label": "Plot Generation"},
        {"label": "Layout Allotment"},
        {"label": "Blockage"},
        {"label": "Demand Generation"},
        {"label": "Demand Verification"},
        {"label": "RL Generated"}
    ]

    # ======================================================
    # STEP 2 — Layout
    # ======================================================

    if not plot.layout or not frappe.db.exists("Layout", plot.layout):
        return mark_steps(steps, 1)

    # ======================================================
    # STEP 3 — Blockage
    # ======================================================

    memo_issue = frappe.db.count(
        "Plot Memo CT",
        {
            "parent": plot.name,
            "parenttype": "Plot",
            "compliance": "No"
        }
    ) > 0

    if plot.is_reserved or memo_issue:

        reason_list = []

        if plot.is_reserved:
            reason_list.append("Plot is reserved")

        if memo_issue:
            reason_list.append("Memo non-compliance")

        for s in steps:
            if s["label"] == "Blockage":
                s["blockage_details"] = {
                    "memo_issue": memo_issue,
                    "is_reserved": bool(plot.is_reserved),
                    "reason": ", ".join(reason_list)
                }

        return mark_steps(steps, 2, state="blocked")

    # ======================================================
    # STEP 4 — Demand Generation
    # ======================================================

    dg_doc = frappe.db.get_value(
        "Demand Generation",
        {"plot_id": plot.name},
        ["name", "mutation_charges"],
        as_dict=True
    )

    if not dg_doc:
        return mark_steps(steps, 3)

    # ======================================================
    # STEP 5 — Demand Verification
    # ======================================================

    dv_doc = frappe.db.get_value(
        "Demand Verification",
        {"plot_id": plot.name},
        ["workflow_state"],
        as_dict=True
    )

    if not dv_doc:
        return mark_steps(steps, 4)

    if dv_doc.workflow_state == "Submitted":
        return mark_steps(steps, 4, state="current")

    if dv_doc.workflow_state != "Approved":
        return mark_steps(steps, 4)

    # ======================================================
    # INSERT MUTATION STEP (AFTER DV, BEFORE RL)
    # Based on Demand Generation.mutation_charges
    # ======================================================

    if dg_doc.mutation_charges == 1:

        dv_index = next(
            (i for i, s in enumerate(steps)
             if s["label"] == "Demand Verification"),
            None
        )

        if dv_index is not None:
            steps.insert(dv_index + 1, {"label": "Plot Mutation"})

    # ======================================================
    # STEP — Mutation Progress (only if inserted)
    # ======================================================

    mutation_index = next(
        (i for i, s in enumerate(steps)
         if s["label"] == "Plot Mutation"),
        None
    )

    if mutation_index is not None:

        mutation_state = frappe.db.get_value(
            "Plot Mutation",
            {"plot_id": plot.name},
            "workflow_state"
        )

        if not mutation_state:
            return mark_steps(steps, mutation_index)

        if mutation_state == "Submitted":
            return mark_steps(steps, mutation_index, state="current")

        if mutation_state != "Approved":
            return mark_steps(steps, mutation_index)

    # ======================================================
    # STEP — RL Generated
    # ======================================================

    if not plot.is_regularized:
        return mark_steps(steps, len(steps) - 1)

    return mark_steps(steps, len(steps))


# ======================================================
# MARK STEPS
# ======================================================

def mark_steps(steps, current_index, state="current"):

    for i, s in enumerate(steps):

        if i < current_index:
            s["status"] = "done"

        elif i == current_index:
            s["status"] = state

        else:
            s["status"] = "pending"

    return steps
