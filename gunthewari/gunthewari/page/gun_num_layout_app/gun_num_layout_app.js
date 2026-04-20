frappe.pages['gun-num-layout-app'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Layout Applicaiton',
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
		{ fieldname: "mouza", label: __("Mouza"), fieldtype: "Link", options: "Mouza"},
        { fieldname: "layout", label: __("Layout"), fieldtype: 'Link', options: "Layout", get_query: function () {
            return {
                query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_layouts",
				filters: {
                    "mouza": page.mouza.get_value()
                }
            };
        }},
        {fieldname: 'workflow_state', label: __('Application Status'), fieldtype: 'Select', default: 'All', options: 
            [
                'All','Submitted','Sent to Survey Agency','Sent to City Survey','Sent to Town Planning',
                'Sent For Valuation','Pending From Executive Engineer','Pending From General Manager', 
                'Pending From Honorable Chairman','Approved By Honorable Chairman', 'On Hold','Returned','Resubmitted',
                'Rejected'
            ]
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
			page.body.find('.result-container-gun-num-lapp').remove();
            page.body.find('#download_btn_group_gun_num_lapp').remove();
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
                <button class="btn btn-outline-danger border border-danger clear-btn-vc-dur btn-md mr-2" id="clear_btn_gun_num_lapp">${__('Clear')}</button>
                <button class="btn btn-primary search-btn-vc-dur btn-md px-5" id="search_btn_gun_num_lapp">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);
    
    $("#search_btn_gun_num_lapp").on("click", function () {
        if (!validate_filters_gun_num_lapp(page)) return;
        const filters = gather_filters_gun_num_lapp(page);
        page.current_page = 1;
        search_transaction_receipt_gun_num_lapp(filters,page);
        page.body.find('#download_btn_group_gun_num_lapp').remove();

    });
	

    $('#clear_btn_gun_num_lapp').on('click', function () {
        clear_filters_gun_num_lapp(page);
    });
	function auto_search_if_url_state() {
		let url_state = frappe.utils.get_url_arg("state");
		if (!url_state) return;
		url_state = decodeURIComponent(url_state).replace(/\+/g, " "); // ✅ important
		setTimeout(() => {
			if (!page.workflow_state) return;
			page.workflow_state.set_value(url_state);
			setTimeout(() => {
				$("#search_btn_gun_num_lapp").trigger("click");
			}, 300);

		}, 300);
	}

	auto_search_if_url_state();


    function validate_filters_gun_num_lapp(page) {
        const mouza = page.mouza.get_value();
        const layout = page.layout.get_value();
        const company = page.company.get_value();
        const workflow_state = page.workflow_state.get_value();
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
    
    function gather_filters_gun_num_lapp(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }
    function clear_filters_gun_num_lapp(page) {
        page.body.find('.result-container-gun-num-lapp').remove();
        search_filters.forEach(filter => {
            page[filter.fieldname].set_value('');
        });
    }
    function search_transaction_receipt_gun_num_lapp(filters, page) {
        page.body.find(".result-container-gun-num-lapp").remove();
        page.body.find('#download_btn_group_gun_num_lapp').remove();
        frappe.call({
            method: "gunthewari.gunthewari.page.gun_num_layout_app.gun_num_layout_app.get_layout_application",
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
                    $(`<div class="form-group row" id="download_btn_group_gun_num_lapp" style="margin-bottom: 10px;">
                        <div class="col-sm-12 text-right">
                            <button class="btn btn-sm" style="background-color: green; border-color: green; #006400; color: white; margin-right: 10px;" id="download_excel_btn_gun_num_lapp">
                                <i class="fa fa-file-excel-o" aria-hidden="true"></i> ${__('Export to Excel')}
                            </button>
                        </div>
                    </div>`).appendTo(page.body);                

                    $('#download_excel_btn_gun_num_lapp').on('click', function () {
                        const filters = gather_filters_gun_num_lapp(page);
                        const api_url = '/api/method/gunthewari.gunthewari.page.gun_num_layout_app.gun_num_layout_app.get_layout_application';
                        const data = {
                            export_to_excel: true,
                            ...filters
                        };
                        open_url_post(api_url, data);
                    });
                    
                    transaction_number_details_gun_num_lapp(r.message.results, page);
                    update_pagination_gun_num_lapp(page);
                } else {
                    display_no_results_message_gun_num_lapp(page);
                }
            }
        });
    }

    function transaction_number_details_gun_num_lapp(results, page) {
        if (!results || results.length === 0) {
            display_no_results_message_gun_num_lapp(page);
            return;
        }
        const result_container_gun_num_lapp = $('<div class="result-container-gun-num-lapp"></div>').appendTo(page.body);
        $(`<h4 class="form-section-heading-gun-num-lapp">${__('Layout Application Details')}</h4>`).appendTo(result_container_gun_num_lapp);
        const columns = [
			{ id: 'layout', name: __('Layout'), width: 120, editable: false },
            { id: 'division_name', name: __('Division'), width: 100, editable: false },
			{ id: 'mouza_name', name: __('Mouza'), width: 140, editable: false },
            { id: 'khasra', name: __('Khasra'), width: 150, editable: false },
            { id: 'layout_name', name: __('Layout Name'), width: 300, editable: false },
			{ id: 'workflow_state', name: __('Status'), width: 260, editable: false },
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
    
        const datatable = new frappe.DataTable(result_container_gun_num_lapp[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Layout Application Found'),
        });

        $(result_container_gun_num_lapp).find('.dt-cell__content').css({ 'text-align': 'center' });
		$(result_container_gun_num_lapp).on('click', '.view-details', function () {
			const la_name = $(this).data('la-note');
			if (la_name) {
				frappe.set_route("Form", "Layout Application", la_name);
			}
		});
        create_pagination_controls_gun_num_lapp(result_container_gun_num_lapp, page);
    }

    function create_pagination_controls_gun_num_lapp(container, page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const pagination = $(`
            <div class="text-center pagination-controls-gun-num-lapp">
                <button id="prev_btn_gun_num_lapp" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_num_lapp" class="btn btn-secondary" ${page.current_page === totalPages ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        `).appendTo(container);

        pagination.find('#prev_btn_gun_num_lapp').on('click', () => {
            if (page.current_page > 1) {
                page.current_page--;
                search_transaction_receipt_gun_num_lapp(gather_filters_gun_num_lapp(page), page);
                page.body.find('#download_btn_group_gun_num_lapp').remove();
            }
        });
        pagination.find('#next_btn_gun_num_lapp').on('click', () => {
            if (page.current_page < totalPages) {
                page.current_page++;
                search_transaction_receipt_gun_num_lapp(gather_filters_gun_num_lapp(page), page);
                page.body.find('#download_btn_group_gun_num_lapp').remove();
            }
        });
    }

    function update_pagination_gun_num_lapp(page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const paginationControls = page.body.find('.pagination-controls');
        paginationControls.find('span').text(`Page ${page.current_page} of ${totalPages}`);
        paginationControls.find('#prev_btn_gun_num_lapp').prop('disabled', page.current_page === 1);
        paginationControls.find('#next_btn_gun_num_lapp').prop('disabled', page.current_page === totalPages);
    }

    function display_no_results_message_gun_num_lapp(page) {
        const result_container_gun_num_lapp = $('<div class="result-container-gun-num-lapp"></div>').appendTo(page.body);
        result_container_gun_num_lapp.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
        page.body.find('#download_btn_group_gun_num_lapp').remove();
    }
};