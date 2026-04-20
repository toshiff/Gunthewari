frappe.pages['gun-revenue-report'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Demand Collection Report',
		single_column: true
	});
    page.current_page = 1;
    page.page_size = 20;
    page.total_results = 0;
    page.clear_actions();
    page.clear_menu();
    page.clear_custom_actions();

	$(`<h4 class="form-section-heading-gun-rr">${__("Demand Collection Report") }</h4>`).appendTo(page.body);
    $(page.body).addClass("page-layout-main-section");

    const search_filters = [
        { fieldname: "company", label: __("Organization"), fieldtype: 'Link', options: "Company", reqd: true,},
        { fieldname: "from_date", label: __("From Date"), fieldtype: "Date", default: frappe.datetime.add_months(frappe.datetime.get_today(), -1) },
        { fieldname: "to_date", label: __("To Date"), fieldtype: "Date", default: frappe.datetime.get_today() },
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
        if (filter.fieldtype === 'Date' && filter.default) field.set_value(filter.default);
        page[filter.fieldname] = field;
		field.df.onchange = () => {
            $(page.body).find(`.result-container-gun-rr,.form-section-heading-gun-rr,#download_btn_group_gun_rr`).remove();
		};
		
    });
    let permitted_company = frappe.defaults.get_user_permissions();
    const company = permitted_company.Company && permitted_company.Company.length > 0 ? permitted_company.Company[0].doc : null;
    if (page.company) {
        page.company.set_value(company);
    }
    const button_group = $(`
        <div class="form-group row">
            <div class="col-sm-12 d-flex justify-content-end">
                <button class="btn btn-outline-danger border border-danger clear_btn-gun-rr btn-md mr-2" id="clear_btn_gun_rr">${__('Clear')}</button>
                <button class="btn btn-primary search-btn-gun-rr btn-md px-5" id="search_btn_gun_rr">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);
    
    
    $("#search_btn_gun_rr").on("click", function () {
        if (!validate_filters_gun_rr(page)) return;
        const filters = gather_filters_gun_rr(page);
        page.current_page = 1;
        search_transaction_receipt_gun_rr(filters, page);
		page.body.find('.form-section-heading-gun-rr').remove();		
    });
    
    $('#clear_btn_gun_rr').on('click', function () {
        clear_filters_gun_rr(page);
    });
    
    function validate_filters_gun_rr(page) {
        const fromDate = page.from_date.get_value();
        const toDate = page.to_date.get_value();
        const company = page.company.get_value();

		if(!company){
			frappe.msgprint({ 
				title: __('Organization Required'), 
				indicator: 'red', 
				message: __('Please select Organization before searching.') 
			});
			return false;
		}
        if (!fromDate || !toDate) {
            frappe.msgprint({ 
                title: __('Date Required'), 
                indicator: 'red', 
                message: __('Please select both "From Date" and "To Date" before searching.') 
            });
            return false;
        }
        if (new Date(fromDate) > new Date(toDate)) {
            frappe.msgprint({ 
                title: __('Invalid Date Range'), 
                indicator: 'red', 
                message: __('"From Date" cannot be after "To Date".') 
            });
            return false;
        }
        return true;
    }
    
    function gather_filters_gun_rr(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }
    function clear_filters_gun_rr(page) {
        page.body.find('.result-container-gun-rr').remove();
        search_filters.forEach(filter => {
            page[filter.fieldname].set_value('');
        });
    }
	function search_transaction_receipt_gun_rr(filters, page) {
		page.body.find(".result-container-gun-rr").remove();
		page.body.find(".form-section-heading-gun-rr").remove();
        page.body.find('#download_btn_group_gun_rr').remove();
		frappe.dom.unfreeze();
	
		frappe.call({
			method: "gunthewari.gunthewari.page.gun_revenue_report.gun_revenue_report.count_transaction_details",
			args: { ...filters },
			freeze: true,
			freeze_message: __("Fetching count..."),
			callback: function (r) {
				if (r.message) {
					count_transaction_gun_rr(page, r.message.total_records);
				}
			}
		});
	
		frappe.call({
			method: "gunthewari.gunthewari.page.gun_revenue_report.gun_revenue_report.get_transaction_details",
			args: { ...filters, page: page.current_page, page_size: page.page_size },
			freeze: true,
			freeze_message: __("Searching..."),
			callback: function (r) {
				if (r.message) {
					const applicants = r.message.results;
					if (!applicants || applicants.length === 0) {
						frappe.msgprint({ 
							title: __('No Data Found'), 
							indicator: 'red', 
							message: __('No data found for the given criteria.') 
						});
						return;
					}
					page.total_results = r.message.total_results;
                    $(`<div class="d-flex justify-content-between align-items-center">
                        <h4 class="form-section-heading-gun-rr">
                            <u style="color: #164897;">${__('Payment Details')}</u>
                        </h4>
                        <div class="form-group row" id="download_btn_group_gun_rr" style="margin-bottom: 10px;">
                            <div class="col-sm-12 text-right">
                                <button class="btn btn-sm" style="background-color: green; border-color: green; color: white; margin-right: 10px;" id="download_excel_btn_gun_rr">
                                    <i class="fa fa-file-excel-o" aria-hidden="true"></i> ${__('Export to Excel')}
                                </button>
                            </div>
                        </div>
                    </div>`).appendTo(page.body);                    
                                                
                    $('#download_excel_btn_gun_rr').on('click', function () {
                        const filters = gather_filters_gun_rr(page);
                        const api_url = '/api/method/gunthewari.gunthewari.page.gun_revenue_report.gun_revenue_report.get_transaction_details';
                        const data = {
                            export_to_excel: true,
                            ...filters
                        };
                        open_url_post(api_url, data);
                    });
					transaction_number_details_gun_rr(r.message.results, page);
				} else {
					display_no_results_message_gun_rr(page);
				}
			}
		});
	}
	function count_transaction_gun_rr(page, total_records) {
		let resultContainer = page.body.find(".result-container-gun-rr");
		
		if (resultContainer.length === 0) {
			resultContainer = $('<div class="result-container-gun-rr"></div>').appendTo(page.body);
		}
		const countField = $(`
			<div class="count-field" style="margin-bottom: 10px;">
				<h3 class="form-section-heading-gun-rr">
					<u style="color: #164897; font-weight: normal; font-size: 16px;">${__('Number of Payments')}</u>
				</h3>
				<input type="text" class="total-records-field" value="${total_records}" readonly style="border: 1px solid lightgray; background: transparent; color: #000; pointer-events: none;"> <br><br>
			</div>`);
	
		resultContainer.prepend(countField);
	}
    function transaction_number_details_gun_rr(results, page) {
        if (!results || results.length === 0) {
            display_no_results_message_gun_rr(page);
            return;
        }

        const result_container_gun_rr = $('<div class="result-container-gun-rr"></div>').appendTo(page.body);
        const columns = [
            { id: 'name', name: __('Demand Note'), width: 140,editable: false },
            { id: 'plot_id', name: __('Plot ID'), width: 140,editable: false },
            { id: 'login_user_full_name', name: __('Demand Created By'), width: 200,editable: false },
            { id: 'clearing_date', name: __('Payment Date'), width: 130,editable: false },
            { id: 'paid_amount', name: __('Amount Paid'), width: 130,editable: false },
        ];
        results = results.map(result => ({
            ...result,
            application_date: frappe.format(result.application_date, { fieldtype: 'Date' }) || '',
        }));
        page.data_for_table = results;
    
        const datatable = new frappe.DataTable(result_container_gun_rr[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Application Found'),
        });
        $(result_container_gun_rr).find('.dt-cell__content').css({ 'text-align': 'center' });

        create_pagination_controls_gun_rr(result_container_gun_rr, page);
    }
    function create_pagination_controls_gun_rr(container, page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const pagination = $(`
            <div class="text-center pagination-controls_gun_rr">
                <button id="prev_btn_gun_rr" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_rr" class="btn btn-secondary" ${page.current_page === totalPages ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        `).appendTo(container);

        pagination.find('#prev_btn_gun_rr').on('click', () => {
            if (page.current_page > 1) {
                page.current_page--;
                search_transaction_receipt_gun_rr(gather_filters_gun_rr(page), page);
            }
        });
        pagination.find('#next_btn_gun_rr').on('click', () => {
            if (page.current_page < totalPages) {
                page.current_page++;
                search_transaction_receipt_gun_rr(gather_filters_gun_rr(page), page);
            }
        });
    }
    function display_no_results_message_gun_rr(page) {
        const result_container_gun_rr = $('<div class="result-container-gun-rr"></div>').appendTo(page.body);
        result_container_gun_rr.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
        page.body.find('#download_btn_group_gun_rr').remove();
    }
};
