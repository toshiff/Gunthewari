frappe.pages['gun-demand-clear'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Cancel Demand',
		single_column: true
	});
    page.current_page = 1;
    page.page_size = 20;
    page.total_results = 0;
    page.clear_actions();
    page.clear_menu();
    page.clear_custom_actions();
    $(page.body).addClass("page-layout-main-section");
    const search_filters = [
		{ fieldname: "company", label: __("Organization"), fieldtype: 'Link', options: "Company", reqd: true},
		{ fieldname: "plot_id", label: __("Plot ID"), fieldtype: "Link", options: "Plot", reqd: true},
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
			page.body.find('.result-container-gun-dclr').remove();
            page.body.find('#download_btn_group_gun_dclr').remove();
		};
		
    });
    let permitted_org = frappe.defaults.get_user_permissions();
    const company = permitted_org.Company && permitted_org.Company.length > 0 ? permitted_org.Company[0].doc : null;
    if (page.company) {
        page.company.set_value(company);
    }
    const button_group = $(`
        <div class="form-group row">
            <div class="col-sm-12 d-flex justify-content-end">
                <button class="btn btn-outline-danger border border-danger clear-btn-vc-dur btn-md mr-2" id="clear_btn_gun_dclr">${__('Clear')}</button>
                <button class="btn btn-primary search-btn-vc-dur btn-md px-5" id="search_btn_gun_dclr">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);
    
    $("#search_btn_gun_dclr").on("click", function () {
        if (!validate_filters_gun_dclr(page)) return;
        const filters = gather_filters_gun_dclr(page);
        page.current_page = 1;
        search_transaction_receipt_gun_dclr(filters,page);
        page.body.find('#download_btn_group_gun_dclr').remove();

    });
    
    $('#clear_btn_gun_dclr').on('click', function () {
        clear_filters_gun_dclr(page);
    });
    
    function validate_filters_gun_dclr(page) {
        const plot_id = page.plot_id.get_value();
        const company = page.company.get_value();
		if(!company){
            frappe.msgprint({ 
                title: __('Organization Required'), 
                indicator: 'red', 
                message: __('Please select Organization before searching.') 
            });
            return false;
        }

		if (!plot_id) {
			frappe.msgprint({ 
				title: __('Plot ID Required'), 
				indicator: 'red', 
				message: __('Please select Plot ID before searching.') 
			});
			return false;
		}
        
        return true;
    }
    
    function gather_filters_gun_dclr(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }
    function clear_filters_gun_dclr(page) {
        page.body.find('.result-container-gun-dclr').remove();
        const permitted_org = frappe.defaults.get_user_permissions();
        const default_company =
            permitted_org.Company && permitted_org.Company.length > 0
                ? permitted_org.Company[0].doc
                : null;

        search_filters.forEach(filter => {
            if (filter.fieldname === "company") {
                page.company.set_value(default_company);  // reset to default
            } else {
                page[filter.fieldname].set_value('');
            }
        });
    }
    function search_transaction_receipt_gun_dclr(filters, page) {
        page.body.find(".result-container-gun-dclr").remove();
        page.body.find('#download_btn_group_gun_dclr').remove();
        frappe.call({
            method: "gunthewari.gunthewari.page.gun_demand_clear.gun_demand_clear.gun_plot_demand",
            args: {...filters, page: page.current_page, page_size: page.page_size },
            
            freeze: true,
            freeze_message: __("Searching..."),
            callback: function (r) {
                if (r.message) {
                    const ts_note = r.message.results;
                    if (!ts_note || ts_note.length === 0) {
                        frappe.msgprint({ title: __('No Data Found'), indicator: 'red', message: __('No details found for the given criteria.') });
                        return;
                    }
                    page.total_results = r.message.total_results;
                    
                    transaction_number_details_gun_dclr(r.message.results, page);
                    update_pagination_gun_dclr(page);
                } else {
                    display_no_results_message_gun_dclr(page);
                }
            }
        });
    }

    function transaction_number_details_gun_dclr(results, page) {
        if (!results || results.length === 0) {
            display_no_results_message_gun_dclr(page);
            return;
        }
        const result_container_gun_dclr = $('<div class="result-container-gun-dclr"></div>').appendTo(page.body);
        $(`<h4 class="form-section-heading-gun-dclr">${__('Demand Details')}</h4>`).appendTo(result_container_gun_dclr);
        const columns = [
			{ id: 'name', name: __('Demand'), width: 160, editable: false },
			{ id: 'plot_id', name: __('Plot ID'), width: 160, editable: false },
			{ id: 'plot_number', name: __('Plot Number'), width: 160, editable: false },
			{
                id: 'actions',
                name: __('Actions'),
                width: 150,
                editable: false,
                format: (value, row, column, data) => {
                    return `
                        <button class="btn btn-primary btn-sm view-details"
                            data-plot-demand="${data.plot_id}"
                            data-demand-generation="${data.demand_generation_id || ''}"
                            data-demand-verification="${data.demand_verification_id || ''}"
                            data-demand-id="${data.name || ''}">
                            ${__('Cancel Demand')}
                        </button>`;
                },
            },
        ];
        results = results.map(result => ({
            ...result,
        }));
        page.data_for_table = results;
    
        const datatable = new frappe.DataTable(result_container_gun_dclr[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Demand Found'),
        });

        $(result_container_gun_dclr).find('.dt-cell__content').css({ 'text-align': 'center' });
        $(result_container_gun_dclr).on('click', '.view-details', function () {
            const plot_demand_id = $(this).data('demand-id');
            const plot_demand = $(this).data('plot-demand');
            const demand_generation_id = $(this).data('demand-generation');
            const demand_verification_id = $(this).data('demand-verification');
            if (!plot_demand) return;

            let dialog = new frappe.ui.Dialog({
                title: __("Cancel Demand"),
                fields: [
                    {
                        fieldtype: "Small Text",
                        fieldname: "remarks",
                        label: __("Remarks"),
                        reqd: 1
                    }
                ],
                primary_action_label: __("Submit"),
                primary_action: function () {

                    let values = dialog.get_values();
                    if (!values) return;

                    frappe.call({
                        method: "gunthewari.gunthewari.page.gun_demand_clear.gun_demand_clear.clear_plot_demand",
                        args: {
                            plot_demand: plot_demand,
                            plot_demand_id: plot_demand_id,
                            demand_generation_id: demand_generation_id,
                            demand_verification_id: demand_verification_id,
                            remarks: values.remarks
                        },
                        freeze: true,
                        freeze_message: __("Requesting For Cancel Demand..."),
                        callback: function (r) {
                            if (r.message) {
                                frappe.show_alert({
                                    message: __(r.message.message),
                                    indicator: "green"
                                });

                                dialog.hide();

                                // Refresh results
                                search_transaction_receipt_gun_dclr(
                                    gather_filters_gun_dclr(page),
                                    page
                                );
                                setTimeout(() => {
                                    frappe.set_route("app/gunthewari");
                                }, 1200);
                            }
                        },
                        error: function(err) {
                            console.error(err);
                            frappe.msgprint("Server Error — check console");
                        }
                    });
                }
            });


            dialog.show();
        });
        create_pagination_controls_gun_dclr(result_container_gun_dclr, page);
    }

    function create_pagination_controls_gun_dclr(container, page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const pagination = $(`
            <div class="text-center pagination-controls-gun-dclr">
                <button id="prev_btn_gun_dclr" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_dclr" class="btn btn-secondary" ${page.current_page === totalPages ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        `).appendTo(container);

        pagination.find('#prev_btn_gun_dclr').on('click', () => {
            if (page.current_page > 1) {
                page.current_page--;
                search_transaction_receipt_gun_dclr(gather_filters_gun_dclr(page), page);
                page.body.find('#download_btn_group_gun_dclr').remove();
            }
        });
        pagination.find('#next_btn_gun_dclr').on('click', () => {
            if (page.current_page < totalPages) {
                page.current_page++;
                search_transaction_receipt_gun_dclr(gather_filters_gun_dclr(page), page);
                page.body.find('#download_btn_group_gun_dclr').remove();
            }
        });
    }

    function update_pagination_gun_dclr(page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const paginationControls = page.body.find('.pagination-controls');
        paginationControls.find('span').text(`Page ${page.current_page} of ${totalPages}`);
        paginationControls.find('#prev_btn_gun_dclr').prop('disabled', page.current_page === 1);
        paginationControls.find('#next_btn_gun_dclr').prop('disabled', page.current_page === totalPages);
    }

    function display_no_results_message_gun_dclr(page) {
        const result_container_gun_dclr = $('<div class="result-container-gun-dclr"></div>').appendTo(page.body);
        result_container_gun_dclr.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
        page.body.find('#download_btn_group_gun_dclr').remove();
    }
};
