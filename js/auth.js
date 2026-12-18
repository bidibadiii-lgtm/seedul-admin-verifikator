(function () {
  "use strict";

  var storageKey = "seedul-auth-v1";
  var memoryStore = null;
  var storageAvailable = true;
  var storageError = false;
  var allowedRoles = ["admin", "verifikator"];
  var demoSignature = "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='260' height='80' viewBox='0 0 260 80'%3E%3Cpath d='M14 53 C28 8 38 68 55 41 S76 30 81 50 C88 68 104 20 119 43 S142 62 148 34 C157 10 160 71 181 43 S202 29 207 48 C214 65 230 37 248 39' fill='none' stroke='%23174d38' stroke-width='3' stroke-linecap='round'/%3E%3C/svg%3E";
  var demoAccounts = [
    {
      id: "demo-admin",
      email: "admin.demo@seedul.id",
      role: "admin",
      status: "complete",
      profile: { fullName: "Admin Demonstrasi", phone: "0812-0000-0001", nik: "3174010101900001" },
      job: { department: "Operasional SEE'DUL", position: "Administrator", branch: "Yogyakarta", referralCode: "DEMO-ADMIN", documents: [{ name: "Kartu_Admin_Demo.pdf", type: "application/pdf", size: 0 }, { name: "Surat_Tugas_Admin_Demo.pdf", type: "application/pdf", size: 0 }] },
      passwordSalt: "357d2a385080c28e22ed59896257c958",
      passwordHash: "2b1b1a40901e9cfa7798430f28bc58c7f7ddf5ba14ee55f7c2d3046cb7512c36",
      signatureDataUrl: demoSignature,
      demo: true
    },
    {
      id: "demo-verifikator-001",
      email: "mitra.demo@seedul.id",
      role: "verifikator",
      status: "complete",
      profile: { fullName: "Maya Kusuma", phone: "0812-0000-0002", nik: "3404010101900002" },
      job: { department: "Kemitraan Lapangan", position: "Mitra Verifikator", branch: "Yogyakarta", documents: [{ name: "Kartu_Mitra_Demo.pdf", type: "application/pdf", size: 0 }, { name: "Surat_Tugas_Mitra_Demo.pdf", type: "application/pdf", size: 0 }] },
      passwordSalt: "9224c7c72b897c21fc2b2e3c16b580c8",
      passwordHash: "e09b5719016e1c8e5de6ca2cdf143f869bb074ba0d2211e2174a921777ca8083",
      signatureDataUrl: demoSignature,
      verifierId: "demo-verifikator-001",
      legacyVerifierId: "verifikator-001",
      demoLabel: "Verifikator A",
      demo: true
    },
    {
      id: "demo-verifikator-002",
      email: "mitra.b.demo@seedul.id",
      role: "verifikator",
      status: "complete",
      profile: { fullName: "Rizal Firmansyah", phone: "0812-0000-0003", nik: "3374010101900003" },
      job: { department: "Kemitraan Lapangan", position: "Mitra Verifikator", branch: "Jawa Tengah", documents: [{ name: "Kartu_Mitra_B_Demo.pdf", type: "application/pdf", size: 0 }, { name: "Surat_Tugas_Mitra_B_Demo.pdf", type: "application/pdf", size: 0 }] },
      passwordSalt: "70c12a21c782c0f8a6c5a111bda07326",
      passwordHash: "6945dbb3c59532e41c52daeda14d00ad0b07e461409fc9a808c2a1bc10b843d9",
      signatureDataUrl: demoSignature,
      verifierId: "demo-verifikator-002",
      legacyVerifierId: "verifikator-002",
      demoLabel: "Verifikator B",
      demo: true
    }
  ];

  function createInitialStore() {
    return { version: 1, accounts: demoAccounts, session: null, pendingSignature: null };
  }

  function readStore() {
    if (storageError) return memoryStore || { version: 1, accounts: [], session: null, pendingSignature: null };
    try {
      var value = window.localStorage.getItem(storageKey);
      if (!value) return memoryStore || { version: 1, accounts: [], session: null, pendingSignature: null };
      var store = JSON.parse(value);
      if (!store || !Array.isArray(store.accounts)) throw new Error("Struktur penyimpanan akun tidak sesuai.");
      memoryStore = store;
      return store;
    } catch (error) {
      storageAvailable = false;
      storageError = true;
      console.warn("SEE'DUL: penyimpanan akun tidak dapat dibaca.", error);
      return memoryStore || { version: 1, accounts: [], session: null, pendingSignature: null };
    }
  }

  function writeStore(store) {
    memoryStore = store;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(store));
      storageAvailable = true;
      return true;
    } catch (error) {
      storageAvailable = false;
      console.warn("SEE'DUL: penyimpanan akun tidak dapat ditulis.", error);
      return false;
    }
  }

  function initializeStore() {
    try {
      var existing = window.localStorage.getItem(storageKey);
      if (existing !== null) {
        var parsed = JSON.parse(existing);
        if (!parsed || !Array.isArray(parsed.accounts)) throw new Error("Struktur penyimpanan akun tidak sesuai.");
        var changed = false;
        demoAccounts.forEach(function (demoAccount) {
          var existingAccount = parsed.accounts.find(function (account) {
            return account.id === demoAccount.id || account.email.toLocaleLowerCase("id-ID") === demoAccount.email;
          });
          if (!existingAccount) {
            parsed.accounts.push(demoAccount);
            changed = true;
          } else if (existingAccount.demo && existingAccount.role === "verifikator") {
            if (!existingAccount.legacyVerifierId) {
              existingAccount.legacyVerifierId = demoAccount.legacyVerifierId || existingAccount.verifierId;
              changed = true;
            }
            if (existingAccount.verifierId !== existingAccount.id) {
              existingAccount.verifierId = existingAccount.id;
              changed = true;
            }
            if (!existingAccount.demoLabel && demoAccount.demoLabel) {
              existingAccount.demoLabel = demoAccount.demoLabel;
              changed = true;
            }
          }
        });
        if (!parsed.session) parsed.session = null;
        if (!Object.prototype.hasOwnProperty.call(parsed, "pendingSignature")) parsed.pendingSignature = null;
        memoryStore = parsed;
        if (changed && !writeStore(parsed)) throw new Error("Akun demo tidak dapat diselaraskan ke localStorage.");
        return;
      }
      writeStore(createInitialStore());
    } catch (error) {
      storageAvailable = false;
      storageError = true;
      console.warn("SEE'DUL: penyimpanan akun tidak dapat diinisialisasi.", error);
    }
  }

  function isRole(role) {
    return allowedRoles.indexOf(role) !== -1;
  }

  function toHex(bytes) {
    return Array.prototype.map.call(new Uint8Array(bytes), function (byte) {
      return byte.toString(16).padStart(2, "0");
    }).join("");
  }

  function fromHex(value) {
    var bytes = new Uint8Array(value.length / 2);
    for (var index = 0; index < bytes.length; index += 1) {
      bytes[index] = parseInt(value.substr(index * 2, 2), 16);
    }
    return bytes;
  }

  function createSalt() {
    var salt = new Uint8Array(16);
    window.crypto.getRandomValues(salt);
    return toHex(salt);
  }

  function hashSecret(secret, saltHex) {
    if (!window.crypto || !window.crypto.subtle || !window.TextEncoder) {
      return Promise.reject(new Error("Browser ini belum mendukung penyimpanan kredensial yang diperlukan."));
    }
    return window.crypto.subtle.importKey("raw", new TextEncoder().encode(secret), "PBKDF2", false, ["deriveBits"])
      .then(function (key) {
        return window.crypto.subtle.deriveBits({
          name: "PBKDF2",
          salt: fromHex(saltHex),
          iterations: 120000,
          hash: "SHA-256"
        }, key, 256);
      }).then(toHex);
  }

  function matchesHash(candidate, expected) {
    if (candidate.length !== expected.length) return false;
    var difference = 0;
    for (var index = 0; index < candidate.length; index += 1) {
      difference |= candidate.charCodeAt(index) ^ expected.charCodeAt(index);
    }
    return difference === 0;
  }

  function findAccountByEmail(email, accounts) {
    var normalizedEmail = email.trim().toLocaleLowerCase("id-ID");
    return accounts.find(function (account) {
      return account.email.toLocaleLowerCase("id-ID") === normalizedEmail;
    });
  }

  function register(details) {
    if (!isRole(details.role)) return Promise.reject(new Error("Peran akun tidak valid."));
    if (storageError) return Promise.reject(new Error("Penyimpanan akun bermasalah. Data lama tidak diubah; periksa localStorage browser."));
    var store = readStore();
    if (findAccountByEmail(details.email, store.accounts)) {
      return Promise.reject(new Error("Email ini sudah terdaftar. Gunakan email lain atau masuk ke akun yang ada."));
    }

    var passwordSalt = createSalt();
    var pinSalt = createSalt();
    return Promise.all([
      hashSecret(details.password, passwordSalt),
      hashSecret(details.pin, pinSalt)
    ]).then(function (hashes) {
      var accountId = "akun-" + Date.now() + "-" + passwordSalt;
      var account = {
        id: accountId,
        email: details.email.trim().toLocaleLowerCase("id-ID"),
        role: details.role,
        status: "complete",
        registeredAt: new Date().toISOString(),
        termsAcceptedAt: new Date().toISOString(),
        profile: {
          fullName: details.fullName.trim(),
          phone: details.phone.trim(),
          nik: details.nik.trim()
        },
        job: {
          department: details.department.trim(),
          position: details.position.trim(),
          branch: details.branch.trim(),
          referralCode: details.role === "admin" ? details.referralCode.trim() : "",
          documents: details.documents
        },
        passwordSalt: passwordSalt,
        passwordHash: hashes[0],
        pinSalt: pinSalt,
        pinHash: hashes[1],
        signatureDataUrl: details.signatureDataUrl
      };

      if (details.role === "verifikator") account.verifierId = accountId;
      store.accounts.push(account);
      store.session = null;
      store.pendingSignature = null;
      if (!writeStore(store)) throw new Error("Akun tidak dapat disimpan. Pastikan ruang localStorage tersedia.");

      if (details.role === "verifikator" && window.SeedulApp) {
        var demoData = window.SeedulApp.read();
        if (Array.isArray(demoData.verifiers) && !demoData.verifiers.some(function (verifier) {
          return verifier.accountId === accountId || verifier.id === accountId;
        })) {
          window.SeedulApp.add(demoData, "verifiers", {
            id: accountId,
            accountId: accountId,
            name: account.profile.fullName,
            organization: account.job.department,
            region: account.job.branch,
            active: true
          });
          if (!window.SeedulApp.save(demoData)) {
            store.accounts.pop();
            writeStore(store);
            throw new Error("Akun belum selesai disimpan karena data verifikator gagal diperbarui.");
          }
        }
      }
      return account;
    });
  }

  function login(email, password, role) {
    if (storageError) return Promise.reject(new Error("Penyimpanan browser tidak dapat dibaca; login simulasi tidak tersedia."));
    if (!isRole(role)) return Promise.reject(new Error("Pilih peran Admin atau Mitra Verifikator terlebih dahulu."));
    var store = readStore();
    var account = findAccountByEmail(email, store.accounts);
    if (!account || account.role !== role || account.status !== "complete") {
      return Promise.reject(new Error("Email atau password tidak sesuai dengan peran yang dipilih."));
    }
    return hashSecret(password, account.passwordSalt).then(function (candidate) {
      if (!matchesHash(candidate, account.passwordHash)) {
        throw new Error("Email atau password tidak sesuai dengan peran yang dipilih.");
      }
      store.session = {
        accountId: account.id,
        role: account.role,
        signedInAt: new Date().toISOString()
      };
      if (!writeStore(store)) throw new Error("Sesi tidak dapat disimpan di browser ini.");
      return account;
    });
  }

  function currentAccount() {
    var store = readStore();
    if (!store.session) return null;
    var account = store.accounts.find(function (item) { return item.id === store.session.accountId; });
    if (!account || account.status !== "complete" || account.role !== store.session.role) return null;
    return account;
  }

  function requireRole(role) {
    var account = currentAccount();
    if (account && account.role === role) return true;
    if (account && account.role !== role) {
      window.location.replace("login.html?role=" + encodeURIComponent(role) + "&switch=1");
    } else {
      window.location.replace("login.html?role=" + encodeURIComponent(role));
    }
    return false;
  }

  function logout() {
    if (storageError) {
      var status = document.querySelector("[data-storage-status]");
      if (status) status.textContent = "Keluar gagal: penyimpanan sesi browser tidak dapat diperbarui.";
      console.warn("SEE'DUL: logout tidak dapat menyimpan perubahan sesi.");
      return;
    }
    var store = readStore();
    store.session = null;
    if (!writeStore(store)) {
      var status = document.querySelector("[data-storage-status]");
      if (status) status.textContent = "Keluar gagal: penyimpanan sesi browser tidak dapat diperbarui.";
      return;
    }
    window.location.replace("index.html");
  }

  function saveSignatureDraft(role, signatureDataUrl) {
    if (storageError) return false;
    var store = readStore();
    store.pendingSignature = { role: role, signatureDataUrl: signatureDataUrl, savedAt: new Date().toISOString() };
    return writeStore(store);
  }

  function getSignatureDraft(role) {
    var store = readStore();
    return store.pendingSignature && store.pendingSignature.role === role ? store.pendingSignature.signatureDataUrl : "";
  }

  function clearSignatureDraft() {
    if (storageError) return false;
    var store = readStore();
    store.pendingSignature = null;
    return writeStore(store);
  }

  function showDashboardIdentity() {
    var account = currentAccount();
    if (!account) return;
    var name = document.querySelector("[data-auth-name]");
    if (name) name.textContent = account.profile.fullName;
    var verifierName = document.querySelector("[data-verifier-name]");
    if (verifierName) verifierName.textContent = account.profile.fullName;
  }

  function setMessage(element, text, isError) {
    if (!element) return;
    element.textContent = text;
    element.hidden = !text;
    element.classList.toggle("is-error", Boolean(isError));
    element.classList.toggle("is-success", Boolean(text) && !isError);
  }

  function initLanding() {
    var buttons = document.querySelectorAll("[data-role-select]");
    var choices = document.querySelector("[data-access-options]");
    var cards = document.querySelector("[data-role-options]");
    var back = document.querySelector("[data-role-back]");
    var roleLabel = document.querySelector("[data-selected-role-label]");
    var loginLink = document.querySelector('[data-access-link="login"]');
    var registerLink = document.querySelector('[data-access-link="register"]');
    if (!buttons.length || !choices || !cards) return;

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        var role = button.getAttribute("data-role-select");
        if (!isRole(role)) return;
        var label = role === "admin" ? "ADMIN" : "MITRA VERIFIKATOR";
        roleLabel.textContent = label;
        loginLink.href = "login.html?role=" + encodeURIComponent(role);
        registerLink.href = "register.html?role=" + encodeURIComponent(role);
        cards.hidden = true;
        choices.hidden = false;
        choices.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    });
    back.addEventListener("click", function () {
      choices.hidden = true;
      cards.hidden = false;
      buttons[0].focus();
    });
  }

  function initLogin() {
    var form = document.querySelector("[data-login-form]");
    if (!form) return;
    var role = new URLSearchParams(window.location.search).get("role");
    var message = document.querySelector("[data-login-message]");
    if (!isRole(role)) {
      window.location.replace("index.html");
      return;
    }

    var roleLabel = role === "admin" ? "ADMIN" : "MITRA VERIFIKATOR";
    document.querySelectorAll("[data-auth-role-label]").forEach(function (element) {
      element.textContent = roleLabel;
    });
    var registerLink = document.querySelector("[data-register-link]");
    registerLink.href = "register.html?role=" + encodeURIComponent(role);

    var demoEmail = document.querySelector("[data-demo-email]");
    var demoPassword = document.querySelector("[data-demo-password]");
    if (role === "admin") {
      demoEmail.textContent = "Email: admin.demo@seedul.id";
      demoPassword.textContent = "Password: SeedulAdmin!2026";
    } else {
      demoEmail.textContent = "Demo A: mitra.demo@seedul.id · Demo B: mitra.b.demo@seedul.id";
      demoPassword.textContent = "A: SeedulMitra!2026 · B: SeedulMitraB!2026";
    }

    var params = new URLSearchParams(window.location.search);
    if (params.get("registered") === "1") {
      setMessage(message, "Pendaftaran berhasil. Silakan login dengan akun baru Anda.", false);
    } else if (params.get("switch") === "1") {
      setMessage(message, "Akun aktif memiliki peran berbeda. Masuk dengan akun untuk peran yang dipilih.", true);
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;
      var submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      setMessage(message, "Memeriksa akun...", false);
      Promise.resolve().then(function () {
        return window.SeedulAuth.login(form.elements.email.value, form.elements.password.value, role);
      }).then(function () {
        window.location.replace(role === "admin" ? "admin.html" : "verifikator.html");
      }).catch(function (error) {
        setMessage(message, error.message || "Login tidak berhasil. Periksa kembali data Anda.", true);
        submit.disabled = false;
      });
    });

    var googleButton = document.querySelector("[data-google-sign-in]");
    var googleNotice = document.querySelector("[data-google-notice]");
    googleButton.addEventListener("click", function () {
      setMessage(googleNotice, "Google Sign In belum terhubung. Gunakan email dan password akun SEE'DUL untuk simulasi ini.", false);
    });
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  }

  function initRegistration() {
    var form = document.querySelector("[data-register-form]");
    if (!form) return;
    var role = new URLSearchParams(window.location.search).get("role");
    if (!isRole(role)) {
      window.location.replace("index.html");
      return;
    }

    var isAdmin = role === "admin";
    var message = document.querySelector("[data-register-message]");
    var stepMessage = document.querySelector("[data-signature-message]");
    var panels = Array.prototype.slice.call(document.querySelectorAll("[data-registration-step]"));
    var currentStep = 1;
    var signatureCanvas = document.querySelector("[data-signature-canvas]");
    var signatureContext = signatureCanvas.getContext("2d");
    var hasDrawing = false;
    var savedSignature = "";
    var redoSignature = "";
    var pointerIsDown = false;
    var submitButton = document.querySelector("[data-registration-submit]");
    var nextButton = document.querySelector("[data-step-next]");
    var backButton = document.querySelector("[data-step-back]");
    var savedPanel = document.querySelector("[data-saved-signature]");
    var signaturePreview = document.querySelector("[data-signature-preview]");

    document.querySelectorAll("[data-auth-role-label]").forEach(function (element) {
      element.textContent = isAdmin ? "ADMIN" : "MITRA VERIFIKATOR";
    });
    document.querySelector("[data-login-link]").href = "login.html?role=" + encodeURIComponent(role);
    document.querySelector("[data-position-label]").textContent = isAdmin ? "Jabatan Admin" : "Jabatan / posisi";
    document.querySelector("[data-referral-field]").hidden = !isAdmin;
    form.elements.referralCode.required = isAdmin;
    form.elements.position.placeholder = isAdmin ? "Contoh: Admin Operasional" : "Contoh: Mitra Verifikator";

    function showStep(step) {
      currentStep = step;
      panels.forEach(function (panel) {
        panel.hidden = Number(panel.getAttribute("data-registration-step")) !== currentStep;
      });
      document.querySelectorAll("[data-step-indicator]").forEach(function (indicator) {
        var number = Number(indicator.getAttribute("data-step-indicator"));
        indicator.classList.toggle("is-current", number === currentStep);
        indicator.classList.toggle("is-complete", number < currentStep);
      });
      backButton.hidden = currentStep === 1;
      nextButton.hidden = currentStep === 4;
      submitButton.hidden = currentStep !== 4;
      setMessage(message, "", false);
      if (currentStep === 3) renderVerificationSummary();
      if (currentStep === 4) signatureCanvas.focus();
    }

    function renderVerificationSummary() {
      var summary = document.querySelector("[data-verification-summary]");
      var fields = [
        ["Nama", form.elements.fullName.value],
        ["Email", form.elements.email.value],
        ["Nomor HP", form.elements.phone.value],
        ["NIK", form.elements.nik.value],
        ["Divisi / departemen", form.elements.department.value],
        [isAdmin ? "Jabatan Admin" : "Jabatan / posisi", form.elements.position.value],
        ["Kantor cabang", form.elements.branch.value],
        ["Kartu identitas", form.elements.employeeCard.files[0] ? form.elements.employeeCard.files[0].name : "Belum dipilih"],
        ["Surat tugas", form.elements.assignmentLetter.files[0] ? form.elements.assignmentLetter.files[0].name : "Belum dipilih"]
      ];
      if (isAdmin) fields.splice(7, 0, ["Kode Referral Admin", form.elements.referralCode.value]);
      summary.innerHTML = fields.map(function (item) {
        return "<div><dt>" + escapeHtml(item[0]) + "</dt><dd>" + escapeHtml(item[1]) + "</dd></div>";
      }).join("");
    }

    function validateFields(container) {
      var fields = container.querySelectorAll("input, select, textarea");
      for (var index = 0; index < fields.length; index += 1) {
        var field = fields[index];
        if (field.name === "phone") {
          var phoneDigits = field.value.replace(/\D/g, "");
          field.setCustomValidity(phoneDigits.length >= 9 && phoneDigits.length <= 15 ? "" : "Masukkan nomor HP dengan 9 sampai 15 angka.");
        }
        if (field.name === "passwordConfirm") {
          field.setCustomValidity(field.value === form.elements.password.value ? "" : "Konfirmasi password harus sama.");
        }
        if (!field.checkValidity()) {
          field.reportValidity();
          field.focus();
          return false;
        }
      }
      return true;
    }

    function validateWorkFiles() {
      var fileFields = [form.elements.employeeCard, form.elements.assignmentLetter];
      for (var index = 0; index < fileFields.length; index += 1) {
        var file = fileFields[index].files[0];
        if (!file) return false;
        var extensionIsAllowed = /\.(pdf|png|jpe?g)$/i.test(file.name);
        var typeIsAllowed = ["application/pdf", "image/png", "image/jpeg"].indexOf(file.type) !== -1;
        if (!extensionIsAllowed || (file.type && !typeIsAllowed)) {
          setMessage(message, "Dokumen harus berformat PDF, PNG, atau JPG.", true);
          fileFields[index].focus();
          return false;
        }
        if (file.size > 5 * 1024 * 1024) {
          setMessage(message, "Ukuran setiap dokumen maksimal 5 MB.", true);
          fileFields[index].focus();
          return false;
        }
      }
      return true;
    }

    function validateStep(step) {
      var panel = document.querySelector('[data-registration-step="' + step + '"]');
      if (!validateFields(panel)) return false;
      if (step === 1) {
        var password = form.elements.password.value;
        if (password !== form.elements.passwordConfirm.value) {
          form.elements.passwordConfirm.setCustomValidity("Konfirmasi password harus sama.");
          form.elements.passwordConfirm.reportValidity();
          return false;
        }
        form.elements.passwordConfirm.setCustomValidity("");
      }
      if (step === 2 && !validateWorkFiles()) return false;
      if (step === 4 && !savedSignature) {
        setMessage(stepMessage, "Gambar dan simpan tanda tangan sebelum menyelesaikan pendaftaran.", true);
        return false;
      }
      return true;
    }

    function updateSavedSignaturePreview(dataUrl) {
      signaturePreview.src = dataUrl;
      savedPanel.hidden = false;
      savedSignature = dataUrl;
    }

    function paintSignature(dataUrl, alreadySaved) {
      var image = new Image();
      image.onload = function () {
        signatureContext.clearRect(0, 0, signatureCanvas.width, signatureCanvas.height);
        signatureContext.drawImage(image, 0, 0, signatureCanvas.width, signatureCanvas.height);
        hasDrawing = true;
        if (alreadySaved) {
          updateSavedSignaturePreview(dataUrl);
        } else {
          savedSignature = "";
          savedPanel.hidden = true;
        }
      };
      image.src = dataUrl;
    }

    nextButton.addEventListener("click", function () {
      if (!validateStep(currentStep)) return;
      showStep(currentStep + 1);
    });
    backButton.addEventListener("click", function () {
      if (currentStep > 1) showStep(currentStep - 1);
    });

    form.elements.passwordConfirm.addEventListener("input", function () {
      form.elements.passwordConfirm.setCustomValidity(
        form.elements.passwordConfirm.value === form.elements.password.value ? "" : "Konfirmasi password harus sama."
      );
    });
    form.elements.password.addEventListener("input", function () {
      form.elements.passwordConfirm.setCustomValidity(
        !form.elements.passwordConfirm.value || form.elements.passwordConfirm.value === form.elements.password.value
          ? "" : "Konfirmasi password harus sama."
      );
    });

    form.elements.employeeCard.addEventListener("change", renderVerificationSummary);
    form.elements.assignmentLetter.addEventListener("change", renderVerificationSummary);
    form.querySelectorAll('[data-registration-step="1"] input, [data-registration-step="2"] input').forEach(function (input) {
      input.addEventListener("input", function () {
        if (currentStep === 3) renderVerificationSummary();
      });
    });

    signatureCanvas.addEventListener("pointerdown", function (event) {
      event.preventDefault();
      var bounds = signatureCanvas.getBoundingClientRect();
      var scaleX = signatureCanvas.width / bounds.width;
      var scaleY = signatureCanvas.height / bounds.height;
      signatureContext.beginPath();
      signatureContext.moveTo((event.clientX - bounds.left) * scaleX, (event.clientY - bounds.top) * scaleY);
      signatureContext.lineWidth = 4;
      signatureContext.lineCap = "round";
      signatureContext.lineJoin = "round";
      signatureContext.strokeStyle = "#174d38";
      signatureCanvas.setPointerCapture(event.pointerId);
      pointerIsDown = true;
      hasDrawing = true;
      savedSignature = "";
      redoSignature = "";
      savedPanel.hidden = true;
      setMessage(stepMessage, "", false);
      window.SeedulAuth.clearSignatureDraft();
    });
    signatureCanvas.addEventListener("pointermove", function (event) {
      if (!pointerIsDown) return;
      var bounds = signatureCanvas.getBoundingClientRect();
      signatureContext.lineTo(
        (event.clientX - bounds.left) * signatureCanvas.width / bounds.width,
        (event.clientY - bounds.top) * signatureCanvas.height / bounds.height
      );
      signatureContext.stroke();
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (eventName) {
      signatureCanvas.addEventListener(eventName, function () {
        pointerIsDown = false;
      });
    });

    document.querySelector("[data-clear-signature]").addEventListener("click", function () {
      if (hasDrawing) redoSignature = signatureCanvas.toDataURL("image/png");
      signatureContext.clearRect(0, 0, signatureCanvas.width, signatureCanvas.height);
      hasDrawing = false;
      savedSignature = "";
      savedPanel.hidden = true;
      window.SeedulAuth.clearSignatureDraft();
      setMessage(stepMessage, "Tanda tangan dihapus. Pilih Ulangi untuk memulihkan gambar terakhir.", false);
    });
    document.querySelector("[data-repeat-signature]").addEventListener("click", function () {
      var signatureToRepeat = redoSignature || savedSignature;
      if (!signatureToRepeat) {
        setMessage(stepMessage, "Belum ada tanda tangan tersimpan untuk diulangi.", true);
        return;
      }
      paintSignature(signatureToRepeat, false);
      redoSignature = "";
      setMessage(stepMessage, "Tanda tangan terakhir dipulihkan. Simpan kembali jika Anda mengubahnya.", false);
    });
    document.querySelector("[data-save-signature]").addEventListener("click", function () {
      if (!hasDrawing) {
        setMessage(stepMessage, "Gambar tanda tangan terlebih dahulu.", true);
        return;
      }
      try {
        var signatureDataUrl = signatureCanvas.toDataURL("image/png");
        if (!window.SeedulAuth.saveSignatureDraft(role, signatureDataUrl)) {
          setMessage(stepMessage, "Tanda tangan tidak tersimpan. Periksa ruang penyimpanan browser.", true);
          return;
        }
        updateSavedSignaturePreview(signatureDataUrl);
        setMessage(stepMessage, "Tanda tangan tersimpan di browser. Anda dapat melihat pratinjaunya di atas.", false);
      } catch (error) {
        console.warn("SEE'DUL: tanda tangan tidak dapat disimpan.", error);
        setMessage(stepMessage, "Tanda tangan tidak dapat disimpan oleh browser ini.", true);
      }
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      for (var step = 1; step <= 4; step += 1) {
        showStep(step);
        if (!validateStep(step)) return;
      }
      var terms = form.elements.terms;
      if (!terms.checked) {
        showStep(3);
        terms.focus();
        return;
      }
      var documents = [form.elements.employeeCard.files[0], form.elements.assignmentLetter.files[0]].map(function (file) {
        return { name: file.name, type: file.type || "unknown", size: file.size, lastModified: file.lastModified };
      });
      var details = {
        role: role,
        fullName: form.elements.fullName.value,
        email: form.elements.email.value,
        phone: form.elements.phone.value,
        nik: form.elements.nik.value,
        password: form.elements.password.value,
        pin: form.elements.pin.value,
        department: form.elements.department.value,
        position: form.elements.position.value,
        branch: form.elements.branch.value,
        referralCode: form.elements.referralCode.value,
        documents: documents,
        signatureDataUrl: savedSignature
      };

      submitButton.disabled = true;
      setMessage(message, "Menyimpan akun dan tanda tangan...", false);
      Promise.resolve().then(function () {
        return window.SeedulAuth.register(details);
      }).then(function () {
        window.location.replace("login.html?role=" + encodeURIComponent(role) + "&registered=1");
      }).catch(function (error) {
        setMessage(message, error.message || "Pendaftaran belum berhasil. Periksa kembali persyaratan.", true);
        submitButton.disabled = false;
      });
    });

    var signatureDraft = window.SeedulAuth.getSignatureDraft(role);
    if (signatureDraft) paintSignature(signatureDraft, true);
    showStep(1);
  }

  function initSharedControls() {
    document.querySelectorAll("[data-toggle-password]").forEach(function (button) {
      button.addEventListener("click", function () {
        var input = document.getElementById(button.getAttribute("aria-controls"));
        if (!input) return;
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        button.textContent = show ? "Sembunyikan" : "Tampilkan";
        button.setAttribute("aria-pressed", String(show));
      });
    });
    document.querySelectorAll("[data-sign-out]").forEach(function (button) {
      button.addEventListener("click", function (event) {
        event.preventDefault();
        logout();
      });
    });

    var profileButton = document.querySelector("[data-account-profile-open]");
    var profileDialog = document.querySelector("[data-account-profile]");
    if (profileButton && profileDialog) {
      profileButton.addEventListener("click", function () {
        var account = currentAccount();
        if (!account) return;
        var values = {
          name: account.profile.fullName,
          email: account.email,
          role: account.role === "admin" ? "Admin" : "Mitra Verifikator",
          phone: account.profile.phone,
          nik: account.profile.nik,
          department: account.job.department,
          position: account.job.position,
          branch: account.job.branch,
          status: account.status === "complete" ? "Lengkap" : "Belum lengkap"
        };
        Object.keys(values).forEach(function (key) {
          var element = profileDialog.querySelector('[data-profile="' + key + '"]');
          if (element) element.textContent = values[key] || "—";
        });
        var signature = profileDialog.querySelector("[data-profile-signature]");
        if (signature && account.signatureDataUrl) {
          signature.src = account.signatureDataUrl;
          signature.hidden = false;
        } else if (signature) {
          signature.removeAttribute("src");
          signature.hidden = true;
        }
        var documents = profileDialog.querySelector("[data-profile-documents]");
        if (documents) {
          documents.innerHTML = (account.job.documents || []).map(function (document) {
            return "<li>" + escapeHtml(document.name) + "</li>";
          }).join("");
        }
        profileDialog.showModal();
      });
      profileDialog.addEventListener("click", function (event) {
        if (event.target === profileDialog) profileDialog.close();
      });
    }
  }

  initializeStore();
  window.SeedulAuth = {
    storageKey: storageKey,
    readStore: readStore,
    register: register,
    login: login,
    currentAccount: currentAccount,
    requireRole: requireRole,
    logout: logout,
    saveSignatureDraft: saveSignatureDraft,
    getSignatureDraft: getSignatureDraft,
    clearSignatureDraft: clearSignatureDraft,
    isRole: isRole,
    isStorageAvailable: function () { return storageAvailable; },
    showDashboardIdentity: showDashboardIdentity,
    initSharedControls: initSharedControls
  };

  document.addEventListener("DOMContentLoaded", function () {
    initSharedControls();
    initLanding();
    initLogin();
    initRegistration();
    showDashboardIdentity();
  });
}());
