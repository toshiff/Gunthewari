frappe.pages['gun-application-prog'].on_page_load = function(wrapper) {
 	$(wrapper).empty();
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Application Progress Tracker',
        single_column: true
    });

    // Input for Application ID
    let input = $(`<input type="text" placeholder="Enter Application ID"
                    class="form-control" style="max-width:300px;">`);

    let btn = $(`<button class="btn btn-primary mt-2">Track</button>`);

    let container = $(`<div id="progress-container" class="mt-5"></div>`);

    page.body.append(input, btn, container);

    btn.on("click", () => {
        let app_id = input.val();
        frappe.call({
            method: "gunthewari.gunthewari.page.gun_application_prog.gun_application_prog.get_application_progress",
            args: { applicant_id: app_id },
            callback(r) {
                draw_progress(r.message);
            }
        });
    });	

	function draw_progress(data) {

		let html = "";

		if (!data || !data.length) {
			html = "<p>No plots found for this applicant.</p>";
			$("#progress-container").html(html);
			return;
		}

		data.forEach(plot => {

			html += `
			<div class="plot-card">
				<div class="plot-title">
					Plot ID: <b>${plot.plot_id}</b>
				</div>

				<div class="progress-wrapper">
			`;

			plot.steps.forEach((step, i) => {
				html += `
				<div class="step ${step.status}"
					data-index="${i}"
					data-plot-index="${data.indexOf(plot)}">
					<div class="circle">${i + 1}</div>
					<div class="label">${step.label}</div>
				</div>
				`;
			});


			html += `
				</div>
				<div id="blockage-${plot.plot_id}" class="mt-3"></div>
			</div>
			`;
		});

		$("#progress-container").html(html);


		// ===============================
		// CLICK HANDLER PER STEP
		// ===============================

		$(".step").on("click", function () {

			let plot_index = $(this).data("plot-index");
			let step_index = $(this).data("index");

			let plot = data[plot_index];   // ⭐ SAFE
			let step = plot.steps[step_index];

			let plot_id = plot.plot_id;
			let safe_id = plot_id.replace(/[^a-zA-Z0-9]/g, "_");

			if ($(this).hasClass("blocked")) {

				if (step.blockage_details) {
					show_blockage_details(safe_id, step.blockage_details);
				} else {
					$(`#blockage-${safe_id}`).html(
						`<div class="text-danger">Blocked but no details available</div>`
					);
				}

			} else {
				$(`#blockage-${safe_id}`).html("");
			}
		});
	}

	function show_blockage_details(plot_id, details) {
		let memoClass = details.memo_issue ? "blocked" : "done";
		let resClass = details.is_reserved ? "blocked" : "done";

		let memoIcon = details.memo_issue ? "✖" : "✔";
		let resIcon = details.is_reserved ? "✖" : "✔";

		let html = `
		<div class="blockage-container">

			<h6 class="mb-3 text-danger">Blockage Details</h6>

			<div class="sub-steps">

				<!-- MEMO ISSUE -->
				<div class="sub-step ${memoClass}">
					<div class="sub-circle ${memoClass}">
						${memoIcon}
					</div>
					<div>Memo Issue</div>
				</div>

				<!-- RESERVED -->
				<div class="sub-step ${resClass}">
					<div class="sub-circle ${resClass}">
						${resIcon}
					</div>
					<div>Plot Reserved</div>
				</div>

			</div>

			${details.reason ? `
				<div class="mt-3 text-danger">
					<b>Reason:</b> ${details.reason}
				</div>
			` : ""}

		</div>
		`;

		$(`#blockage-${plot_id}`).html(html);
	}
};
