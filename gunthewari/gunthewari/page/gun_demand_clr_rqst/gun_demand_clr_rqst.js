frappe.pages['gun-demand-clr-rqst'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Demand Clear Request',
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
			page.body.find('.result-container-gun-dm-clr-rq').remove();
            page.body.find('#download_btn_group_gun_dm_clr_rq').remove();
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
                <button class="btn btn-primary search-btn-vc-dur btn-md px-5" id="search_btn_gun_dm_clr_rq">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);
    
    $("#search_btn_gun_dm_clr_rq").on("click", function () {
        if (!validate_filters_gun_dm_clr_rq(page)) return;
        const filters = gather_filters_gun_dm_clr_rq(page);
        page.current_page = 1;
        search_transaction_receipt_gun_dm_clr_rq(filters,page);
        page.body.find('#download_btn_group_gun_dm_clr_rq').remove();

    });
    
    function validate_filters_gun_dm_clr_rq(page) {
        const company = page.company.get_value();
		if(!company){
            frappe.msgprint({ 
                title: __('Organization Required'), 
                indicator: 'red', 
                message: __('Please select Organization before searching.') 
            });
            return false;
        }
        
        return true;
    }
    
    function gather_filters_gun_dm_clr_rq(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }
    function search_transaction_receipt_gun_dm_clr_rq(filters, page) {
        page.body.find(".result-container-gun-dm-clr-rq").remove();
        page.body.find('#download_btn_group_gun_dm_clr_rq').remove();
        frappe.call({
            method: "gunthewari.gunthewari.page.gun_demand_clr_rqst.gun_demand_clr_rqst.get_demand_details",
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
                    $(`<div class="form-group row" id="download_btn_group_gun_dm_clr_rq" style="margin-bottom: 10px;">
                        <div class="col-sm-12 text-right">
                            <button class="btn btn-sm" style="background-color: green; border-color: green; #006400; color: white; margin-right: 10px;" id="download_excel_btn_gun_dm_clr_rq">
                                <i class="fa fa-file-excel-o" aria-hidden="true"></i> ${__('Export to Excel')}
                            </button>
                        </div>
                    </div>`).appendTo(page.body);                
                    $('#download_excel_btn_gun_dm_clr_rq').on('click', function () {
                        const filters = gather_filters_gun_dm_clr_rq(page);
                        const api_url = '/api/method/gunthewari.gunthewari.page.gun_demand_clr_rqst.gun_demand_clr_rqst.get_demand_details';
                        const data = {
                            export_to_excel: true,
                            ...filters
                        };
                        open_url_post(api_url, data);
                    });
                    
                    transaction_number_details_gun_dm_clr_rq(r.message.results, page);
                    update_pagination_gun_dm_clr_rq(page);
                } else {
                    display_no_results_message_gun_dm_clr_rq(page);
                }
            }
        });
    }

    function transaction_number_details_gun_dm_clr_rq(results, page) {
        if (!results || results.length === 0) {
            display_no_results_message_gun_dm_clr_rq(page);
            return;
        }
        const result_container_gun_dm_clr_rq = $('<div class="result-container-gun-dm-clr-rq"></div>').appendTo(page.body);
        $(`<h4 class="form-section-heading-gun-dm-clr-rq">${__('Demand Clearing Requests')}</h4>`).appendTo(result_container_gun_dm_clr_rq);
        const columns = [
			{ id: 'mouza_name', name: __('Mouza'), width: 160, editable: false },
			{ id: 'khasra', name: __('Khasra'), width: 150, editable: false },
            { id: 'layout_name', name: __('Layout Name'), width: 340, editable: false },
			{ id: 'plot_id', name: __('Plot ID'), width: 150, editable: false },
			{ id: 'name', name: __('Clerance Requests'), width: 130, editable: false, hidden: true },
			{ id: 'workflow_state', name: __('Status'), width: 130, editable: false },
			{
                id: 'actions',
                name: __('Actions'),
                width: 110,
                editable: false,
                format: (value, row, column, data) => {
                    return `<button class="btn btn-primary btn-sm view-details" data-la-note="${data.name}">
                        ${__('View Details')}
                    </button>`;
                },
            },
        ];
        results = results.map(result => ({
            ...result,
        }));
        page.data_for_table = results;
    
        const datatable = new frappe.DataTable(result_container_gun_dm_clr_rq[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
			inlineFilters: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Demand Found'),
        });

        $(result_container_gun_dm_clr_rq).find('.dt-cell__content').css({ 'text-align': 'center' });
		$(result_container_gun_dm_clr_rq).on('click', '.view-details', function () {
			const la_name = $(this).data('la-note');
			if (la_name) {
				frappe.set_route("Form", "Demand Clearance", la_name);
			}
		});
        create_pagination_controls_gun_dm_clr_rq(result_container_gun_dm_clr_rq, page);
    }

    function create_pagination_controls_gun_dm_clr_rq(container, page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const pagination = $(`
            <div class="text-center pagination-controls-gun-dm-clr-rq">
                <button id="prev_btn_gun_dm_clr_rq" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_dm_clr_rq" class="btn btn-secondary" ${page.current_page === totalPages ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        `).appendTo(container);

        pagination.find('#prev_btn_gun_dm_clr_rq').on('click', () => {
            if (page.current_page > 1) {
                page.current_page--;
                search_transaction_receipt_gun_dm_clr_rq(gather_filters_gun_dm_clr_rq(page), page);
                page.body.find('#download_btn_group_gun_dm_clr_rq').remove();
            }
        });
        pagination.find('#next_btn_gun_dm_clr_rq').on('click', () => {
            if (page.current_page < totalPages) {
                page.current_page++;
                search_transaction_receipt_gun_dm_clr_rq(gather_filters_gun_dm_clr_rq(page), page);
                page.body.find('#download_btn_group_gun_dm_clr_rq').remove();
            }
        });
    }

    function update_pagination_gun_dm_clr_rq(page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const paginationControls = page.body.find('.pagination-controls');
        paginationControls.find('span').text(`Page ${page.current_page} of ${totalPages}`);
        paginationControls.find('#prev_btn_gun_dm_clr_rq').prop('disabled', page.current_page === 1);
        paginationControls.find('#next_btn_gun_dm_clr_rq').prop('disabled', page.current_page === totalPages);
    }

    function display_no_results_message_gun_dm_clr_rq(page) {
        const result_container_gun_dm_clr_rq = $('<div class="result-container-gun-dm-clr-rq"></div>').appendTo(page.body);
        result_container_gun_dm_clr_rq.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
        page.body.find('#download_btn_group_gun_dm_clr_rq').remove();
    }
};
