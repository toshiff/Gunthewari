frappe.pages['gun-plot-mutation'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Plot Mutation',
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
        { fieldname: "plot_id", label: __("Plot ID"), fieldtype: 'Link', options: "Plot", reqd: true}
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
			page.body.find('.result-container-gun-pl-mut').remove();
            page.body.find('#download_btn_group_gun_pl_mut').remove();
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
                <button class="btn btn-outline-danger border border-danger clear-btn-vc-dur btn-md mr-2" id="clear_btn_gun_pl_mut">${__('Clear')}</button>
                <button class="btn btn-primary search-btn-vc-dur btn-md px-5" id="search_btn_gun_pl_mut">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);
    
    $("#search_btn_gun_pl_mut").on("click", function () {
        if (!validate_filters_gun_pl_mut(page)) return;
        const filters = gather_filters_gun_pl_mut(page);
        page.current_page = 1;
        search_transaction_receipt_gun_pl_mut(filters,page);
        page.body.find('#download_btn_group_gun_pl_mut').remove();

    });
    
    $('#clear_btn_gun_pl_mut').on('click', function () {
        clear_filters_gun_pl_mut(page);
    });
    
    function validate_filters_gun_pl_mut(page) {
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
		// if (!plot_id) {
		// 	frappe.msgprint({ 
		// 		title: __('Plot ID Required'), 
		// 		indicator: 'red', 
		// 		message: __('Please select Plot ID before searching.') 
		// 	});
		// 	return false;
		// }
        return true;
    }
    
    function gather_filters_gun_pl_mut(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }
    function clear_filters_gun_pl_mut(page) {
        page.body.find('.result-container-gun-pl-mut').remove();
        const permitted_org = frappe.defaults.get_user_permissions();
        const default_company =
            permitted_org.Company && permitted_org.Company.length > 0
                ? permitted_org.Company[0].doc
                : null;

        search_filters.forEach(filter => {
            if (filter.fieldname === "company") {
                page.company.set_value(default_company);
            } else {
                page[filter.fieldname].set_value('');
            }
        });
    }
    function search_transaction_receipt_gun_pl_mut(filters, page) {
        page.body.find(".result-container-gun-pl-mut").remove();
        page.body.find('#download_btn_group_gun_pl_mut').remove();
        frappe.call({
            method: "gunthewari.gunthewari.page.gun_plot_mutation.gun_plot_mutation.get_plot_mutation_details",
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
                    
                    transaction_number_details_gun_pl_mut(r.message.results, page);
                    update_pagination_gun_pl_mut(page);
                } else {
                    display_no_results_message_gun_pl_mut(page);
                }
            }
        });
    }

    function transaction_number_details_gun_pl_mut(results, page) {
        if (!results || results.length === 0) {
            display_no_results_message_gun_pl_mut(page);
            return;
        }
        const result_container_gun_pl_mut = $('<div class="result-container-gun-pl-mut"></div>').appendTo(page.body);
        $(`<h4 class="form-section-heading-gun-pl-mut">${__('Memo Details')}</h4>`).appendTo(result_container_gun_pl_mut);
        const columns = [
			{ id: 'name', name: __('Plot Mutation'), width: 300, editable: false },
			{ id: 'plot_id', name: __('Plot ID'), width: 300, editable: false },
			{ id: 'workflow_state', name: __('Status'), width: 300, editable: false },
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
    
        const datatable = new frappe.DataTable(result_container_gun_pl_mut[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Memo Found'),
        });
        $(result_container_gun_pl_mut).find('.dt-cell__content').css({ 'text-align': 'center' });
		$(result_container_gun_pl_mut).on('click', '.view-details', function () {
			const la_name = $(this).data('la-note');
			if (la_name) {
				frappe.set_route("Form", "Plot Mutation", la_name);
			}
		});
        create_pagination_controls_gun_pl_mut(result_container_gun_pl_mut, page);
    }

    function create_pagination_controls_gun_pl_mut(container, page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const pagination = $(`
            <div class="text-center pagination-controls-gun-pl-mut">
                <button id="prev_btn_gun_pl_mut" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_pl_mut" class="btn btn-secondary" ${page.current_page === totalPages ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        `).appendTo(container);

        pagination.find('#prev_btn_gun_pl_mut').on('click', () => {
            if (page.current_page > 1) {
                page.current_page--;
                search_transaction_receipt_gun_pl_mut(gather_filters_gun_pl_mut(page), page);
                page.body.find('#download_btn_group_gun_pl_mut').remove();
            }
        });
        pagination.find('#next_btn_gun_pl_mut').on('click', () => {
            if (page.current_page < totalPages) {
                page.current_page++;
                search_transaction_receipt_gun_pl_mut(gather_filters_gun_pl_mut(page), page);
                page.body.find('#download_btn_group_gun_pl_mut').remove();
            }
        });
    }

    function update_pagination_gun_pl_mut(page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const paginationControls = page.body.find('.pagination-controls');
        paginationControls.find('span').text(`Page ${page.current_page} of ${totalPages}`);
        paginationControls.find('#prev_btn_gun_pl_mut').prop('disabled', page.current_page === 1);
        paginationControls.find('#next_btn_gun_pl_mut').prop('disabled', page.current_page === totalPages);
    }

    function display_no_results_message_gun_pl_mut(page) {
        const result_container_gun_pl_mut = $('<div class="result-container-gun-pl-mut"></div>').appendTo(page.body);
        result_container_gun_pl_mut.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
        page.body.find('#download_btn_group_gun_pl_mut').remove();
    }
};
