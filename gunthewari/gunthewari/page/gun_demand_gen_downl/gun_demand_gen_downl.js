frappe.pages["gun-demand-gen-downl"].on_page_load = function (wrapper) {
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: "Download Scrutiny Report",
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
		{ fieldname: "mouza", label: __("Mouza"), fieldtype: "Link", options: "Mouza" },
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
				return {
					query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_plots",
					filters: {
						layout: page.layout.get_value(),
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
			page.body.find(".result-container-gun-gdgd").remove();
			page.body.find("#download_btn_group_gun_gdgd").remove();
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
                <button class="btn btn-outline-danger border border-danger clear-btn-vc-dur btn-md mr-2" id="clear_btn_gun_gdgd">${__("Clear")}</button>
                <button class="btn btn-primary search-btn-vc-dur btn-md px-5" id="search_btn_gun_gdgd">${__("Search")}</button>
            </div>
        </div>
    `).appendTo(page.body);

	$("#search_btn_gun_gdgd").on("click", function () {
		// if (!validate_filters_gun_gdgd(page)) return;
		const filters = gather_filters_gun_gdgd(page);
		page.current_page = 1;
		search_transaction_receipt_gun_gdgd(filters, page);
		page.body.find("#download_btn_group_gun_gdgd").remove();
	});

	$("#clear_btn_gun_gdgd").on("click", function () {
		clear_filters_gun_gdgd(page);
	});

	// function validate_filters_gun_gdgd(page) {
	//     const company = page.company.get_value();
	// 	if(!company){
	//         frappe.msgprint({
	//             title: __('Organization Required'),
	//             indicator: 'red',
	//             message: __('Please select Organization before searching.')
	//         });
	//         return false;
	//     }

	//     return true;
	// }

	function gather_filters_gun_gdgd(page) {
		const filters = {};
		search_filters.forEach((filter) => {
			filters[filter.fieldname] = page[filter.fieldname].get_value();
		});
		return filters;
	}
	function clear_filters_gun_gdgd(page) {
		page.body.find(".result-container-gun-gdgd").remove();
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
	function search_transaction_receipt_gun_gdgd(filters, page) {
		page.body.find(".result-container-gun-gdgd").remove();
		page.body.find("#download_btn_group_gun_gdgd").remove();
		frappe.call({
			method: "gunthewari.gunthewari.page.gun_demand_gen_downl.gun_demand_gen_downl.get_demand_list",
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

					transaction_number_details_gun_gdgd(r.message.results, page);
					update_pagination_gun_gdgd(page);
				} else {
					display_no_results_message_gun_gdgd(page);
				}
			},
		});
	}

	function transaction_number_details_gun_gdgd(results, page) {
		if (!results || results.length === 0) {
			display_no_results_message_gun_gdgd(page);
			return;
		}
		const result_container_gun_gdgd = $(
			'<div class="result-container-gun-gdgd"></div>',
		).appendTo(page.body);
		$(`<h4 class="form-section-heading-gun-gdgd">${__("Plot Details")}</h4>`).appendTo(
			result_container_gun_gdgd,
		);
		const columns = [
			{ id: "plot_id", name: __("Plot"), width: 140, editable: false },
			{ id: "division_name", name: __("Division"), width: 100, editable: false },
			{ id: "mouza_name", name: __("Mouza"), width: 140, editable: false },
			{ id: "layout_name_in_eng", name: __("Layout Name"), width: 350, editable: false },
			{ id: "plot_number", name: __("Plot Number"), width: 130, editable: false },
			{ id: "demand_note", name: __("Demand Note"), width: 130, editable: false },
			{
				id: "actions",
				name: __("Actions"),
				width: 250,
				editable: false,
				format: (value, row, column, data) => {
					return `
    				    <button 
    				        class="btn btn-primary btn-xs print-demand-eng"
    				        data-doc="${data.demand_note}">
    				        ${__("English")}
    				    </button>

    				    <button 
    				        class="btn btn-warning btn-xs print-demand-mar"
    				        data-doc="${data.demand_note}">
    				        ${__("Marathi")}
    				    </button>
    				`;
				},
			},
		];
		results = results.map((result) => ({
			...result,
		}));
		page.data_for_table = results;

		const datatable = new frappe.DataTable(result_container_gun_gdgd[0], {
			columns: columns,
			data: results,
			serialNoColumn: true,
			layout: "fixed",
			checkboxColumn: false,
			noDataMessage: __("No Layout Application Found"),
		});

		$(result_container_gun_gdgd).find(".dt-cell__content").css({ "text-align": "center" });
		// $(result_container_gun_gdgd).on('click', '.download-rl', function () {
		// 	const file_url = $(this).data('file');

		// 	if (!file_url) {
		// 		frappe.msgprint(__('RL document not attached.'));
		// 		return;
		// 	}

		// 	const full_url = file_url.startsWith('http')
		// 		? file_url
		// 		: window.location.origin + file_url;

		// 	const link = document.createElement('a');
		// 	link.href = full_url;
		// 	link.download = '';
		// 	document.body.appendChild(link);
		// 	link.click();
		// 	document.body.removeChild(link);
		// });

		$(result_container_gun_gdgd).on("click", ".print-demand-eng", function () {
			let docname = $(this).data("doc");

			let url = `/api/method/gunthewari.gunthewari.page.gun_demand_gen_downl.gun_demand_gen_downl.download_demand_wrapper?document_name=${docname}`;

			window.open(url, "_blank");
		});

		$(result_container_gun_gdgd).on("click", ".print-demand-mar", function () {
			let docname = $(this).data("doc");

			let url = `/api/method/gunthewari.gunthewari.page.gun_demand_gen_downl.gun_demand_gen_downl.download_demand_wrapper?document_name=${docname}&language=mr`;

			window.open(url, "_blank");
		});

		create_pagination_controls_gun_gdgd(result_container_gun_gdgd, page);
	}

	function create_pagination_controls_gun_gdgd(container, page) {
		const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
		const pagination = $(`
            <div class="text-center pagination-controls-gun-gdgd">
                <button id="prev_btn_gun_gdgd" class="btn btn-secondary" ${page.current_page === 1 ? "disabled" : ""}>${__("Previous")}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_gdgd" class="btn btn-secondary" ${page.current_page === totalPages ? "disabled" : ""}>${__("Next")}</button>
            </div>
        `).appendTo(container);

		pagination.find("#prev_btn_gun_gdgd").on("click", () => {
			if (page.current_page > 1) {
				page.current_page--;
				search_transaction_receipt_gun_gdgd(gather_filters_gun_gdgd(page), page);
				page.body.find("#download_btn_group_gun_gdgd").remove();
			}
		});
		pagination.find("#next_btn_gun_gdgd").on("click", () => {
			if (page.current_page < totalPages) {
				page.current_page++;
				search_transaction_receipt_gun_gdgd(gather_filters_gun_gdgd(page), page);
				page.body.find("#download_btn_group_gun_gdgd").remove();
			}
		});
	}

	function update_pagination_gun_gdgd(page) {
		const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
		const paginationControls = page.body.find(".pagination-controls");
		paginationControls.find("span").text(`Page ${page.current_page} of ${totalPages}`);
		paginationControls.find("#prev_btn_gun_gdgd").prop("disabled", page.current_page === 1);
		paginationControls
			.find("#next_btn_gun_gdgd")
			.prop("disabled", page.current_page === totalPages);
	}

	function display_no_results_message_gun_gdgd(page) {
		const result_container_gun_gdgd = $(
			'<div class="result-container-gun-gdgd"></div>',
		).appendTo(page.body);
		result_container_gun_gdgd.append(
			`<p class="text-center">${__("No results found for the given filters.")}</p>`,
		);
		page.body.find("#download_btn_group_gun_gdgd").remove();
	}
};
