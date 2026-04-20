frappe.pages['gun-charges-dmnd-col'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Charges Wise Demand Collection',
		single_column: true
	});

    page.current_page = 1;
    page.current_page_t2 = 1;
    page.page_size = 20;

    page.page_size_t2 = 20;
    page.total_results = 0;
    page.total_results_t2 = 0;

    page.clear_actions();
    page.clear_menu();
    page.clear_custom_actions();

    $(page.body).addClass("page-layout-main-section");
    let headType =null;
    
    const search_filters = [  
        {fieldname: 'company', label: __('Organization'), fieldtype: 'Link', options: "Company", reqd: true},
		{fieldname: 'mouza', label: __('Mouza'), fieldtype: 'Link', options: "Mouza", reqd: true},
        { fieldname: "from_date", label: __("From Date"), fieldtype: "Date", default: frappe.datetime.add_months(frappe.datetime.get_today(), -1) },
        {fieldname: "to_date", label: __("To Date"), fieldtype: "Date", reqd: true, default: frappe.datetime.get_today()},
    ];

    const filter_group = $('<div class="row"></div>').appendTo(page.body);
   
    search_filters.forEach(filter => {
        const field_wrapper = $('<div class="col-md-3"></div>').appendTo(filter_group);
        const field = frappe.ui.form.make_control({
            df: filter,
            parent: field_wrapper,
            render_input: true
        });
        field.refresh();
        if (filter.fieldtype === 'Date' && filter.default) {
            field.set_value(filter.default);
        }
        if (filter.fieldtype === 'Link' && filter.default) {
            field.set_value(filter.default);
        }
        page[filter.fieldname] = field;
 
        field.df.onchange = function () {
            $(page.body).find(`.mouza-details-container-gun-cdc,.mouza-details-heading-gun-cdc,.result-container-gun-cdc,.mouza-container-gun-cdc,
                .transaction-table-gun-cdc,.mouza-details-headings-gun-cdc,._ulb-details-headings-gun-cdc,#download_btn_group_gun_cdc,#_download_btn_group_gun_cdc`).remove();
        };
    });
    let permitted_company = frappe.defaults.get_user_permissions();
    const company = permitted_company.Company && permitted_company.Company.length > 0 ? permitted_company.Company[0].doc : null;
    if (page.company) {
        page.company.set_value(company);
    }

    $('<hr>').appendTo(page.body);
 
    const button_group = $(`
        <div class="form-group row">
            <div class="col-sm-12 text-right">
                <button class="btn btn-outline-danger border border-danger clear_btn_gun_cdc btn-md px-5 mr-2" id="clear_btn_gun_cdc">${__('Clear')}</button>
                <button class="btn btn-primary search_btn_gun_cdc btn-md px-5" id="search_btn_gun_cdc">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);
 
    $('#search_btn_gun_cdc').on('click', function() {

        $(page.body).find(`._ulb-details-headings-gun-cdc,#_download_btn_group_gun_cdc,#download_btn_group_gun_cdc`).remove();
        if (!validate_filters_gun_cdc(page)) return;
    
        const filters = gather_filters_gun_cdc(page);
        page.current_page = 1;
        
    
        $(page.body).find(`.mouza-details-container-gun-cdc,.mouza-details-heading-gun-cdc,.result-container-gun-cdc,.mouza-container-gun-cdc,
            .transaction-table-gun-cdc,.mouza-details-headings-gun-cdc`).remove();
    
        count_applicants_gun_cdc_t1(filters, page);
    });
    
 
    $('#clear_btn_gun_cdc').on('click', function() {
        gclear_filters_gun_cdc(page);
    });
 
    function validate_filters_gun_cdc(page) {
        if (!page.from_date.get_value() || !page.to_date.get_value()) {
            frappe.msgprint({
                title: __('Date Required'),
                indicator: 'red',
                message: __('Please select both "From Date" and "To Date" before searching.')
            });
            return false;
        }
        if (!page.company.get_value()) {
            frappe.msgprint({
                title: __('Organization Required'),
                indicator: 'red',
                message: __('Please select Organization before searching.')
            });
            return false;
        }
        if (new Date(page.from_date.get_value()) > new Date(page.to_date.get_value())) {
            frappe.msgprint({ 
                title: __('Invalid Date Range'), 
                indicator: 'red', 
                message: __('"From Date" cannot be after "To Date".') 
            });
            return false;
        }
        return true;
    }
 
    function gather_filters_gun_cdc(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }
 
    function gclear_filters_gun_cdc(page) {
        page.body.find('.result-container-gun-cdc').remove();
        search_filters.forEach(filter => {
            page[filter.fieldname].set_value('');
        });
    }
    function count_applicants_gun_cdc_t1(filters, page) {
        $(page.body).find(`._ulb-details-headings-gun-cdc,.result-container-gun-cdc,#_download_btn_group_gun_cdc,#download_btn_group_gun_cdc`).remove();
    
        frappe.call({
            method: 'gunthewari.gunthewari.page.gun_charges_dmnd_col.gun_charges_dmnd_col.count_transactions',
            args: { ...filters, page: page.current_page, page_size: page.page_size },
            freeze: true,
            freeze_message: __("Searching..."),

            callback: function (r) {
                if (r.message) {
                    page.total_results = r.message.total_results;
                    $(`<div class="d-flex justify-content-between align-items-center">
                         <h4 class="mouza-details-headings-gun-cdc">
                            <u style="color: #164897;">${__('Charges Wise Counter Details')}</u>
                        </h4>

                        <div class="form-group row" id="download_btn_group_gun_cdc" style="margin-bottom: 10px;">
                            <div class="col-sm-12 text-right">
                                <button class="btn btn-sm" style="background-color: green; border-color: green; color: white; margin-right: 10px;" id="download_excel_btn_gun_cdc">
                                    <i class="fa fa-file-excel-o" aria-hidden="true"></i> ${__('Export to Excel')}
                                </button>
                               
                            </div>
                        </div>
                    </div>`).appendTo(page.body);                                
                
                    $('#download_excel_btn_gun_cdc').on('click', function () {
                        const filters = gather_filters_gun_cdc(page);
                        const api_url = '/api/method/gunthewari.gunthewari.page.gun_charges_dmnd_col.gun_charges_dmnd_col.count_transactions';
                        const data = {
                            export_to_excel: true,
                            ...filters
                        };
                        open_url_post(api_url, data);
                    });

                    display_results_gun_cdc(r.message.results, page);

                } else {
                    display_no_results_message_gun_cdc(page);
                }
            }
        });
    }
    function display_results_gun_cdc(results,page) {

        if (!results || results.length === 0) {
            display_no_results_message_gun_cdc(page);
            return;
        } 
        $(page.body).find('.result-container-gun-cdc').remove();

        const result_container_gun_cdc = $('<div class="transaction-table-gun-cdc result-container-gun-cdc" style="margin-top: 20px;"></div>').appendTo(page.body);
        
        const columns = [
            { id: 'particular', name: __('Particulars'), width: 800, editable: false  },
            { id: 'total_revenue', name: __("Revenue"), width: 200, editable: false },
        ];
    
        results.forEach(result => {
            const row = $('<div class="transaction-row"></div>').appendTo(result_container_gun_cdc);
            
            columns.forEach(column => {
                const cell = $('<div class="transaction-cell"></div>').appendTo(row);
                const value = result[column.id] || '';  
                cell.text(value);
            });
        });
    
        page.data_for_table = results;
    
        const datatable = new frappe.DataTable(result_container_gun_cdc[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Application Found'),
        });
        create_pagination_controls(result_container_gun_cdc, page);

    }
    
    function create_pagination_controls(container, page, is_table_2) {
        const total_results = is_table_2 ? page.total_results_t2 : page.total_results;
        const current_page = is_table_2 ? page.current_page_t2 : page.current_page;
        const page_size = is_table_2 ? page.page_size_t2 : page.page_size;
        const totalPages = Math.ceil(total_results / page_size);
    
        if (totalPages === 0) return;
    
        const pagination_container = $('<div class="text-center pagination-controls" style="margin-top: 20px;"></div>')
            .appendTo(container);
    
        $(`<button class="btn btn-secondary">${__('Previous')}</button>`)
            .appendTo(pagination_container)
            .prop('disabled', current_page === 1)
            .on('click', function () {
                if (current_page > 1) {
                    handle_pagination_change(false);
                }
            });
        $('<span class="mx-2">')
            .text(`Page ${current_page} of ${totalPages}`)
            .appendTo(pagination_container);
    
        $(`<button class="btn btn-secondary">${__('Next')}</button>`)
            .appendTo(pagination_container)
            .prop('disabled', current_page === totalPages)
            .on('click', function () {
                if (current_page < totalPages) {
                    handle_pagination_change(true);
                }
            });
        function handle_pagination_change(is_next) {
            if (is_table_2) {
                page.current_page_t2 += is_next ? 1 : -1;
    
                page.body.find('#_download_btn_group_gun_cdc').remove();
    
                const company = page.company?.get_value?.();
                const from_date_value = page.from_date?.get_value?.();
                const to_date_value = page.to_date?.get_value?.();
    
                if (!company || !from_date_value || !to_date_value) {
                    console.error(__("Missing required filter values."));
                    return;
                }
    
                fetch_ulb_details_gun_cdc_t2(headType, company, from_date_value, to_date_value, page);
            } else {
                page.current_page += is_next ? 1 : -1;
    
                $(page.body).find(`.mouza-details-container-gun-cdc,.mouza-details-heading-gun-cdc,.result-container-gun-cdc,.mouza-container-gun-cdc,
                                   .transaction-table-gun-cdc,.mouza-details-headings-gun-cdc`).remove();
                const filters = gather_filters_gun_cdc(page);
                if (!filters) {
                    console.error(__("Failed to gather filters."));
                    return;
                }
                count_applicants_gun_cdc_t1(filters, page);
            }
        }
    }
    
    function display_no_results_message_gun_cdc(page) {
        const result_container_gun_cdc = $('<div class="result-container-gun-cdc"></div>').appendTo(page.body);
        result_container_gun_cdc.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
        $(page.body).find(`._ulb-details-headings-gun-cdc,#_download_btn_group_gun_cdc,#download_btn_group_gun_cdc,.mouza-details-headings-gun-cdc`).remove();      
    }
};