(function () {
  "use strict";
  if (!window.SeedulAuth || !window.SeedulAuth.requireRole("admin")) return;

  var app = window.SeedulApp;
  var workflow = window.SeedulWorkflow;
  var detailDialog = document.querySelector("[data-disbursement-detail]");
  var confirmDialog = document.querySelector("[data-disbursement-confirm]");
  var selectedId = "";
  var selectedAction = "";
  var notice = document.querySelector("[data-disbursement-message]");

  function escape(value) {
    return app.escapeHtml(value);
  }

  function setNotice(text, isError) {
    notice.textContent = text;
    notice.hidden = !text;
    notice.classList.toggle("is-error", Boolean(isError));
    notice.classList.toggle("is-success", Boolean(text) && !isError);
  }

  function statusBadge(item) {
    var status = item.confirmationStatus || (item.status === "Tersalurkan" ? "Terkonfirmasi" : "Menunggu Konfirmasi");
    var badgeClass = status === "Terkonfirmasi" ? "status-disetujui" :
      (status === "Ditolak" ? "status-ditolak" : "status-menunggu-admin");
    return '<span class="status-badge ' + badgeClass + '">' + escape(status) + "</span>";
  }

  function render() {
    var data = workflow.read();
    var filter = document.querySelector("[data-disbursement-filter]").value;
    var records = data.disbursements.filter(function (item) {
      if (filter === "pending") return item.confirmationStatus === "Menunggu Konfirmasi";
      if (filter === "history") return item.confirmationStatus !== "Menunggu Konfirmasi";
      return true;
    }).sort(function (left, right) { return new Date(right.date) - new Date(left.date); });
    document.querySelector("[data-disbursement-list]").innerHTML = records.length ? records.map(function (item) {
      var application = app.findById(data.applications, item.applicationId) || {};
      var farmer = app.findById(data.farmers, application.farmerId) || {};
      return '<article class="transaction-card"><div class="transaction-card-main"><div class="application-card-title"><span class="application-id">' + escape(item.id) + '</span>' + statusBadge(item) + '</div>' +
        '<h3>' + escape(farmer.name || "Petani") + '</h3><p class="application-summary">Pengajuan ' + escape(item.applicationId) + " · " + escape(farmer.commodity || "Komoditas") + '</p>' +
        '<div class="transaction-card-meta"><span>Nilai<strong>' + app.formatCurrency(item.amount) + '</strong></span><span>Tanggal<strong>' + app.formatDate(item.date) + '</strong></span><span>Referensi<strong>' + escape((item.proof || {}).reference || "—") + "</strong></span></div></div>" +
        '<button class="button button-secondary" type="button" data-open-disbursement="' + escape(item.id) + '">Detail penyaluran</button></article>';
    }).join("") : '<p class="empty-state">Tidak ada transaksi untuk filter ini.</p>';

    document.querySelector("[data-disbursement-history]").innerHTML = data.disbursements.length ? data.disbursements.slice().sort(function (left, right) {
      return new Date(right.confirmedAt || right.date) - new Date(left.confirmedAt || left.date);
    }).map(function (item) {
      return "<tr><td><strong>" + escape(item.id) + "</strong></td><td>" + escape(item.applicationId) + "</td><td>" + app.formatCurrency(item.amount) + "</td><td>" + statusBadge(item) + "</td><td>" + app.formatDate(item.confirmedAt ? item.confirmedAt.slice(0, 10) : item.date) + "</td></tr>";
    }).join("") : '<tr><td colspan="5" class="table-empty">Belum ada transaksi.</td></tr>';
    document.querySelector("[data-storage-status]").textContent = app.isStorageAvailable()
      ? "Konfirmasi, status, dan riwayat penyaluran tersimpan di localStorage."
      : "localStorage tidak tersedia; perubahan tidak dapat disimpan permanen.";
  }

  function openDetail(id) {
    var data = workflow.read();
    var item = app.findById(data.disbursements, id);
    if (!item) return;
    selectedId = id;
    var application = app.findById(data.applications, item.applicationId) || {};
    var farmer = app.findById(data.farmers, application.farmerId) || {};
    var investor = app.findById(data.investors, application.investorId) || {};
    var proof = item.proof || {};
    var history = (item.history || []).map(function (entry) {
      return "<li><strong>" + escape(entry.status) + "</strong> · " + escape(entry.note || "") + " <small>" + escape(new Date(entry.at).toLocaleString("id-ID")) + "</small></li>";
    }).join("");
    var pending = item.confirmationStatus === "Menunggu Konfirmasi";
    detailDialog.innerHTML = '<div class="dialog-heading"><div><p class="eyebrow">DETAIL PENYALURAN DANA</p><h2 id="disbursement-detail-title">' + escape(item.id) + '</h2></div>' + statusBadge(item) + '</div>' +
      '<div class="detail-grid"><section class="detail-section"><h3>Rincian penyaluran</h3><dl class="detail-list"><div><dt>Pengajuan</dt><dd>' + escape(item.applicationId) + '</dd></div><div><dt>Petani</dt><dd>' + escape(farmer.name || "—") + '</dd></div><div><dt>Investor</dt><dd>' + escape(investor.name || "—") + '</dd></div><div><dt>Nilai</dt><dd>' + app.formatCurrency(item.amount) + '</dd></div><div><dt>Tanggal</dt><dd>' + app.formatDate(item.date) + '</dd></div><div><dt>Status pendanaan</dt><dd>' + escape(application.fundingStatus || "Belum Diputuskan") + '</dd></div></dl></section>' +
      '<section class="detail-section"><h3>Bukti penyaluran</h3><div class="proof-preview"><span class="document-icon" aria-hidden="true">▤</span><strong>' + escape(proof.name || "Bukti belum tercatat") + '</strong><small>' + escape(proof.type || "Jenis berkas tidak diketahui") + '</small><p>Metadata simulasi; tidak ada transaksi bank atau file bukti asli.</p><p>Referensi: ' + escape(proof.reference || "—") + '</p></div>' +
      (item.confirmationNote ? '<h3>Catatan Admin</h3><p class="review-admin-note">' + escape(item.confirmationNote) + "</p>" : "") + "</section></div>" +
      '<section class="detail-section"><h3>Riwayat transaksi</h3><ul class="review-timeline">' + (history || "<li>Belum ada tindakan Admin untuk transaksi ini.</li>") + "</ul></section>" +
      (pending ? '<div class="dialog-actions"><button class="button button-primary" type="button" data-disbursement-action="confirm">Konfirmasi penyaluran</button><button class="button button-danger" type="button" data-disbursement-action="reject">Tolak penyaluran</button></div>' :
        '<div class="dialog-footer"><form method="dialog"><button class="button button-secondary" type="submit">Tutup</button></form></div>');
    detailDialog.showModal();
  }

  function openConfirmation(action) {
    selectedAction = action;
    var item = app.findById(workflow.read().disbursements, selectedId);
    if (!item) return;
    var isConfirm = action === "confirm";
    confirmDialog.innerHTML = '<div class="dialog-heading"><div><p class="eyebrow">KONFIRMASI TINDAKAN</p><h2 id="disbursement-confirm-title">' + (isConfirm ? "Konfirmasi penyaluran" : "Tolak penyaluran") + '</h2></div></div>' +
      '<p class="confirmation-copy">Transaksi <strong>' + escape(item.id) + '</strong> senilai <strong>' + app.formatCurrency(item.amount) + '</strong> akan ' + (isConfirm ? "ditandai telah tersalurkan" : "ditolak") + '.</p>' +
      '<label class="field-label" for="disbursement-confirm-note">Catatan Admin wajib<textarea id="disbursement-confirm-note" data-disbursement-confirm-note rows="4" required placeholder="Tuliskan dasar konfirmasi atau alasan penolakan"></textarea></label>' +
      '<div class="dialog-actions"><button class="button button-secondary" type="button" data-cancel-disbursement>Batal</button><button class="button ' + (isConfirm ? "button-primary" : "button-danger") + '" type="button" data-confirm-disbursement>Konfirmasi</button></div>';
    detailDialog.close();
    confirmDialog.showModal();
  }

  document.querySelector("[data-disbursement-list]").addEventListener("click", function (event) {
    var button = event.target.closest("[data-open-disbursement]");
    if (button) openDetail(button.getAttribute("data-open-disbursement"));
  });
  detailDialog.addEventListener("click", function (event) {
    if (event.target === detailDialog) detailDialog.close();
    var button = event.target.closest("[data-disbursement-action]");
    if (button) openConfirmation(button.getAttribute("data-disbursement-action"));
  });
  confirmDialog.addEventListener("click", function (event) {
    if (event.target === confirmDialog) confirmDialog.close();
    if (event.target.closest("[data-cancel-disbursement]")) {
      confirmDialog.close();
      openDetail(selectedId);
      return;
    }
    if (!event.target.closest("[data-confirm-disbursement]")) return;
    var note = confirmDialog.querySelector("[data-disbursement-confirm-note]").value.trim();
    if (!note) {
      confirmDialog.querySelector("[data-disbursement-confirm-note]").focus();
      confirmDialog.querySelector("[data-disbursement-confirm-note]").setCustomValidity("Catatan wajib diisi.");
      confirmDialog.querySelector("[data-disbursement-confirm-note]").reportValidity();
      return;
    }
    var question = selectedAction === "confirm" ? "Konfirmasi bahwa dana ini telah disalurkan?" : "Simpan penolakan penyaluran ini?";
    if (!window.confirm(question)) return;
    var data = workflow.read();
    try {
      workflow.confirmDisbursement(data, selectedId, selectedAction, note);
      if (!workflow.save(data)) throw new Error("Perubahan penyaluran tidak dapat disimpan ke localStorage.");
      confirmDialog.close();
      setNotice("Status penyaluran dan riwayat transaksi telah diperbarui.", false);
      render();
    } catch (error) {
      window.alert(error.message || "Konfirmasi penyaluran belum berhasil.");
    }
  });
  document.querySelector("[data-disbursement-filter]").addEventListener("change", render);
  window.addEventListener("storage", function (event) {
    if (event.key === app.storageKey) render();
  });
  document.addEventListener("DOMContentLoaded", render);
}());
