(function () {
  "use strict";

  var storageKey = "seedul-demo";
  var seedVersion = 1;
  var memoryData = null;
  var storageAvailable = true;
  var statuses = [
    "Belum Ditugaskan", "Menunggu Verifikasi", "Sedang Diperiksa", "Selesai Diperiksa",
    "Menunggu Keputusan Admin", "Perlu Revisi Petani", "Perlu Perbaikan Verifikator",
    "Disetujui Admin", "Ditolak"
  ];
  var initialData = {
    farmers: [
      { id: "petani-001", name: "Siti Aminah", phone: "0812-3400-1101", commodity: "Melon", location: "Sanden, Bantul, DI Yogyakarta", landArea: "0,7 hektare", experience: "8 tahun" },
      { id: "petani-002", name: "Agus Prasetyo", phone: "0813-5200-2202", commodity: "Padi", location: "Delanggu, Klaten, Jawa Tengah", landArea: "1,2 hektare", experience: "15 tahun" },
      { id: "petani-003", name: "Rina Lestari", phone: "0821-4400-3303", commodity: "Cabai merah", location: "Mungkid, Magelang, Jawa Tengah", landArea: "0,5 hektare", experience: "6 tahun" },
      { id: "petani-004", name: "Dedi Kurniawan", phone: "0812-7600-4404", commodity: "Kopi robusta", location: "Kledung, Temanggung, Jawa Tengah", landArea: "1,4 hektare", experience: "12 tahun" },
      { id: "petani-005", name: "Nurhayati", phone: "0857-2300-5505", commodity: "Bawang merah", location: "Wanasari, Brebes, Jawa Tengah", landArea: "0,8 hektare", experience: "10 tahun" },
      { id: "petani-006", name: "Budi Santoso", phone: "0819-6400-6606", commodity: "Jagung", location: "Playen, Gunungkidul, DI Yogyakarta", landArea: "1 hektare", experience: "9 tahun" }
    ],
    investors: [
      { id: "investor-001", name: "Koperasi Arta Tani", type: "Koperasi", location: "Yogyakarta", contact: "Maya Puspitasari" },
      { id: "investor-002", name: "Bumi Pangan Nusantara", type: "Usaha agribisnis", location: "Surakarta", contact: "Rizky Mahendra" },
      { id: "investor-003", name: "Dana Tumbuh Indonesia", type: "Investor berdampak", location: "Semarang", contact: "Dian Wulandari" },
      { id: "investor-004", name: "Lumbung Sejahtera", type: "Koperasi", location: "Magelang", contact: "Hendra Saputra" }
    ],
    verifiers: [
      { id: "verifikator-001", name: "Maya Kusuma", organization: "Koperasi Arta Tani", region: "DI Yogyakarta", active: true },
      { id: "verifikator-002", name: "Rizal Firmansyah", organization: "Bumi Pangan Nusantara", region: "Jawa Tengah", active: true },
      { id: "verifikator-003", name: "Dewi Anggraini", organization: "Mitra Tani Mandiri", region: "Jawa Tengah", active: true }
    ],
    applications: [
      { id: "SD-2026-001", farmerId: "petani-001", investorId: "investor-001", verifierId: "verifikator-001", submittedAt: "2026-12-10", status: "Menunggu Verifikasi", amount: 18500000, purpose: "Pembelian benih melon, mulsa, dan pupuk untuk musim tanam Januari.", documents: [{ name: "KTP_Siti_Aminah.pdf", type: "Identitas petani", status: "Terverifikasi" }, { name: "Surat_Kepemilikan_Lahan.pdf", type: "Bukti lahan", status: "Menunggu pemeriksaan" }, { name: "Rencana_Usaha_Melon.pdf", type: "Rencana usaha", status: "Terverifikasi" }] },
      { id: "SD-2026-002", farmerId: "petani-002", investorId: "investor-002", verifierId: "verifikator-002", submittedAt: "2026-12-08", status: "Sedang Diperiksa", amount: 25000000, purpose: "Modal kerja pengolahan lahan dan kebutuhan tanam padi musim rendeng.", documents: [{ name: "KTP_Agus_Prasetyo.pdf", type: "Identitas petani", status: "Terverifikasi" }, { name: "Bukti_Lahan_Klaten.pdf", type: "Bukti lahan", status: "Terverifikasi" }, { name: "Rencana_Tanam_Padi.pdf", type: "Rencana usaha", status: "Terverifikasi" }] },
      { id: "SD-2026-003", farmerId: "petani-003", investorId: "investor-003", verifierId: "verifikator-001", submittedAt: "2026-12-02", status: "Disetujui", amount: 16800000, purpose: "Pengadaan bibit cabai, ajir, dan sarana irigasi tetes.", documents: [{ name: "KTP_Rina_Lestari.pdf", type: "Identitas petani", status: "Terverifikasi" }, { name: "Bukti_Lahan_Mungkid.pdf", type: "Bukti lahan", status: "Terverifikasi" }, { name: "Anggaran_Cabai.pdf", type: "Rencana usaha", status: "Terverifikasi" }] },
      { id: "SD-2026-004", farmerId: "petani-004", investorId: "investor-004", verifierId: "verifikator-003", submittedAt: "2026-12-05", status: "Perlu Revisi", amount: 32000000, purpose: "Peremajaan tanaman kopi dan pembelian alat pascapanen sederhana.", documents: [{ name: "KTP_Dedi_Kurniawan.pdf", type: "Identitas petani", status: "Terverifikasi" }, { name: "Bukti_Lahan_Temanggung.pdf", type: "Bukti lahan", status: "Perlu dilengkapi" }, { name: "Rencana_Kebun_Kopi.pdf", type: "Rencana usaha", status: "Terverifikasi" }] },
      { id: "SD-2026-005", farmerId: "petani-005", investorId: "investor-001", verifierId: "verifikator-002", submittedAt: "2026-11-28", status: "Disetujui", amount: 21000000, purpose: "Pembelian bibit bawang merah dan biaya tenaga kerja tanam.", documents: [{ name: "KTP_Nurhayati.pdf", type: "Identitas petani", status: "Terverifikasi" }, { name: "Bukti_Lahan_Brebes.pdf", type: "Bukti lahan", status: "Terverifikasi" }, { name: "Rencana_Bawang_Merah.pdf", type: "Rencana usaha", status: "Terverifikasi" }] },
      { id: "SD-2026-006", farmerId: "petani-006", investorId: "investor-003", verifierId: "verifikator-003", submittedAt: "2026-12-12", status: "Menunggu Verifikasi", amount: 14000000, purpose: "Modal pembelian benih jagung hibrida dan pupuk dasar.", documents: [{ name: "KTP_Budi_Santoso.pdf", type: "Identitas petani", status: "Terverifikasi" }, { name: "Bukti_Lahan_Playen.pdf", type: "Bukti lahan", status: "Menunggu pemeriksaan" }, { name: "Rencana_Tanam_Jagung.pdf", type: "Rencana usaha", status: "Terverifikasi" }] }
    ],
    payments: [
      { id: "BYR-2026-001", applicationId: "SD-2026-003", date: "2026-12-04", amount: 10000000, status: "Dibayar", method: "Transfer bank" },
      { id: "BYR-2026-002", applicationId: "SD-2026-005", date: "2026-12-01", amount: 15000000, status: "Dibayar", method: "Transfer bank" },
      { id: "BYR-2026-003", applicationId: "SD-2026-005", date: "2026-12-14", amount: 6000000, status: "Diproses", method: "Transfer bank" }
    ],
    disbursements: [
      { id: "SAL-2026-001", applicationId: "SD-2026-003", date: "2026-12-05", amount: 10000000, status: "Tersalurkan" },
      { id: "SAL-2026-002", applicationId: "SD-2026-005", date: "2026-12-02", amount: 15000000, status: "Tersalurkan" },
      { id: "SAL-2026-003", applicationId: "SD-2026-005", date: "2026-12-15", amount: 6000000, status: "Dalam proses" }
    ]
  };

  function read() {
    try {
      var value = window.localStorage.getItem(storageKey);
      return value ? JSON.parse(value) : (memoryData || {});
    } catch (error) {
      storageAvailable = false;
      console.warn("SEE'DUL: data localStorage tidak dapat dibaca.", error);
      return memoryData || {};
    }
  }

  function write(value) {
    memoryData = value;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
      storageAvailable = true;
      return true;
    } catch (error) {
      storageAvailable = false;
      console.warn("SEE'DUL: data tidak dapat disimpan ke localStorage.", error);
      return false;
    }
  }

  function seedOnce() {
    var data = read();
    if (data.seedVersion === seedVersion) return;

    Object.keys(initialData).forEach(function (key) {
      if (!Array.isArray(data[key])) data[key] = initialData[key];
    });
    data.seedVersion = seedVersion;
    write(data);
  }

  function set(key, value) {
    var data = read();
    data[key] = value;
    return write(data);
  }

  function save(data) {
    return write(data);
  }

  function add(data, collection, record) {
    if (!Array.isArray(data[collection])) throw new Error("Kumpulan data " + collection + " tidak tersedia.");
    if (!record || !record.id) throw new Error("Data baru wajib memiliki ID.");
    if (data[collection].some(function (item) { return item.id === record.id; })) {
      throw new Error("ID " + record.id + " sudah digunakan pada " + collection + ".");
    }
    data[collection].push(record);
    return record;
  }

  function update(data, collection, id, changes) {
    if (!Array.isArray(data[collection])) throw new Error("Kumpulan data " + collection + " tidak tersedia.");
    var record = findById(data[collection], id);
    if (!record) throw new Error("Data " + id + " tidak ditemukan.");
    Object.keys(changes).forEach(function (key) { record[key] = changes[key]; });
    return record;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  }

  function formatCurrency(amount) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(amount || 0);
  }

  function findById(items, id) {
    return items.find(function (item) { return item.id === id; });
  }

  function formatDate(date) {
    if (!date) return "—";
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(date + "T00:00:00"));
  }

  function statusClass(status) {
    var statusClasses = {
      "Belum Ditugaskan": "status-menunggu-penugasan",
      "Menunggu Penugasan": "status-menunggu-penugasan",
      "Menunggu Verifikasi": "status-menunggu-verifikasi",
      "Sedang Diperiksa": "status-sedang-diperiksa",
      "Selesai Diperiksa": "status-hasil-verifikasi-disetujui",
      "Menunggu Keputusan Admin": "status-menunggu-admin",
      "Disetujui": "status-disetujui",
      "Disetujui Admin": "status-disetujui",
      "Hasil Verifikasi Disetujui": "status-hasil-verifikasi-disetujui",
      "Perlu Perbaikan Verifikator": "status-perlu-perbaikan-verifikator",
      "Perlu Revisi Petani": "status-perlu-revisi",
      "Perlu Revisi": "status-perlu-revisi",
      "Menunggu Dokumen Petani": "status-perlu-revisi",
      "Ditolak": "status-ditolak",
      "Tervalidasi": "status-tervalidasi",
      "Terkonfirmasi": "status-terkonfirmasi",
      "Tersalurkan": "status-tersalurkan",
      "Dalam proses": "status-dalam-proses"
    };
    return statusClasses[status] || "status-unknown";
  }

  function initNavigation() {
    var toggle = document.querySelector(".menu-toggle");
    var sidebar = document.querySelector("#site-sidebar");
    if (!toggle || !sidebar) return;

    toggle.addEventListener("click", function () {
      var isOpen = sidebar.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });
    document.addEventListener("click", function (event) {
      if (!sidebar.classList.contains("is-open")) return;
      if (sidebar.contains(event.target) || toggle.contains(event.target)) return;
      sidebar.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  }

  function initDate() {
    var dateElement = document.querySelector("[data-current-date]");
    if (!dateElement) return;
    dateElement.textContent = new Intl.DateTimeFormat("id-ID", {
      day: "numeric", month: "long", year: "numeric"
    }).format(new Date());
  }

  seedOnce();
  window.SeedulApp = {
    storageKey: storageKey,
    statuses: statuses,
    read: read,
    set: set,
    save: save,
    add: add,
    update: update,
    escapeHtml: escapeHtml,
    formatCurrency: formatCurrency,
    formatDate: formatDate,
    findById: findById,
    statusClass: statusClass,
    isStorageAvailable: function () { return storageAvailable; },
    initNavigation: initNavigation,
    initDate: initDate
  };

  document.addEventListener("DOMContentLoaded", function () {
    initNavigation();
    initDate();
  });
}());
