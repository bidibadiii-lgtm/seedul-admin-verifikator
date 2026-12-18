(function () {
  "use strict";

  var sampleFarmer = {
    id: "petani-007",
    name: "Farhan Hakim",
    phone: "0812-7700-7707",
    commodity: "Vanili",
    location: "Kalibawang, Kulon Progo, DI Yogyakarta",
    landArea: "0,6 hektare",
    experience: "7 tahun"
  };
  var sampleApplication = {
    id: "SD-2026-007",
    farmerId: "petani-007",
    investorId: "investor-003",
    verifierId: null,
    submittedAt: "2026-12-16",
    status: "Menunggu Verifikasi",
    amount: 22000000,
    purpose: "Pengadaan bibit vanili, tiang panjat, dan sarana pengeringan hasil.",
    documents: [
      { name: "KTP_Farhan_Hakim.pdf", type: "Identitas petani", status: "Terverifikasi" },
      { name: "Bukti_Lahan_Kulon_Progo.pdf", type: "Bukti lahan", status: "Menunggu pemeriksaan" },
      { name: "Rencana_Usaha_Vanili.pdf", type: "Rencana usaha", status: "Terverifikasi" }
    ]
  };

  function read() {
    return window.SeedulApp.read();
  }

  function save(data) {
    return window.SeedulApp.save(data);
  }

  function getVerifier(data, id) {
    if (!id) return null;
    var linkedId = data.verifierAliases && data.verifierAliases[id] || id;
    return data.verifiers.find(function (verifier) {
      return verifier.accountId === linkedId || verifier.id === id;
    }) || null;
  }

  function createId(prefix) {
    var random = new Uint32Array(2);
    window.crypto.getRandomValues(random);
    return prefix + "-" + Date.now() + "-" + random[0].toString(16) + random[1].toString(16);
  }

  function addActivity(data, entityType, entityId, action, note, actor) {
    data.activityLog = data.activityLog || [];
    data.activityLog.unshift({
      id: createId("ACT"),
      entityType: entityType,
      entityId: entityId,
      action: action,
      note: note || "",
      actor: actor || "Admin SEE'DUL",
      at: new Date().toISOString()
    });
  }

  function ensureSchema() {
    var data = read();
    var changed = false;
    if (!Array.isArray(data.communications)) { data.communications = []; changed = true; }
    if (!Array.isArray(data.activityLog)) { data.activityLog = []; changed = true; }
    if (!data.verifierAliases || typeof data.verifierAliases !== "object") {
      data.verifierAliases = {};
      changed = true;
    }
    if (!data.farmers.some(function (farmer) { return farmer.id === sampleFarmer.id; })) {
      window.SeedulApp.add(data, "farmers", sampleFarmer);
      changed = true;
    }
    if (!data.applications.some(function (application) { return application.id === sampleApplication.id; })) {
      window.SeedulApp.add(data, "applications", sampleApplication);
      changed = true;
    }
    var verifierAccounts = window.SeedulAuth.readStore().accounts.filter(function (account) {
      return account.role === "verifikator" && account.status === "complete";
    });
    verifierAccounts.forEach(function (account) {
      var verifier = data.verifiers.find(function (item) {
        return item.accountId === account.id || item.id === account.id ||
          item.id === account.verifierId || item.id === account.legacyVerifierId ||
          item.name === account.profile.fullName;
      });
      if (verifier) {
        if (verifier.accountId !== account.id) {
          verifier.accountId = account.id;
          changed = true;
        }
        if (typeof verifier.active !== "boolean") {
          verifier.active = true;
          changed = true;
        }
        if (verifier.demoLabel !== account.demoLabel) {
          verifier.demoLabel = account.demoLabel || "";
          changed = true;
        }
        return;
      }
      window.SeedulApp.add(data, "verifiers", {
        id: account.id,
        accountId: account.id,
        name: account.profile.fullName,
        organization: account.job.department,
        region: account.job.branch,
        active: true,
        demoLabel: account.demoLabel || "",
      });
      changed = true;
    });

    var linkedVerifiers = {};
    var uniqueVerifiers = [];
    data.verifiers.forEach(function (verifier) {
      if (!verifier.accountId) {
        uniqueVerifiers.push(verifier);
        return;
      }
      var existingVerifier = linkedVerifiers[verifier.accountId];
      if (!existingVerifier) {
        linkedVerifiers[verifier.accountId] = verifier;
        uniqueVerifiers.push(verifier);
        if (verifier.id !== verifier.accountId) {
          if (verifier.id !== verifier.accountId) data.verifierAliases[verifier.id] = verifier.accountId;
          changed = true;
        }
        return;
      }
      var aliases = existingVerifier.legacyIds || [];
      [verifier.id, verifier.legacyVerifierId].concat(verifier.legacyIds || []).forEach(function (legacyId) {
        if (legacyId && legacyId !== existingVerifier.accountId && aliases.indexOf(legacyId) === -1) aliases.push(legacyId);
      });
      existingVerifier.legacyIds = aliases;
      Object.keys(verifier).forEach(function (key) {
        if (key !== "id" && key !== "accountId" && key !== "legacyIds" &&
            (existingVerifier[key] === undefined || existingVerifier[key] === "")) {
          existingVerifier[key] = verifier[key];
        }
      });
      data.verifierAliases[verifier.id] = verifier.accountId;
      changed = true;
    });
    if (uniqueVerifiers.length !== data.verifiers.length) {
      data.verifiers = uniqueVerifiers;
      changed = true;
    }

    data.verifiers.forEach(function (verifier) {
      if (!verifier.accountId && verifier.active !== false) {
        verifier.active = false;
        changed = true;
      }
    });

    data.applications.forEach(function (application) {
      if (!Array.isArray(application.assignmentHistory)) {
        application.assignmentHistory = [];
        changed = true;
      }
      if (!Array.isArray(application.statusHistory)) {
        application.statusHistory = [];
        changed = true;
      }
      application.assignmentHistory.forEach(function (item) {
        ["fromVerifierId", "toVerifierId"].forEach(function (key) {
          var historicalVerifier = getVerifier(data, item[key]);
          if (historicalVerifier && historicalVerifier.accountId && item[key] !== historicalVerifier.accountId) {
            item[key] = historicalVerifier.accountId;
            changed = true;
          }
        });
      });
      if (!Object.prototype.hasOwnProperty.call(application, "verificationReport")) {
        if (application.status === "Disetujui" || application.status === "Ditolak") {
          application.verificationReport = {
            status: "Menunggu Keputusan Admin",
            recommendation: application.status,
            verifierId: application.verifierId,
            verifierNote: "Hasil pemeriksaan contoh menunggu keputusan Admin.",
            submittedAt: application.updatedAt || application.submittedAt,
            history: []
          };
          application.status = "Menunggu Keputusan Admin";
        } else {
          application.verificationReport = null;
        }
        changed = true;
      }
      if (application.verificationReport &&
          application.verificationReport.status === "Menunggu Keputusan Admin" &&
          !application.adminDecision &&
          (application.status === "Disetujui" || application.status === "Ditolak")) {
        application.status = "Menunggu Keputusan Admin";
        changed = true;
      }
      if (!Object.prototype.hasOwnProperty.call(application, "adminDecision")) {
        application.adminDecision = null;
        changed = true;
      }
      if (!Object.prototype.hasOwnProperty.call(application, "fundingStatus")) {
        application.fundingStatus = "Belum Diputuskan";
        changed = true;
      }

      var assignedVerifier = getVerifier(data, application.verifierId);
      if (application.verifierId && assignedVerifier && assignedVerifier.accountId &&
          application.verifierId !== assignedVerifier.accountId) {
        application.verifierId = assignedVerifier.accountId;
        changed = true;
      } else if (application.verifierId && (!assignedVerifier || !assignedVerifier.accountId)) {
        var oldVerifierId = application.verifierId;
        application.assignmentHistory.push({
          fromVerifierId: oldVerifierId,
          toVerifierId: null,
          at: new Date().toISOString(),
          note: "Migrasi: penugasan lama belum terhubung ke akun verifikator."
        });
        application.verifierId = null;
        if (application.status === "Menunggu Verifikasi" || application.status === "Sedang Diperiksa" ||
            application.status === "Menunggu Penugasan") {
          var oldStatus = application.status;
          application.status = "Belum Ditugaskan";
          application.statusHistory.push({
            fromStatus: oldStatus,
            toStatus: "Belum Ditugaskan",
            note: "Penugasan lama tidak terhubung ke akun login; pengajuan menunggu penugasan Admin.",
            at: new Date().toISOString()
          });
        }
        changed = true;
      } else if (!application.verifierId &&
          (application.status === "Menunggu Verifikasi" || application.status === "Menunggu Penugasan")) {
        var unassignedStatus = application.status;
        application.status = "Belum Ditugaskan";
        application.statusHistory.push({
          fromStatus: unassignedStatus,
          toStatus: "Belum Ditugaskan",
          note: "Pengajuan belum memiliki penugasan verifikator.",
          at: new Date().toISOString()
        });
        changed = true;
      }

      if (application.verificationReport) {
        var reportVerifier = getVerifier(data, application.verificationReport.verifierId);
        if (reportVerifier && reportVerifier.accountId &&
            application.verificationReport.verifierId !== reportVerifier.accountId) {
          application.verificationReport.verifierId = reportVerifier.accountId;
          changed = true;
        }
        if (application.verificationReport.status === "Menunggu Dokumen Petani") {
          application.verificationReport.status = "Perlu Revisi Petani";
          changed = true;
        }
        (application.verificationReport.history || []).forEach(function (item) {
          var historicalVerifier = getVerifier(data, item.verifierId);
          if (historicalVerifier && historicalVerifier.accountId && item.verifierId !== historicalVerifier.accountId) {
            item.verifierId = historicalVerifier.accountId;
            changed = true;
          }
        });
      }

      var migratedStatus = {
        "Perlu Revisi": "Perlu Revisi Petani",
        "Menunggu Dokumen Petani": "Perlu Revisi Petani",
        "Hasil Verifikasi Disetujui": "Disetujui Admin"
      }[application.status];
      if (migratedStatus) {
        var previousStatus = application.status;
        application.status = migratedStatus;
        application.statusHistory.push({
          fromStatus: previousStatus,
          toStatus: migratedStatus,
          note: "Penyelarasan nama status pengajuan.",
          at: new Date().toISOString()
        });
        changed = true;
      }
      if (!application.verificationStatus || application.verificationStatus === "Disetujui" ||
          application.verificationStatus === "Perlu Revisi") {
        application.verificationStatus = application.status === "Menunggu Keputusan Admin" ||
          application.status === "Perlu Revisi Petani" || application.status === "Disetujui Admin"
          ? "Selesai Diperiksa"
          : application.status;
        changed = true;
      }
    });

    data.communications.forEach(function (message) {
      if (message.recipientRole !== "verifikator") return;
      var linkedVerifier = getVerifier(data, message.recipientId);
      if (linkedVerifier && linkedVerifier.accountId && message.recipientId !== linkedVerifier.accountId) {
        message.recipientId = linkedVerifier.accountId;
        changed = true;
      }
    });
    data.payments.forEach(function (payment) {
      if (!payment.validationStatus) {
        payment.validationStatus = "Menunggu Validasi";
        changed = true;
      }
      if (!Array.isArray(payment.validationHistory)) { payment.validationHistory = []; changed = true; }
      if (!payment.proof) {
        payment.proof = { name: "Bukti_" + payment.id + ".pdf", type: "application/pdf", reference: "TRF-" + payment.id };
        changed = true;
      }
    });
    data.disbursements.forEach(function (disbursement) {
      if (!disbursement.confirmationStatus) {
        disbursement.confirmationStatus = disbursement.status === "Tersalurkan"
          ? "Terkonfirmasi"
          : "Menunggu Konfirmasi";
        changed = true;
      }
      if (!Array.isArray(disbursement.history)) { disbursement.history = []; changed = true; }
      if (!disbursement.proof) {
        disbursement.proof = { name: "Bukti_Penyaluran_" + disbursement.id + ".pdf", type: "application/pdf", reference: "REF-" + disbursement.id };
        changed = true;
      } else if (disbursement.proof.reference === "SAL-" + disbursement.id) {
        disbursement.proof.reference = "REF-" + disbursement.id;
        changed = true;
      }
    });

    if (changed && !save(data)) {
      throw new Error("Skema operasional tidak dapat disimpan ke localStorage.");
    }
  }

  function getRecipient(data, role, recipientId) {
    if (role === "petani") return window.SeedulApp.findById(data.farmers, recipientId);
    if (role === "investor") return window.SeedulApp.findById(data.investors, recipientId);
    if (role === "verifikator") return getVerifier(data, recipientId);
    if (role === "admin") {
      var auth = window.SeedulAuth.readStore();
      return auth.accounts.find(function (account) { return account.id === recipientId && account.role === "admin"; });
    }
    return null;
  }

  function getRecipientName(recipient, role) {
    if (!recipient) return "Penerima tidak ditemukan";
    if (role === "petani" || role === "verifikator") return recipient.name || (recipient.profile && recipient.profile.fullName) || "";
    return recipient.name || recipient.fullName || (recipient.profile && recipient.profile.fullName) || "";
  }

  function sendMessage(data, options) {
    var recipient = getRecipient(data, options.recipientRole, options.recipientId);
    if (!recipient) throw new Error("Penerima pesan tidak ditemukan.");
    var now = new Date().toISOString();
    var message = {
      id: createId("MSG"),
      recipientId: options.recipientId,
      recipientName: getRecipientName(recipient, options.recipientRole),
      recipientRole: options.recipientRole,
      title: options.title.trim(),
      body: options.body.trim(),
      category: options.category || "Pemberitahuan",
      applicationId: options.applicationId || "",
      sentAt: now,
      status: "Terkirim",
      history: [{ status: "Terkirim", note: "Pesan dikirim oleh Admin SEE'DUL.", at: now }]
    };
    data.communications.unshift(message);
    addActivity(data, "komunikasi", message.id, "Pesan dikirim", message.title);
    return message;
  }

  function assignApplication(data, applicationId, verifierId, instruction) {
    var application = window.SeedulApp.findById(data.applications, applicationId);
    var verifier = getVerifier(data, verifierId);
    if (!application) throw new Error("Pengajuan tidak ditemukan.");
    if (!verifier || !verifier.active || !verifier.accountId || verifier.accountId !== verifierId) {
      throw new Error("Pilih verifikator aktif yang terhubung ke akun login.");
    }
    if (application.status === "Ditolak" || (application.verificationReport &&
        (application.verificationReport.status === "Disetujui Admin" ||
         application.verificationReport.status === "Ditolak Admin"))) {
      throw new Error("Penugasan tidak dapat diubah setelah keputusan akhir Admin.");
    }
    if (application.verificationReport && application.verificationReport.status === "Menunggu Keputusan Admin") {
      throw new Error("Penugasan tidak dapat diubah saat hasil pemeriksaan menunggu keputusan Admin.");
    }
    if (application.verifierId === verifierId) throw new Error("Verifikator tersebut sudah ditugaskan.");

    var previousVerifierId = application.verifierId;
    var previousVerifier = getVerifier(data, previousVerifierId);
    application.assignmentHistory.push({
      fromVerifierId: previousVerifierId,
      toVerifierId: verifierId,
      at: new Date().toISOString(),
      note: instruction.trim()
    });
    window.SeedulApp.update(data, "applications", applicationId, { verifierId: verifierId });
    if (application.status === "Belum Ditugaskan" || application.status === "Menunggu Penugasan" ||
        application.status === "Perlu Perbaikan Verifikator" || application.status === "Sedang Diperiksa") {
      setApplicationStatus(data, application, "Menunggu Verifikasi", "Verifikator ditugaskan oleh Admin.", verifierId);
      application.verificationStatus = "Menunggu Verifikasi";
    }
    var farmer = window.SeedulApp.findById(data.farmers, application.farmerId) || {};
    sendMessage(data, {
      recipientRole: "verifikator",
      recipientId: verifierId,
      title: previousVerifierId ? "Pengalihan tugas verifikasi" : "Tugas verifikasi baru",
      body: "Pengajuan " + application.id + " untuk petani " + farmer.name + " ditugaskan kepada Anda." +
        (instruction.trim() ? "\n\nInstruksi Admin: " + instruction.trim() : ""),
      category: "Penugasan",
      applicationId: application.id
    });
    if (previousVerifier && previousVerifier.accountId) {
      sendMessage(data, {
        recipientRole: "verifikator",
        recipientId: previousVerifier.accountId,
        title: "Pemberitahuan pengalihan tugas",
        body: "Penugasan pengajuan " + application.id + " telah dialihkan kepada " + verifier.name + ".",
        category: "Penugasan",
        applicationId: application.id
      });
    }
    addActivity(data, "pengajuan", application.id, previousVerifierId ? "Penugasan dialihkan" : "Verifikator ditugaskan", verifier.name);
    return application;
  }

  function setApplicationStatus(data, application, status, note, actorId) {
    var previousStatus = application.status;
    if (previousStatus === status) return application;
    window.SeedulApp.update(data, "applications", application.id, { status: status });
    application.statusHistory = application.statusHistory || [];
    application.statusHistory.push({
      fromStatus: previousStatus,
      toStatus: status,
      note: note || "",
      actorId: actorId || "",
      at: new Date().toISOString()
    });
    return application;
  }

  function startInspection(data, application, verifierId) {
    if (!application || application.verifierId !== verifierId) {
      throw new Error("Anda tidak berwenang memeriksa pengajuan ini.");
    }
    if (application.status !== "Menunggu Verifikasi" && application.status !== "Perlu Perbaikan Verifikator") {
      throw new Error("Pengajuan ini belum siap untuk dimulai atau sedang menunggu tindakan pihak lain.");
    }
    setApplicationStatus(data, application, "Sedang Diperiksa", "Verifikator mulai memeriksa pengajuan.", verifierId);
    application.verificationStatus = "Sedang Diperiksa";
    var verifier = getVerifier(data, verifierId);
    addActivity(data, "pengajuan", application.id, "Pemeriksaan dimulai", "", verifier && verifier.name);
    return application;
  }

  function submitReport(data, application, verifierId, recommendation, note) {
    if (!application || application.verifierId !== verifierId) throw new Error("Anda tidak berwenang mengirim hasil pengajuan ini.");
    if (!note || !note.trim()) throw new Error("Catatan pemeriksaan wajib diisi.");
    if (application.status !== "Sedang Diperiksa") throw new Error("Mulai pemeriksaan sebelum mengirim hasil.");
    if (recommendation !== "Disetujui" && recommendation !== "Perlu Revisi Petani") {
      throw new Error("Pilih hasil pemeriksaan yang tersedia.");
    }
    if (application.verificationReport && application.verificationReport.status === "Menunggu Keputusan Admin") {
      throw new Error("Hasil ini sudah menunggu keputusan Admin.");
    }
    var farmer = window.SeedulApp.findById(data.farmers, application.farmerId);
    if (!farmer) throw new Error("Data petani untuk pengajuan ini tidak ditemukan.");
    var verifier = getVerifier(data, verifierId);
    if (!verifier) throw new Error("Identitas akun verifikator tidak ditemukan.");
    var revisionRequested = recommendation === "Perlu Revisi Petani";
    var now = new Date().toISOString();
    var report = {
      status: revisionRequested ? "Perlu Revisi Petani" : "Menunggu Keputusan Admin",
      recommendation: recommendation,
      verifierId: verifierId,
      verifierNote: note.trim(),
      submittedAt: now,
      history: application.verificationReport && application.verificationReport.history
        ? application.verificationReport.history
        : []
    };
    report.history.push({
      status: report.status,
      recommendation: recommendation,
      note: note.trim(),
      at: report.submittedAt,
      verifierId: verifierId
    });
    application.verificationReport = report;
    application.verificationStatus = "Selesai Diperiksa";
    setApplicationStatus(data, application, "Selesai Diperiksa", "Verifikator menyelesaikan pemeriksaan.", verifierId);
    setApplicationStatus(data, application, revisionRequested ? "Perlu Revisi Petani" : "Menunggu Keputusan Admin",
      revisionRequested ? "Verifikator meminta petani melengkapi persyaratan." : "Hasil pemeriksaan dikirim kepada Admin.",
      verifierId);
    application.adminDecision = null;

    var admins = window.SeedulAuth.readStore().accounts.filter(function (account) {
      return account.role === "admin" && account.status === "complete";
    });
    admins.forEach(function (admin) {
      sendMessage(data, {
        recipientRole: "admin",
        recipientId: admin.id,
        title: revisionRequested ? "Petani diminta melengkapi persyaratan" : "Hasil verifikasi menunggu keputusan",
        body: revisionRequested
          ? "Verifikator meminta revisi petani untuk pengajuan " + application.id + ". Catatan: " + note.trim()
          : "Verifikator mengirim hasil " + recommendation + " untuk pengajuan " + application.id + ".",
        category: "Hasil pemeriksaan",
        applicationId: application.id
      });
    });
    if (revisionRequested) {
      sendMessage(data, {
        recipientRole: "petani",
        recipientId: farmer.id,
        title: "Dokumen pengajuan perlu dilengkapi",
        body: "Mohon lengkapi persyaratan pengajuan " + application.id + ".\n\nCatatan verifikator: " + note.trim(),
        category: "Permintaan revisi dokumen",
        applicationId: application.id
      });
    }
    addActivity(data, "pengajuan", application.id, "Hasil pemeriksaan dikirim", recommendation, verifier.name);
    return application;
  }

  function reviewResult(data, application, action, note) {
    if (!application || !application.verificationReport ||
        application.verificationReport.status !== "Menunggu Keputusan Admin") {
      throw new Error("Hasil ini tidak sedang menunggu keputusan Admin.");
    }
    if (!note || !note.trim()) throw new Error("Catatan keputusan Admin wajib diisi.");

    var now = new Date().toISOString();
    var report = application.verificationReport;
    var farmer = window.SeedulApp.findById(data.farmers, application.farmerId);
    var investor = window.SeedulApp.findById(data.investors, application.investorId);
    var verifierId = report.verifierId || application.verifierId;
    var admin = window.SeedulAuth.currentAccount();
    var actorId = admin ? admin.id : "";
    var decision;
    if (action === "accept") {
      report.status = "Disetujui Admin";
      setApplicationStatus(data, application, "Disetujui Admin",
        "Admin menyetujui hasil pemeriksaan; keputusan pendanaan dan pencairan belum dibuat.", actorId);
      decision = "Hasil pemeriksaan disetujui Admin; keputusan pendanaan dan pencairan belum dibuat.";
      if (investor) sendMessage(data, {
        recipientRole: "investor",
        recipientId: investor.id,
        title: "Hasil pemeriksaan proyek diperbarui",
        body: "Hasil pemeriksaan pengajuan " + application.id + " telah disetujui Admin. Ini bukan persetujuan pendanaan atau pencairan dana.",
        category: "Perkembangan proyek",
        applicationId: application.id
      });
      if (farmer) sendMessage(data, {
        recipientRole: "petani",
        recipientId: farmer.id,
        title: "Hasil pemeriksaan pengajuan",
        body: "Hasil pemeriksaan pengajuan " + application.id + " telah ditinjau Admin. Keputusan pendanaan akan diinformasikan terpisah.",
        category: "Keputusan pemeriksaan",
        applicationId: application.id
      });
    } else if (action === "return") {
      report.status = "Dikembalikan ke Verifikator";
      setApplicationStatus(data, application, "Perlu Perbaikan Verifikator",
        "Admin meminta verifikator memperbaiki hasil pemeriksaan.", actorId);
      decision = "Dikembalikan kepada verifikator untuk memperbaiki hasil pemeriksaan.";
      sendMessage(data, {
        recipientRole: "verifikator",
        recipientId: verifierId,
        title: "Perbaikan hasil pemeriksaan diperlukan",
        body: "Hasil pemeriksaan pengajuan " + application.id + " dikembalikan Admin.\n\nCatatan Admin: " + note.trim(),
        category: "Koreksi hasil pemeriksaan",
        applicationId: application.id
      });
    } else if (action === "documents") {
      report.status = "Perlu Revisi Petani";
      setApplicationStatus(data, application, "Perlu Revisi Petani",
        "Admin meminta petani melengkapi dokumen.", actorId);
      decision = "Petani diminta melengkapi dokumen.";
      sendMessage(data, {
        recipientRole: "petani",
        recipientId: farmer.id,
        title: "Dokumen pengajuan perlu dilengkapi",
        body: "Mohon lengkapi persyaratan pengajuan " + application.id + ".\n\nCatatan Admin: " + note.trim(),
        category: "Permintaan revisi dokumen",
        applicationId: application.id
      });
    } else if (action === "reject") {
      report.status = "Ditolak Admin";
      setApplicationStatus(data, application, "Ditolak", "Pengajuan ditolak oleh Admin.", actorId);
      application.fundingStatus = "Tidak Dilanjutkan";
      decision = "Pengajuan ditolak oleh Admin.";
      sendMessage(data, {
        recipientRole: "petani",
        recipientId: farmer.id,
        title: "Keputusan pengajuan pendanaan",
        body: "Pengajuan " + application.id + " belum dapat dilanjutkan.\n\nAlasan: " + note.trim(),
        category: "Keputusan pengajuan",
        applicationId: application.id
      });
      if (investor) sendMessage(data, {
        recipientRole: "investor",
        recipientId: investor.id,
        title: "Status pengajuan proyek diperbarui",
        body: "Pengajuan " + application.id + " tidak dilanjutkan setelah pemeriksaan Admin.",
        category: "Perkembangan proyek",
        applicationId: application.id
      });
    } else {
      throw new Error("Keputusan Admin tidak dikenal.");
    }

    report.adminNote = note.trim();
    report.decidedAt = now;
    report.history = report.history || [];
    report.history.push({ status: report.status, note: note.trim(), at: now, actor: "Admin SEE'DUL" });
    application.adminDecision = { action: action, note: note.trim(), at: now };
    application.history = application.history || [];
    application.history.push({ status: application.status, note: decision, at: now, actor: "Admin SEE'DUL" });
    application.verificationStatus = action === "return" ? "Perlu Perbaikan Verifikator" : "Selesai Diperiksa";
    addActivity(data, "pengajuan", application.id, decision, note.trim());
    return application;
  }

  function validatePayment(data, paymentId, action, note) {
    var payment = window.SeedulApp.findById(data.payments, paymentId);
    if (!payment) throw new Error("Transaksi pembayaran tidak ditemukan.");
    if (payment.validationStatus !== "Menunggu Validasi") throw new Error("Pembayaran ini sudah memiliki hasil validasi.");
    if (action !== "approve" && action !== "reject") throw new Error("Tindakan validasi tidak dikenal.");
    if (!note || !note.trim()) throw new Error("Catatan validasi wajib diisi.");

    var now = new Date().toISOString();
    var accepted = action === "approve";
    payment.validationStatus = accepted ? "Tervalidasi" : "Ditolak";
    payment.status = accepted ? "Dibayar" : "Ditolak";
    payment.validatedAt = now;
    payment.validationNote = note.trim();
    payment.validationHistory = payment.validationHistory || [];
    payment.validationHistory.push({
      status: payment.validationStatus,
      note: note.trim(),
      at: now,
      actor: "Admin SEE'DUL"
    });

    var application = window.SeedulApp.findById(data.applications, payment.applicationId);
    var investor = application && window.SeedulApp.findById(data.investors, application.investorId);
    if (investor) sendMessage(data, {
      recipientRole: "investor",
      recipientId: investor.id,
      title: accepted ? "Pembayaran telah divalidasi" : "Pembayaran memerlukan tindak lanjut",
      body: "Pembayaran " + payment.id + " untuk pengajuan " + payment.applicationId + " berstatus " + payment.validationStatus + ".\n\nCatatan Admin: " + note.trim(),
      category: "Status pendanaan",
      applicationId: payment.applicationId
    });
    addActivity(data, "pembayaran", payment.id, "Pembayaran " + payment.validationStatus.toLocaleLowerCase("id-ID"), note.trim());
    return payment;
  }

  function confirmDisbursement(data, disbursementId, action, note) {
    var disbursement = window.SeedulApp.findById(data.disbursements, disbursementId);
    if (!disbursement) throw new Error("Transaksi penyaluran tidak ditemukan.");
    if (disbursement.confirmationStatus !== "Menunggu Konfirmasi") {
      throw new Error("Penyaluran ini tidak sedang menunggu konfirmasi.");
    }
    if (action !== "confirm" && action !== "reject") throw new Error("Tindakan konfirmasi tidak dikenal.");
    if (!note || !note.trim()) throw new Error("Catatan konfirmasi wajib diisi.");

    var now = new Date().toISOString();
    var accepted = action === "confirm";
    disbursement.confirmationStatus = accepted ? "Terkonfirmasi" : "Ditolak";
    disbursement.status = accepted ? "Tersalurkan" : "Ditolak";
    disbursement.confirmedAt = now;
    disbursement.confirmationNote = note.trim();
    disbursement.history = disbursement.history || [];
    disbursement.history.push({
      status: disbursement.confirmationStatus,
      note: note.trim(),
      at: now,
      actor: "Admin SEE'DUL"
    });

    var application = window.SeedulApp.findById(data.applications, disbursement.applicationId);
    var farmer = application && window.SeedulApp.findById(data.farmers, application.farmerId);
    var investor = application && window.SeedulApp.findById(data.investors, application.investorId);
    var recipients = [
      { role: "petani", item: farmer },
      { role: "investor", item: investor }
    ];
    recipients.forEach(function (recipient) {
      if (!recipient.item) return;
      sendMessage(data, {
        recipientRole: recipient.role,
        recipientId: recipient.item.id,
        title: accepted ? "Informasi penyaluran dana" : "Pembaruan status penyaluran",
        body: "Transaksi penyaluran " + disbursement.id + " untuk pengajuan " + disbursement.applicationId + " berstatus " + disbursement.status + ".\n\nCatatan Admin: " + note.trim(),
        category: "Informasi penyaluran dana",
        applicationId: disbursement.applicationId
      });
    });
    addActivity(data, "penyaluran", disbursement.id, "Penyaluran " + disbursement.status.toLocaleLowerCase("id-ID"), note.trim());
    return disbursement;
  }

  function markMessageRead(data, message) {
    if (!message || message.status === "Dibaca") return false;
    message.status = "Dibaca";
    message.history = message.history || [];
    message.history.push({
      status: "Dibaca",
      note: "Penerima membuka pesan.",
      at: new Date().toISOString()
    });
    return save(data);
  }

  function listRecipients(data, role) {
    if (role === "petani") return data.farmers.map(function (item) { return { id: item.id, name: item.name, role: role }; });
    if (role === "investor") return data.investors.map(function (item) { return { id: item.id, name: item.name, role: role }; });
    if (role === "verifikator") return data.verifiers.filter(function (item) {
      return item.active && item.accountId;
    }).map(function (item) { return { id: item.accountId, name: item.name, role: role }; });
    if (role === "admin") return window.SeedulAuth.readStore().accounts.filter(function (item) {
      return item.role === role && item.status === "complete";
    }).map(function (item) { return { id: item.id, name: item.profile.fullName, role: role }; });
    return [];
  }

  ensureSchema();
  window.SeedulWorkflow = {
    read: read,
    save: save,
    ensureSchema: ensureSchema,
    createId: createId,
    addActivity: addActivity,
    sendMessage: sendMessage,
    getVerifier: getVerifier,
    setApplicationStatus: setApplicationStatus,
    assignApplication: assignApplication,
    startInspection: startInspection,
    submitReport: submitReport,
    reviewResult: reviewResult,
    validatePayment: validatePayment,
    confirmDisbursement: confirmDisbursement,
    markMessageRead: markMessageRead,
    listRecipients: listRecipients,
    getRecipient: getRecipient,
    getRecipientName: getRecipientName
  };
}());
