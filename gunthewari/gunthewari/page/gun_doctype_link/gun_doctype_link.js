frappe.pages['gun-doctype-link'].on_page_load = function(wrapper) {
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'DocType Link Explorer',
		single_column: true
	});

    // Layout
    let container = $(`
        <div style="display:flex; height:600px;">
            
            <div style="width:30%; border-right:1px solid #ddd; overflow:auto;" id="left-panel">
                <h4 style="padding:10px;">Tables</h4>
                <ul id="doctype-list" style="list-style:none; padding:10px;"></ul>
            </div>

            <div style="width:70%; padding:15px;" id="right-panel">
                <h4>Linked Tables</h4>
                <div id="link-results">Select a table</div>
            </div>

        </div>
    `).appendTo(page.body);


    // Load DocTypes
    frappe.call({
        method: "gunthewari.gunthewari.page.gun_doctype_link.gun_doctype_link.get_module_doctypes",
        callback: function(r) {

            let list = $("#doctype-list");
            list.empty();

            (r.message || []).forEach(dt => {

                let item = $(`<li style="padding:8px; cursor:pointer;">${dt}</li>`);

                item.click(function() {
                    load_links(dt);
                    $("li").css("background", "");
                    $(this).css("background", "#f0f0f0");
                });

                list.append(item);
            });
        }
    });


    function load_links(doctype) {

        frappe.call({
            method: "gunthewari.gunthewari.page.gun_doctype_link.gun_doctype_link.get_doctype_links",
            args: { doctype: doctype },
            callback: function(r) {

                let html = `<h5>${doctype}</h5>`;

                if (!r.message || r.message.length === 0) {
                    html += "<p>No links found</p>";
                } else {
                    html += `<table class="table table-bordered">
                        <tr>
                            <th>Field</th>
                            <th>Linked Table</th>
                            <th>Type</th>
                        </tr>`;

                    r.message.forEach(link => {
                        html += `<tr>
                            <td>${link.field}</td>
							<td style="cursor:pointer; color:blue;"
								onclick="frappe.set_route('gun-doctype-link', '${link.linked_doctype}')">
								${link.linked_doctype}
							</td>
                            <td>${link.type}</td>
                        </tr>`;
                    });

                    html += `</table>`;
                }

                $("#link-results").html(html);
            }
        });
    }

};