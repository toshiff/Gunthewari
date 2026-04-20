frappe.pages['gun-dashboard'].on_page_load = function(wrapper) {

    // CSS Part
    $(`<style>
    .dashboard-bg {
        background: #f8fafc;
        padding: 15px;
        min-height: 100vh;
    }

    .dashboard-section-title {
        margin: 15px 0 15px;
        padding-bottom: 8px;
        border-bottom: 2px solid #e2e8f0;
        font-weight: 700;
        color: #1e293b;
        font-size: 16px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }

    .kpi-row {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 15px;
        margin-bottom: 20px;
    }

    .kpi-card {
        background: #ffffff;
        border-radius: 10px;
        padding: 20px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.05);
        border-left: 5px solid #ddd;
    }

    .kpi-card h2 {
        font-size: 24px;
        margin: 0;
        font-weight: 700;
        color: #1e293b;
    }

    .kpi-card p {
        margin: 5px 0 0;
        color: #64748b;
        font-size: 13px;
        font-weight: 500;
    }

    .indigo { border-left-color: #4f46e5; }
    .blue   { border-left-color: #0ea5e9; }
    .green  { border-left-color: #16a34a; }
    .red    { border-left-color: #dc2626; }
    .yellow { border-left-color: #eab308; }
    .cyan   { border-left-color: #06b6d4; }
    .pink   { border-left-color: #ec4899; }
        
    .chart-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 20px;
    }
    
    @media (max-width: 768px) {
        .chart-grid {
            grid-template-columns: 1fr;
        }
    }

    .dash-box {
        background: #ffffff;
        border-radius: 12px;
        padding: 20px;
        box-shadow: 0 4px 15px rgba(0,0,0,0.05);
    }

    .dash-box h4 {
        margin-top: 0;
        margin-bottom: 20px;
        font-weight: 700;
        color: #334155;
        border-bottom: 1px solid #f1f5f9;
        padding-bottom: 10px;
    }

    .custom-legend {
        margin-top: 15px;
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 8px 15px;
        border-top: 1px solid #f1f5f9;
        padding-top: 15px;
    }

    .legend-item {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .legend-color {
        width: 10px;
        height: 10px;
        border-radius: 2px;
    }

    .legend-text {
        flex: 1;
        font-size: 12px;
        color: #475569;
    }

    .legend-value {
        font-weight: 600;
        font-size: 12px;
        color: #1e293b;
    }

    .table-card {
        background: #ffffff;
        border-radius: 12px;
        padding: 20px;
        box-shadow: 0 4px 15px rgba(0,0,0,0.05);
    }
    </style>`).appendTo("head");

    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Gunthewari Dashboard',
        single_column: true
    });

    page.add_field({
        label: 'Division Filter',
        fieldname: 'division',
        fieldtype: 'Link',
        options: 'Division',
        change: function() {
            load_reg_mouza_chart(this.get_value());
        }
    });

    $(page.body).html(`
        <div class="dashboard-bg">
            
            <div class="dashboard-section-title">Master Statistics</div>
            <div class="kpi-row">
                <div class="kpi-card indigo">
                    <h2 id="kpi-plot-total">0</h2>
                    <p>Total Plots</p>
                </div>
                <div class="kpi-card blue">
                    <h2 id="kpi-layout-total">0</h2>
                    <p>Total Layouts</p>
                </div>
                <div class="kpi-card green">
                    <h2 id="kpi-mouza-total">0</h2>
                    <p>Total Mouzas</p>
                </div>
                <div class="kpi-card yellow">
                    <h2 id="kpi-division-total">0</h2>
                    <p>Total Divisions</p>
                </div>
            </div>

            <div class="dashboard-section-title">Plot Regularization Status</div>
            <div class="kpi-row">
                <div class="kpi-card green">
                    <h2 id="kpi-plot-reg-total">0</h2>
                    <p>Regularized Plots</p>
                </div>
                <div class="kpi-card cyan">
                    <h2 id="kpi-plot-reg-pending">0</h2>
                    <p>Pending Regularization</p>
                </div>
                <div class="kpi-card red">
                    <h2 id="kpi-plot-reg-reserved">0</h2>
                    <p>Reserved Plots</p>
                </div>
                <div class="kpi-card pink">
                    <h2 id="kpi-gun-total">0</h2>
                    <p>Total GUN Applications</p>
                </div>
            </div>

            <div class="dashboard-section-title">Workflow & Distribution</div>
            <div class="chart-grid">
                <div class="dash-box">
                    <h4>Layout Application Status</h4>
                    <div id="chart-workflow"></div>
                    <div id="legend-workflow" class="custom-legend"></div>
                </div>

                <div class="dash-box">
                    <h4>Plots vs Layouts</h4>
                    <div id="chart-plot-layout"></div>
                    <div id="legend-plot-layout" class="custom-legend"></div>
                </div>

                <div class="dash-box">
                    <h4>Regularized Plots by Mouza</h4>
                    <div id="chart-reg-mouza-container" style="width: 100%;">
                        <div id="chart-reg-mouza"></div>
                    </div>
                </div>

                <div class="dash-box">
                    <h4>Division-wise Layouts</h4>
                    <div id="chart-division"></div>
                </div>
            </div>

            <div class="dashboard-section-title">Recent Activity</div>
            <div class="chart-grid">
                <div class="dash-box">
                    <h4>Latest Regularized Plots</h4>
                    <div id="recent-reg-list">
                        <table class="table table-condensed table-hover" style="font-size: 13px;">
                            <thead>
                                <tr>
                                    <th>Plot ID</th>
                                    <th>Number</th>
                                    <th>Layout</th>
                                </tr>
                            </thead>
                            <tbody id="recent-reg-body"></tbody>
                        </table>
                    </div>
                </div>

                <div class="dash-box">
                    <h4>Latest Layout Applications</h4>
                    <div id="recent-apps-list">
                        <table class="table table-condensed table-hover" style="font-size: 13px;">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Layout</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody id="recent-apps-body"></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    `);

    load_dashboard_data();
};

function load_dashboard_data() {
    load_kpis();
    load_workflow_chart();
    load_plot_layout_chart();
    load_division_chart();
    load_reg_mouza_chart();
    load_recent_applications();
    load_recent_regularized_plots();
}

function load_kpis() {
    // Master Counts
    frappe.call({
        method: 'gunthewari.gunthewari.page.gun_dashboard.gun_dashboard.get_master_counts',
        callback: function(r) {
            if (r.message) {
                $("#kpi-plot-total").text(r.message.plot_count || 0);
                $("#kpi-layout-total").text(r.message.layout_count || 0);
                $("#kpi-mouza-total").text(r.message.mouza_count || 0);
                $("#kpi-division-total").text(r.message.division_count || 0);
            }
        }
    });

    // Plot Regularization & GUN Stats
    frappe.call({
        method: 'gunthewari.gunthewari.page.gun_dashboard.gun_dashboard.get_plot_regularization_kpis',
        callback: function(r) {
            if (r.message) {
                $("#kpi-plot-reg-total").text(r.message.regularized || 0);
                $("#kpi-plot-reg-pending").text(r.message.pending || 0);
                $("#kpi-plot-reg-reserved").text(r.message.reserved || 0);
            }
        }
    });

    frappe.call({
        method: 'gunthewari.gunthewari.page.gun_dashboard.gun_dashboard.get_gun_application_kpis',
        callback: function(r) {
            if (r.message) {
                $("#kpi-gun-total").text(r.message.total || 0);
            }
        }
    });
}

    const pastel_colors = ['#ffb3ba', '#ffdfba', '#ffffba', '#baffc9', '#bae1ff', '#e1baff', '#ffc9de', '#c9ffeb', '#f1ffc9', '#ffebc9'];

    function load_workflow_chart() {
        frappe.call({
            method: 'gunthewari.gunthewari.page.gun_dashboard.gun_dashboard.get_workflow_state_data',
            callback: function(r) {
                if (r.message) {
                    let labels = r.message.labels;
                    let values = r.message.values;

                    let chart = new frappe.Chart("#chart-workflow", {
                        data: {
                            labels: labels,
                            datasets: [{ values: values }]
                        },
                        type: 'pie',
                        height: 250,
                        showLegend: false
                    });

                    render_legend("#legend-workflow", labels, values, chart.colors);
                }
            }
        });
    }

    function load_plot_layout_chart() {
        frappe.call({
            method: 'gunthewari.gunthewari.page.gun_dashboard.gun_dashboard.get_plot_layout_data',
            callback: function(r) {
                if (r.message) {
                    let labels = r.message.labels;
                    let values = r.message.values;

                    let chart = new frappe.Chart("#chart-plot-layout", {
                        data: {
                            labels: labels,
                            datasets: [{ values: values }]
                        },
                        type: 'donut',
                        height: 250,
                        showLegend: false
                    });

                    render_legend("#legend-plot-layout", labels, values, chart.colors);
                }
            }
        });
    }

    function load_division_chart() {
        frappe.call({
            method: 'gunthewari.gunthewari.page.gun_dashboard.gun_dashboard.get_layout_by_division',
            callback: function(r) {
                if (r.message && r.message.length) {
                    let labels = r.message.map(d => d.division);
                    let values = r.message.map(d => d.total);

                    new frappe.Chart("#chart-division", {
                        data: {
                            labels: labels,
                            datasets: [{ values: values }]
                        },
                        type: 'bar',
                        height: 250,
                        colors: [pastel_colors[4]] // Pastel Blue
                    });
                } else {
                    $("#chart-division").html("<p class='text-muted'>No data</p>");
                }
            }
        });
    }

   function load_reg_mouza_chart(division = null) {
    frappe.call({
        method: 'gunthewari.gunthewari.page.gun_dashboard.gun_dashboard.get_regularization_by_mouza',
        args: { division: division },
        callback: function(r) {

            // Safety check
            if (!r.message || !Array.isArray(r.message) || !r.message.length) {
                $("#chart-reg-mouza").html("<p class='text-muted'>No data</p>");
                return;
            }

            // Extract labels & values safely
            let labels = r.message.map(d => d.mouza || 'Unknown');
            let values = r.message.map(d => Number(d.total) || 0);

            // Prevent duplicate chart rendering
            $("#chart-reg-mouza").empty();

            // Create chart
            new frappe.Chart("#chart-reg-mouza", {
                data: {
                    labels: labels,
                    datasets: [{ values: values }]
                },
                type: 'bar',
                height: 250,
                colors: [pastel_colors[3]],
                axisOptions: {
                    xIsSeries: true
                }
            });
        }
    });
}

function load_recent_applications() {
    frappe.call({
        method: 'gunthewari.gunthewari.page.gun_dashboard.gun_dashboard.get_recent_layout_applications',
        callback: function(r) {
            if (r.message) {
                let html = "";
                r.message.forEach(d => {
                    html += `
                        <tr>
                            <td><a href="/app/layout-application/${d.name}">${d.name}</a></td>
                            <td>${d.layout_name || '-'}</td>
                            <td><span class="label label-info">${d.workflow_state || 'Draft'}</span></td>
                        </tr>
                    `;
                });
                $("#recent-apps-body").html(html);
            }
        }
    });
}

function load_recent_regularized_plots() {
    frappe.call({
        method: 'gunthewari.gunthewari.page.gun_dashboard.gun_dashboard.get_recent_regularized_plots',
        callback: function(r) {
            if (r.message) {
                let html = "";
                r.message.forEach(d => {
                    html += `
                        <tr>
                            <td><a href="/app/plot/${d.name}">${d.name}</a></td>
                            <td>${d.plot_number || '-'}</td>
                            <td>${d.layout_name || '-'}</td>
                        </tr>
                    `;
                });
                $("#recent-reg-body").html(html);
            }
        }
    });
}

function render_legend(container, labels, values, colors) {
    let html = "";
    labels.forEach((label, i) => {
        html += `
            <div class="legend-item">
                <span class="legend-color" style="background:${colors[i]}"></span>
                <span class="legend-text">${label}</span>
                <span class="legend-value">${values[i]}</span>
            </div>
        `;
    });
    $(container).html(html);
}
