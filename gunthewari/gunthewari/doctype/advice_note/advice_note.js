// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Advice Note", {
	refresh(frm) {
        frm.disable_save();
        breadcrumb_setting(frm);
        // render_charge_view_buttons(frm);
        set_values_in_fields(frm);
        set_session_user(frm);
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        if (frm.fields_dict.generate_demand) {
            frm.fields_dict.generate_demand.$input.addClass('btn-primary');
        }
        frm.set_df_property('conditions', 'cannot_add_rows', true);
        frm.set_df_property('conditions', 'cannot_delete_rows', true);
        frm.set_df_property('selected_conditions', 'cannot_add_rows', true);
        frm.fields_dict.add_selected_condition.$input.addClass('btn-primary');
        frm.fields_dict.calculate_demand.$input.addClass('btn-outline-info');
        if (frm.fields_dict.calculate_demand) {
            frm.fields_dict.calculate_demand.$input.css({
                "background-color": "#072e7e",
                "color": "white",
                "border": "none",
                "font-weight": "600"
            });
        }
        frm.fields_dict.calculate_demand.$input.hover(
            function() { $(this).css("opacity", "0.85"); },
            function() { $(this).css("opacity", "1"); }
        );
	},
    setup: function (frm) {
        breadcrumb_setting(frm);
    },
    
    plot_id(frm) {
        if (!frm.doc.plot_id) return;

        frm.call({
            method: "set_plot_details",
            doc: frm.doc,
            freeze: true,
            freeze_message: __("Loading Plot Details..."),
            callback: function (r) {

                load_all_charge_tables(frm);

                if (r.message && r.message.error) {
                    frm.set_intro(r.message.error, "red");
                    frm.disable_save();
                    return;
                }
                if (r.message && r.message.paid_amount) {
                    frm.set_intro(
                        __("Previous Demand Amount Paid: ₹{0}", [r.message.paid_amount]),
                        "blue"
                    );
                } else {
                    frm.set_intro(
                        __("No Previous Demand Found for this Plot ID"),
                        "blue"
                    );
                }
                
            }
        });
    },
    basic_rate: load_all_charge_tables,
    market_value(frm) {
        if (frm.doc.market_value) {
            frm.set_value("land_rate", frm.doc.market_value);
        }
        load_all_charge_tables(frm);
    },
    add_selected_condition(frm) {

        let selected = frm.get_selected().conditions || [];

        // if (!selected.length) {
        //     frappe.msgprint("Please select at least one condition.");
        //     return;
        // }

        selected.forEach(row_name => {
            let source_row = frm.doc.conditions.find(r => r.name === row_name);
            if (!source_row) return;

            // Prevent duplicate entries
            let already_added = (frm.doc.selected_conditions || []).some(
                r => r.conditions_in_mar === source_row.conditions_in_mar
            );

            if (!already_added) {
                let child = frm.add_child("selected_conditions");
                child.conditions_in_mar = source_row.conditions_in_mar;
            }
        });

        frm.refresh_field("selected_conditions");
    },
    generate_demand(frm) {

        // Ensure at least one condition selected
        if (!frm.doc.selected_conditions || frm.doc.selected_conditions.length < 1) {
            frappe.msgprint({
                title: __("Demand Condition Required"),
                indicator: "red",
                message: __("Please select at least one demand condition.")
            });
            return;
        }
        let total = 0;

        (frm.doc.particulars || []).forEach(row => {
            total += flt(row.final_amount);
        });

        frm.set_value("total_final_amount", total);

        show_preview(frm);
    }
});
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}
function set_values_in_fields(frm){
	if (frm.is_new()){		
		frm.set_value('date_of_posting', frappe.datetime.nowdate());
		frm.set_value('time_of_posting', frappe.datetime.now_time());
	}
}
function set_session_user(frm){
	if (frm.is_new()){		
		frm.set_value("user", frappe.session.user);
		frm.set_value('login_user_full_name', frappe.session.user_fullname);
	}
}
function load_all_charge_tables(frm) {

    if (!frm.doc.mouza) {
        frappe.show_alert({
            message: __("Plot Mouza not available yet"),
            indicator: "orange"
        });
        return;
    }

    frappe.call({
        method: "load_advice_note_particulars",
        doc: frm.doc,
        freeze: true,
        freeze_message: __("Loading Details..."),

        callback: function () {

            frm.refresh_field("particulars");

            bind_checkbox_events(frm, "particulars");
        }
    });
}

function show_preview(frm) {
	const noc_general_details = generateGeneralDetails(frm);

	const preview_details_html = $(`
		<div style="font-size: 12px;">
			<h4 style="font-weight: bold; font-size: 15px;">${__("Confirm Demand Generation")}</h4>
			${noc_general_details}
		</div>`);
	

	const dialog = new frappe.ui.Dialog({
		title: __('Plot & Demand Details'),
		fields: [
			{ fieldname: 'preview_html', fieldtype: 'HTML', options: preview_details_html }
		],
		size: 'extra-large'
	});

	dialog.set_primary_action(__('Generate'), function () {
		try {
			generate_demand_func(frm);
			dialog.hide();
		} catch (err) {
			frappe.msgprint({
				title: __('Error'),
				indicator: 'red',
				message: __('Unable to Generate. Please check for mandatory fields or fix the errors.')
			});
			console.error(err);
		}
	});
    dialog.show();
}
function generateInputRows(fields) {
	const rowSize = 4;
	let rows = '';

	for (let i = 0; i < fields.length; i += rowSize) {
		rows += '<div class="row">';
		for (let j = 0; j < rowSize; j++) {
			if (i + j < fields.length) {
				const field = fields[i + j];
				rows += `
					<div class="col-md-3"">
						<label>${field.label}${field.required ? '<span style="color: red;">*</span>' : ''}</label>
						<input style="background-color: #f3f3f3;" type="text" class="form-control" value="${field.value || ''}" readonly>
					</div>
				`;
			}
		}
		rows += '</div><br>';
	}
	return rows;
}
function generateGeneralDetails(frm) {
	const addressFields = [
		{ label: "Plot ID", value: frm.doc.plot_id },
		{ label: "Plot No.", value: frm.doc.plot_number },
		{ label: "Layout No.", value: frm.doc.layout_number },
        { label: "Layout Name", value: frm.doc.layout_name },
        { label: "Plot Area", value: frm.doc.remaining_plot_area },
		{ label: "Application ID", value: frm.doc.applicant_id },
		{ label: "Market Value", value: frm.doc.market_value },
		{ label: "Demand Amount", value: frm.doc.total_final_amount.toFixed(2)  },
	];
	return `
			${generateInputRows(addressFields)}
			<hr>
	`;
}
function set_session_user(frm){
	if (frm.is_new()){		
		frm.set_value("user", frappe.session.user);
		frm.set_value('login_user_full_name', frappe.session.user_fullname);
	}
}
function set_values_in_fields(frm){
	if (frm.is_new()){		
		frm.set_value('date_of_posting', frappe.datetime.nowdate());
		frm.set_value('time_of_posting', frappe.datetime.now_time());
	}
}

function generate_demand_func(frm) {
    if (frm.is_new()) {
        gunthewari.show_confirmation_dialog(
            __('Confirm Demand Generation'),
            __('Are you sure you want to proceed with the Demand Generation of Rs. <b>{0}</b>?', [frm.doc.total_final_amount.toFixed(2)]),
            __('Confirm'),
            () => {
                frm.save()
                    .then((response) => {
						const docName = frm.doc
                        const nameLength = frm.doc.name.length;
                        console.log('Save Response:', response);
						if (nameLength >=9 && nameLength <= 15){
							gunthewari.show_completion_dialog(
								__('Notification'),
								__('Demand with Demand ID <b style="color:#164897;">{0}</b> has been successfully generated.',[frm.doc.name]),
								'Ok',
								() => print_receipts_model(frm,docName)
							);
                            frappe.set_route("app/gunthewari");
						}
                    })
                    .catch((error) => {
                        frappe.msgprint({
                            title: __('Error'),
                            indicator: 'red',
                            message: __('An error occurred while saving the form. Please try again.')
                        });
                        console.error('Save Error:', error);
                    });
            }
        );
    }
}

function print_receipts_model(frm, docName) {
    let receipt_dialog = new frappe.ui.Dialog({
        title: __('Receipt Options'),
        static: true,
        fields: [
            {
                fieldtype: 'HTML',
                options: `
                    <div style="text-align: center;">
                        <button class="btn btn-primary" id="receipt-in-english" style="margin: 5px;">${__('Demand Generate In English')}</button>
                        <button class="btn btn-primary" id="receipt-in-marathi" style="margin: 5px;">${__('Demand Generate In Marathi')}</button>
                        <button class="btn btn-danger" id="close-receipt" style="margin: 5px;">${__('Close')}</button>
                    </div>
                `
            }
        ]
    });

    receipt_dialog.$wrapper.find('#receipt-in-english').on('click', function () {
        download_pdf(frm.doc);
        frappe.set_route("app/gunthewari");
        receipt_dialog.hide();
    });

    receipt_dialog.$wrapper.find('#receipt-in-marathi').on('click', function () {
        download_pdf(frm.doc, "mr");
        frappe.set_route("app/gunthewari");
        receipt_dialog.hide();
    });


    receipt_dialog.$wrapper.find('#close-receipt').on('click', function () {
        frappe.set_route("app/gunthewari");
        receipt_dialog.hide();
    });

    receipt_dialog.show();
}

function download_pdf(doc, lang = null) {
    let url = `/api/method/gunthewari.gunthewari.doctype.advice_note.advice_note.download_demand_print?document_name=${doc.name}`;
    if (lang) {
        url += `&language=${lang}`;
    }

    // This tells browser to download file directly
    window.open(url, "_blank");
}

function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}

frappe.ui.form.on("Demand Calculation CT", {
    final_amount(frm) {
        clear_total_demand(frm);
    }
});
