frappe.pages['gun-plot-search'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Plot Search',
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
        { fieldname: "company", label: "Organization", fieldtype: "Link", options: "Company"},
        { fieldname: "division", label: "Division", fieldtype: "Link", options: "Division" },
        { fieldname: "mouza", label: "Mouza", fieldtype: "Link", options: "Mouza" },
        { fieldname: "layout", label: __("Layout"), fieldtype: 'Link', options: "Layout", get_query: function () {
            return {
                query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_layouts",
				filters: {
                    "mouza": page.mouza.get_value()
                }
            };
        }},
        { fieldname: "name", label: "Plot ID", fieldtype: "Link", options: "Plot" },
        { fieldname: "mobile_number", label: "Mobile Number", fieldtype: "Data"}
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
        if (filter.fieldname === "mobile_number") {
            field.$input.on("input", function () {
                let value = field.get_value() || "";

                value = value.replace(/\D/g, "");

                if (value.length > 10) {
                    value = value.slice(0, 10);
                }

                field.set_value(value);
            });
        }
        if (filter.default) {
            field.set_value(filter.default);
        }
        page[filter.fieldname] = field;
		field.df.onchange = () => {
            if (filter.fieldname === "mouza") {
                if (page.layout) page.layout.set_value("");
            }
			page.body.find('.result-container-gun-gps').remove();
            page.body.find('#download_btn_group_gun_gps').remove();
		};
		
    });
    let permitted_org = frappe.defaults.get_user_permissions();
    const company = permitted_org.Company && permitted_org.Company.length > 0 ? permitted_org.Company[0].doc : null;
    if (page.company) {
        page.company.set_value(company);
    }
    const division = permitted_org.Division && permitted_org.Division.length > 0 ? permitted_org.Division[0].doc : null;
    if (page.division) {
        page.division.set_value(division);
    }
    const button_group = $(`
        <div class="form-group row">
            <div class="col-sm-12 d-flex justify-content-end">
                <button class="btn btn-outline-danger border border-danger clear-btn-vc-dur btn-md mr-2" id="clear_btn_gun_gps">${__('Clear')}</button>
                <button class="btn btn-primary search-btn-vc-dur btn-md px-5" id="search_btn_gun_gps">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);
    
    $("#search_btn_gun_gps").on("click", function () {
        if (!validate_filters_gun_gps(page)) return;
        let mobile = page.mobile_number.get_value();
        if (mobile && mobile.length !== 10) {
            frappe.msgprint("Mobile number must be exactly 10 digits");
            return;
        }
        const filters = gather_filters_gun_gps(page);
        page.current_page = 1;
        search_transaction_receipt_gun_gps(filters,page);
        page.body.find('#download_btn_group_gun_gps').remove();

    });
    
    $('#clear_btn_gun_gps').on('click', function () {
        clear_filters_gun_gps(page);
        const permitted_org = frappe.defaults.get_user_permissions();
        const default_company =
            permitted_org.Company && permitted_org.Company.length > 0
                ? permitted_org.Company[0].doc
                : null;
        const default_division =
            permitted_org.Division && permitted_org.Division.length > 0
                ? permitted_org.Division[0].doc
                : null;
        search_filters.forEach(filter => {
            if (filter.fieldname === "company") {
                page.company.set_value(default_company);
            } 
            else if (filter.fieldname === "division") {
                page.division.set_value(default_division);
            }
            else {
                page[filter.fieldname].set_value('');
            }
        });
    });
    
    function validate_filters_gun_gps(page) {
        const company = page.company.get_value();
        // const division = page.division.get_value();
		if(!company){
            frappe.msgprint({ 
                title: __('Organization Required'), 
                indicator: 'red', 
                message: __('Please select Organization before searching.') 
            });
            return false;
        }
        // if(!division){
        //     frappe.msgprint({ 
        //         title: __('Division Required'), 
        //         indicator: 'red', 
        //         message: __('Please select Division before searching.') 
        //     });
        //     return false;
        // }
        
        return true;
    }
    
    function gather_filters_gun_gps(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }
    function clear_filters_gun_gps(page) {
        page.body.find('.result-container-gun-gps').remove();
        search_filters.forEach(filter => {
            page[filter.fieldname].set_value('');
        });
    }
    function search_transaction_receipt_gun_gps(filters, page) {
        page.body.find(".result-container-gun-gps").remove();
        page.body.find('#download_btn_group_gun_gps').remove();
        frappe.call({
            method: "gunthewari.gunthewari.page.gun_plot_search.gun_plot_search.search_plots",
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
                    transaction_number_details_gun_gps(r.message.results, page);
                    update_pagination_gun_gps(page);
                } else {
                    display_no_results_message_gun_gps(page);
                }
            }
        });
    }

    function transaction_number_details_gun_gps(results, page) {
        if (!results || results.length === 0) {
            display_no_results_message_gun_gps(page);
            return;
        }
        const result_container_gun_gps = $('<div class="result-container-gun-gps"></div>').appendTo(page.body);
        $(`<h4 class="form-section-heading-gun-gps">${__('Plot Details')}</h4>`).appendTo(result_container_gun_gps);
        
        const columns = [
            {
                id: "plot_id",
                name: "Plot ID",
                width: 170,
                editable: false,
                format: v => `<a href="#" class="plot-link" data-id="${v}">${v}</a>`
            },
            { id: "plot_number", name: "Plot No.", width: 110, editable: false },
            { id: "layout_name", name: "Layout", width: 350, editable: false },
            { id: "plot_area", name: "Plot Area", width: 110, editable: false },
            { id: "applicant_id", name: "Applicant ID", width: 170, editable: false },
            { id: "mobile_number", name: "Mobile No.", width: 130, editable: false }
        ];
        results = results.map(result => ({
            ...result,
        }));
        page.data_for_table = results;
    
        const datatable = new frappe.DataTable(result_container_gun_gps[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Plots Found'),
        });

        $(result_container_gun_gps).find('.dt-cell__content').css({ 'text-align': 'center' });

        result_container_gun_gps.on("click", ".plot-link", function(e) {
            e.preventDefault();
			const plot_id = $(this).data("id");
			frappe.new_doc("Demand Generation", { plot_id: plot_id});
        });
        create_pagination_controls_gun_gps(result_container_gun_gps, page);
    }

    function create_pagination_controls_gun_gps(container, page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const pagination = $(`
            <div class="text-center pagination-controls-gun-gps">
                <button id="prev_btn_gun_gps" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_gps" class="btn btn-secondary" ${page.current_page === totalPages ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        `).appendTo(container);

        pagination.find('#prev_btn_gun_gps').on('click', () => {
            if (page.current_page > 1) {
                page.current_page--;
                search_transaction_receipt_gun_gps(gather_filters_gun_gps(page), page);
                page.body.find('#download_btn_group_gun_gps').remove();
            }
        });
        pagination.find('#next_btn_gun_gps').on('click', () => {
            if (page.current_page < totalPages) {
                page.current_page++;
                search_transaction_receipt_gun_gps(gather_filters_gun_gps(page), page);
                page.body.find('#download_btn_group_gun_gps').remove();
            }
        });
    }

    function update_pagination_gun_gps(page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const paginationControls = page.body.find('.pagination-controls-gun-gps');
        paginationControls.find('span').text(`Page ${page.current_page} of ${totalPages}`);
        paginationControls.find('#prev_btn_gun_gps').prop('disabled', page.current_page === 1);
        paginationControls.find('#next_btn_gun_gps').prop('disabled', page.current_page === totalPages);
    }

    function display_no_results_message_gun_gps(page) {
        const result_container_gun_gps = $('<div class="result-container-gun-gps"></div>').appendTo(page.body);
        result_container_gun_gps.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
        page.body.find('#download_btn_group_gun_gps').remove();
    }
};
