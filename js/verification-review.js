(function () {
  "use strict";
  if (!window.SeedulAuth || !window.SeedulAuth.requireRole("admin")) return;

  var app = window.SeedulApp;
  var workflow = window.SeedulWorkflow;
  var dialog = document.querySelector("[data-result-dialog]");

  function escape(value) {
    return app.escapeHtml(value);
  }

  function getReportApplications(data) {
    return data.applications.filter(function (application) { return application.verificationReport; });
  }

  function render() {
    var data = workflow.read();
    var reportApplications = getReportApplications(data);
    var pending = reportApplications.filter(function (application) {
      return application.verificationReport.status === "Menunggu Keputusan Admin";
    });
    document.querySelector("[data-pending-result-count]").textContent = pending.length + " hasil";
    var queue = document.querySelector("[data-results-queue]");
    queue.innerHTML = pending.length ? pending.map(function (application) {
      var farmer = app.findById(data.farmers, application.farmerId) || {};
      var verifier = workflow.getVerifier(data, application.verificationReport.verifierId || application.verifierId) || {};
      return '<article class="result-queue-card"><div class="result-queue-main"><div class="application-card-title"><span class="application-id">' + escape(application.id) + '</span><span class="status-badge status-menunggu-admin">Menunggu Admin</span></div>' +
        '<h3>' + escape(farmer.name || "Petani") + '</h3><p class="application-summary">' + escape(farmer.commodity || "Komoditas") + " · " + escape(farmer.location || "Lokasi belum dicatat") + '</p>' +
        '<p class="result-recommendation">Rekomendasi: <strong>' + escape(application.verificationReport.recommendation) + '</strong> <span>oleh ' + escape(verifier.name || "Verifikator") + '</span></p></div>' +
        '<button class="button button-primary" type="button" data-open-result="' + escape(application.id) + '">Tinjau hasil</button></article>';
    }).join("") : '<p class="empty-state">Tidak ada hasil verifikasi yang menunggu keputusan Admin.</p>';

    var completed = reportApplications.filter(function (application) {
      return application.verificationReport.status !== "Menunggu Keputusan Admin";
    }).sort(function (left, right) {
      return new Date((right.verificationReport.decidedAt || right.verificationReport.submittedAt) || 0) -
        new Date((left.verificationReport.decidedAt || left.verificationReport.submittedAt) || 0);
    });
    document.querySelector("[data-review-history]").innerHTML = completed.length ? completed.map(function (application) {
      var farmer = app.findById(data.farmers, application.farmerId) || {};
      var report = application.verificationReport;
      return "<tr><td><strong>" + escape(application.id) + "</strong></td><td>" + escape(farmer.name || "—") + "</td>" +
        "<td>" + escape(report.recommendation || "—") + "</td><td><span class=\"status-badge " + app.statusClass(application.status) + "\">" + escape(report.status) + "</span></td>" +
        "<td>" + app.formatDate((report.decidedAt || report.submittedAt || "").slice(0, 10)) + "</td></tr>";
    }).join("") : '<tr><td colspan="5" class="table-empty">Belum ada riwayat keputusan Admin.</td></tr>';

    document.querySelector("[data-storage-status]").textContent = app.isStorageAvailable()
      ? "Keputusan pemeriksaan dan riwayat komunikasi disimpan di localStorage."
      : "localStorage tidak tersedia; perubahan tidak dapat disimpan permanen.";
  }

  function openResult(applicationId) {
    var data = workflow.read();
    var application = app.findById(data.applications, applicationId);
    if (!application || !application.verificationReport) return;
    var farmer = app.findById(data.farmers, application.farmerId) || {};
    var verifier = workflow.getVerifier(data, application.verificationReport.verifierId || application.verifierId) || {};
    var investor = app.findById(data.investors, application.investorId) || {};
    var report = application.verificationReport;
    var isPending = report.status === "Menunggu Keputusan Admin";
    var documents = (application.documents || []).map(function (document) {
      return '<li class="document-item"><span class="document-icon" aria-hidden="true">▤</span><span class="document-copy"><strong>' + escape(document.name) + '</strong><small>' + escape(document.type) + '</small></span><span class="document-status">' + escape(document.status || "Belum diperiksa") + "</span></li>";
    }).join("");
    var history = (report.history || []).map(function (item) {
      return "<li><strong>" + escape(item.status) + "</strong> · " + escape(item.note || item.recommendation || "") + " <small>" + escape(new Date(item.at).toLocaleString("id-ID")) + "</small></li>";
    }).join("");
    dialog.innerHTML = '<div class="dialog-heading"><div><p class="eyebrow">HASIL PEMERIKSAAN</p><h2 id="result-dialog-title">' + escape(application.id) + '</h2></div><span class="status-badge ' + app.statusClass(application.status) + '">' + escape(report.status) + '</span></div>' +
      '<div class="result-separation-note"><strong>Pemisahan keputusan:</strong> menyetujui hasil pemeriksaan tidak menyetujui pendanaan atau pencairan dana.</div>' +
      '<div class="detail-grid"><section class="detail-section"><h3>Petani dan pengajuan</h3><dl class="detail-list"><div><dt>Nama</dt><dd>' + escape(farmer.name || "—") + '</dd></div><div><dt>Komoditas</dt><dd>' + escape(farmer.commodity || "—") + '</dd></div><div><dt>Lokasi</dt><dd>' + escape(farmer.location || "—") + '</dd></div><div><dt>Kebutuhan modal</dt><dd>' + app.formatCurrency(application.amount) + '</dd></div><div><dt>Investor terkait</dt><dd>' + escape(investor.name || "—") + '</dd></div><div><dt>Status pendanaan</dt><dd>' + escape(application.fundingStatus || "Belum Diputuskan") + '</dd></div></dl></section>' +
      '<section class="detail-section"><h3>Hasil verifikator</h3><dl class="detail-list"><div><dt>Nama</dt><dd>' + escape(verifier.name || "—") + '</dd></div><div><dt>Rekomendasi</dt><dd>' + escape(report.recommendation || "—") + '</dd></div><div><dt>Tanggal laporan</dt><dd>' + escape(new Date(report.submittedAt).toLocaleString("id-ID")) + '</dd></div><div><dt>Catatan</dt><dd>' + escape(report.verifierNote || "Tidak ada catatan.") + '</dd></div></dl></section></div>' +
      '<section class="detail-section"><h3>Dokumen pengajuan <span class="count-note">File ditampilkan sebagai metadata simulasi.</span></h3><ul class="document-list">' + (documents || "<li>Belum ada dokumen.</li>") + '</ul></section>' +
      '<section class="detail-section"><h3>Riwayat pemeriksaan</h3><ul class="review-timeline">' + (history || "<li>Belum ada riwayat.</li>") + "</ul></section>" +
      (report.adminNote ? '<section class="detail-section"><h3>Catatan keputusan Admin</h3><p class="review-admin-note">' + escape(report.adminNote) + "</p></section>" : "") +
      (isPending ? '<section class="review-action-area"><label class="field-label" for="admin-review-note">Catatan keputusan Admin <span aria-hidden=\"true\">*</span></label><textarea id=\"admin-review-note\" data-admin-review-note rows=\"3\" required placeholder=\"Tulis alasan atau arahan yang jelas untuk penerima\"></textarea><div class=\"review-action-grid\"><button class=\"button button-primary\" type=\"button\" data-review-action=\"accept\">Setujui hasil pemeriksaan</button><button class=\"button button-secondary\" type=\"button\" data-review-action=\"return\">Kembalikan ke verifikator</button><button class=\"button button-outline\" type=\"button\" data-review-action=\"documents\">Minta dokumen petani</button><button class=\"button button-danger\" type=\"button\" data-review-action=\"reject\">Tolak pengajuan</button></div></section>' :
        '<div class="dialog-footer"><form method=\"dialog\"><button class=\"button button-secondary\" type=\"submit\">Tutup</button></form></div>');
    dialog.showModal();
  }

  document.querySelector("[data-results-queue]").addEventListener("click", function (event) {
    var button = event.target.closest("[data-open-result]");
    if (button) openResult(button.getAttribute("data-open-result"));
  });
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) dialog.close();
    var button = event.target.closest("[data-review-action]");
    if (!button) return;
    var note = dialog.querySelector("[data-admin-review-note]").value.trim();
    if (!note) {
      dialog.querySelector("[data-admin-review-note]").focus();
      dialog.querySelector("[data-admin-review-note]").setCustomValidity("Catatan keputusan wajib diisi.");
      dialog.querySelector("[data-admin-review-note]").reportValidity();
      return;
    }
    dialog.querySelector("[data-admin-review-note]").setCustomValidity("");
    var action = button.getAttribute("data-review-action");
    var descriptions = {
      accept: "Menyetujui hasil pemeriksaan saja (bukan pendanaan atau pencairan)",
      return: "Mengembalikan hasil kepada verifikator",
      documents: "Meminta petani melengkapi dokumen",
      reject: "Menolak pengajuan"
    };
    if (!window.confirm(descriptions[action] + " untuk pengajuan ini?")) return;
    var data = workflow.read();
    var application = app.findById(data.applications, dialog.querySelector("#result-dialog-title").textContent);
    try {
      workflow.reviewResult(data, application, action, note);
      if (!workflow.save(data)) throw new Error("Keputusan tidak dapat disimpan ke localStorage.");
      dialog.close();
      render();
    } catch (error) {
      window.alert(error.message || "Keputusan tidak berhasil.");
    }
  });
  window.addEventListener("storage", function (event) {
    if (event.key === app.storageKey) render();
  });
  document.addEventListener("DOMContentLoaded", function () {
    render();
    if (window.location.hash) {
      openResult(window.location.hash.slice(1));
    }
  });
}());
