frappe.pages['gun-download-rl'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Download RL',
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
		{ fieldname: "plot_id", label: __("Plot ID"), fieldtype: 'Link', options: "Plot", get_query: function () {
            return {
                query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_plots",
				filters: {
                    "layout": page.layout.get_value()
                }
            };
        }},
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
			page.body.find('.result-container-gun-gdrl').remove();
            page.body.find('#download_btn_group_gun_gdrl').remove();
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
                <button class="btn btn-outline-danger border border-danger clear-btn-vc-dur btn-md mr-2" id="clear_btn_gun_gdrl">${__('Clear')}</button>
                <button class="btn btn-primary search-btn-vc-dur btn-md px-5" id="search_btn_gun_gdrl">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);
    
    $("#search_btn_gun_gdrl").on("click", function () {
        // if (!validate_filters_gun_gdrl(page)) return;
        const filters = gather_filters_gun_gdrl(page);
        page.current_page = 1;
        search_transaction_receipt_gun_gdrl(filters,page);
        page.body.find('#download_btn_group_gun_gdrl').remove();

    });
    
    $('#clear_btn_gun_gdrl').on('click', function () {
        clear_filters_gun_gdrl(page);
    });
    
    // function validate_filters_gun_gdrl(page) {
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
    
    function gather_filters_gun_gdrl(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }
    function clear_filters_gun_gdrl(page) {
        page.body.find('.result-container-gun-gdrl').remove();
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
    function search_transaction_receipt_gun_gdrl(filters, page) {
        page.body.find(".result-container-gun-gdrl").remove();
        page.body.find('#download_btn_group_gun_gdrl').remove();
        frappe.call({
            method: "gunthewari.gunthewari.page.gun_download_rl.gun_download_rl.get_downloaded_rl",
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
                    $(`<div class="form-group row" id="download_btn_group_gun_gdrl" style="margin-bottom: 10px;">
                        <div class="col-sm-12 text-right">
                            <button class="btn btn-sm" style="background-color: green; border-color: green; #006400; color: white; margin-right: 10px;" id="download_excel_btn_gun_gdrl">
                                <i class="fa fa-file-excel-o" aria-hidden="true"></i> ${__('Export to Excel')}
                            </button>
                        </div>
                    </div>`).appendTo(page.body);                

                    $('#download_excel_btn_gun_gdrl').on('click', function () {
                        const filters = gather_filters_gun_gdrl(page);
                        const api_url = '/api/method/gunthewari.gunthewari.page.gun_download_rl.gun_download_rl.get_downloaded_rl';
                        const data = {
                            export_to_excel: true,
                            ...filters
                        };
                        open_url_post(api_url, data);
                    });
                    
                    transaction_number_details_gun_gdrl(r.message.results, page);
                    update_pagination_gun_gdrl(page);
                } else {
                    display_no_results_message_gun_gdrl(page);
                }
            }
        });
    }

    function transaction_number_details_gun_gdrl(results, page) {
        if (!results || results.length === 0) {
            display_no_results_message_gun_gdrl(page);
            return;
        }
        const result_container_gun_gdrl = $('<div class="result-container-gun-gdrl"></div>').appendTo(page.body);
        $(`<h4 class="form-section-heading-gun-gdrl">${__('Plot Details')}</h4>`).appendTo(result_container_gun_gdrl);
        const columns = [
			{ id: 'plot_id', name: __('Plot'), width: 140, editable: false },
            { id: 'division_name', name: __('Division'), width: 100, editable: false },
			{ id: 'mouza_name', name: __('Mouza'), width: 140, editable: false },
            { id: 'layout_name_in_eng', name: __('Layout Name'), width: 350, editable: false },
			{ id: 'plot_number', name: __('Plot Number'), width: 130, editable: false },
			{ id: 'actions',
				name: __('Actions'),
				width: 130,
				editable: false,
				format: (value, row, column, data) => {
					return `<button 
								class="btn btn-primary btn-sm download-rl" 
								data-file="${data.regularization_letter || ''}">
								${__('Download RL')}
							</button>`;
				},
			},

        ];
        results = results.map(result => ({
            ...result,
        }));
        page.data_for_table = results;
    
        const datatable = new frappe.DataTable(result_container_gun_gdrl[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Layout Application Found'),
        });

        $(result_container_gun_gdrl).find('.dt-cell__content').css({ 'text-align': 'center' });
		$(result_container_gun_gdrl).on('click', '.download-rl', function () {
			const file_url = $(this).data('file');

			if (!file_url) {
				frappe.msgprint(__('RL document not attached.'));
				return;
			}

			const full_url = file_url.startsWith('http')
				? file_url
				: window.location.origin + file_url;

			const link = document.createElement('a');
			link.href = full_url;
			link.download = '';
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
		});




        create_pagination_controls_gun_gdrl(result_container_gun_gdrl, page);
    }

    function create_pagination_controls_gun_gdrl(container, page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const pagination = $(`
            <div class="text-center pagination-controls-gun-gdrl">
                <button id="prev_btn_gun_gdrl" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_gdrl" class="btn btn-secondary" ${page.current_page === totalPages ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        `).appendTo(container);

        pagination.find('#prev_btn_gun_gdrl').on('click', () => {
            if (page.current_page > 1) {
                page.current_page--;
                search_transaction_receipt_gun_gdrl(gather_filters_gun_gdrl(page), page);
                page.body.find('#download_btn_group_gun_gdrl').remove();
            }
        });
        pagination.find('#next_btn_gun_gdrl').on('click', () => {
            if (page.current_page < totalPages) {
                page.current_page++;
                search_transaction_receipt_gun_gdrl(gather_filters_gun_gdrl(page), page);
                page.body.find('#download_btn_group_gun_gdrl').remove();
            }
        });
    }

    function update_pagination_gun_gdrl(page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const paginationControls = page.body.find('.pagination-controls');
        paginationControls.find('span').text(`Page ${page.current_page} of ${totalPages}`);
        paginationControls.find('#prev_btn_gun_gdrl').prop('disabled', page.current_page === 1);
        paginationControls.find('#next_btn_gun_gdrl').prop('disabled', page.current_page === totalPages);
    }

    function display_no_results_message_gun_gdrl(page) {
        const result_container_gun_gdrl = $('<div class="result-container-gun-gdrl"></div>').appendTo(page.body);
        result_container_gun_gdrl.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
        page.body.find('#download_btn_group_gun_gdrl').remove();
    }
};
