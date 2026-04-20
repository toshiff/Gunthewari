frappe.pages['gunthewari-dashboard'].on_page_load = function (wrapper) {

    frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Gunthewari Application Dashboard',
        single_column: true
    });

    // Render HTML
    $(wrapper).html(frappe.render_template("gunthewari_dashboard"));

    // Load dashboard data
    load_gunthewari_dashboard();
};


function load_gunthewari_dashboard(filters = {}) {

    // KPI cards
    frappe.call({
        method: "gunthewari.gunthewari.page.gunthewari_dashboard.gunthewari_dashboard.get_kpi_counts",
        args: { filters },
        callback(r) {
            if (r.message) {
                render_kpis(r.message);
            }
        }
    });
	// Plot KPIs
	frappe.call({
		method: "gunthewari.gunthewari.page.gunthewari_dashboard.gunthewari_dashboard.get_plot_kpis",
		callback(r) {
			if (r.message) {
				$("#kpi-regularized").text(r.message.regularized_count || 0);
				$("#kpi-reserved").text(r.message.reserved_count || 0);
			}
		}
	});
	// Master counts (Plot, Layout, Mouza, Division)
	frappe.call({
		method: "gunthewari.gunthewari.page.gunthewari_dashboard.gunthewari_dashboard.get_master_counts",
		callback(r) {
			if (r.message) {
				$("#kpi-plot-total").text(r.message.plot_count || 0);
				$("#kpi-layout-total").text(r.message.layout_count || 0);
				$("#kpi-mouza-total").text(r.message.mouza_count || 0);
				$("#kpi-division-total").text(r.message.division_count || 0);
			}
		}
	});

    // Mouza chart
    load_mouza_chart(filters);
}


function render_kpis(data) {

    let map = {};

    data.forEach(d => {
        map[d.workflow_state] = d.count;
    });

    const total = Object.values(map).reduce((a, b) => a + b, 0);

    $("#kpi-total").text(total);
    $("#kpi-submitted").text(map["Submitted"] || 0);
    $("#kpi-approved").text(map["Approved"] || 0);
    $("#kpi-rejected").text(map["Rejected"] || 0);
}


function load_mouza_chart(filters = {}) {

    frappe.call({
        method: "gunthewari.gunthewari.page.gunthewari_dashboard.gunthewari_dashboard.get_layout_by_mouza",
        args: { filters },
        callback(r) {

            if (!r.message || !r.message.length) {
                $("#mouza-chart").html("<p class='text-muted'>No data available</p>");
                return;
            }

            // IMPORTANT: keys must match Python output
            let labels = r.message.map(d => d.mouza_name);
            let values = r.message.map(d => Number(d.total));

            // Clear old chart
            $("#mouza-chart").empty();

            // Horizontal bar chart (BEST for long Mouza names)
            new frappe.Chart("#mouza-chart", {
                type: "bar",
                data: {
                    labels: labels,
                    datasets: [{
                        name: "Layouts",
                        values: values
                    }]
                },
                horizontal: true,
                height: 520,
                colors: ['#f472b6'],
                barOptions: {
                    spaceRatio: 0.6
                },
                tooltipOptions: {
                    formatTooltipY: d => `${d} Layouts`
                }
            });
        }
    });
}
