(function () {
  "use strict";
  if (!window.SeedulAuth || !window.SeedulAuth.requireRole("admin")) return;

  var app = window.SeedulApp;
  var workflow = window.SeedulWorkflow;
  var message = document.querySelector("[data-management-message]");

  function escape(value) {
    return app.escapeHtml(value);
  }

  function setMessage(text, isError) {
    message.textContent = text;
    message.hidden = !text;
    message.classList.toggle("is-error", Boolean(isError));
    message.classList.toggle("is-success", Boolean(text) && !isError);
  }

  function taskCount(accountId, data) {
    var tasks = data.applications.filter(function (application) { return application.verifierId === accountId; });
    return {
      total: tasks.length,
      active: tasks.filter(function (application) {
        return application.status === "Menunggu Verifikasi" || application.status === "Sedang Diperiksa" ||
          application.status === "Perlu Perbaikan Verifikator";
      }).length
    };
  }

  function renderVerifiers(data) {
    var table = document.querySelector("[data-verifier-table]");
    var accounts = window.SeedulAuth.readStore().accounts;
    table.innerHTML = data.verifiers.map(function (verifier) {
      var counts = taskCount(verifier.accountId || verifier.id, data);
      return '<tr><td><strong>' + escape(verifier.name) + '</strong><small>' + escape(verifier.organization || "Mitra SEE'DUL") + '</small></td>' +
        '<td>' + escape(verifier.region || "—") + '</td><td><span class="status-badge ' + (verifier.active ? "status-disetujui" : "status-ditolak") + '">' + (verifier.active ? "Aktif" : "Nonaktif") + '</span></td>' +
        '<td>' + counts.total + '</td><td>' + counts.active + '</td><td><button class="button button-secondary" type="button" data-view-verifier="' + escape(verifier.id) + '">Lihat profil</button></td></tr>';
    }).join("");

    table.querySelectorAll("[data-view-verifier]").forEach(function (button) {
      button.addEventListener("click", function () {
        var verifier = app.findById(data.verifiers, button.getAttribute("data-view-verifier"));
        var account = accounts.find(function (item) { return item.id === verifier.accountId || item.id === verifier.id; });
        var dialog = document.querySelector("[data-verifier-profile]");
        var assigned = data.applications.filter(function (application) { return application.verifierId === (verifier.accountId || verifier.id); });
        dialog.innerHTML = '<div class="dialog-heading"><div><p class="eyebrow">PROFIL MITRA</p><h2 id="verifier-profile-title">' + escape(verifier.name) + '</h2></div><span class="status-badge ' + (verifier.active ? "status-disetujui" : "status-ditolak") + '">' + (verifier.active ? "Aktif" : "Nonaktif") + '</span></div>' +
          '<dl class="profile-details"><div><dt>Email akun</dt><dd>' + escape(account ? account.email : "Akun belum ditautkan") + '</dd></div>' +
          '<div><dt>Divisi / organisasi</dt><dd>' + escape(verifier.organization || (account && account.job.department) || "—") + '</dd></div>' +
          '<div><dt>Wilayah</dt><dd>' + escape(verifier.region || "—") + '</dd></div>' +
          '<div><dt>Nomor HP</dt><dd>' + escape(account ? account.profile.phone : "—") + '</dd></div>' +
          '<div><dt>Jabatan</dt><dd>' + escape(account ? account.job.position : "Mitra Verifikator") + '</dd></div>' +
          '<div><dt>Total pengajuan</dt><dd>' + assigned.length + '</dd></div></dl>' +
          '<section class="profile-signature"><h3>Pengajuan ditugaskan</h3><ul>' + (assigned.length ? assigned.map(function (application) {
            var farmer = app.findById(data.farmers, application.farmerId) || {};
            return "<li>" + escape(application.id) + " · " + escape(farmer.name) + " — " + escape(application.status) + "</li>";
          }).join("") : "<li>Belum ada tugas aktif.</li>") + "</ul></section>" +
          '<p class="security-note">Password dan PIN tidak ditampilkan dalam profil mitra.</p><div class="dialog-footer"><form method="dialog"><button class="button button-secondary" type="submit">Tutup</button></form></div>';
        dialog.showModal();
      });
    });
  }

  function getApplications(data) {
    var query = document.querySelector("[data-assignment-search]").value.trim().toLocaleLowerCase("id-ID");
    var filter = document.querySelector("[data-assignment-filter]").value;
    return data.applications.filter(function (application) {
      if (filter === "unassigned" && application.verifierId) return false;
      if (filter === "assigned" && !application.verifierId) return false;
      if (!query) return true;
      var farmer = app.findById(data.farmers, application.farmerId) || {};
      return [application.id, farmer.name, farmer.commodity, farmer.location].join(" ").toLocaleLowerCase("id-ID").indexOf(query) !== -1;
    }).sort(function (left, right) {
      return Number(Boolean(left.verifierId)) - Number(Boolean(right.verifierId));
    });
  }

  function renderAssignments(data) {
    var list = document.querySelector("[data-assignment-queue]");
    var applications = getApplications(data);
    if (!applications.length) {
      list.innerHTML = '<p class="empty-state">Tidak ada pengajuan yang sesuai dengan filter.</p>';
      return;
    }
    list.innerHTML = applications.map(function (application) {
      var farmer = app.findById(data.farmers, application.farmerId) || {};
      var currentVerifier = workflow.getVerifier(data, application.verifierId);
      var adminPending = application.verificationReport && application.verificationReport.status === "Menunggu Keputusan Admin";
      var decisionFinal = application.status === "Ditolak" || (application.verificationReport &&
        (application.verificationReport.status === "Disetujui Admin" || application.verificationReport.status === "Ditolak Admin"));
      var options = data.verifiers.filter(function (verifier) { return verifier.active && verifier.accountId; }).map(function (verifier) {
        return '<option value="' + escape(verifier.accountId) + '"' + (application.verifierId === verifier.accountId ? " selected" : "") + ">" +
          escape(verifier.name + (verifier.demoLabel ? " (" + verifier.demoLabel + ")" : "")) + "</option>";
      }).join("");
      return '<article class="assignment-card"><div class="assignment-card-summary"><div class="application-card-title"><span class="application-id">' + escape(application.id) + "</span>" +
        '<span class="status-badge ' + app.statusClass(application.status) + '">' + escape(application.status) + '</span></div>' +
        '<h3>' + escape(farmer.name) + '</h3><p class="application-summary">' + escape(farmer.commodity) + " · " + escape(farmer.location) + "</p>" +
        '<p class="assignment-amount">Kebutuhan modal <strong>' + app.formatCurrency(application.amount) + '</strong> <span>· Saat ini: ' + escape(currentVerifier ? currentVerifier.name : "Belum ditugaskan") + "</span></p>" +
        (adminPending ? '<p class="assignment-lock-note">Penugasan dikunci selama hasil menunggu keputusan Admin.</p>' :
          (decisionFinal ? '<p class="assignment-lock-note">Penugasan dikunci setelah keputusan akhir Admin.</p>' : "")) + "</div>" +
        '<div class="assignment-controls"><label>Verifikator aktif<select data-verifier-select="' + escape(application.id) + '"' + (adminPending || decisionFinal ? " disabled" : "") + '><option value="">Pilih verifikator</option>' + options + "</select></label>" +
        '<label>Instruksi (opsional)<textarea data-assignment-note="' + escape(application.id) + '" rows="2" placeholder="Catatan untuk mitra"' + (adminPending || decisionFinal ? " disabled" : "") + "></textarea></label>" +
        '<button class="button button-primary" type="button" data-assign-application="' + escape(application.id) + '"' + (adminPending || decisionFinal ? " disabled" : "") + ">" + (currentVerifier ? "Tugaskan ulang" : "Tugaskan") + "</button></div></article>";
    }).join("");
  }

  function render() {
    var data = workflow.read();
    renderVerifiers(data);
    renderAssignments(data);
    document.querySelector("[data-storage-status]").textContent = app.isStorageAvailable()
      ? "Perubahan dan pemberitahuan disimpan pada localStorage browser ini."
      : "localStorage tidak tersedia; perubahan tidak dapat disimpan permanen.";
  }

  document.querySelector("[data-assignment-queue]").addEventListener("click", function (event) {
    var button = event.target.closest("[data-assign-application]");
    if (!button) return;
    var applicationId = button.getAttribute("data-assign-application");
    var select = Array.prototype.find.call(document.querySelectorAll("[data-verifier-select]"), function (element) {
      return element.getAttribute("data-verifier-select") === applicationId;
    });
    var note = Array.prototype.find.call(document.querySelectorAll("[data-assignment-note]"), function (element) {
      return element.getAttribute("data-assignment-note") === applicationId;
    });
    if (!select || !select.value) {
      setMessage("Pilih verifikator sebelum menyimpan penugasan.", true);
      return;
    }
    var data = workflow.read();
    var application = app.findById(data.applications, applicationId);
    var previous = application && workflow.getVerifier(data, application.verifierId);
    var next = workflow.getVerifier(data, select.value);
    var question = previous
      ? "Alihkan pengajuan " + applicationId + " dari " + previous.name + " kepada " + (next ? next.name : "") + "?"
      : "Tugaskan pengajuan " + applicationId + " kepada " + (next ? next.name : "") + "?";
    if (!window.confirm(question)) return;
    try {
      workflow.assignApplication(data, applicationId, select.value, note ? note.value : "");
      if (!workflow.save(data)) throw new Error("Perubahan tugas tidak dapat disimpan ke localStorage.");
      setMessage("Penugasan tersimpan. Pemberitahuan telah masuk ke inbox verifikator.", false);
      render();
    } catch (error) {
      setMessage(error.message || "Penugasan tidak berhasil.", true);
    }
  });
  document.querySelector("[data-assignment-search]").addEventListener("input", render);
  document.querySelector("[data-assignment-filter]").addEventListener("change", render);
  document.querySelector("[data-verifier-profile]").addEventListener("click", function (event) {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  window.addEventListener("storage", function (event) {
    if (event.key === app.storageKey) render();
  });
  document.addEventListener("DOMContentLoaded", render);
}());
