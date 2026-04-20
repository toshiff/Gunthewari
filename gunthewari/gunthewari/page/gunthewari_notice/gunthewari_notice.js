frappe.pages['gunthewari-notice'].on_page_load = function (wrapper) {

    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Gunthewari Notice',
        single_column: true
    });
    
    // =========================================FOR FUTURE USE==========================================
    // let route = frappe.get_route();
    // let notice_name = route[1] || frappe.route_options?.notice_name;

    // if (!notice_name) {
    //     frappe.msgprint("Notice Name not found");
    //     return;
    // }

    // window.notice_name = notice_name;
    // console.log("Loaded notice_name:", window.notice_name);

    // setTimeout(() => {
    //     $("#notice_docname").text(notice_name);
    // }, 200);
    // ===================================================================================================

    let route = frappe.get_route();
    let notice_name = route[1];

    if (!notice_name) {
        frappe.msgprint("Notice Name not found");
        return;
    }

    window.notice_name = notice_name;
    console.log("Loaded notice_name:", window.notice_name);

    frappe.call({
        method: "gunthewari.gunthewari.page.gunthewari_notice.gunthewari_notice.load_notice_template",
        args: {
            notice_name: window.notice_name   
        },
        callback(r) {
            page.body.html(r.message);
            page.body.find("#notice_docname").text(window.notice_name);
        }
    });

    // Add row
    page.body.on('click', '#add_row', function () {
        $('#notice_table tbody').append(`
            <tr>
                <td><input class="form-control srno"></td>
                <td><input class="form-control details"></td>
                <td><input class="form-control info"></td>
                <td>
                    <button class="btn btn-danger btn-sm remove_row">X</button>
                </td>
            </tr>
        `);
    });

    // Remove row
    page.body.on('click', '.remove_row', function () {
        $(this).closest('tr').remove();
    });

    
    // Generate PDF
    page.body.on('click', '#generate_pdf', function () {

        let rows = [];
        $('#notice_table tbody tr').each(function () {
            rows.push({
                srno: $(this).find('.srno').val(),
                details: $(this).find('.details').val(),
                info: $(this).find('.info').val()
            });
        });
        
        let notice_date = document.getElementById("notice_date").value;
        
        frappe.call({
            method: "gunthewari.gunthewari.page.gunthewari_notice.gunthewari_notice.generate_pdf",
            args: {
                subject: $('#subject').val(),
                reference: $('#reference').val(),
                notice_name: window.notice_name,
                notice_date: notice_date,
                rows: JSON.stringify(rows)
            },
            callback(r) {
                if (r.message) {
                    window.open(r.message);
                }
            }
        });
    });
};
