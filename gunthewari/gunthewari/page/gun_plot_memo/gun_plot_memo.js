frappe.pages['gun-plot-memo'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Memo Details',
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
		{ fieldname: "applicant_id", label: __("Application ID"), fieldtype: "Link", options: "GUN Application", get_query: function () {
            return {
                query: "gunthewari.gunthewari.utils.gun_controller.get_applicants_filterd_by_plots",
				filters: {
                    "plot_id": page.plot_id.get_value()
                }
            };
        }},
        { fieldname: "plot_id", label: __("Plot ID"), fieldtype: 'Link', options: "Plot", get_query: function () {
            return {
                query: "gunthewari.gunthewari.utils.gun_controller.get_plots_filtered_by_applicants",
				filters: {
                    "applicant_id": page.applicant_id.get_value()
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
			page.body.find('.result-container-gun-pm').remove();
            page.body.find('#download_btn_group_gun_pm').remove();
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
                <button class="btn btn-outline-danger border border-danger clear-btn-vc-dur btn-md mr-2" id="clear_btn_gun_pm">${__('Clear')}</button>
                <button class="btn btn-primary search-btn-vc-dur btn-md px-5" id="search_btn_gun_pm">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);
    
    $("#search_btn_gun_pm").on("click", function () {
        if (!validate_filters_gun_pm(page)) return;
        const filters = gather_filters_gun_pm(page);
        page.current_page = 1;
        search_transaction_receipt_gun_pm(filters,page);
        page.body.find('#download_btn_group_gun_pm').remove();

    });
    
    $('#clear_btn_gun_pm').on('click', function () {
        clear_filters_gun_pm(page);
    });
    
    function validate_filters_gun_pm(page) {
        const applicant_id = page.applicant_id.get_value();
        const plot_id = page.plot_id.get_value();
        const company = page.company.get_value();
		// if(!company){
        //     frappe.msgprint({ 
        //         title: __('Organization Required'), 
        //         indicator: 'red', 
        //         message: __('Please select Organization before searching.') 
        //     });
        //     return false;
        // }
		if (!applicant_id && !plot_id) {
			frappe.msgprint({ 
				title: __('Search Filter Required'), 
				indicator: 'red', 
				message: __('Please select at least one filter before searching.') 
			});
			return false;
		}
        return true;
    }
    
    function gather_filters_gun_pm(page) {
        const filters = {};
        search_filters.forEach(filter => {
            filters[filter.fieldname] = page[filter.fieldname].get_value();
        });
        return filters;
    }
    function clear_filters_gun_pm(page) {
        page.body.find('.result-container-gun-pm').remove();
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
    function search_transaction_receipt_gun_pm(filters, page) {
        page.body.find(".result-container-gun-pm").remove();
        page.body.find('#download_btn_group_gun_pm').remove();
        frappe.call({
            method: "gunthewari.gunthewari.page.gun_plot_memo.gun_plot_memo.get_memo",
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
                    $(`<div class="form-group row" id="download_btn_group_gun_pm" style="margin-bottom: 10px;">
                        <div class="col-sm-12 text-right">
                            <button class="btn btn-sm" style="background-color: green; border-color: green; #006400; color: white; margin-right: 10px;" id="download_excel_btn_gun_pm">
                                <i class="fa fa-file-excel-o" aria-hidden="true"></i> ${__('Export to Excel')}
                            </button>
                        </div>
                    </div>`).appendTo(page.body);                
                    $('#download_excel_btn_gun_pm').on('click', function () {
                        const filters = gather_filters_gun_pm(page);
                        const api_url = '/api/method/gunthewari.gunthewari.page.gun_plot_memo.gun_plot_memo.get_memo';
                        const data = {
                            export_to_excel: true,
                            ...filters
                        };
                        open_url_post(api_url, data);
                    });
                    
                    transaction_number_details_gun_pm(r.message.results, page);
                    update_pagination_gun_pm(page);
                } else {
                    display_no_results_message_gun_pm(page);
                }
            }
        });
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
                    .attr("value", data[key])
            );
        });

        form.appendTo("body").submit().remove();
    }

    function transaction_number_details_gun_pm(results, page) {
        if (!results || results.length === 0) {
            display_no_results_message_gun_pm(page);
            return;
        }
        const result_container_gun_pm = $('<div class="result-container-gun-pm"></div>').appendTo(page.body);
        $(`<h4 class="form-section-heading-gun-pm">${__('Memo Details')}</h4>`).appendTo(result_container_gun_pm);
        const columns = [
			{ id: 'event', name: __('Event'), width: 300, editable: false },
            { id: 'memo_date', name: __('Memo Date'), width: 120, editable: false },
			{ id: 'remarks', name: __('Remarks/Reasons'), width: 320, editable: false },
            { id: 'compliance', name: __('Compliance'), width: 120, editable: false },
			{
				id: 'memo_proof',
				name: __('Memo'),
				width: 100,
				editable: false,
				format: (value, row) => {
					if (!value) return `<span class="text-muted">${__("No File")}</span>`;
					return `
						<button class="btn btn-xs btn-primary btn-view-memo" data-file-url="${value}">
							<i class="fa fa-eye"></i> ${__("View")}
						</button>
					`;
				}
			},
			{
				id: 'document_attachment',
				name: __('Document'),
				width: 100,
				editable: false,
				format: (value, row) => {
					if (!value) return `<span class="text-muted">${__("No File")}</span>`;
					return `
						<button class="btn btn-xs btn-success"
								onclick="window.open('${encodeURI(value)}','_blank')">
							<i class="fa fa-download"></i> ${__("Open")}
						</button>
					`;
				}
			},
        ];
        results = results.map(result => ({
            ...result,
        }));
        page.data_for_table = results;
    
        const datatable = new frappe.DataTable(result_container_gun_pm[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Memo Found'),
        });

        $(result_container_gun_pm).on('click', '.btn-view-memo', function() {
            const file_url = $(this).attr('data-file-url');
            open_url_post('/api/method/gunthewari.gunthewari.page.gun_plot_memo.gun_plot_memo.download_memo_as_pdf', { file_url: file_url });
        });

        $(result_container_gun_pm).find('.dt-cell__content').css({ 'text-align': 'center' });
        create_pagination_controls_gun_pm(result_container_gun_pm, page);
    }

    function create_pagination_controls_gun_pm(container, page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const pagination = $(`
            <div class="text-center pagination-controls-gun-pm">
                <button id="prev_btn_gun_pm" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn_gun_pm" class="btn btn-secondary" ${page.current_page === totalPages ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        `).appendTo(container);

        pagination.find('#prev_btn_gun_pm').on('click', () => {
            if (page.current_page > 1) {
                page.current_page--;
                search_transaction_receipt_gun_pm(gather_filters_gun_pm(page), page);
                page.body.find('#download_btn_group_gun_pm').remove();
            }
        });
        pagination.find('#next_btn_gun_pm').on('click', () => {
            if (page.current_page < totalPages) {
                page.current_page++;
                search_transaction_receipt_gun_pm(gather_filters_gun_pm(page), page);
                page.body.find('#download_btn_group_gun_pm').remove();
            }
        });
    }

    function update_pagination_gun_pm(page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const paginationControls = page.body.find('.pagination-controls');
        paginationControls.find('span').text(`Page ${page.current_page} of ${totalPages}`);
        paginationControls.find('#prev_btn_gun_pm').prop('disabled', page.current_page === 1);
        paginationControls.find('#next_btn_gun_pm').prop('disabled', page.current_page === totalPages);
    }

    function display_no_results_message_gun_pm(page) {
        const result_container_gun_pm = $('<div class="result-container-gun-pm"></div>').appendTo(page.body);
        result_container_gun_pm.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
        page.body.find('#download_btn_group_gun_pm').remove();
    }
};
