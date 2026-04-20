import frappe
from frappe import _
import openpyxl
from io import BytesIO
from gunthewari.gunthewari.utils.gun_controller import gun_log_error
from frappe.query_builder import DocType
from pypika.functions import Count
from frappe.query_builder import functions as fn
from datetime import datetime

@frappe.whitelist()
def download_demand_print(plot_id, language=None):

    current_language = frappe.local.lang

    try:

        if language:
            frappe.local.lang = language

        plot = frappe.get_doc("Plot", plot_id)

        layout = frappe.get_doc("Layout", plot.layout)

        plot_demand = frappe.get_all(
            "Plot Demand",
            filters={"plot_id": plot_id},
            fields=["*"]
        )
        verification_name = frappe.db.get_value(
            "Demand Verification",
            {"plot_id": plot_id},
            "name"
        )

        verification = frappe.get_doc("Demand Verification", verification_name)

        # Fetch child table conditions
        conditions_list = []
        for row in verification.selected_conditions:
            conditions_list.append(row.conditions_in_mar)
            
        today = datetime.today().strftime('%d-%m-%Y')

        html = frappe.render_template(
            "gunthewari/templates/pdf_template/gun_final_demand.html",
            {
                "plot": plot,
                "layout": layout,
                "demand": plot_demand[0] if plot_demand else {},
                "verification": verification,
                "today": today,
                "lang": frappe.local.lang,
                "conditions_list": conditions_list
            }
        )

        pdf = frappe.utils.pdf.get_pdf(html, {"page-size": "Legal"})

        frappe.local.response.filename = f"Demand_{plot_id}.pdf"
        frappe.local.response.filecontent = pdf
        frappe.local.response.type = "download"

    except Exception:
        frappe.log_error(frappe.get_traceback(), "download_demand_print")
        frappe.throw(_("PDF Generation Failed"))

    finally:
        frappe.local.lang = current_language
        

@frappe.whitelist()
def download_demand(page=1, page_size=20, **kwargs):
    try:
        page = int(page)
        page_size = int(page_size)
        start = (page - 1) * page_size

        Plot = DocType("Plot")
        Layout = DocType("Layout")
        PlotDemand = DocType("Plot Demand")

        conditions = [
            Plot.is_merged == 0,
            PlotDemand.deleted == 0
        ]

        if kwargs.get("plot_id"):
            conditions.append(Plot.name == kwargs["plot_id"])

        if kwargs.get("layout"):
            conditions.append(Plot.layout == kwargs["layout"])

        if kwargs.get("mouza"):
            conditions.append(Layout.mouza == kwargs["mouza"])

        roles = frappe.get_roles()

        if frappe.session.user != "Administrator" and "System Manager" not in roles:

            allowed_divisions_raw = frappe.permissions.get_user_permissions(
                frappe.session.user
            ).get("Division", [])

            allowed_divisions = [d["doc"] for d in allowed_divisions_raw]

            if allowed_divisions:
                conditions.append(Layout.division.isin(allowed_divisions))
            else:
                conditions.append(Layout.division == "__no_access__")

        data_query = (
            frappe.qb.from_(Plot)
            .join(Layout).on(Layout.name == Plot.layout)
            .join(PlotDemand).on(PlotDemand.plot_id == Plot.name)
            .select(
                Plot.name.as_("plot_id"),
                Plot.plot_number,
                Plot.layout,
                Layout.layout_name_in_eng,
                Layout.mouza_name,
                Layout.division_name,
                PlotDemand.name.as_("demand_note")
            )
        )
        for c in conditions:
            data_query = data_query.where(c)
        results = (
            data_query
            .orderby(Plot.modified, order=frappe.qb.desc)
            .limit(page_size)
            .offset(start)
            .run(as_dict=True)
        )

        count_query = (
            frappe.qb.from_(Plot)
            .join(Layout).on(Layout.name == Plot.layout)
            .join(PlotDemand).on(PlotDemand.plot_id == Plot.name)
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
        gun_log_error("download_demand", frappe.get_traceback())
