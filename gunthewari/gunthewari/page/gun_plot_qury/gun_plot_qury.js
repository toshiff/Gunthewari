frappe.pages['gun-plot-qury'].on_page_load = function (wrapper) {
    $(wrapper).empty();

    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: __('Plot Query'),
        single_column: true
    });

    page.current_page = 1;
    page.current_page_t2 = 1;
    page.current_page_t3 = 1;

    page.page_size = 20;
    page.page_size_t2 = 20;
    page.page_size_t3 = 20;

    page.total_results = 0;
    page.total_results_t2 = 0;
    page.total_results_t3 = 0;

    page.selected_plot = null;
    page.selected_layout = null;
    page.selected_layout_id = null;

    page.clear_actions();
    page.clear_menu();
    page.clear_custom_actions();

    $(page.body).addClass("page-layout_name_e-main-section");

    // global state
    let layOut = null;
    let layOutId = null;

    // ===================== HELPERS =====================
    function cleanup_all_tables() {
        $(page.body).find(`
            .gun-details-container-gun-pq,
            .plot-details-container-gun-pq,
            .result-container-gun-pq,
            .transaction-table-gun-pq,
            .gun-details-headings-gun-pq,
            ._gun-details-headings-gun-pq,
            ._plot-details-headings-gun-pq,
            #download_btn_group_gun_pq_t1,
            #_download_btn_group_gun_pq_t2,
            #_download_btn_group_gun_pq_t3
        `).remove();
    }

    function cleanup_t1() {
        $(page.body).find(`
            .result-container-gun-pq,
            .transaction-table-gun-pq,
            .gun-details-headings-gun-pq,
            #download_btn_group_gun_pq_t1
        `).remove();
    }

    function cleanup_t2() {
        $(page.body).find(`
            .gun-details-container-gun-pq,
            ._gun-details-headings-gun-pq,
            .plot-details-container-gun-pq,
            ._plot-details-headings-gun-pq,
            #_download_btn_group_gun_pq_t2,
            #_download_btn_group_gun_pq_t3
        `).remove();
    }

    function cleanup_t3() {
        $(page.body).find(`
            .plot-details-container-gun-pq,
            ._plot-details-headings-gun-pq,
            #_download_btn_group_gun_pq_t3
        `).remove();
    }

    function open_url_post(url, data) {
        const form = document.createElement("form");
        form.method = "POST";
        form.action = url;
        form.target = "_blank";

        Object.keys(data || {}).forEach((key) => {
            const input = document.createElement("input");
            input.type = "hidden";
            input.name = key;
            input.value = data[key] ?? "";
            form.appendChild(input);
        });

        document.body.appendChild(form);
        form.submit();
        document.body.removeChild(form);
    }

    const search_filters = [
        { fieldname: 'company', label: __('Organization'), fieldtype: 'Link', options: "Company", reqd: true },
        { fieldname: 'division', label: __('Division'), fieldtype: 'Link', options: "Division" },
        { fieldname: 'mouza_id', label: __('Mouza'), fieldtype: 'Link', options: "Mouza" },
        { fieldname: 'khasra', label: __('Khasra'), fieldtype: 'Data'},
        { fieldname: 'layout', label: __('Layout'), fieldtype: 'Link', options: "Layout", get_query: function () {
            return {
                query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_layouts",
				filters: {
                    "division": page.division.get_value(),
                    "mouza": page.mouza_id.get_value()
                }
            };
        }},
        { fieldname: 'layout_name_e', label: __('Layout Name'), fieldtype: 'Data' },
        { fieldname: 'plot', label: __('Plot ID'), fieldtype: 'Link', options: "Plot", get_query: function () {
            return {
                query: "gunthewari.gunthewari.utils.gun_controller.get_filtered_plots",
                filters: {
                    "layout": page.layout.get_value()
                }
            };
        }},
        { fieldname: 'application_number', label: __('Application Number'), fieldtype: 'Link', options: "GUN Application" },
        { fieldname: 'f_name', label: __('First Name'), fieldtype: 'Data' },
        { fieldname: 'l_name', label: __('Last Name'), fieldtype: 'Data' },
        { fieldname: 'mobile_no', label: __('Mobile Number'), fieldtype: 'Data' },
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
        if (filter.fieldname === "mobile_no") {
            field.$input.on("input", function () {
                let value = field.get_value() || "";

                value = value.replace(/\D/g, "");

                if (value.length > 10) {
                    value = value.slice(0, 10);
                }

                field.set_value(value);
            });
        }
        page[filter.fieldname] = field;

        field.df.onchange = function () {
            cleanup_all_tables();
            if (filter.fieldname === "division" || filter.fieldname === "mouza_id") {
                if (page.layout) page.layout.set_value("");
                if (page.plot) page.plot.set_value("");
            }
            if (filter.fieldname === "layout") {
                if (page.plot) page.plot.set_value("");
            }
        };
    });

    const permitted_org = frappe.defaults.get_user_permissions();
    const company = permitted_org.Company && permitted_org.Company.length > 0 ? permitted_org.Company[0].doc : null;
    if (page.company) page.company.set_value(company);
    const division = permitted_org.Division && permitted_org.Division.length > 0 ? permitted_org.Division[0].doc : null;
    if (page.division) page.division.set_value(division);
    $('<hr>').appendTo(page.body);

    const button_group = $(`
        <div class="form-group row">
            <div class="col-sm-12 text-right">
                <button class="btn btn-outline-danger border border-danger clear_btn_gun_pq btn-md px-5 mr-2" id="clear_btn_gun_pq">${__('Clear')}</button>
                <button class="btn btn-primary search_btn_gun_pq btn-md px-5" id="search_btn_gun_pq">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);

    function gather_filters_gun_pq(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }

    function validate_filters_gun_pq(page) {
        const layout_name_e = page.layout_name_e.get_value();
        const mouza_id = page.mouza_id.get_value();
        const company = page.company.get_value();
        const plot = page.plot.get_value();
        const application_number = page.application_number.get_value();
        const layout = page.layout.get_value();
        const f_name = page.f_name.get_value();
        const l_name = page.l_name.get_value();
        const mobile_no = page.mobile_no.get_value();
        // const division = page.division.get_value();
        if (application_number) return true;

        if (!company) {
            frappe.msgprint({
                title: __('Mandatory'),
                indicator: 'red',
                message: __('Please select Organization before searching.')
            });
            return false;
        }
        // if (!division) {
        //     frappe.msgprint({
        //         title: __('Mandatory'),
        //         indicator: 'red',
        //         message: __('Please select Division before searching.')
        //     });
        //     return false;
        // }
        if (!layout && !layout_name_e && !mouza_id && !plot && !application_number && !f_name && !l_name && !mobile_no ) {
            frappe.msgprint({
                title: __('Mandatory'),
                indicator: 'red',
                message: __('Please select at least one option before searching.')
            });
            return false;
        }

        return true;
    }

    function gclear_filters_gun_pq(page) {
        cleanup_all_tables();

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

        page.selected_plot = null;
        page.selected_layout = null;
        page.selected_layout_id = null;

        page.current_page = 1;
        page.current_page_t2 = 1;
        page.current_page_t3 = 1;
    }


    $('#clear_btn_gun_pq').on('click', function () {
        gclear_filters_gun_pq(page);
    });

    $('#search_btn_gun_pq').on('click', function () {
        if (!validate_filters_gun_pq(page)) return;
        let mobile = page.mobile_no.get_value();
        if (mobile && mobile.length !== 10) {
            frappe.msgprint("Mobile number must be exactly 10 digits");
            return;
        }
        const filters = gather_filters_gun_pq(page);

        page.current_page = 1;
        page.current_page_t2 = 1;
        page.current_page_t3 = 1;

        cleanup_all_tables();

        if (filters.application_number) {
            fetch_gun_details_gun_pq_t3(
                null,
                filters.layout_name_e,
                filters.layout,   
                filters.mouza_id,
                filters.company,
                filters.application_number,
                filters.f_name,
                filters.l_name, 
                filters.mobile_no, 
                page
            );
            return;
        }
        if (filters.f_name) {
            fetch_gun_details_gun_pq_t3(
                null,
                filters.layout_name_e,
                filters.layout,   
                filters.mouza_id,
                filters.company,
                filters.application_number,
                filters.f_name,
                filters.l_name,  
                filters.mobile_no, 
                page
            );
            return;
        }
        if (filters.l_name) {
            fetch_gun_details_gun_pq_t3(
                null,
                filters.layout_name_e,
                filters.layout,   
                filters.mouza_id,
                filters.company,
                filters.application_number,
                filters.f_name,
                filters.l_name,  
                filters.mobile_no,
                page
            );
            return;
        }
        if (filters.mobile_no) {
            fetch_gun_details_gun_pq_t3(
                null,
                filters.layout_name_e,
                filters.layout,   
                filters.mouza_id,
                filters.company,
                filters.application_number,
                filters.f_name,
                filters.l_name,  
                filters.mobile_no,
                page
            );
            return;
        }
        if (filters.plot) {
            page.selected_plot = filters.plot;
            fetch_plot_master_details_gun_pq(filters.plot, page);
            return;
        }

        if (filters.layout) {
            layOut = filters.layout_name_e;
            layOutId = filters.layout;

            fetch_gun_details_gun_pq_t2(
                layOut,
                layOutId,
                filters.mouza_id,
                filters.application_number,
                filters.plot,
                filters.company,
                page
            );
            return;
        }

        count_applicants_gun_pq_t1(filters, page);
    });

    // ===================== TABLE 1 =====================
    function count_applicants_gun_pq_t1(filters, page) {
        cleanup_t1();

        frappe.call({
            method: 'gunthewari.gunthewari.page.gun_plot_qury.gun_plot_qury.count_transactions',
            args: { ...filters, page: page.current_page, page_size: page.page_size },
            freeze: true,
            freeze_message: __("Searching..."),
            callback: function (r) {
                if (!r.message) return display_no_results_message_gun_pq(page);

                page.total_results = r.message.total_results || 0;

                $(`<div class="d-flex justify-content-between align-items-center">
                        <h4 class="gun-details-headings-gun-pq">
                            <u style="color: #164897;">${__('Search Layout')}</u>
                        </h4>
                        <div class="form-group row" id="download_btn_group_gun_pq_t1" style="margin-bottom: 10px;">
                            <div class="col-sm-12 text-right">
                                <button class="btn btn-sm" style="background-color: green; border-color: green; color: white; margin-right: 10px;"
                                    id="download_excel_btn_gun_pq_t1">
                                    <i class="fa fa-file-excel-o"></i> ${__('Export to Excel')}
                                </button>
                            </div>
                        </div>
                    </div>`).appendTo(page.body);

                $(document)
                    .off("click", "#download_excel_btn_gun_pq_t1")
                    .on("click", "#download_excel_btn_gun_pq_t1", function () {
                        const api_url = '/api/method/gunthewari.gunthewari.page.gun_plot_qury.gun_plot_qury.count_transactions';
                        const data = { export_to_excel: 1, ...gather_filters_gun_pq(page) };
                        open_url_post(api_url, data);
                    });

                display_results_gun_pq(r.message.results, page);
            }
        });
    }

    function display_results_gun_pq(results, page) {
        if (!results || results.length === 0) return display_no_results_message_gun_pq(page);

        $(page.body).find('.result-container-gun-pq').remove();

        const result_container = $('<div id="table_t1" class="transaction-table-gun-pq result-container-gun-pq" style="margin-top: 20px;"></div>')
            .appendTo(page.body);

        const columns = [
            { id: 'layout_name_e', name: __('Layout Name'), width: 400, editable: false },
            { id: 'layout_mouza', name: __("Mouza"), width: 130, editable: false },
            { id: 'layout_khasra', name: __("Khasra"), width: 150, editable: false },
            { id: 'layout_mouza_khasra', name: __("Mouza Khasra"), width: 200, editable: false },
            {
                id: 'actions',
                name: __('Actions'),
                width: 110,
                editable: false,
                format: (value, row, column, data) => {
                    return `<button class="btn btn-primary btn-sm view-details" data-layout_name_e="${data.layout_name_e}">
                        ${__('View Details')}
                    </button>`;
                },
            },
        ];

        const datatable = new frappe.DataTable(result_container[0], {
            columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Application Found'),
        });

        create_pagination_controls(result_container, page, 't1');

        $(result_container)
            .off('click', '.view-details')
            .on('click', '.view-details', function () {
                page.current_page_t2 = 1;
                layOut = $(this).data('layout_name_e');
                layOutId = page.layout.get_value();

                fetch_gun_details_gun_pq_t2(
                    layOut,
                    layOutId,
                    page.mouza_id.get_value(),
                    page.application_number.get_value(),
                    page.plot.get_value(),
                    page.company.get_value(),
                    page
                );
                setTimeout(() => scroll_to_table("table_t2"), 300);
            });
    }

    // ===================== TABLE 2 =====================
    function fetch_gun_details_gun_pq_t2(layOut, layOutId, mouza_id, application_number, plot, company, page) {
        cleanup_t2();

        frappe.call({
            method: 'gunthewari.gunthewari.page.gun_plot_qury.gun_plot_qury.get_applicants',
            args: {
                layout_name_e: layOut,
                layout: layOutId,
                mouza_id,
                company,
                plot,
                application_number,
                page: page.current_page_t2,
                page_size: page.page_size_t2
            },
            freeze: true,
            freeze_message: __("Fetching Details..."),
            callback: function (r) {
                if (!r.message || !r.message.results || r.message.results.length === 0) {
                    frappe.msgprint({
                        title: __('No Data Found'),
                        indicator: 'red',
                        message: __('No applications found for the given Criteria.')
                    });
                    return;
                }

                page.total_results_t2 = r.message.total_results || 0;

                $(`<div class="d-flex justify-content-between align-items-center">
                        <h4 class="_gun-details-headings-gun-pq">
                            <u style="color: #164897;">${__('Search Plot')}</u>
                        </h4>
                        <div class="form-group row" id="_download_btn_group_gun_pq_t2" style="margin-bottom: 10px;">
                            <div class="col-sm-12 text-right">
                                <button class="btn btn-sm" style="background-color: green; border-color: green; color: white; margin-right: 10px;"
                                    id="_download_excel_btn_gun_pq_t2">
                                    <i class="fa fa-file-excel-o"></i> ${__('Export to Excel')}
                                </button>
                            </div>
                        </div>
                    </div>`).appendTo(page.body);

                $(document)
                    .off("click", "#_download_excel_btn_gun_pq_t2")
                    .on("click", "#_download_excel_btn_gun_pq_t2", function () {
                        const api_url = "/api/method/gunthewari.gunthewari.page.gun_plot_qury.gun_plot_qury.get_applicants";
                        open_url_post(api_url, {
                            export_to_excel: 1,
                            layout_name_e: layOut,
                            layout: layOutId,
                            mouza_id,
                            company,
                            plot,
                            application_number
                        });
                    });

                selected_gun_wise_details_table_gun_pq(r.message.results, page, layOut, layOutId);
            }
        });
    }

    function selected_gun_wise_details_table_gun_pq(results, page, layOut, layOutId) {
        $(page.body).find('.gun-details-container-gun-pq').remove();

        const container = $('<div id="table_t2" class="transaction-table-gun-pq gun-details-container-gun-pq" style="margin-top: 20px;"></div>')
            .appendTo(page.body);

        const columns = [
            { id: 'layout_name_e', name: __('Layout'), width: 350, editable: false },
            { id: 'plot_id', name: __('Plot ID'), width: 250, editable: false },
            { id: 'plot_number', name: __('Plot Number'), width: 200, editable: false },
            { id: 'is_reserved', name: __('Is Resereved'), width: 200, editable: false },
            {
                id: 'actions',
                name: __('Actions'),
                width: 110,
                editable: false,
                format: (value, row, column, data) => {
                    return `<button class="btn btn-primary btn-sm view-details" data-plot_id="${data.plot_id}">
                        ${__('View Details')}
                    </button>`;
                },
            },
        ];

        const datatable = new frappe.DataTable(container[0], {
            columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Applications Found'),
        });

        create_pagination_controls(container, page, 't2');

        $(container)
            .off('click', '.view-details')
            .on('click', '.view-details', function () {
                page.current_page_t3 = 1;

                page.selected_plot = $(this).data('plot_id');
                page.selected_layout = layOut;
                page.selected_layout_id = layOutId;

                fetch_gun_details_gun_pq_t3(
                    page.selected_plot,
                    page.selected_layout,
                    page.selected_layout_id,
                    page.mouza_id.get_value(),
                    page.company.get_value(),
                    page.f_name.get_value(),
                    page.l_name.get_value(),
                    page.mobile_no.get_value(),
                    page.application_number.get_value(),
                    page
                );
                setTimeout(() => scroll_to_table("table_t3"), 300);
            });
    }
    // ===================== TABLE PLOT MASTER =====================
    function fetch_plot_master_details_gun_pq(plot_id, page) {
        cleanup_all_tables();
        frappe.call({
            method: "gunthewari.gunthewari.page.gun_plot_qury.gun_plot_qury.get_plot_master_details",
            args: { plot_id },
            freeze: true,
            freeze_message: __("Fetching Plot Details..."),
            callback: function (r) {
                if (!r.message) {
                    frappe.msgprint(__('Plot not found'));
                    return;
                }

                display_plot_master_table_gun_pq([r.message], page);
            }
        });
    }
    function display_plot_master_table_gun_pq(results, page) {
        const container = $('<div id="table_plot_master" class="transaction-table-gun-pq plot-master-container" style="margin-top:20px;"></div>')
            .appendTo(page.body);

        $('<h4 style="color:#164897;"><u>Plot Details</u></h4>').appendTo(container);

        const columns = [
            { id: 'name', name: __('Plot ID'), width: 160, editable: false },
            { id: 'plot_number', name: __('Plot Number'), width: 140, editable: false },
            { id: 'layout_name_in_eng', name: __('Layout'), width: 250, editable: false },
            { id: 'mouza_name', name: __('Mouza'), width: 150, editable: false },
            { id: 'plot_area', name: __('Plot Area'), width: 130, editable: false },
            { id: 'is_reserved', name: __('Reserved'), width: 120, editable: false },
            {
                id: 'actions',
                name: __('View'),
                width: 100,
                editable: false,
                format: (value, row, column, data) => {
                    return `<button class="btn btn-primary btn-sm plot-popup-view" data-plot="${data.name}">
                                View
                            </button>`;
                }
            }
        ];

        const datatable = new frappe.DataTable(container[0], {
            columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            noDataMessage: __('No Plot Found')
        });

        $(container)
            .off('click', '.plot-popup-view')
            .on('click', '.plot-popup-view', function () {
                open_plot_popup_with_html($(this).data('plot'));
            });

        scroll_to_table("table_plot_master");
    }
    function open_plot_popup_with_html(plot_id) {
        const dialog = new frappe.ui.Dialog({
            title: __('Plot Details'),
            size: 'large',
            fields: [
                { fieldtype: 'Section Break', label: __('Basic Info') },
                { fieldtype: 'Data', fieldname: 'name', label: __('Plot ID'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'layout_name_in_eng', label: __('Layout Name'), read_only: 1 },
                { fieldtype: 'Section Break', label: __('Plot Info') },
                { fieldtype: 'Data', fieldname: 'plot_number', label: __('Plot Number'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'mouza_name', label: __('Mouza Name'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'khasra_numbers', label: __('Khasra'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'mobile_number', label: __('Mobile Number'), read_only: 1 },

                { fieldtype: 'Section Break', label: __('Sale Deed Details') },
                { fieldtype: 'Data', fieldname: 'sale_deed_date', label: __('Sale Deed Date'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'sale_deed_plot_area', label: __('Sale Deed Plot Area'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'sale_deed_construction_area', label: __('Sale Deed Construction Area'), read_only: 1 },
                
                { fieldtype: 'Section Break', label: __('Area Details') },
                { fieldtype: 'Link', fieldname: 'applicant_id', label: __('Applicant ID'), options: 'GUN Application', read_only: 1 },
                { fieldtype: 'Data', fieldname: 'memo_given', label: __('Memo Given'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'plot_area', label: __('Plot Area'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'initial_deposit_amount', label: __(' Initial Deposit Amount'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'built_up_area', label: __('Builtup Area'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'construction_area', label: __('Construction Area'), read_only: 1 },
                
                { fieldtype: 'Section Break', label: __('Reservation Details') },
                { fieldtype: 'Data', fieldname: 'is_reserved', label: __('Is Reserved'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'reservation_type', label: __('Reservation Type'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'unreservation_type', label: __('Unreservation Type'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Small Text', fieldname: 'reservation_reason', label: __('Reason'), read_only: 1 },
                
                { fieldtype: 'Section Break', label: __('Owner Details') },

                {
                    fieldtype: 'Table',
                    fieldname: 'owners',
                    label: __('Owners'),
                    read_only: 1,
                    cannot_add_rows: true,
                    cannot_delete_rows: true,
                    in_place_edit: false,
                    fields: [
                        {
                            fieldtype: 'Data',
                            fieldname: 'first_name',
                            label: __('First Name'),
                            in_list_view: 1,
                            read_only: 1
                        },
                        {
                            fieldtype: 'Data',
                            fieldname: 'middle_name',
                            label: __('Middle Name'),
                            in_list_view: 1,
                            read_only: 1
                        },
                        {
                            fieldtype: 'Data',
                            fieldname: 'last_name',
                            label: __('Last Name'),
                            in_list_view: 1,
                            read_only: 1
                        },
                        {
                            fieldtype: 'Small Text',
                            fieldname: 'address',
                            label: __('Address'),
                            in_list_view: 1,
                            read_only: 1
                        }
                    ]
                },
            ]
        });

        frappe.call({
            method: "gunthewari.gunthewari.page.gun_plot_qury.gun_plot_qury.get_plot_master_details",
            args: { plot_id },
            callback: function (r) {
                if (!r.message) return;

                let d = r.message;

                const yes_no = v => (v ? __("Yes") : __("No"));
                const fmt_date = v => v ? frappe.datetime.str_to_user(v) : "";

                d.is_reserved = yes_no(d.is_reserved);
                d.memo_given = yes_no(d.memo_given);
                d.sale_deed_date = fmt_date(d.sale_deed_date);

                dialog.set_df_property('reservation_type', 'hidden', 1);
                dialog.set_df_property('unreservation_type', 'hidden', 1);
                dialog.set_df_property('reservation_reason', 'hidden', 1);

                if (d.is_reserved === "Yes" && d.reservation_type) {
                    dialog.set_df_property('reservation_type', 'hidden', 0);
                    dialog.set_df_property('reservation_reason', 'hidden', 0);
                }

                if (d.is_reserved === "No" && d.unreservation_type) {
                    dialog.set_df_property('unreservation_type', 'hidden', 0);
                    dialog.set_df_property('reservation_reason', 'hidden', 0);
                }

                dialog.set_values(d);

                // ---- Fill Owner Table ----
                if (d.owners && d.owners.length) {
                    dialog.fields_dict.owners.df.data = d.owners;
                    dialog.fields_dict.owners.grid.refresh();
                }

                dialog.show();

            }
        });
    }


    // ===================== TABLE 3 =====================
    function fetch_gun_details_gun_pq_t3(plotNumber, layout_name_e, layout, mouza_id, company, application_number, f_name, l_name, mobile_no, page) {
        cleanup_t3();

        frappe.call({
            method: 'gunthewari.gunthewari.page.gun_plot_qury.gun_plot_qury.get_plot_applicants',
            args: {
                layout_name_e,
                mouza_id,
                layout,
                company,
                plot_id: plotNumber,
                application_number,
                f_name,
                l_name,
                mobile_no,
                page: page.current_page_t3,
                page_size: page.page_size_t3
            },
            freeze: true,
            freeze_message: __("Fetching Details..."),
            callback: function (r) {
                if (!r.message || !r.message.results || r.message.results.length === 0) {
                    frappe.msgprint({
                        title: __('No Data Found'),
                        indicator: 'red',
                        message: __('No applications found for the given Criteria.')
                    });
                    return;
                }

                page.total_results_t3 = r.message.total_results || 0;

                $(`<div class="d-flex justify-content-between align-items-center">
                        <h4 class="_plot-details-headings-gun-pq">
                            <u style="color: #164897;">${__('Search Applicants')}</u>
                        </h4>
                        <div class="form-group row" id="_download_btn_group_gun_pq_t3" style="margin-bottom: 10px;">
                            <div class="col-sm-12 text-right">
                                <button class="btn btn-sm" style="background-color: green; border-color: green; color: white; margin-right: 10px;"
                                    id="_download_excel_btn_gun_pq_t3">
                                    <i class="fa fa-file-excel-o"></i> ${__('Export to Excel')}
                                </button>
                            </div>
                        </div>
                    </div>`).appendTo(page.body);

                $(document)
                    .off("click", "#_download_excel_btn_gun_pq_t3")
                    .on("click", "#_download_excel_btn_gun_pq_t3", function () {
                        const api_url = "/api/method/gunthewari.gunthewari.page.gun_plot_qury.gun_plot_qury.get_plot_applicants";
                        open_url_post(api_url, {
                            export_to_excel: 1,
                            layout_name_e,
                            layout,
                            mouza_id,
                            company,
                            plot_id: plotNumber,
                            application_number
                        });
                    });

                selected_plot_wise_details_table_gun_pq(r.message.results, page);
            }
        });
    }

    function selected_plot_wise_details_table_gun_pq(results, page) {
        $(page.body).find('.plot-details-container-gun-pq').remove();

        const container = $('<div id="table_t3" class="transaction-table-gun-pq plot-details-container-gun-pq" style="margin-top: 20px;"></div>')
            .appendTo(page.body);

        const columns = [
            { id: 'name', name: __('Application No.'), width: 170, editable: false },
            { id: 'layout_name_e', name: __('Layout Name'), width: 280, editable: false },
            { id: 'layout_mouza_khasra', name: __('Mouza Khasra'), width: 180, editable: false },
            { id: 'plot_id', name: __('Plot'), width: 130, editable: false },
            { id: 'plot_number', name: __('Plot No.'), width: 100, editable: false },
            { id: 'initial_deposit_amount', name: __('Depost Amount'), width: 150, editable: false },
            
            {
                id: 'actions',
                name: __('View'),
                width: 80,
                editable: false,
                format: (value, row, column, data) => {
                    return `<button class="btn btn-primary btn-sm popup-view"
                                data-application="${data.name}"
                                data-plot="${data.plot_id}">
                                View
                            </button>`;
                }

            }
        ];

        const datatable = new frappe.DataTable(container[0], {
            columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Applications Found'),
        });

        $(container)
            .off('click', '.popup-view')
            .on('click', '.popup-view', function () {
                open_popup_with_html(
                    $(this).data('application'),
                    $(this).data('plot')
                );
            });


        create_pagination_controls(container, page, 't3');
    }

    // ===================== POPUP =====================
    function open_popup_with_html(application_name, plot_id) {
        const dialog = new frappe.ui.Dialog({
            title: __('Nagpur Improvement Trust'),
            size: 'large',
            fields: [
                { fieldtype: 'Section Break', label: __('Application Details') },
                { fieldtype: 'Data', fieldname: 'name', label: __('Application No.'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'trans_date', label: __('Application Date'), read_only: 1 },

                { fieldtype: 'Section Break', label: __('Area Details') },
                { fieldtype: 'Data', fieldname: 'layout_name', label: __('Layout'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'mouza_khasra', label: __('Mouza Khasra'), read_only: 1 },

                { fieldtype: 'Section Break' },
                { fieldtype: 'Data', fieldname: 'plot_id', label: __('Plot ID'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'built_up_area', label: __('Builtup Area'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'is_built_up', label: __('Is Built Up'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'is_reserved', label: __('Is Reserved'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'mobile_no', label: __('Mobile Number'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'mouza_name', label: __('Mouza'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'plot_number', label: __('Plot Number'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'is_court_case', label: __('Is Court Case'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'memo_given', label: __('Memo Given'), read_only: 1 },

                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'plot_area', label: __('Plot Area'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'is_ack', label: __('Is Acknowledge'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'status', label: __('Status'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'initial_deposit_amount', label: __(' Initial Deposit Amount'), read_only: 1 },

                { fieldtype: 'Column Break' },
                { fieldtype: 'Data', fieldname: 'layout_khasra', label: __('Khasra'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'sale_deed_date', label: __('Agreement'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'issubmit', label: __('Is Submitted'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'pin_code', label: __('Pincode'), read_only: 1 },

                { fieldtype: 'Section Break' },
                { fieldtype: 'Data', fieldname: 'remark', label: __('Remarks'), read_only: 1 },

                { fieldtype: 'Section Break', label: __('Reservation Details'), fieldname: 'reservation_section' },
                { fieldtype: 'Data', fieldname: 'reservation_type', label: __('Resundefinedervation Type'), read_only: 1 },
                { fieldtype: 'Data', fieldname: 'unreservation_type', label: __('Unreservation Type'), read_only: 1 },
                { fieldtype: 'Column Break' },
                { fieldtype: 'Small Text', fieldname: 'reservation_reason', label: __('Reason'), read_only: 1 },
                { fieldtype: 'Section Break', label: __('Owner Details') },

                {
                    fieldtype: 'Table',
                    fieldname: 'owners',
                    label: __('Owners'),
                    read_only: 1,
                    cannot_add_rows: true,
                    cannot_delete_rows: true,
                    in_place_edit: false,
                    fields: [
                        {
                            fieldtype: 'Data',
                            fieldname: 'first_name',
                            label: __('First Name'),
                            in_list_view: 1,
                            read_only: 1
                        },
                        {
                            fieldtype: 'Data',
                            fieldname: 'middle_name',
                            label: __('Middle Name'),
                            in_list_view: 1,
                            read_only: 1
                        },
                        {
                            fieldtype: 'Data',
                            fieldname: 'last_name',
                            label: __('Last Name'),
                            in_list_view: 1,
                            read_only: 1
                        },
                        {
                            fieldtype: 'Small Text',
                            fieldname: 'address',
                            label: __('Address'),
                            in_list_view: 1,
                            read_only: 1
                        }
                    ]
                }

            ]
        });

        frappe.call({
            method: 'gunthewari.gunthewari.page.gun_plot_qury.gun_plot_qury.get_popup_details',
            args: { application_name, plot_id },
            callback: function (r) {
                if (!r.message) {
                    frappe.msgprint(__('No data found'));
                    return;
                }

                let data = r.message;
                data.initial_deposit_amount = format_currency(data.initial_deposit_amount || 0);

                const yes_no = (val) => {
                    if (val === 1 || val === "1" || val === true) return __("Yes");
                    if (val === 0 || val === "0" || val === false) return __("No");
                    return "";
                };

                const fmt_date = (val) => {
                    if (!val) return "";
                    return frappe.format(val, { fieldtype: "Date" }) || "";
                };

                data.is_court_case = yes_no(data.is_court_case);
                data.issubmit = yes_no(data.issubmit);
                data.is_built_up = yes_no(data.is_built_up);
                data.is_ack = yes_no(data.is_ack);
                data.is_reserved = yes_no(data.is_reserved);
                data.memo_given = yes_no(data.memo_given);

                if ([0, 1, "0", "1", true, false].includes(data.status)) {
                    data.status = yes_no(data.status);
                }

                data.sale_deed_date = fmt_date(data.sale_deed_date);
                data.trans_date = fmt_date(data.trans_date);
                
                
                dialog.set_values(data);
                dialog.set_df_property('reservation_section', 'hidden', 1);
                if (data.owners && data.owners.length) {
                    dialog.fields_dict.owners.df.data = data.owners;
                    dialog.fields_dict.owners.grid.refresh();
                }

                if (data.is_reserved === "Yes") {
                    dialog.set_df_property('reservation_section', 'hidden', 0);
                    dialog.set_df_property('reservation_type', 'hidden', 0);
                    dialog.set_df_property('unreservation_type', 'hidden', 1);
                }

                if (data.is_reserved === "No") {
                    dialog.set_df_property('reservation_section', 'hidden', 0);
                    dialog.set_df_property('reservation_type', 'hidden', 1);
                    dialog.set_df_property('unreservation_type', 'hidden', 0);
                }

                if (!data.reservation_type && !data.unreservation_type && !data.reservation_reason) {
                    dialog.set_df_property('reservation_section', 'hidden', 1);
                }
                dialog.show();
            }
        });
    }

    // ===================== PAGINATION =====================
    function create_pagination_controls(container, page, tableType) {
        let total_results, current_page, page_size;

        switch (tableType) {
            case 't1':
                total_results = page.total_results;
                current_page = page.current_page;
                page_size = page.page_size;
                break;

            case 't2':
                total_results = page.total_results_t2;
                current_page = page.current_page_t2;
                page_size = page.page_size_t2;
                break;

            case 't3':
                total_results = page.total_results_t3;
                current_page = page.current_page_t3;
                page_size = page.page_size_t3;
                break;

            default:
                console.error('Invalid table type');
                return;
        }

        const totalPages = Math.ceil(total_results / page_size);
        if (!totalPages || totalPages <= 1) return;

        const pagination_container = $(`<div class="text-center pagination-controls" style="margin-top: 20px;"></div>`)
            .appendTo(container);

        $('<button class="btn btn-secondary">Previous</button>')
            .appendTo(pagination_container)
            .prop('disabled', current_page === 1)
            .on('click', () => handle_pagination_change(false));

        $('<span class="mx-2">')
            .text(`Page ${current_page} of ${totalPages}`)
            .appendTo(pagination_container);

        $('<button class="btn btn-secondary">Next</button>')
            .appendTo(pagination_container)
            .prop('disabled', current_page === totalPages)
            .on('click', () => handle_pagination_change(true));

        function handle_pagination_change(is_next) {
            switch (tableType) {
                case 't1': {
                    page.current_page += is_next ? 1 : -1;
                    cleanup_t1();
                    count_applicants_gun_pq_t1(gather_filters_gun_pq(page), page);
                    break;
                }

                case 't2': {
                    page.current_page_t2 += is_next ? 1 : -1;
                    cleanup_t2();
                    fetch_gun_details_gun_pq_t2(
                        layOut,
                        layOutId,
                        page.mouza_id.get_value(),
                        page.application_number.get_value(),
                        page.plot.get_value(),
                        page.company.get_value(),
                        page
                    );
                    break;
                }

                case 't3': {
                    page.current_page_t3 += is_next ? 1 : -1;
                    cleanup_t3();
                    fetch_gun_details_gun_pq_t3(
                        page.selected_plot,
                        page.selected_layout,
                        page.selected_layout_id,
                        page.mouza_id.get_value(),
                        page.company.get_value(),
                        page.application_number.get_value(),
                        page
                    );
                    break;
                }
            }
        }
    }

    function display_no_results_message_gun_pq(page) {
        cleanup_all_tables();
        const result_container = $('<div class="result-container-gun-pq"></div>').appendTo(page.body);
        result_container.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
    }
    function open_url_post(url, data) {
        url = frappe.urllib.get_full_url(url);

        data.csrf_token = frappe.csrf_token;

        let form = $('<form>')
            .attr("method", "POST")
            .attr("action", url)
            .attr("target", "_blank")
            .css("display", "none");

        Object.keys(data).forEach(key => {
            form.append(
                $('<input>')
                    .attr("type", "hidden")
                    .attr("name", key)
                    .attr("value", data[key] ?? "")
            );
        });

        $("body").append(form);
        form.submit();
        form.remove();
    }

    function scroll_to_table(table_id) {
        const el = document.getElementById(table_id);
        if (!el) return;

        el.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }
};