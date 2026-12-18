(function () {
  "use strict";

  function getData() {
    return window.SeedulApp.read();
  }

  function renderStatus(status) {
    var app = window.SeedulApp;
    return '<span class="status-badge ' + app.statusClass(status) + '">' + app.escapeHtml(status) + "</span>";
  }

  function getFilteredApplications(role, data, accountId) {
    var filter = document.querySelector("[data-list-status-filter]");
    var search = document.querySelector("[data-list-search]");
    var query = search ? search.value.trim().toLocaleLowerCase("id-ID") : "";
    var status = filter ? filter.value : "Semua";

    return data.applications.filter(function (application) {
      if (role === "verifikator" && application.verifierId !== accountId) return false;
      if (status !== "Semua" && application.status !== status) return false;
      if (!query) return true;
      var farmer = window.SeedulApp.findById(data.farmers, application.farmerId) || {};
      return [application.id, farmer.name, farmer.commodity, farmer.location].join(" ").toLocaleLowerCase("id-ID").indexOf(query) !== -1;
    });
  }

  function renderApplicationList(role, data, accountId) {
    var container = document.querySelector("[data-application-list]");
    if (!container) return;

    var applications = getFilteredApplications(role, data, accountId);
    if (!applications.length) {
      container.innerHTML = '<div class="empty-state"><strong>Belum ada pengajuan yang cocok.</strong><span>Ubah filter atau kata kunci pencarian.</span></div>';
      return;
    }

    container.innerHTML = applications.map(function (application) {
      var farmer = window.SeedulApp.findById(data.farmers, application.farmerId) || {};
      var verifier = window.SeedulWorkflow.getVerifier(data, application.verifierId) || {};
      return '<article class="application-card">' +
        '<div class="application-card-main">' +
          '<div class="application-card-title"><span class="application-id">' + window.SeedulApp.escapeHtml(application.id) + '</span>' + renderStatus(application.status) + '</div>' +
          '<h3>' + window.SeedulApp.escapeHtml(farmer.name || "Petani tidak ditemukan") + '</h3>' +
          '<p class="application-summary">' + window.SeedulApp.escapeHtml(farmer.commodity || "—") + ' <span>·</span> ' + window.SeedulApp.escapeHtml(farmer.location || "—") + '</p>' +
          '<div class="application-card-meta"><span>Kebutuhan modal <strong>' + window.SeedulApp.formatCurrency(application.amount) + '</strong></span>' +
          '<span>Verifikator <strong>' + window.SeedulApp.escapeHtml(verifier.name || "Belum ditugaskan") + '</strong></span>' +
          '<span>Diajukan <strong>' + window.SeedulApp.formatDate(application.submittedAt) + '</strong></span></div>' +
        '</div>' +
        '<button class="button button-secondary" type="button" data-open-application="' + window.SeedulApp.escapeHtml(application.id) + '">Lihat detail</button>' +
      '</article>';
    }).join("");
  }

  function updateStatistics(role, data, accountId) {
    var metricValues;
    if (role === "admin") {
      var paid = data.payments.filter(function (payment) { return payment.status === "Dibayar"; });
      var disbursed = data.disbursements.filter(function (item) { return item.status === "Tersalurkan"; });
      metricValues = {
        applications: data.applications.length,
        pending: data.applications.filter(function (item) { return item.status === "Menunggu Verifikasi"; }).length,
        verifiers: data.verifiers.filter(function (item) { return item.active && item.accountId; }).length,
        payments: window.SeedulApp.formatCurrency(paid.reduce(function (sum, payment) { return sum + payment.amount; }, 0)),
        disbursements: window.SeedulApp.formatCurrency(disbursed.reduce(function (sum, item) { return sum + item.amount; }, 0))
      };
      setMetricFoot("payments", paid.length + " transaksi dibayar");
      setMetricFoot("disbursements", disbursed.length + " penyaluran selesai");
    } else {
      var assigned = data.applications.filter(function (item) { return item.verifierId === accountId; });
      var activeCount = assigned.filter(function (item) {
        return item.status === "Menunggu Verifikasi" || item.status === "Sedang Diperiksa" ||
          item.status === "Perlu Perbaikan Verifikator";
      }).length;
      var completedCount = assigned.filter(function (item) {
        return item.status === "Menunggu Keputusan Admin" || item.status === "Perlu Revisi Petani" ||
          item.status === "Disetujui Admin" || item.status === "Ditolak" || (item.verificationReport && (
            item.verificationReport.status === "Menunggu Keputusan Admin" ||
            item.verificationReport.status === "Disetujui Admin" ||
            item.verificationReport.status === "Ditolak Admin"
          ));
      }).length;
      metricValues = { assigned: activeCount, completed: completedCount };
    }

    Object.keys(metricValues).forEach(function (key) {
      var element = document.querySelector('[data-stat="' + key + '"]');
      if (element) element.textContent = metricValues[key];
    });
  }

  function setMetricFoot(key, value) {
    var element = document.querySelector('[data-stat-foot="' + key + '"]');
    if (element) element.textContent = value;
  }

  function detailMarkup(application, data, role, accountId) {
    var app = window.SeedulApp;
    var farmer = app.findById(data.farmers, application.farmerId) || {};
    var investor = app.findById(data.investors, application.investorId) || {};
    var verifier = window.SeedulWorkflow.getVerifier(data, application.verifierId) || {};
    var documents = (application.documents || []).map(function (document) {
      return '<li class="document-item"><span class="document-icon" aria-hidden="true">▤</span><span class="document-copy"><strong>' + app.escapeHtml(document.name) + '</strong><small>' + app.escapeHtml(document.type) + '</small></span><span class="document-status">' + app.escapeHtml(document.status) + "</span></li>";
    }).join("");
    var payments = data.payments.filter(function (item) { return item.applicationId === application.id; });
    var disbursements = data.disbursements.filter(function (item) { return item.applicationId === application.id; });
    var transactionItems = payments.concat(disbursements).map(function (item) {
      var isPayment = Object.prototype.hasOwnProperty.call(item, "method");
      return '<li class="transaction-item"><span>' + (isPayment ? "Pembayaran" : "Penyaluran dana") + ' · ' + app.escapeHtml(item.id) + '</span><strong>' + app.formatCurrency(item.amount) + '</strong><small>' + app.escapeHtml(item.status) + " · " + app.formatDate(item.date) + "</small></li>";
    }).join("");
    var report = application.verificationReport;
    var actionButtons = "";
    if (role === "verifikator" && application.verifierId === accountId) {
      if (report && report.status === "Menunggu Keputusan Admin") {
        actionButtons = '<p class="workflow-notice">Hasil pemeriksaan sudah dikirim dan sedang menunggu keputusan Admin.</p>';
      } else if (report && (report.status === "Disetujui Admin" || report.status === "Ditolak Admin")) {
        actionButtons = '<p class="workflow-notice">Admin telah menetapkan keputusan akhir hasil pemeriksaan. Tugas ini telah ditutup.</p>';
      } else if (application.status === "Perlu Revisi Petani" || (report && report.status === "Perlu Revisi Petani")) {
        actionButtons = '<p class="workflow-notice">Pengajuan menunggu kelengkapan dokumen dari petani sebelum pemeriksaan dilanjutkan.</p>';
      } else if (application.status === "Disetujui Admin" || application.status === "Ditolak") {
        actionButtons = '<p class="workflow-notice">Keputusan Admin telah ditetapkan. Tugas ini telah ditutup.</p>';
      } else if (application.status === "Menunggu Verifikasi" || application.status === "Perlu Perbaikan Verifikator") {
        actionButtons = '<section class="verifier-report-form"><h3>Mulai pemeriksaan</h3>' +
          '<p class="muted">Pastikan identitas petani, kebutuhan modal, dan dokumen sudah ditinjau sebelum menyusun hasil.</p>' +
          '<div class="dialog-actions"><button class="button button-primary" type="button" data-start-inspection>Mulai Pemeriksaan</button></div></section>';
      } else if (application.status === "Sedang Diperiksa") {
        actionButtons = '<section class="verifier-report-form"><h3>Kirim hasil pemeriksaan kepada Admin</h3>' +
          '<label class="form-field">Alasan / catatan pemeriksaan wajib<textarea data-verifier-note rows="3" placeholder="Tuliskan temuan dan alasan keputusan..." required></textarea></label>' +
          '<div class="dialog-actions"><button class="button button-outline" type="button" data-submit-report="Perlu Revisi Petani">Minta revisi petani</button>' +
          '<button class="button button-primary" type="button" data-submit-report="Disetujui">Setujui hasil pemeriksaan</button></div></section>';
      } else {
        actionButtons = '<p class="workflow-notice">Tidak ada tindakan verifikasi yang tersedia untuk status ini.</p>';
      }
    }

    return '<div class="dialog-heading"><div><p class="eyebrow">DETAIL PENGAJUAN</p><h2 id="application-dialog-title">' + app.escapeHtml(application.id) + '</h2></div>' + renderStatus(application.status) + '</div>' +
      '<div class="detail-grid">' +
        '<section class="detail-section"><h3>Informasi petani</h3><dl class="detail-list">' +
          '<div><dt>Nama</dt><dd>' + app.escapeHtml(farmer.name) + '</dd></div>' +
          '<div><dt>Komoditas</dt><dd>' + app.escapeHtml(farmer.commodity) + '</dd></div>' +
          '<div><dt>Lokasi</dt><dd>' + app.escapeHtml(farmer.location) + '</dd></div>' +
          '<div><dt>Luas lahan</dt><dd>' + app.escapeHtml(farmer.landArea) + '</dd></div>' +
          '<div><dt>Pengalaman</dt><dd>' + app.escapeHtml(farmer.experience) + '</dd></div>' +
          '<div><dt>Kontak</dt><dd>' + app.escapeHtml(farmer.phone) + '</dd></div>' +
        '</dl></section>' +
        '<section class="detail-section"><h3>Pengajuan pendanaan</h3><dl class="detail-list">' +
          '<div><dt>Kebutuhan modal</dt><dd>' + app.formatCurrency(application.amount) + '</dd></div>' +
          '<div><dt>Diajukan</dt><dd>' + app.formatDate(application.submittedAt) + '</dd></div>' +
          '<div><dt>Tujuan</dt><dd>' + app.escapeHtml(application.purpose) + '</dd></div>' +
          '<div><dt>Investor terkait</dt><dd>' + app.escapeHtml(investor.name) + '</dd></div>' +
          '<div><dt>Verifikator</dt><dd>' + app.escapeHtml(verifier.name) + '</dd></div>' +
          '<div><dt>Status verifikasi</dt><dd>' + app.escapeHtml(application.verificationStatus || application.status) + '</dd></div>' +
          '<div><dt>Status pendanaan</dt><dd>' + app.escapeHtml(application.fundingStatus || "Belum Diputuskan") + '</dd></div>' +
        '</dl></section>' +
      '</div>' +
      '<section class="detail-section"><h3>Dokumen petani <span class="count-note">' + application.documents.length + " berkas</span></h3><ul class=\"document-list\">" + documents + "</ul></section>" +
      (report ? '<section class="detail-section"><h3>Hasil pemeriksaan</h3><p class="workflow-notice">Rekomendasi: <strong>' + app.escapeHtml(report.recommendation || "—") + "</strong> · " + app.escapeHtml(report.status) + '</p><p class="report-note">' + app.escapeHtml(report.verifierNote || "") + "</p></section>" : "") +
      (application.statusHistory && application.statusHistory.length ? '<section class="detail-section"><h3>Riwayat status</h3><ul class="review-timeline">' + application.statusHistory.map(function (item) {
        return '<li><strong>' + app.escapeHtml(item.toStatus || item.status) + '</strong> · ' + app.escapeHtml(item.note || "") + ' <small>' + app.escapeHtml(new Date(item.at).toLocaleString("id-ID")) + "</small></li>";
      }).join("") + "</ul></section>" : "") +
      (transactionItems ? '<section class="detail-section"><h3>Pembayaran &amp; penyaluran</h3><ul class="transaction-list">' + transactionItems + "</ul></section>" : "") +
      actionButtons +
      '<p class="workflow-dialog-message" data-workflow-dialog-message role="status" aria-live="polite"></p>' +
      '<div class="dialog-footer"><form method="dialog"><button class="button button-secondary" type="submit">Tutup</button></form></div>';
  }

  function showStorageStatus() {
    var status = document.querySelector("[data-storage-status]");
    if (!status) return;
    status.textContent = window.SeedulApp.isStorageAvailable()
      ? "Data simulasi tersimpan di browser ini."
      : "Penyimpanan browser tidak tersedia; perubahan hanya sementara.";
  }

  function render(role, activeApplicationId) {
    var data = getData();
    if (!data || !Array.isArray(data.applications)) return;
    var account = window.SeedulAuth.currentAccount();
    var accountId = role === "verifikator" && account ? account.id : "";
    updateStatistics(role, data, accountId);
    renderApplicationList(role, data, accountId);
    showStorageStatus();

    var dialog = document.querySelector("[data-application-dialog]");
    if (dialog && activeApplicationId) {
      var selected = window.SeedulApp.findById(data.applications, activeApplicationId);
      if (selected) {
        dialog.innerHTML = detailMarkup(selected, data, role, accountId);
        if (!dialog.open) dialog.showModal();
      }
    }
  }

  function init(role) {
    var app = window.SeedulApp;
    var data = getData();
    app.set("lastRole", role);
    var search = document.querySelector("[data-list-search]");
    var filter = document.querySelector("[data-list-status-filter]");
    var list = document.querySelector("[data-application-list]");
    var dialog = document.querySelector("[data-application-dialog]");
    var activeApplicationId = null;

    if (search) search.addEventListener("input", function () { render(role, activeApplicationId); });
    if (filter) filter.addEventListener("change", function () { render(role, activeApplicationId); });
    if (list) list.addEventListener("click", function (event) {
      var button = event.target.closest("[data-open-application]");
      if (!button) return;
      activeApplicationId = button.getAttribute("data-open-application");
      render(role, activeApplicationId);
    });
    if (dialog) dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
      var startButton = event.target.closest("[data-start-inspection]");
      if (startButton && role === "verifikator") {
        var startData = getData();
        var startApplication = window.SeedulApp.findById(startData.applications, activeApplicationId);
        var currentAccount = window.SeedulAuth.currentAccount();
        var startMessage = dialog.querySelector("[data-workflow-dialog-message]");
        try {
          window.SeedulWorkflow.startInspection(startData, startApplication, currentAccount && currentAccount.id);
          if (!app.save(startData)) throw new Error("Perubahan status tidak dapat disimpan ke localStorage.");
          render(role, activeApplicationId);
        } catch (error) {
          if (startMessage) startMessage.textContent = error.message || "Pemeriksaan tidak dapat dimulai.";
        }
        return;
      }
      var button = event.target.closest("[data-submit-report]");
      if (!button || role !== "verifikator") return;
      var recommendation = button.getAttribute("data-submit-report");
      var noteField = dialog.querySelector("[data-verifier-note]");
      var statusMessage = dialog.querySelector("[data-workflow-dialog-message]");
      if (!noteField || !noteField.value.trim()) {
        if (noteField) {
          noteField.setCustomValidity("Catatan pemeriksaan wajib diisi.");
          noteField.reportValidity();
          noteField.focus();
        }
        return;
      }
      noteField.setCustomValidity("");
      var currentData = getData();
      var application = window.SeedulApp.findById(currentData.applications, activeApplicationId);
      var currentAccount = window.SeedulAuth.currentAccount();
      if (!application || !currentAccount || application.verifierId !== currentAccount.id) return;
      var confirmationText = "Kirim rekomendasi \"" + recommendation + "\" untuk pengajuan " + application.id + " kepada Admin?";
      if (!window.confirm(confirmationText)) return;
      try {
        window.SeedulWorkflow.submitReport(currentData, application, currentAccount.id, recommendation, noteField.value);
        if (!app.save(currentData)) throw new Error("Hasil tersimpan sementara, tetapi localStorage tidak dapat diperbarui.");
        render(role, activeApplicationId);
      } catch (error) {
        if (statusMessage) statusMessage.textContent = error.message || "Hasil pemeriksaan belum dapat dikirim.";
      }
    });
    window.addEventListener("storage", function (event) {
      if (event.key === app.storageKey) render(role, activeApplicationId);
    });

    document.addEventListener("DOMContentLoaded", function () {
      render(role);
    });
  }

  window.SeedulDashboard = { init: init };
}());
