frappe.pages["gun-download-plot"].on_page_load = function (wrapper) {
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: "Download Plot",
		single_column: true,
	});

	page.current_page = 1;
	page.page_size = 20;
	page.total_results = 0;
	page.clear_actions();
	page.clear_menu();
	page.clear_custom_actions();
	$(page.body).addClass("page-layout-main-section");
	const search_filters = [
		{
			fieldname: "company",
			label: __("Organization"),
			fieldtype: "Link",
			options: "Company",
			reqd: true,
		},
		{ fieldname: "mouza", label: __("Mouza"), fieldtype: "Link", options: "Mouza", reqd: true },
		{
			fieldname: "layout",
			label: __("Layout"),
			fieldtype: "Link",
			options: "Layout",
			get_query: function () {
				return {
					query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_layouts",
					filters: {
						mouza: page.mouza.get_value(),
					},
				};
			},
		},
		{
			fieldname: "plot_id",
			label: __("Plot ID"),
			fieldtype: "Link",
			options: "Plot",
			get_query: function () {
				const mouza = page.mouza.get_value();
				const layout = page.layout.get_value();
				// Case 1: Only Mouza
				if (mouza && !layout) {
					return {
						query: "gunthewari.gunthewari.utils.gun_controller.get_mouza_filtered_plots",
						filters: {
							mouza_id: mouza,
						},
					};
				}
				// Case 2: Mouza + Layout (or only layout)
				return {
					query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_plots",
					filters: {
						mouza: mouza,
						layout: layout,
					},
				};
			},
		},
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
		if (filter.default) {
			field.set_value(filter.default);
		}
		page[filter.fieldname] = field;
		field.df.onchange = () => {
			if (filter.fieldname === "mouza") {
				if (page.layout) page.layout.set_value("");
			}
			page.body.find(".result-container-gun-gdowp").remove();
			page.body.find("#download_btn_group_gun_gdowp").remove();
		};
	});
	let permitted_org = frappe.defaults.get_user_permissions();
	const company =
		permitted_org.Company && permitted_org.Company.length > 0
			? permitted_org.Company[0].doc
			: null;
	if (page.company) {
		page.company.set_value(company);
	}
	const button_group = $(`
        <div class="form-group row">
            <div class="col-sm-12 d-flex justify-content-end">
                <button class="btn btn-outline-danger border border-danger clear-btn-vc-dur btn-md mr-2" id="clear_btn_gun_gdowp">${__("Clear")}</button>
                <button class="btn btn-primary search-btn-vc-dur btn-md px-5" id="search_btn_gun_gdowp">${__("Search")}</button>
            </div>
        </div>
    `).appendTo(page.body);

	$("#search_btn_gun_gdowp").on("click", function () {
		if (!validate_filters_gun_gdowp(page)) return;
		const filters = gather_filters_gun_gdowp(page);
		page.current_page = 1;
		search_transaction_receipt_gun_gdowp(filters, page);
		page.body.find("#download_btn_group_gun_gdowp").remove();
	});

	$("#clear_btn_gun_gdowp").on("click", function () {
		clear_filters_gun_gdowp(page);
	});

	function validate_filters_gun_gdowp(page) {
	    const company = page.company.get_value();
	    const mouza = page.mouza.get_value();

	    if (!company) {
	        frappe.msgprint({
	            title: __('Required'),
	            indicator: 'red',
	            message: __('Please select Organization.')
	        });
	        return false;
	    }

	    if (!mouza) {
	        frappe.msgprint({
	            title: __('Required'),
	            indicator: 'red',
	            message: __('Please select Mouza.')
	        });
	        return false;
	    }

	    return true;
	}

	function gather_filters_gun_gdowp(page) {
		const filters = {};
		search_filters.forEach((filter) => {
			filters[filter.fieldname] = page[filter.fieldname].get_value();
		});
		return filters;
	}
	function clear_filters_gun_gdowp(page) {
		page.body.find(".result-container-gun-gdowp").remove();
		const permitted_org = frappe.defaults.get_user_permissions();
		const default_company =
			permitted_org.Company && permitted_org.Company.length > 0
				? permitted_org.Company[0].doc
				: null;

		search_filters.forEach((filter) => {
			if (filter.fieldname === "company") {
				page.company.set_value(default_company);
			} else {
				page[filter.fieldname].set_value("");
			}
		});
	}
	function search_transaction_receipt_gun_gdowp(filters, page) {
		page.body.find(".result-container-gun-gdowp").remove();
		page.body.find("#download_btn_group_gun_gdowp").remove();
		frappe.call({
			method: "gunthewari.gunthewari.page.gun_download_plot.gun_download_plot.get_plot_list",
			args: { ...filters, page: page.current_page, page_size: page.page_size },

			freeze: true,
			freeze_message: __("Searching..."),
			callback: function (r) {
				if (r.message) {
					const ts_note = r.message.results;
					if (!ts_note || ts_note.length === 0) {
						frappe.msgprint({
							title: __("No Data Found"),
							indicator: "red",
							message: __("No details found for the given criteria."),
						});
						return;
					}
					page.total_results = r.message.total_results;
					$(`<div class="form-group row align-items-center" id="download_btn_group_gun_gdowp" style="margin-bottom: 10px;">
    
					    <!-- LEFT: Count -->
					    <div class="col-sm-6">
					        <span style="font-weight: 500;">
					           Total ${page.total_results} Plots
					        </span>
					    </div>

					    <!-- RIGHT: Export Button -->
					    <div class="col-sm-6 text-right">
					        <button class="btn btn-sm"
					            style="background-color: green; border-color: green; color: white;"
					            id="download_excel_btn_gun_gdowp">
					            <i class="fa fa-file-excel-o"></i> ${__("Export to Excel")}
					        </button>
					    </div>

					</div>`).appendTo(page.body);

					$("#download_excel_btn_gun_gdowp").on("click", function () {
					    const filters = gather_filters_gun_gdowp(page);

					    // UX improvement 
					    if (page.total_results > 5000) {
					        frappe.msgprint({
					            title: __("Too Much Data"),
					            indicator: "red",
					            message: __("Please apply more filters. Cannot export more than 5000 records.")
					        });
					        return;
					    }
					
					    const api_url =
					        "/api/method/gunthewari.gunthewari.page.gun_download_plot.gun_download_plot.get_plot_list";
					
					    const data = {
					        export_to_excel: true,
					        ...filters
					    };
					
					    open_url_post(api_url, data);
					});

					transaction_number_details_gun_gdowp(r.message.results, page);
					update_pagination_gun_gdowp(page);
				} else {
					display_no_results_message_gun_gdowp(page);
				}
			},
		});
	}

	function transaction_number_details_gun_gdowp(results, page) {
		if (!results || results.length === 0) {
			display_no_results_message_gun_gdowp(page);
			return;
		}
		const result_container_gun_gdowp = $(
			'<div class="result-container-gun-gdowp"></div>',
		).appendTo(page.body);
		$(`<h4 class="form-section-heading-gun-gdowp">${__("Plot Details")}</h4>`).appendTo(
			result_container_gun_gdowp,
		);
		const columns = [
			{ id: "plot_id", name: __("Plot"), width: 140, editable: false },
			{ id: "division_name", name: __("Division"), width: 100, editable: false },
			{ id: "mouza_name", name: __("Mouza"), width: 140, editable: false },
			{ id: "layout_name_in_eng", name: __("Layout Name"), width: 350, editable: false },
			{ id: "plot_number", name: __("Plot Number"), width: 130, editable: false },
			{
				id: "actions",
				name: __("Actions"),
				width: 130,
				editable: false,
				format: (value, row, column, data) => {
					return `<button 
						class="btn btn-primary btn-sm download-plot" 
						data-plot="${data.plot_id || ""}">
						${__("Download Plot")}
					</button>`;
				},
			},
		];
		results = results.map((result) => ({
			...result,
		}));
		page.data_for_table = results;

		const datatable = new frappe.DataTable(result_container_gun_gdowp[0], {
			columns: columns,
			data: results,
			serialNoColumn: true,
			layout: "fixed",
			checkboxColumn: false,
			noDataMessage: __("No Layout Application Found"),
		});

		$(result_container_gun_gdowp).find(".dt-cell__content").css({ "text-align": "center" });
		$(result_container_gun_gdowp).on("click", ".download-plot", function () {
			const plot_id = $(this).data("plot");

			if (!plot_id) {
				frappe.msgprint(__("Plot ID not found."));
				return;
			}
			// Open custom PDF download
			const url = `/api/method/gunthewari.gunthewari.page.gun_download_plot.gun_download_plot.download_plot_pdf?plot_id=${plot_id}`;

			window.open(url, "_blank");
		});
		create_pagination_controls_gun_gdowp(result_container_gun_gdowp, page);
	}

	function create_pagination_controls_gun_gdowp(container, page) {
		const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
		const pagination = $(`
            <div class="text-center pagination-controls-gun-gdowp">
                <button id="prev_btn_gun_gdowp" class="btn btn-secondary" ${page.current_page === 1 ? "disabled" : ""}>${__("Previous")}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_gdowp" class="btn btn-secondary" ${page.current_page === totalPages ? "disabled" : ""}>${__("Next")}</button>
            </div>
        `).appendTo(container);

		pagination.find("#prev_btn_gun_gdowp").on("click", () => {
			if (page.current_page > 1) {
				page.current_page--;
				search_transaction_receipt_gun_gdowp(gather_filters_gun_gdowp(page), page);
				page.body.find("#download_btn_group_gun_gdowp").remove();
			}
		});
		pagination.find("#next_btn_gun_gdowp").on("click", () => {
			if (page.current_page < totalPages) {
				page.current_page++;
				search_transaction_receipt_gun_gdowp(gather_filters_gun_gdowp(page), page);
				page.body.find("#download_btn_group_gun_gdowp").remove();
			}
		});
	}

	function update_pagination_gun_gdowp(page) {
		const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
		const paginationControls = page.body.find(".pagination-controls");
		paginationControls.find("span").text(`Page ${page.current_page} of ${totalPages}`);
		paginationControls.find("#prev_btn_gun_gdowp").prop("disabled", page.current_page === 1);
		paginationControls
			.find("#next_btn_gun_gdowp")
			.prop("disabled", page.current_page === totalPages);
	}

	function display_no_results_message_gun_gdowp(page) {
		const result_container_gun_gdowp = $(
			'<div class="result-container-gun-gdowp"></div>',
		).appendTo(page.body);
		result_container_gun_gdowp.append(
			`<p class="text-center">${__("No results found for the given filters.")}</p>`,
		);
		page.body.find("#download_btn_group_gun_gdowp").remove();
	}
};
