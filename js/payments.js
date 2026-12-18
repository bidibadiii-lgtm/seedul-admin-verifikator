(function () {
  "use strict";
  if (!window.SeedulAuth || !window.SeedulAuth.requireRole("admin")) return;

  var app = window.SeedulApp;
  var workflow = window.SeedulWorkflow;
  var detailDialog = document.querySelector("[data-payment-detail]");
  var confirmDialog = document.querySelector("[data-payment-confirm]");
  var selectedPaymentId = "";
  var selectedAction = "";
  var notice = document.querySelector("[data-payment-message]");

  function escape(value) {
    return app.escapeHtml(value);
  }

  function setNotice(text, isError) {
    notice.textContent = text;
    notice.hidden = !text;
    notice.classList.toggle("is-error", Boolean(isError));
    notice.classList.toggle("is-success", Boolean(text) && !isError);
  }

  function statusBadge(status) {
    var statusClass = status === "Tervalidasi" ? "status-disetujui" :
      (status === "Ditolak" ? "status-ditolak" : "status-menunggu-admin");
    return '<span class="status-badge ' + statusClass + '">' + escape(status) + "</span>";
  }

  function render() {
    var data = workflow.read();
    var filter = document.querySelector("[data-payment-filter]").value;
    var payments = data.payments.filter(function (payment) {
      if (filter === "pending") return payment.validationStatus === "Menunggu Validasi";
      if (filter === "history") return payment.validationStatus !== "Menunggu Validasi";
      return true;
    }).sort(function (left, right) { return new Date(right.date) - new Date(left.date); });
    document.querySelector("[data-payment-list]").innerHTML = payments.length ? payments.map(function (payment) {
      var application = app.findById(data.applications, payment.applicationId) || {};
      var farmer = app.findById(data.farmers, application.farmerId) || {};
      return '<article class="transaction-card"><div class="transaction-card-main"><div class="application-card-title"><span class="application-id">' + escape(payment.id) + '</span>' + statusBadge(payment.validationStatus || "Menunggu Validasi") + '</div>' +
        '<h3>' + escape(farmer.name || "Petani") + '</h3><p class="application-summary">Pengajuan ' + escape(payment.applicationId) + " · " + escape(farmer.commodity || "Komoditas") + '</p>' +
        '<div class="transaction-card-meta"><span>Nilai<strong>' + app.formatCurrency(payment.amount) + '</strong></span><span>Tanggal<strong>' + app.formatDate(payment.date) + '</strong></span><span>Metode<strong>' + escape(payment.method || "—") + "</strong></span></div></div>" +
        '<button class="button button-secondary" type="button" data-open-payment="' + escape(payment.id) + '">Detail pembayaran</button></article>';
    }).join("") : '<p class="empty-state">Tidak ada transaksi untuk filter ini.</p>';
    document.querySelector("[data-storage-status]").textContent = app.isStorageAvailable()
      ? "Validasi dan riwayat transaksi tersimpan di localStorage."
      : "localStorage tidak tersedia; perubahan tidak dapat disimpan permanen.";
  }

  function openDetail(paymentId) {
    var data = workflow.read();
    var payment = app.findById(data.payments, paymentId);
    if (!payment) return;
    selectedPaymentId = paymentId;
    var application = app.findById(data.applications, payment.applicationId) || {};
    var farmer = app.findById(data.farmers, application.farmerId) || {};
    var investor = app.findById(data.investors, application.investorId) || {};
    var proof = payment.proof || {};
    var history = (payment.validationHistory || []).map(function (item) {
      return "<li><strong>" + escape(item.status) + "</strong> · " + escape(item.note || "") + " <small>" + escape(new Date(item.at).toLocaleString("id-ID")) + "</small></li>";
    }).join("");
    var pending = payment.validationStatus === "Menunggu Validasi";
    detailDialog.innerHTML = '<div class="dialog-heading"><div><p class="eyebrow">DETAIL VALIDASI PEMBAYARAN</p><h2 id="payment-detail-title">' + escape(payment.id) + '</h2></div>' + statusBadge(payment.validationStatus || "Menunggu Validasi") + '</div>' +
      '<div class="detail-grid"><section class="detail-section"><h3>Rincian transaksi</h3><dl class="detail-list"><div><dt>Pengajuan</dt><dd>' + escape(payment.applicationId) + '</dd></div><div><dt>Petani</dt><dd>' + escape(farmer.name || "—") + '</dd></div><div><dt>Investor</dt><dd>' + escape(investor.name || "—") + '</dd></div><div><dt>Jumlah</dt><dd>' + app.formatCurrency(payment.amount) + '</dd></div><div><dt>Tanggal</dt><dd>' + app.formatDate(payment.date) + '</dd></div><div><dt>Metode</dt><dd>' + escape(payment.method || "—") + '</dd></div><div><dt>Referensi</dt><dd>' + escape(proof.reference || "—") + '</dd></div></dl></section>' +
      '<section class="detail-section"><h3>Bukti pembayaran</h3><div class="proof-preview"><span class="document-icon" aria-hidden="true">▤</span><strong>' + escape(proof.name || "Bukti belum tercatat") + '</strong><small>' + escape(proof.type || "Jenis berkas tidak diketahui") + '</small><p>Metadata simulasi; tidak ada file bukti asli yang disimpan.</p></div>' +
      (payment.validationNote ? '<h3>Catatan Admin</h3><p class="review-admin-note">' + escape(payment.validationNote) + "</p>" : "") + "</section></div>" +
      '<section class="detail-section"><h3>Riwayat validasi</h3><ul class="review-timeline">' + (history || "<li>Belum ada tindakan validasi.</li>") + "</ul></section>" +
      (pending ? '<div class="dialog-actions"><button class="button button-primary" type="button" data-payment-action="approve">Setujui pembayaran</button><button class="button button-danger" type="button" data-payment-action="reject">Tolak pembayaran</button></div>' :
        '<div class="dialog-footer"><form method="dialog"><button class="button button-secondary" type="submit">Tutup</button></form></div>');
    detailDialog.showModal();
  }

  function openConfirmation(action) {
    selectedAction = action;
    var data = workflow.read();
    var payment = app.findById(data.payments, selectedPaymentId);
    if (!payment) return;
    var title = action === "approve" ? "Konfirmasi persetujuan pembayaran" : "Konfirmasi penolakan pembayaran";
    var actionText = action === "approve" ? "menyetujui" : "menolak";
    confirmDialog.innerHTML = '<div class="dialog-heading"><div><p class="eyebrow">KONFIRMASI TINDAKAN</p><h2 id="payment-confirm-title">' + title + '</h2></div></div>' +
      '<p class="confirmation-copy">Anda akan ' + actionText + ' transaksi <strong>' + escape(payment.id) + '</strong> senilai <strong>' + app.formatCurrency(payment.amount) + '</strong>.</p>' +
      '<label class="field-label" for="payment-confirm-note">Catatan validasi wajib<textarea id="payment-confirm-note" data-payment-confirm-note rows="4" required placeholder="Tuliskan hasil pemeriksaan transaksi dan alasan keputusan"></textarea></label>' +
      '<div class="dialog-actions"><button class="button button-secondary" type="button" data-cancel-payment-confirm>Batal</button><button class="button ' + (action === "approve" ? "button-primary" : "button-danger") + '" type="button" data-confirm-payment>Konfirmasi ' + (action === "approve" ? "persetujuan" : "penolakan") + "</button></div>";
    detailDialog.close();
    confirmDialog.showModal();
  }

  document.querySelector("[data-payment-list]").addEventListener("click", function (event) {
    var button = event.target.closest("[data-open-payment]");
    if (button) openDetail(button.getAttribute("data-open-payment"));
  });
  detailDialog.addEventListener("click", function (event) {
    if (event.target === detailDialog) detailDialog.close();
    var button = event.target.closest("[data-payment-action]");
    if (button) openConfirmation(button.getAttribute("data-payment-action"));
  });
  confirmDialog.addEventListener("click", function (event) {
    if (event.target === confirmDialog) confirmDialog.close();
    if (event.target.closest("[data-cancel-payment-confirm]")) {
      confirmDialog.close();
      openDetail(selectedPaymentId);
      return;
    }
    if (!event.target.closest("[data-confirm-payment]")) return;
    var note = confirmDialog.querySelector("[data-payment-confirm-note]").value.trim();
    if (!note) {
      confirmDialog.querySelector("[data-payment-confirm-note]").focus();
      confirmDialog.querySelector("[data-payment-confirm-note]").setCustomValidity("Catatan wajib diisi.");
      confirmDialog.querySelector("[data-payment-confirm-note]").reportValidity();
      return;
    }
    if (!window.confirm(selectedAction === "approve" ? "Simpan persetujuan pembayaran ini?" : "Simpan penolakan pembayaran ini?")) return;
    var data = workflow.read();
    try {
      workflow.validatePayment(data, selectedPaymentId, selectedAction, note);
      if (!workflow.save(data)) throw new Error("Hasil validasi tidak dapat disimpan ke localStorage.");
      confirmDialog.close();
      setNotice("Status pembayaran dan riwayat validasi telah diperbarui.", false);
      render();
    } catch (error) {
      window.alert(error.message || "Validasi pembayaran belum berhasil.");
    }
  });
  document.querySelector("[data-payment-filter]").addEventListener("change", render);
  window.addEventListener("storage", function (event) {
    if (event.key === app.storageKey) render();
  });
  document.addEventListener("DOMContentLoaded", render);
}());
