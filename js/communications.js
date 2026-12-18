(function () {
  "use strict";
  if (!window.SeedulAuth || !window.SeedulAuth.requireRole("admin")) return;

  var app = window.SeedulApp;
  var workflow = window.SeedulWorkflow;
  var form = document.querySelector("[data-communication-form]");
  var messageBox = document.querySelector("[data-communication-message]");
  var roleSelect = form.elements.recipientRole;
  var recipientSelect = form.elements.recipientId;

  function escape(value) {
    return app.escapeHtml(value);
  }

  function setMessage(text, isError) {
    messageBox.textContent = text;
    messageBox.hidden = !text;
    messageBox.classList.toggle("is-error", Boolean(isError));
    messageBox.classList.toggle("is-success", Boolean(text) && !isError);
  }

  function updateRecipientOptions() {
    var recipients = workflow.listRecipients(workflow.read(), roleSelect.value);
    recipientSelect.innerHTML = '<option value="">Pilih penerima</option>' + recipients.map(function (recipient) {
      return '<option value="' + escape(recipient.id) + '">' + escape(recipient.name) + "</option>";
    }).join("");
  }

  function updateApplicationOptions() {
    var data = workflow.read();
    var select = form.elements.applicationId;
    select.innerHTML = '<option value="">Tidak terkait pengajuan</option>' + data.applications.map(function (application) {
      var farmer = app.findById(data.farmers, application.farmerId) || {};
      return '<option value="' + escape(application.id) + '">' + escape(application.id + " · " + (farmer.name || "Petani")) + "</option>";
    }).join("");
  }

  function render() {
    var data = workflow.read();
    var filter = document.querySelector("[data-message-filter]").value;
    var messages = data.communications.filter(function (item) { return filter === "all" || item.recipientRole === filter; });
    document.querySelector("[data-communication-list]").innerHTML = messages.length ? messages.map(function (item) {
      var history = (item.history || []).map(function (entry) {
        return "<li><strong>" + escape(entry.status) + "</strong> · " + escape(entry.note || "") + " <small>" + escape(new Date(entry.at).toLocaleString("id-ID")) + "</small></li>";
      }).join("");
      return '<article class="communication-card"><div class="communication-card-heading"><div><p class="eyebrow">' + escape(item.category) + '</p><h3>' + escape(item.title) + '</h3></div><span class="status-badge ' + (item.status === "Dibaca" ? "status-disetujui" : "status-menunggu-admin") + '">' + escape(item.status) + '</span></div>' +
        '<p class="communication-recipient">Kepada <strong>' + escape(item.recipientName) + '</strong> · ' + escape(item.recipientRole) + (item.applicationId ? " · " + escape(item.applicationId) : "") + '</p><p class="communication-body">' + escape(item.body).replace(/\n/g, "<br>") + '</p>' +
        '<details class="communication-history"><summary>Dikirim ' + escape(new Date(item.sentAt).toLocaleString("id-ID")) + " · Lihat riwayat</summary><ul class=\"review-timeline\">" + history + "</ul></details></article>";
    }).join("") : '<p class="empty-state">Belum ada riwayat komunikasi untuk filter ini.</p>';
    document.querySelector("[data-storage-status]").textContent = app.isStorageAvailable()
      ? "Riwayat pesan dan status baca tersimpan di localStorage."
      : "localStorage tidak tersedia; pesan tidak dapat disimpan permanen.";
  }

  roleSelect.addEventListener("change", updateRecipientOptions);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var title = form.elements.title.value.trim();
    var body = form.elements.body.value.trim();
    if (!title || !body || !recipientSelect.value) {
      setMessage("Lengkapi judul, isi pesan, dan penerima sebelum mengirim.", true);
      return;
    }
    if (!window.confirm("Kirim pesan kepada penerima yang dipilih?")) return;
    var data = workflow.read();
    try {
      workflow.sendMessage(data, {
        recipientRole: roleSelect.value,
        recipientId: recipientSelect.value,
        title: title,
        body: body,
        category: form.elements.category.value,
        applicationId: form.elements.applicationId.value
      });
      if (!workflow.save(data)) throw new Error("Pesan tidak dapat disimpan ke localStorage.");
      form.reset();
      updateRecipientOptions();
      updateApplicationOptions();
      setMessage("Pesan terkirim dan muncul di inbox simulasi penerima.", false);
      render();
    } catch (error) {
      setMessage(error.message || "Pesan tidak berhasil dikirim.", true);
    }
  });
  document.querySelector("[data-message-filter]").addEventListener("change", render);
  window.addEventListener("storage", function (event) {
    if (event.key === app.storageKey) render();
  });
  updateRecipientOptions();
  updateApplicationOptions();
  document.addEventListener("DOMContentLoaded", render);
}());
