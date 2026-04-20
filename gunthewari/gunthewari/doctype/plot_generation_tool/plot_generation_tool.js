// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Plot Generation Tool", {
	refresh(frm){
		frm.set_df_property('plot_details', 'cannot_add_rows', true);
		frm.set_df_property('plot_details', 'cannot_delete_rows', true);
		frm.disable_save();    
		frm.fields_dict.get_details.$input.addClass('btn-primary');  
		breadcrumb_setting(frm);
		generate_plot_ids(frm);
		
	},
	onload(frm) {
		const today = frappe.datetime.get_today();
		const oneMonthAgo = frappe.datetime.add_months(today, -1);
	
		frm.set_value("to_date", today);
		frm.set_value("from_date", oneMonthAgo);
	},
	setup(frm){
		breadcrumb_setting(frm);
	},
	
	get_details(frm){
		const hasApplicants = frm.doc.applicants && frm.doc.applicants.length > 0;
		const hasDateRange = frm.doc.from_date && frm.doc.to_date;

		if (!hasApplicants && !hasDateRange) {
			frappe.msgprint({
				title: __("Missing Filters"),
				message: __("Please select Applicant IDs OR From Date and To Date."),
				indicator: "red"
			});
			return;
		}
		if (hasDateRange) {
			const fromDate = frappe.datetime.str_to_obj(frm.doc.from_date);
			const toDate = frappe.datetime.str_to_obj(frm.doc.to_date);

			if (fromDate > toDate) {
				frappe.msgprint({
					title: __("Invalid Date Range"),
					message: __("From Date cannot be greater than To Date."),
					indicator: "red"
				});
				return;
			}
		}
	
		frm.call({
			method: "gunthewari.gunthewari.doctype.plot_generation_tool.plot_generation_tool.get_plot_details",
			args: {
					plot_number: frm.doc.plot_number,
					applicants: frm.doc.applicants,
					from_date: frm.doc.from_date,
					to_date: frm.doc.to_date
				},
			freeze: true,
			freeze_message: __("Fetching plot details..."),
			callback(r) {
				frm.clear_table("plot_details");

				(r.message || []).forEach(d => {
					let row = frm.add_child("plot_details");
					row.plot_number = d.plot_number;
					row.plot_area = d.plot_area;
					row.built_up_area = d.built_up_area;
					row.application_id = d.application_id;
					row.sale_deed_date = d.sale_deed_date;

					row.mouza_name = d.layout_mouza;
					row.layout_name = d.layout_name_e;
				});

				frm.refresh_field("plot_details");

				if (!r.message || r.message.length === 0) {
					frappe.msgprint(__("No plot details found for selected filters."));
				}
			}
		});
	}

});
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}

function generate_plot_ids(frm){
	frm.add_custom_button(__("Generate Plot ID"), async function () {
		if (!frm.doc.plot_details || frm.doc.plot_details.length === 0) {
			frappe.msgprint(__("No Plot Numbers are present to generate Plot ID"));
			return;
		}
		let selected_rows = frm.fields_dict.plot_details.grid.get_selected_children();

		if (!selected_rows || selected_rows.length === 0) {
			frappe.msgprint(__("Please select at least one row using left checkbox."));
			return;
		}

		let rows = selected_rows.map(row => ({
			plot_number: row.plot_number,
			applicant_id: row.application_id,
			plot_area: row.plot_area,
			built_up_area: row.built_up_area,
			sale_deed_date: row.sale_deed_date
		}));
		frappe.call({
			method: "gunthewari.gunthewari.doctype.plot_generation_tool.plot_generation_tool.generate_selected_plots",
			args: {
				plot_number: frm.doc.plot_number,
				applicant_id: frm.doc.application_id,
				plot_area: frm.doc.plot_area,
				built_up_area: frm.doc.built_up_area,
				sale_deed_date: frm.doc.sale_deed_date,
				rows: rows
			},
			freeze: true,
			freeze_message: __("Generating Plot Id(s)..."),
			callback(r) {

				frm.reload_doc();

				let d = new frappe.ui.Dialog({
					title: __("Plot IDs Generated Successfully"),
					size: "large",
					fields: [
						{
							fieldtype: "HTML",
							fieldname: "msg"
						}
					],
					primary_action_label: __("OK"),
					primary_action() {
						d.hide();
						frappe.set_route("app/gunthewari");
					}
				});

				// Inject server HTML response
				d.fields_dict.msg.$wrapper.html(`
					<div style="color:#2e7d32;font-weight:500;">
						${r.message || __("Plot Id(s) Generated successfully.")}
					</div>
				`);

				d.show();
			}

		});
	});
	frm.custom_buttons[__("Generate Plot ID")].removeClass("btn-default").addClass("btn-primary");
}