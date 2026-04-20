frappe.ui.form.on("Demand Generation", {
	refresh(frm) {
		frm.disable_save();
		breadcrumb_setting(frm);
		render_charge_view_buttons(frm);
		set_values_in_fields(frm);
		set_session_user(frm);
		if (frm.timeline) {
			frm.timeline.wrapper.hide();
		}
		$(".form-footer").hide();
		frm.fields_dict.generate_demand.$input.addClass("btn-primary");
		frm.trigger("hide_n_show_child_table_fields");
		frm.set_df_property("conditions", "cannot_add_rows", true);
		frm.set_df_property("conditions", "cannot_delete_rows", true);
		frm.set_df_property("selected_conditions", "cannot_add_rows", true);
		frm.fields_dict.add_selected_condition.$input.addClass("btn-primary");
		frm.fields_dict.calculate_demand.$input.addClass("btn-outline-info");

		[
			"regularization_particulars",
			"building_particulars",
			"mutation_particulars",
			"merging_particulars",
			"separation_particulars",
		].forEach((table) => {
			frm.set_df_property(table, "cannot_add_rows", true);
			frm.set_df_property(table, "cannot_delete_rows", true);
		});
		if (frm.fields_dict.calculate_demand) {
			frm.fields_dict.calculate_demand.$input.css({
				"background-color": "#072e7e",
				color: "white",
				border: "none",
				"font-weight": "600",
			});
		}
		frm.fields_dict.calculate_demand.$input.hover(
			function () {
				$(this).css("opacity", "0.85");
			},
			function () {
				$(this).css("opacity", "1");
			},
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

				if (r.message && Array.isArray(r.message)) {

					if (r.message.length && r.message[0].error) {
						frm.set_intro(r.message[0].error, "red");
						frm.disable_save();
						return;
					}

					let msg = "";

					r.message.forEach(d => {
						msg += `
							<div style="margin-bottom:8px;">
								<b>Demand Amount Due:</b> ₹${d.amount} 
								(Due Date: ${d.due_date})<br>
								<b>Charges:</b> ${d.charges}
							</div>
						`;
					});

					frm.set_intro(msg, "blue");

				} else {
					frm.set_intro("No Previous Demand Found for this Plot ID", "blue");
				}
				// ==============================HOT FIX==================================
				// "Demand Amount {0} Due: ₹{1} (Due Date: {2})",
				// if (r.message && r.message.amount) {
				// 	frm.set_intro(
				// 		__("Demand Amount Due: ₹{1} (Due Date: {2})", [
				// 			r.message.installment_no,
				// 			r.message.amount,
				// 			r.message.due_date,
				// 		]),
				// 		"blue",
				// 	);
				// } else {
				// 	frm.set_intro(__("No Previous Demand Found for this Plot ID"), "blue");
				// }
				// =================================END=====================================
			},
		});
	},

	regularization_charges(frm) {
		on_charge_checkbox_change(frm, "regularization_charges", "regularization_particulars");
	},
	building_charges(frm) {
		on_charge_checkbox_change(frm, "building_charges", "building_particulars");
	},
	mutation_charges(frm) {
		on_charge_checkbox_change(frm, "mutation_charges", "mutation_particulars");
	},
	merging_charges(frm) {
		on_charge_checkbox_change(frm, "merging_charges", "merging_particulars");
	},
	separation_charges(frm) {
		on_charge_checkbox_change(frm, "separation_charges", "separation_particulars");
	},

	basic_rate: load_all_charge_tables,
	mouza: load_all_charge_tables,
	market_value(frm) {
		if (frm.doc.market_value) {
			frm.set_value("land_rate", frm.doc.market_value);
		}
		load_all_charge_tables(frm);
	},
	calculate_demand(frm) {
		frm.call({
			method: "calculate_total_demand",
			doc: frm.doc,
			freeze: true,
			freeze_message: "Calculating Total Demand...",
		});
	},
	add_selected_condition(frm) {
		let selected = frm.get_selected().conditions || [];

		if (!selected.length) {
			frappe.msgprint("Please select at least one condition.");
			return;
		}

		selected.forEach((row_name) => {
			let source_row = frm.doc.conditions.find((r) => r.name === row_name);
			if (!source_row) return;

			// Prevent duplicate entries
			let already_added = (frm.doc.selected_conditions || []).some(
				(r) => r.conditions_in_mar === source_row.conditions_in_mar,
			);

			if (!already_added) {
				let child = frm.add_child("selected_conditions");
				child.conditions_in_mar = source_row.conditions_in_mar;
			}
		});

		frm.refresh_field("selected_conditions");
	},
	generate_demand(frm) {
		// Stop if previous demand pending
		// if (frm.doc.pending_installment_amount && frm.doc.pending_installment_amount > 0) {
		// 	frappe.throw(__("Unable to Generate Demand. First Clear the Previous Demands."));
		// }

		// Ensure all installment amounts exist
		const amounts = [
			frm.doc.total_final_amount_1,
			frm.doc.total_final_amount_2,
			frm.doc.total_final_amount_3,
			frm.doc.total_final_amount_4,
			frm.doc.total_final_amount_5,
			frm.doc.total_final_amount_6,
		];

		const allAmountsPresent = amounts.every((a) => flt(a) > 0);

		if (!allAmountsPresent) {
			frappe.msgprint({
				title: __("Incomplete Demand Amounts"),
				indicator: "red",
				message: __("All due date amounts must be calculated before generating demand."),
			});
			return;
		}

		// Ensure at least one condition selected
		if (!frm.doc.selected_conditions || frm.doc.selected_conditions.length < 1) {
			frappe.msgprint({
				title: __("Demand Condition Required"),
				indicator: "red",
				message: __("Please select at least one demand condition."),
			});
			return;
		}

		show_preview(frm);
	},
});

function load_all_charge_tables(frm) {
	if (!frm.doc.mouza) {
		frappe.show_alert({ message: "Plot Mouza not available yet", indicator: "orange" });
		return;
	}

	frappe.call({
		method: "set_demand_calculation_rows",
		doc: frm.doc,
		freeze: true,
		freeze_message: __("Loading Details..."),
		callback: function () {
			[
				"regularization_particulars",
				"building_particulars",
				"mutation_particulars",
				"merging_particulars",
				"separation_particulars",
			].forEach((table) => {
				frm.refresh_field(table);
				bind_checkbox_events(frm, table);
			});
		},
	});
}

function bind_checkbox_events(frm, table_field) {
	const grid = frm.fields_dict[table_field]?.grid;
	if (!grid) return;

	// Prevent duplicate binding
	if (grid.checkbox_event_bound) return;
	grid.checkbox_event_bound = true;

	grid.wrapper.on("mousedown", ".grid-row-check", function (e) {
		e.preventDefault();
		e.stopPropagation();

		const $checkbox = $(this);
		const rowname = $checkbox.closest(".grid-row").data("name");
		const row = locals[grid.doctype][rowname];

		if (!row || row.is_primary_charge) return;

		let new_checked = !row.checked;

		// update row state
		row.checked = new_checked;

		$checkbox.prop("checked", new_checked);

		clear_total_demand(frm);

		console.log("Row:", row.name, "Table:", table_field, "Checked:", new_checked);

		if (new_checked) {
			calculate_row_amount(frm, row, table_field);
		} else {
			set_row_amount_zero(frm, row, table_field);
		}
	});
}

function calculate_row_amount(frm, row, table_field) {
	frappe.call({
		method: "calculate_single_particular",
		doc: frm.doc,
		args: {
			row_name: row.name,
			table_field: table_field,
		},
		callback: function (r) {
			if (!r.exc && r.message) {
				let d = frm.doc[table_field].find((x) => x.name === r.message.row_name);

				if (d) {
					console.log("Calculated:", d.name, "Amount:", d.final_amount);
					d.final_amount = r.message.final_amount;
					d.checked = 1;

					frm.fields_dict[table_field].grid.refresh_row(d.name);
                    setTimeout(() => {
                        bind_checkbox_events(frm, table_field);
                    }, 50);
				}
			}
		},
	});
}
function set_row_amount_zero(frm, row, table_field) {
	frappe.call({
		method: "calculate_final_amount_zero",
		doc: frm.doc,
		args: {
			row_name: row.name,
			table_field: table_field,
		},
		callback: function (r) {
			if (!r.exc && r.message) {
				let d = frm.doc[table_field].find((x) => x.name === r.message.row_name);

				if (d) {
					console.log("Unchecking:", d.name);

					d.final_amount = 0;
					d.final_amount_2 = 0;
					d.final_amount_3 = 0;
					d.final_amount_4 = 0;
					d.final_amount_5 = 0;
					d.final_amount_6 = 0;

					d.checked = 0;

					frm.fields_dict[table_field].grid.refresh_row(d.name);
                    setTimeout(() => {
                        bind_checkbox_events(frm, table_field);
                    }, 50);
				}
			}
		},
	});
}
function toggle_charge_tables_visibility(frm, active_table) {
	const tables = [
		"regularization_particulars",
		"building_particulars",
		"mutation_particulars",
		"merging_particulars",
		"separation_particulars",
	];

	tables.forEach((table) => {
		const field = frm.fields_dict[table];
		if (!field) return;

		if (table === active_table) {
			$(field.wrapper).stop(true, true).fadeIn(200);
		} else {
			$(field.wrapper).stop(true, true).fadeOut(150);
		}
	});
}

function load_single_charge_table(frm, table_field) {
	frappe.call({
		method: "set_demand_calculation_rows",
		doc: frm.doc,
		args: { table_field: table_field },
		freeze: true,
		freeze_message: __("Loading Charges..."),
		callback: function () {
			frm.refresh_field(table_field);
			bind_checkbox_events(frm, table_field);
			update_charge_tab_states(frm);
			render_charge_view_buttons(frm);
			sync_charge_ui(frm, table_field);
			update_charge_tab_states(frm);
		},
	});
}

function handle_charge_toggle(frm, active_field) {
	const charge_fields = [
		"regularization_charges",
		"building_charges",
		"mutation_charges",
		"merging_charges",
		"separation_charges",
	];

	charge_fields.forEach((field) => {
		if (field !== active_field && frm.doc[field]) {
			frm.set_value(field, 0);
		}
	});

	toggle_charge_tables_visibility(frm, active_field);
}
function render_charge_view_buttons(frm) {
	if (!frm.fields_dict.charge_view_buttons) return;

	const wrapper = frm.fields_dict.charge_view_buttons.$wrapper;
	wrapper.empty();

	wrapper.css({
		display: "flex",
		flexWrap: "wrap",
		gap: "150px",
	});

	const buttons = [
		{
			label: "Regularization",
			field: "regularization_particulars",
			check: "regularization_charges",
		},
		{ label: "Building", field: "building_particulars", check: "building_charges" },
		{ label: "Mutation", field: "mutation_particulars", check: "mutation_charges" },
		{ label: "Merging", field: "merging_particulars", check: "merging_charges" },
		{ label: "Separation", field: "separation_particulars", check: "separation_charges" },
	];

	buttons.forEach((btn) => {
		const count = (frm.doc[btn.field] || []).length;

		const button = $(`
            <button class="btn btn-sm btn-outline-primary charge-tab-btn"
                    data-field="${btn.field}" data-check="${btn.check}">
                ${btn.label}
                <span class="badge badge-light ml-1">${count}</span>
            </button>
        `);

		button.on("click", function () {
			const field = $(this).data("field");
			const check = $(this).data("check");

			if (!frm.doc[check]) {
				frm.set_value(check, 1);
				load_single_charge_table(frm, field);
			}

			sync_charge_ui(frm, field);
			localStorage.setItem("active_charge_tab", field);
		});

		wrapper.append(button);
	});

	restore_last_active_tab(frm);
}

function restore_last_active_tab(frm) {
	const last = localStorage.getItem("active_charge_tab");
	if (last) set_active_charge_tab(frm, last);
}
function update_charge_tab_states(frm) {
	const map = {
		regularization_particulars: frm.doc.regularization_particulars,
		building_particulars: frm.doc.building_particulars,
		mutation_particulars: frm.doc.mutation_particulars,
		merging_particulars: frm.doc.merging_particulars,
		separation_particulars: frm.doc.separation_particulars,
	};

	$(".charge-tab-btn").each(function () {
		const field = $(this).data("field");
		const has_data = map[field] && map[field].length > 0;

		$(this).prop("disabled", !has_data);

		if (!has_data) {
			$(this).removeClass("btn-primary").addClass("btn-outline-secondary");
		}
	});
}

function handle_charge_checkbox_switch(frm, charge_field, table_field) {
	if (frm.doc[charge_field]) {
		load_single_charge_table(frm, table_field);
		sync_charge_ui(frm, table_field);
	} else {
		sync_charge_ui(frm);
	}
}

function freeze_inactive_tables(frm, active_table) {
	const tables = [
		"regularization_particulars",
		"building_particulars",
		"mutation_particulars",
		"merging_particulars",
		"separation_particulars",
	];

	tables.forEach((table) => {
		const grid = frm.fields_dict[table]?.grid;
		if (!grid) return;

		if (table === active_table) {
			grid.wrapper.removeClass("frozen-grid");
		} else {
			grid.wrapper.addClass("frozen-grid");
		}
	});
}
function set_active_charge_tab(frm, active_field) {
	$(".charge-tab-btn").removeClass("btn-primary").addClass("btn-outline-primary");

	$(`.charge-tab-btn[data-field="${active_field}"]`)
		.removeClass("btn-outline-primary")
		.addClass("btn-primary");

	toggle_charge_tables_visibility(frm, active_field);
	freeze_inactive_tables(frm, active_field);
}
function sync_charge_ui(frm, preferred_table = null) {
	const map = [
		{ check: "regularization_charges", table: "regularization_particulars" },
		{ check: "building_charges", table: "building_particulars" },
		{ check: "mutation_charges", table: "mutation_particulars" },
		{ check: "merging_charges", table: "merging_particulars" },
		{ check: "separation_charges", table: "separation_particulars" },
	];

	// If a preferred table is given (user action), try that first
	if (preferred_table) {
		const item = map.find((m) => m.table === preferred_table);
		if (item && frm.doc[item.check]) {
			activate_charge_tab(frm, item.table);
			return;
		}
	}

	// Otherwise find first checked checkbox
	const active = map.find((m) => frm.doc[m.check]);

	if (active) {
		activate_charge_tab(frm, active.table);
	} else {
		// No checkbox selected → hide all
		hide_all_charge_tables(frm);
		deactivate_all_tabs();
	}
}
function activate_charge_tab(frm, table_field) {
	set_active_charge_tab(frm, table_field);
	toggle_charge_tables_visibility(frm, table_field);
	freeze_inactive_tables(frm, table_field);
}
function hide_all_charge_tables(frm) {
	[
		"regularization_particulars",
		"building_particulars",
		"mutation_particulars",
		"merging_particulars",
		"separation_particulars",
	].forEach((table) => {
		const field = frm.fields_dict[table];
		if (field) $(field.wrapper).hide();
	});
}
function deactivate_all_tabs() {
	$(".charge-tab-btn").removeClass("btn-primary").addClass("btn-outline-primary");
}
function calculate_total_demand(frm) {
	const tableMap = [
		{ check: "regularization_charges", table: "regularization_particulars" },
		{ check: "building_charges", table: "building_particulars" },
		{ check: "mutation_charges", table: "mutation_particulars" },
		{ check: "merging_charges", table: "merging_particulars" },
		{ check: "separation_charges", table: "separation_particulars" },
	];

	let total = 0;

	tableMap.forEach((cfg) => {
		if (frm.doc[cfg.check]) {
			(frm.doc[cfg.table] || []).forEach((row) => {
				total += flt(row.final_amount);
			});
		}
	});

	frm.set_value("total_final_amount_1", total);
}
function on_charge_checkbox_change(frm, charge_field, table_field) {
	frm.set_value("total_final_amount_1", 0);
	frm.refresh_field("total_final_amount_1");

	frm.set_value("total_final_amount_2", 0);
	frm.refresh_field("total_final_amount_2");

	frm.set_value("total_final_amount_3", 0);
	frm.refresh_field("total_final_amount_3");

	frm.set_value("total_final_amount_4", 0);
	frm.refresh_field("total_final_amount_4");

	frm.set_value("total_final_amount_5", 0);
	frm.refresh_field("total_final_amount_5");

	frm.set_value("total_final_amount_6", 0);
	frm.refresh_field("total_final_amount_6");

	handle_charge_checkbox_switch(frm, charge_field, table_field);
}
function clear_total_demand(frm) {
	frm.set_value("total_final_amount_1", 0);
	frm.refresh_field("total_final_amount_1");

	frm.set_value("total_final_amount_2", 0);
	frm.refresh_field("total_final_amount_2");

	frm.set_value("total_final_amount_3", 0);
	frm.refresh_field("total_final_amount_3");

	frm.set_value("total_final_amount_4", 0);
	frm.refresh_field("total_final_amount_4");

	frm.set_value("total_final_amount_5", 0);
	frm.refresh_field("total_final_amount_5");

	frm.set_value("total_final_amount_6", 0);
	frm.refresh_field("total_final_amount_6");
}

function show_preview(frm) {
	const noc_general_details = generateGeneralDetails(frm);

	const preview_details_html = $(`
		<div style="font-size: 12px;">
			<h4 style="font-weight: bold; font-size: 15px;">${__("Confirm Demand Generation")}</h4>
			${noc_general_details}
		</div>`);

	const dialog = new frappe.ui.Dialog({
		title: __("Plot & Demand Details"),
		fields: [{ fieldname: "preview_html", fieldtype: "HTML", options: preview_details_html }],
		size: "extra-large",
	});

	dialog.set_primary_action(__("Generate"), function () {
		try {
			generate_demand_func(frm);
			dialog.hide();
		} catch (err) {
			frappe.msgprint({
				title: __("Error"),
				indicator: "red",
				message: __(
					"Unable to Generate. Please check for mandatory fields or fix the errors.",
				),
			});
			console.error(err);
		}
	});
	dialog.show();
}
function generateInputRows(fields) {
	const rowSize = 4;
	let rows = "";

	for (let i = 0; i < fields.length; i += rowSize) {
		rows += '<div class="row">';
		for (let j = 0; j < rowSize; j++) {
			if (i + j < fields.length) {
				const field = fields[i + j];
				rows += `
					<div class="col-md-3"">
						<label>${field.label}${field.required ? '<span style="color: red;">*</span>' : ""}</label>
						<input style="background-color: #f3f3f3;" type="text" class="form-control" value="${field.value || ""}" readonly>
					</div>
				`;
			}
		}
		rows += "</div><br>";
	}
	return rows;
}
function generateGeneralDetails(frm) {
	const addressFields = [
		{ label: "Plot ID", value: frm.doc.plot_id },
		{ label: "Plot No.", value: frm.doc.plot_number },
		{ label: "Layout No.", value: frm.doc.layout_number },
		{ label: "Layout Name", value: frm.doc.layout_name },
		{ label: "Plot Area", value: frm.doc.plot_area_sq_mtr },
		{ label: "Application ID", value: frm.doc.applicant_id },
		{ label: "Market Value", value: frm.doc.market_value },
		{ label: "Demand Amount", value: frm.doc.total_final_amount_1.toFixed(2) },
	];
	return `
			${generateInputRows(addressFields)}
			<hr>
	`;
}
function set_session_user(frm) {
	if (frm.is_new()) {
		frm.set_value("user", frappe.session.user);
		frm.set_value("login_user_full_name", frappe.session.user_fullname);
	}
}
function set_values_in_fields(frm) {
	if (frm.is_new()) {
		frm.set_value("date_of_posting", frappe.datetime.nowdate());
		frm.set_value("time_of_posting", frappe.datetime.now_time());
	}
}

function generate_demand_func(frm) {
	if (frm.is_new()) {
		gunthewari.show_confirmation_dialog(
			__("Confirm Demand Generation"),
			__("Are you sure you want to proceed with the Demand Generation of Rs. <b>{0}</b>?", [
				frm.doc.total_final_amount_1.toFixed(2),
			]),
			__("Confirm"),
			() => {
				frm.save()
					.then((response) => {
						const docName = frm.doc;
						const nameLength = frm.doc.name.length;
						console.log("Save Response:", response);
						if (nameLength >= 9 && nameLength <= 15) {
							gunthewari.show_completion_dialog(
								__("Notification"),
								__(
									'Demand with Demand ID <b style="color:#164897;">{0}</b> has been successfully generated.',
									[frm.doc.name],
								),
								"Ok",
								() => print_receipts_model(frm, docName),
							);
							frappe.set_route("app/gunthewari");
						}
					})
					.catch((error) => {
						frappe.msgprint({
							title: __("Error"),
							indicator: "red",
							message: __(
								"An error occurred while saving the form. Please try again.",
							),
						});
						console.error("Save Error:", error);
					});
			},
		);
	}
}

function print_receipts_model(frm, docName) {
	let receipt_dialog = new frappe.ui.Dialog({
		title: __("Receipt Options"),
		static: true,
		fields: [
			{
				fieldtype: "HTML",
				options: `
                    <div style="text-align: center;">
                        <button class="btn btn-primary" id="receipt-in-english" style="margin: 5px;">${__("Demand Generate In English")}</button>
                        <button class="btn btn-primary" id="receipt-in-marathi" style="margin: 5px;">${__("Demand Generate In Marathi")}</button>
                        <button class="btn btn-danger" id="close-receipt" style="margin: 5px;">${__("Close")}</button>
                    </div>
                `,
			},
		],
	});

	receipt_dialog.$wrapper.find("#receipt-in-english").on("click", function () {
		download_pdf(frm.doc);
		frappe.set_route("app/gunthewari");
		receipt_dialog.hide();
	});

	receipt_dialog.$wrapper.find("#receipt-in-marathi").on("click", function () {
		download_pdf(frm.doc, "mr");
		frappe.set_route("app/gunthewari");
		receipt_dialog.hide();
	});

	receipt_dialog.$wrapper.find("#close-receipt").on("click", function () {
		frappe.set_route("app/gunthewari");
		receipt_dialog.hide();
	});

	receipt_dialog.show();
}

function download_pdf(doc, lang = null) {
	let url = `/api/method/gunthewari.gunthewari.doctype.demand_generation.demand_generation.download_demand_print?document_name=${doc.name}`;

	if (lang) {
		url += `&language=${lang}`;
	}

	// This tells browser to download file directly
	window.open(url, "_blank");
}

function breadcrumb_setting(frm) {
	if (frappe.session.user !== "Administrator") {
		frappe.breadcrumbs.clear();
	}
}

frappe.ui.form.on("Demand Calculation CT", {
	final_amount(frm) {
		clear_total_demand(frm);
	},
});
