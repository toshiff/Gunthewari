// Copyright (c) 2026, NIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Plot Area", {
	refresh(frm) {
        if (frm.timeline) {
            frm.timeline.wrapper.hide();
        }
        $('.form-footer').hide();
        breadcrumb_setting(frm);
        if(frm.doc.docstatus == 0){
            frm.add_custom_button('Calculate Plot Area', function() {
                open_calculator(frm);
            });
            frm.custom_buttons[__("Calculate Plot Area")].removeClass("btn-default").addClass("btn-primary");
        }
        if(frm.doc.docstatus == 1 && frm.doc.rest_plot_area > 0){
            frm.add_custom_button('View Advice Note', function() {
                frappe.new_doc('Advice Note', {
                    plot_id: frm.doc.plot_id,
                    plot_area_sq_mtr: frm.doc.calculated_plot_area,
                    remaining_plot_area: frm.doc.rest_plot_area,
                });
            });
            frm.custom_buttons[__("View Advice Note")].removeClass("btn-default").addClass("btn-primary");
        }
        frm.add_custom_button(__('View Records'), function () {

            frappe.set_route('List', 'Plot Area');

        }).addClass('btn-primary');
        
	},
    setup: function (frm) {
        breadcrumb_setting(frm);
    },
    plot_id(frm) {
        frm.set_value('calculated_plot_area', null);
        frm.set_value('rest_plot_area', null);

    }
});
function open_calculator(frm) {

    let expression = "";

    let dialog = new frappe.ui.Dialog({
        title: 'Calculator',
        size: 'small',
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'calc_html'
            }
        ],
        primary_action_label: 'Use Value',
        primary_action() {
            const result = dialog.$wrapper.find('#calc-result').text();
            frm.set_value('calculated_plot_area', parseFloat(result) || 0);
            dialog.hide();
        }
    });

    dialog.show();

    const html = `
        <style>
        .calc-container {
            font-family: system-ui;
        }

        .calc-display {
            background: #0f172a;
            color: #fff;
            padding: 18px;
            border-radius: 10px;
            text-align: right;
            margin-bottom: 12px;
        }

        .calc-expression {
            font-size: 14px;
            opacity: 0.7;
            min-height: 18px;
        }

        .calc-result {
            font-size: 28px;
            font-weight: bold;
        }

        .calc-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 8px;
        }

        .calc-btn {
            padding: 14px;
            font-size: 18px;
            border-radius: 10px;
            border: none;
            background: #f1f5f9;
            transition: 0.15s;
            cursor: pointer;
        }

        .calc-btn:hover {
            background: #e2e8f0;
            transform: translateY(-1px);
        }

        .calc-op {
            background: #2563eb;
            color: white;
        }

        .calc-op:hover {
            background: #1d4ed8;
        }

        .calc-eq {
            background: #16a34a;
            color: white;
            grid-column: span 2;
        }

        .calc-clear {
            background: #ef4444;
            color: white;
        }
        </style>

        <div class="calc-container">

            <div class="calc-display">
                <div id="calc-expression" class="calc-expression"></div>
                <div id="calc-result" class="calc-result">0</div>
            </div>

            <div class="calc-grid">

                <button class="calc-btn calc-clear" data-val="C">C</button>
                <button class="calc-btn calc-op" data-val="/">÷</button>
                <button class="calc-btn calc-op" data-val="*">×</button>
                <button class="calc-btn calc-op" data-val="-">−</button>

                <button class="calc-btn" data-val="7">7</button>
                <button class="calc-btn" data-val="8">8</button>
                <button class="calc-btn" data-val="9">9</button>
                <button class="calc-btn calc-op" data-val="+">+</button>

                <button class="calc-btn" data-val="4">4</button>
                <button class="calc-btn" data-val="5">5</button>
                <button class="calc-btn" data-val="6">6</button>

                <button class="calc-btn" data-val="1">1</button>
                <button class="calc-btn" data-val="2">2</button>
                <button class="calc-btn" data-val="3">3</button>

                <button class="calc-btn" data-val="0">0</button>
                <button class="calc-btn" data-val=".">.</button>
                <button class="calc-btn calc-eq" data-val="=">=</button>

            </div>

        </div>
    `;

    dialog.fields_dict.calc_html.$wrapper.html(html);

    const wrapper = dialog.$wrapper;

    wrapper.on('click', '.calc-btn', function () {

        const val = $(this).data('val');

        if (val === 'C') {
            expression = "";
        }
        else if (val === '=') {
            try {
                expression = eval(expression).toString();
            } catch {
                frappe.msgprint('Invalid Expression');
                expression = "";
            }
        }
        else {
            expression += val;
        }

        wrapper.find('#calc-expression').text(expression);

        try {
            const result = eval(expression);
            wrapper.find('#calc-result').text(result);
        } catch {
            wrapper.find('#calc-result').text("0");
        }
    });
}
function breadcrumb_setting(frm){
	if(frappe.session.user !== "Administrator"){
		frappe.breadcrumbs.clear();
	}
}