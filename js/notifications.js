(function () {
  "use strict";
  var auth = window.SeedulAuth;
  var account = auth && auth.currentAccount();
  if (!account || !auth.isRole(account.role)) {
    window.location.replace("login.html?role=admin");
    return;
  }
  if (!auth.requireRole(account.role)) return;

  var app = window.SeedulApp;
  var workflow = window.SeedulWorkflow;
  var roleSelect = document.querySelector("[data-inbox-role]");
  var recipientSelect = document.querySelector("[data-inbox-recipient]");
  var notice = document.querySelector("[data-inbox-message]");
  var params = new URLSearchParams(window.location.search);
  var forcedVerifierId = account.role === "verifikator" ? account.verifierId : "";

  function escape(value) {
    return app.escapeHtml(value);
  }

  function setNotice(text, isError) {
    notice.textContent = text;
    notice.hidden = !text;
    notice.classList.toggle("is-error", Boolean(isError));
    notice.classList.toggle("is-success", Boolean(text) && !isError);
  }

  function recipientsForRole() {
    return workflow.listRecipients(workflow.read(), roleSelect.value);
  }

  function updateRecipientOptions(preferredId) {
    var recipients = recipientsForRole();
    recipientSelect.innerHTML = recipients.length
      ? recipients.map(function (recipient) {
        return '<option value="' + escape(recipient.id) + '">' + escape(recipient.name) + "</option>";
      }).join("")
      : '<option value="">Tidak ada penerima</option>';
    var desiredId = preferredId || params.get("recipientId") || forcedVerifierId;
    if (desiredId && recipients.some(function (recipient) { return recipient.id === desiredId; })) {
      recipientSelect.value = desiredId;
    }
    render();
  }

  function render() {
    var data = workflow.read();
    var role = roleSelect.value;
    var recipientId = recipientSelect.value;
    var messages = data.communications.filter(function (message) {
      return message.recipientRole === role && message.recipientId === recipientId;
    }).sort(function (left, right) { return new Date(right.sentAt) - new Date(left.sentAt); });
    var unreadCount = messages.filter(function (message) { return message.status !== "Dibaca"; }).length;
    document.querySelector("[data-inbox-heading]").textContent = "Notifikasi " + role;
    document.querySelector("[data-inbox-unread]").textContent = unreadCount + " belum dibaca";
    document.querySelector("[data-inbox-list]").innerHTML = messages.length ? messages.map(function (item) {
      var history = (item.history || []).map(function (entry) {
        return "<li>" + escape(entry.status) + " · " + escape(new Date(entry.at).toLocaleString("id-ID")) + "</li>";
      }).join("");
      return '<article class="inbox-message' + (item.status === "Dibaca" ? " is-read" : "") + '"><div class="communication-card-heading"><div><p class="eyebrow">' + escape(item.category) + '</p><h2>' + escape(item.title) + '</h2></div><span class="status-badge ' + (item.status === "Dibaca" ? "status-disetujui" : "status-menunggu-admin") + '">' + escape(item.status) + '</span></div>' +
        '<p class="inbox-message-meta">Dari Admin SEE\'DUL · ' + escape(new Date(item.sentAt).toLocaleString("id-ID")) + (item.applicationId ? " · Pengajuan " + escape(item.applicationId) : "") + '</p><p class="communication-body">' + escape(item.body).replace(/\n/g, "<br>") + '</p>' +
        '<details class="communication-history"><summary>Riwayat pesan</summary><ul class="review-timeline">' + history + "</ul></details>" +
        (item.status !== "Dibaca" ? '<button class="button button-secondary" type="button" data-mark-read="' + escape(item.id) + '">Tandai dibaca</button>' : "") + "</article>";
    }).join("") : '<p class="empty-state">Belum ada pesan untuk penerima ini.<span>Pesan Admin akan muncul di sini setelah dikirim melalui pusat komunikasi atau penugasan.</span></p>';
    document.querySelector("[data-storage-status]").textContent = app.isStorageAvailable()
      ? "Inbox membaca store demo SEE'DUL pada localStorage browser ini."
      : "localStorage tidak tersedia; status inbox tidak dapat disimpan permanen.";
  }

  if (account.role === "verifikator") {
    roleSelect.value = "verifikator";
    roleSelect.disabled = true;
    document.querySelector("[data-inbox-role-label]").hidden = true;
    document.querySelector("[data-inbox-admin-link]").hidden = true;
    document.querySelector('[data-inbox-verifier-link]').classList.add("is-active");
    var communicationLink = document.querySelector('a[href="komunikasi.html"]');
    if (communicationLink) communicationLink.hidden = true;
    document.querySelector("[data-auth-name]").textContent = account.profile.fullName;
    document.querySelector(".avatar").textContent = account.profile.fullName.slice(0, 1).toUpperCase();
    updateRecipientOptions(forcedVerifierId);
  } else {
    roleSelect.value = ["petani", "investor", "verifikator"].indexOf(params.get("role")) !== -1
      ? params.get("role")
      : "petani";
    document.querySelector("[data-inbox-admin-link]").classList.add("is-active");
    document.querySelector("[data-auth-name]").textContent = account.profile.fullName;
    document.querySelector(".avatar").textContent = account.profile.fullName.slice(0, 1).toUpperCase();
    updateRecipientOptions();
  }

  roleSelect.addEventListener("change", function () {
    params.delete("recipientId");
    updateRecipientOptions("");
  });
  recipientSelect.addEventListener("change", render);
  document.querySelector("[data-inbox-list]").addEventListener("click", function (event) {
    var button = event.target.closest("[data-mark-read]");
    if (!button) return;
    var data = workflow.read();
    var message = app.findById(data.communications, button.getAttribute("data-mark-read"));
    if (!message || !workflow.markMessageRead(data, message)) {
      setNotice("Status baca tidak dapat disimpan. Periksa penyimpanan browser.", true);
      return;
    }
    setNotice("Pesan ditandai sudah dibaca.", false);
    render();
  });
  window.addEventListener("storage", function (event) {
    if (event.key === app.storageKey) render();
  });
}());
