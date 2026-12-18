(function () {
  "use strict";
  if (!window.SeedulAuth || !window.SeedulAuth.requireRole("admin")) return;
  window.SeedulDashboard.init("admin");

  function setMetric(key, value) {
    document.querySelectorAll('[data-admin-stat="' + key + '"]').forEach(function (element) {
      element.textContent = value;
    });
  }

  function render() {
    var data = window.SeedulWorkflow.read();
    var applications = data.applications;
    var pendingResults = applications.filter(function (application) {
      return application.verificationReport && application.verificationReport.status === "Menunggu Keputusan Admin";
    });
    var pendingPayments = data.payments.filter(function (payment) {
      return payment.validationStatus === "Menunggu Validasi";
    });
    var paidOut = data.disbursements.filter(function (item) { return item.status === "Tersalurkan"; });
    var revisions = applications.filter(function (application) {
      return application.status === "Perlu Revisi Petani" || application.status === "Perlu Perbaikan Verifikator";
    });
    var unassigned = applications.filter(function (application) {
      return !application.verifierId && application.status !== "Ditolak" && application.status !== "Disetujui Admin";
    });
    var inReview = applications.filter(function (application) {
      return application.status === "Sedang Diperiksa" ||
        (application.verificationReport && application.verificationReport.status === "Sedang Diperiksa");
    });
    var unreadMessages = data.communications.filter(function (message) { return message.status === "Terkirim"; });

    setMetric("applications", applications.length);
    setMetric("unassigned", unassigned.length);
    setMetric("inReview", inReview.length);
    setMetric("awaitingAdmin", pendingResults.length);
    setMetric("revisions", revisions.length);
    setMetric("verifiers", data.verifiers.filter(function (verifier) { return verifier.active && verifier.accountId; }).length);
    setMetric("paymentsPending", pendingPayments.length);
    setMetric("disbursements", window.SeedulApp.formatCurrency(paidOut.reduce(function (sum, item) { return sum + item.amount; }, 0)));
    setMetric("unreadMessages", unreadMessages.length);

    var disbursementFoot = document.querySelector('[data-admin-stat-foot="disbursements"]');
    if (disbursementFoot) disbursementFoot.textContent = paidOut.length + " transaksi tersalurkan";

    var resultsPreview = document.querySelector("[data-admin-results-preview]");
    if (resultsPreview) {
      resultsPreview.innerHTML = pendingResults.length ? pendingResults.slice(0, 4).map(function (application) {
        var farmer = window.SeedulApp.findById(data.farmers, application.farmerId) || {};
        return '<a class="compact-queue-item" href="hasil-verifikasi.html#' + window.SeedulApp.escapeHtml(application.id) + '">' +
          '<span><strong>' + window.SeedulApp.escapeHtml(farmer.name || "Petani") + '</strong><small>' + window.SeedulApp.escapeHtml(application.id) + " · " + window.SeedulApp.escapeHtml(application.verificationReport.recommendation) + "</small></span>" +
          '<span class="status-badge status-menunggu-admin">Menunggu Admin</span></a>';
      }).join("") : '<p class="empty-state compact-empty">Belum ada hasil pemeriksaan yang menunggu keputusan.</p>';
    }

    var verifierPreview = document.querySelector("[data-admin-verifiers-preview]");
    if (verifierPreview) {
      verifierPreview.innerHTML = data.verifiers.filter(function (verifier) { return verifier.active && verifier.accountId; }).slice(0, 5).map(function (verifier) {
        var assigned = applications.filter(function (application) { return application.verifierId === verifier.accountId; });
        var activeTasks = assigned.filter(function (application) {
          return application.status === "Menunggu Verifikasi" || application.status === "Sedang Diperiksa" ||
            application.status === "Perlu Perbaikan Verifikator";
        }).length;
        return '<div class="compact-verifier-item"><span class="mini-avatar">' + window.SeedulApp.escapeHtml(verifier.name.slice(0, 1)) + '</span><span><strong>' + window.SeedulApp.escapeHtml(verifier.name) + '</strong><small>' + window.SeedulApp.escapeHtml(verifier.region) + '</small></span><b>' + activeTasks + " tugas aktif</b></div>";
      }).join("");
    }
  }

  document.addEventListener("DOMContentLoaded", render);
  window.addEventListener("storage", function (event) {
    if (event.key === window.SeedulApp.storageKey) render();
  });
}());
