import frappe
from datetime import datetime
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from gunthewari.gunthewari.doctype.demand_generation.demand_generation import download_demand_print


# Fetches a list of demand generations based on filters
@frappe.whitelist()
def get_demand_list(page=1, page_size=20, **kwargs):
    try:
        page = int(page)
        page_size = int(page_size)
        start = (page - 1) * page_size

        Plot = frappe.qb.DocType("Plot")
        Layout = frappe.qb.DocType("Layout")
        DemandGen = frappe.qb.DocType("Demand Generation")

        conditions = []

        if kwargs.get("plot_id"):
            conditions.append(Plot.name == kwargs["plot_id"])

        if kwargs.get("layout"):
            conditions.append(Plot.layout == kwargs["layout"])

        if kwargs.get("mouza"):
            conditions.append(Layout.mouza == kwargs["mouza"])

        # 🔹 MAIN QUERY
        query = (
            frappe.qb.from_(Plot)
            .join(Layout).on(Layout.name == Plot.layout)
            .join(DemandGen).on(DemandGen.plot_id == Plot.name)
            .select(
                Plot.name.as_("plot_id"),
                Plot.plot_number,
                Layout.layout_name_in_eng,
                Layout.mouza_name,
                Layout.division_name,
                DemandGen.name.as_("demand_note")
            )
        )

        for c in conditions:
            query = query.where(c)

        results = (
            query
            .orderby(Plot.modified, order=frappe.qb.desc)
            .limit(page_size)
            .offset(start)
            .run(as_dict=True)
        )

        # 🔹 COUNT QUERY
        from pypika.functions import Count

        count_query = (
            frappe.qb.from_(Plot)
            .join(Layout).on(Layout.name == Plot.layout)
            .join(DemandGen).on(DemandGen.plot_id == Plot.name)
            .select(Count(Plot.name))
        )

        for c in conditions:
            count_query = count_query.where(c)

        total_results = count_query.run()[0][0]

        return {
            "results": results,
            "total_results": total_results
        }

    except Exception:
        gun_log_error("get_demand_list", frappe.get_traceback())




@frappe.whitelist()
def download_demand_wrapper(document_name, language=None):
    try:
        return download_demand_print(document_name=document_name, language=language)

    except Exception:
        gun_log_error("download_demand_wrapper", frappe.get_traceback())
        frappe.throw("Download failed")