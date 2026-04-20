frappe.pages['gun-advicenote-downl'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Download Advice Note',
		single_column: true
	});

	page.current_page = 1;
	page.page_size = 20;
	page.total_results = 0;

	page.clear_actions();
	page.clear_menu();
	page.clear_custom_actions();

	$(page.body).addClass("page-layout-main-section");

	// Filters
	const search_filters = [
	    { fieldname: "company", label: __("Organization"), fieldtype: "Link", options: "Company", reqd: true },
		{ fieldname: "from_date", label: __("From Date"), fieldtype: "Date", reqd: true },
		{ fieldname: "to_date", label: __("To Date"), fieldtype: "Date", reqd: true },
	    { fieldname: "mouza", label: __("Mouza"), fieldtype: "Link", options: "Mouza", reqd: true },
	    { fieldname: "layout", label: __("Layout"), fieldtype: "Link", options: "Layout",
	        get_query: function () {
	            return {
	                query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_layouts",
	                filters: { mouza: page.mouza.get_value() }
	            };
	        }
	    },
	    { fieldname: "plot_id", label: __("Plot ID"), fieldtype: "Link", options: "Plot",
	        get_query: function () {
	            const mouza = page.mouza.get_value();
	            const layout = page.layout.get_value();

	            if (mouza && !layout) {
	                return {
	                    query: "gunthewari.gunthewari.utils.gun_controller.get_mouza_filtered_plots",
	                    filters: { mouza_id: mouza }
	                };
	            }

	            return {
	                query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_plots",
	                filters: { mouza: mouza, layout: layout }
	            };
	        }
	    }
	];
	const filter_group = $('<div class="row"></div>').appendTo(page.body);

	search_filters.forEach((filter) => {
		const field_wrapper = $('<div class="col-md-3"></div>').appendTo(filter_group);

		const field = frappe.ui.form.make_control({
			df: filter,
			parent: field_wrapper,
			render_input: true,
		});

		field.refresh();

		page[filter.fieldname] = field;

		field.df.onchange = () => {

			// Prevent future date
			if (filter.fieldname === "to_date") {
				const today = frappe.datetime.get_today();
				const selected = page.to_date.get_value();
			
				if (selected && selected > today) {
					frappe.msgprint(__("To Date cannot be in the future."));
					page.to_date.set_value(today);
				}
			}

			if (filter.fieldname === "mouza") {
				if (page.layout) page.layout.set_value("");
			}
			page.body.find(".result-containergun-gaddow").remove();
			page.body.find("#download_btn_group_gun_gaddow").remove();
		};
	});

	// Default company
	let permitted_org = frappe.defaults.get_user_permissions();
	const company =
		permitted_org.Company && permitted_org.Company.length > 0
			? permitted_org.Company[0].doc
			: null;

	if (page.company) {
		page.company.set_value(company);
	}

	// Default Dates (last 30 days)
	const today = frappe.datetime.get_today();
	const one_month_ago = frappe.datetime.add_days(today, -30);

	if (page.from_date) page.from_date.set_value(one_month_ago);
	if (page.to_date) page.to_date.set_value(today);

	// Buttons
	$(`
		<div class="form-group row">
			<div class="col-sm-12 d-flex justify-content-end">
				<button class="btn btn-outline-danger mr-2" id="clear_btn">${__("Clear")}</button>
				<button class="btn btn-primary px-5" id="search_btn">${__("Search")}</button>
			</div>
		</div>
	`).appendTo(page.body);

	$("#search_btn").on("click", function () {
		if (!validate_filters()) return;

		page.current_page = 1;

		search_data(gather_filters());
	});

	$("#clear_btn").on("click", function () {
		clear_filters();
	});

	// Functions
	function validate_filters() {
		if (!page.company.get_value()) {
			frappe.msgprint(__("Please select Organization."));
			return false;
		}

		if (!page.from_date.get_value() || !page.to_date.get_value()) {
			frappe.msgprint(__("Please select From Date and To Date."));
			return false;
		}

		const from_date = frappe.datetime.str_to_obj(page.from_date.get_value());
		const to_date = frappe.datetime.str_to_obj(page.to_date.get_value());

		const diff_days = frappe.datetime.get_day_diff(to_date, from_date);

		if (diff_days < 0) {
			frappe.msgprint(__("To Date cannot be before From Date."));
			return false;
		}

		if (diff_days > 365) {
			frappe.msgprint(__("Please select date range within 1 year."));
			return false;
		}

		if (!page.mouza.get_value()) {
			frappe.msgprint(__("Please select Mouza."));
			return false;
		}

		return true;
	}

	function gather_filters() {
		const filters = {};
		search_filters.forEach(f => {
			filters[f.fieldname] = page[f.fieldname].get_value();
		});
		return filters;
	}

	function clear_filters() {
		page.body.find(".result-container-gun-gaddow").remove();

		search_filters.forEach(f => {
			page[f.fieldname].set_value("");
		});

		if (page.company) page.company.set_value(company);
		if (page.from_date) page.from_date.set_value(one_month_ago);
		if (page.to_date) page.to_date.set_value(today);
	}

	function search_data(filters) {

		page.body.find(".result-container-gun-gaddow").remove();
		page.body.find("#download_btn_group_gun_gaddow").remove();

		frappe.call({
			method: "gunthewari.gunthewari.page.gun_advicenote_downl.gun_advicenote_downl.get_advice_note_list",
			args: { ...filters, page: page.current_page, page_size: page.page_size },
			freeze: true,
			callback: function (r) {

				if (!r.message || !r.message.results.length) {
					frappe.msgprint(__("No data found"));
					return;
				}

				page.total_results = r.message.total_results;
		
				// Count + Export UI
				$(`
					<div class="form-group row align-items-center"
						 id="download_btn_group_gun_gaddow"
						 style="margin-bottom: 10px;">

						<div class="col-sm-6">
							<span style="font-weight: 500;">
								Total ${page.total_results} Records
							</span>
						</div>

						<div class="col-sm-6 text-right">
							<button class="btn btn-sm"
								style="background-color: green; border-color: green; color: white;"
								id="download_excel_btn">
								<i class="fa fa-file-excel-o"></i> ${__("Export to Excel")}
							</button>
						</div>

					</div>
				`).appendTo(page.body);

				// Export Click (FIXED)
				$("#download_excel_btn").off("click").on("click", function () {

					const filters = gather_filters();

					if (page.total_results > 5000) {
						frappe.msgprint({
							title: __("Too Much Data"),
							indicator: "red",
							message: __("Please apply more filters. Cannot export more than 5000 records.")
						});
						return;
					}

					const api_url =
						"/api/method/gunthewari.gunthewari.page.gun_advicenote_downl.gun_advicenote_downl.get_advice_note_list";

					open_url_post(api_url, {
						export_to_excel: true,
						...filters
					});
				});

				// Render Table
				render_table(r.message.results);
			}
		});
	}

	function render_table(data) {

		const container = $('<div class="result-container-gun-gaddow"></div>').appendTo(page.body);

		const columns = [
			{ id: "plot_id", name: __("Plot"), width: 140, editable: false,},
			{ id: "division_name", name: __("Division"), width: 120, editable: false,},
			{ id: "mouza_name", name: __("Mouza"), width: 140, editable: false },
			{ id: "layout_name_in_eng", name: __("Layout Name"), width: 250, editable: false },
			{ id: "plot_number", name: __("Plot Number"), width: 120, editable: false },
			{ id: "advice_note", name: __("Advice Note"), width: 180, editable: false },
			{ id: "advice_date_formatted", name: __("Advice Date"), width: 150, editable: false },
			{ id: "demand_id", name: __("Demand ID"), width: 150, editable: false },
			{
				id: "actions",
				name: __("Actions"),
				width: 150,
				editable: false,
				format: (value, row, column, data) => {
					if (!data.advice_note) {
						return `<button class="btn btn-secondary btn-sm" disabled>No Data</button>`;
					}
				
					return `<button class="btn btn-success btn-sm download-btn"
						data-advice="${data.advice_note}">
						<i class="fa fa-download"></i> Download
					</button>`;
				}
			}
		];

		new frappe.DataTable(container[0], {
			columns: columns,
			data: data,
			serialNoColumn: true,
			layout: "fixed"
		});

		// Download click
		$(container).on("click", ".download-btn", function () {

			const advice_note = $(this).data("advice");

			if (!advice_note) {
				frappe.msgprint(__("Advice Note not found."));
				return;
			}
		
			const url = `/api/method/gunthewari.gunthewari.page.gun_advicenote_downl.gun_advicenote_downl.download_advice_note_pdf?advice_note=${advice_note}`;
		
			window.open(url, "_blank");
		});
	}
};