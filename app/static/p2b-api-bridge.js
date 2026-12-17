/**
 * P2B SuperApp Unified API Bridge
 * Menghubungkan modul Catering Control & Ticketing Control langsung ke backend
 * FastAPI + SQLite/PostgreSQL terpadu dengan sesi JWT yang sama (1 Login).
 */
(function () {
  "use strict";

  const PEMESAN_UNITS = ["Rektorat", "Fakultas", "Pascasarjana", "Unit", "Umum"];

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  function injectBridgeStyles() {
    if (document.getElementById("p2b-api-bridge-styles")) return;
    const style = document.createElement("style");
    style.id = "p2b-api-bridge-styles";
    style.textContent = `
      .p2b-auth-backdrop {
        position: fixed; inset: 0; z-index: 9999;
        background: rgba(15, 23, 42, 0.72);
        backdrop-filter: blur(6px);
        display: flex; align-items: center; justify-content: center;
        padding: 20px;
      }
      .p2b-auth-card {
        width: 100%; max-width: 440px;
        background: #ffffff; color: #0f172a;
        border-radius: 18px; padding: 28px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      }
      .p2b-auth-card h2 { margin: 4px 0 6px; font-size: 21px; }
      .p2b-auth-card .sub { margin: 0 0 18px; font-size: 13px; color: #64748b; line-height: 1.5; }
      .p2b-tabs {
        display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
        background: #f1f5f9; padding: 4px; border-radius: 10px; margin-bottom: 18px;
      }
      .p2b-tab {
        border: 0; background: transparent; padding: 8px 12px; border-radius: 8px;
        font-weight: 600; font-size: 13px; color: #475569; cursor: pointer;
      }
      .p2b-tab.active { background: #ffffff; color: #005935; box-shadow: 0 2px 6px rgba(0,0,0,0.08); }
      .p2b-field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 12px; }
      .p2b-field label { font-size: 12px; font-weight: 600; color: #334155; }
      .p2b-field input, .p2b-field select {
        width: 100%; padding: 10px 12px; border-radius: 9px;
        border: 1px solid #cbd5e1; font-size: 14px; outline: none;
      }
      .p2b-field input:focus, .p2b-field select:focus {
        border-color: #00AA98; box-shadow: 0 0 0 3px rgba(0, 170, 152, 0.16);
      }
      .p2b-btn {
        width: 100%; padding: 11px 16px; border: 0; border-radius: 10px;
        background: #005935; color: #fff; font-weight: 700; font-size: 14px;
        cursor: pointer; margin-top: 6px;
      }
      .p2b-btn:hover { background: #00472a; }
      .p2b-btn:disabled { opacity: 0.6; cursor: not-allowed; }
      .p2b-err {
        background: #fff1f2; color: #be123c; border: 1px solid #fecdd3;
        border-radius: 9px; padding: 9px 12px; font-size: 12.5px; margin-bottom: 12px;
        display: none;
      }
      .p2b-hint {
        margin-top: 14px; padding: 10px 12px; border-radius: 10px;
        background: #f0fdfa; border: 1px solid #ccfbf1;
        font-size: 12px; color: #115e59; line-height: 1.5;
      }
      .p2b-bar {
        display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap;
        font-size: 12px;
      }
      .p2b-pill {
        display: inline-flex; align-items: center; gap: 6px;
        background: #f0fdfa; border: 1px solid #ccfbf1; color: #115e59;
        padding: 5px 10px; border-radius: 999px; font-weight: 600;
      }
      .p2b-dot {
        width: 8px; height: 8px; border-radius: 50%; background: #10b981;
        display: inline-block;
      }
      .p2b-dot.syncing { background: #f59e0b; }
      .p2b-dot.error { background: #e11d48; }
      .p2b-chip-btn {
        border: 1px solid #cbd5e1; background: #fff; color: #0f172a;
        padding: 5px 10px; border-radius: 8px; font-size: 12px; font-weight: 600;
        cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;
      }
      .p2b-chip-btn:hover { background: #f1f5f9; }
      .p2b-chip-btn.primary { background: #0f766e; color: #fff; border-color: #0f766e; }
      .p2b-chip-btn.primary:hover { background: #115e59; }
      .p2b-chip-btn.danger { color: #be123c; border-color: #fecdd3; }
      .sidebar-foot .demo-chip { display: none; }
      .role-box { display: none !important; }
      body.p2b-embedded .sidebar-foot p { font-size: 11px; }
    `;
    document.head.appendChild(style);
  }

  window.initP2BUnified = function initP2BUnified(opts) {
    const {
      moduleName,
      defaultShareRate,
      seedFn,
      getDb,
      setDb,
      setRoleAndIdentity,
      renderFn,
      toastFn,
    } = opts;

    injectBridgeStyles();

    const params = new URLSearchParams(window.location.search);
    const isEmbedded = params.get("embedded") === "1" || window.self !== window.top;
    const fromIntegrated = params.get("from") === "integrated";
    if (isEmbedded) document.body.classList.add("p2b-embedded");
    if (fromIntegrated) document.body.classList.add("p2b-integrated-child");

    let token = sessionStorage.getItem("p2b_token") || localStorage.getItem("p2b_token") || "";
    let currentUser = null;
    let currentRole = "";
    let currentIdentity = "";
    let syncInProgress = false;
    let pollTimer = null;

    // Update sidebar footer note to reflect unified server storage
    const sideFoot = document.querySelector(".sidebar-foot p");
    if (sideFoot) {
      sideFoot.textContent =
        "Sistem Informasi Terpadu Pusat Pengembangan Bisnis UIN Maulana Malik Ibrahim Malang.";
    }

    function setSyncDot(state, label) {
      const dot = document.getElementById("p2bSyncDot");
      const txt = document.getElementById("p2bSyncText");
      if (dot) dot.className = "p2b-dot" + (state ? " " + state : "");
      if (txt && label) txt.textContent = label;
    }

    async function apiFetch(path, method = "GET", body) {
      const res = await fetch(path, {
        method,
        headers: {
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          typeof data.detail === "string"
            ? data.detail
            : `Permintaan gagal (${res.status})`;
        const err = new Error(msg);
        err.status = res.status;
        throw err;
      }
      return data;
    }

    function updateSeedButtonVisibility() {
      const btn = document.getElementById("p2bSeedBtn");
      if (!btn) return;
      const isAdmin = ["Kepala P2B", "Admin P2B"].includes(currentRole);
      const cur = getDb();
      const isEmpty =
        (cur.partners?.length || 0) === 0 && (cur.orders?.length || 0) === 0;
      btn.style.display = isAdmin && isEmpty ? "inline-flex" : "none";
    }

    function mountTopbarAccount() {
      document
        .querySelectorAll(".sync-badge, #identityWrap, .role-badge, .role-box")
        .forEach((el) => {
          el.style.display = "none";
        });

      const topRight = document.querySelector(".top-right");
      const bellBtn =
        topRight?.querySelector(".bell-btn") ||
        topRight?.querySelector('[data-page="notifications"]');
      let container = document.getElementById("p2bAccountBar");
      if (!container) {
        container = document.createElement("div");
        container.id = "p2bAccountBar";
        container.className = "p2b-bar";
        if (topRight && bellBtn) {
          topRight.insertBefore(container, bellBtn);
        } else if (topRight) {
          topRight.appendChild(container);
        }
      }

      if (fromIntegrated || isEmbedded) {
        container.innerHTML = `
          <span class="p2b-pill" title="Tersambung ke database terpusat P2B">
            <span id="p2bSyncDot" class="p2b-dot"></span>
            <span id="p2bSyncText">Server P2B Aktif</span>
          </span>
          <button type="button" id="p2bSeedBtn" class="p2b-chip-btn primary" style="display:none">Muat Data Awal</button>
        `;
      } else {
        container.innerHTML = `
          <span class="p2b-pill" title="Tersambung ke database terpusat P2B">
            <span id="p2bSyncDot" class="p2b-dot"></span>
            <span id="p2bSyncText">Server P2B Aktif</span>
          </span>
          <span class="p2b-pill">
            ${esc(currentUser?.name || currentUser?.username || "Pengguna")} • ${esc(currentRole)}${currentIdentity ? " (" + esc(currentIdentity) + ")" : ""}
          </span>
          <button type="button" id="p2bSeedBtn" class="p2b-chip-btn primary" style="display:none">Muat Data Awal</button>
          <button type="button" id="p2bReloadBtn" class="p2b-chip-btn" title="Muat ulang data dari server">↻ Segarkan</button>
          <a href="/" class="p2b-chip-btn">← Beranda P2B</a>
          <button type="button" id="p2bLogoutBtn" class="p2b-chip-btn danger">Keluar</button>
        `;
      }

      document
        .getElementById("p2bSeedBtn")
        ?.addEventListener("click", seedDemoToServer);
      document
        .getElementById("p2bReloadBtn")
        ?.addEventListener("click", () => loadState(false));
      document.getElementById("p2bLogoutBtn")?.addEventListener("click", () => {
        token = "";
        sessionStorage.removeItem("p2b_token");
        localStorage.removeItem("p2b_token");
        if (pollTimer) clearInterval(pollTimer);
        showAuthOverlay();
      });
      updateSeedButtonVisibility();
    }

    function hideAuthOverlay() {
      document.getElementById("p2bAuthOverlay")?.remove();
    }

    function showAuthOverlay(initialError = "") {
      if (isEmbedded) {
        // Notify parent Control Center to prompt login
        window.parent.postMessage({ type: "p2b-require-auth" }, "*");
      }
      let overlay = document.getElementById("p2bAuthOverlay");
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "p2bAuthOverlay";
        overlay.className = "p2b-auth-backdrop";
        document.body.appendChild(overlay);
      }

      let mode = "login";
      const appTitle =
        moduleName === "catering"
          ? "SiCanTik • Catering P2B"
          : "SiCanTik • Ticketing & Travel P2B";

      function draw() {
        overlay.innerHTML = `
          <div class="p2b-auth-card">
            <div style="font-size:12px;font-weight:700;color:#0f766e;text-transform:uppercase;letter-spacing:.6px">P2B • UIN Maulana Malik Ibrahim Malang</div>
            <h2>${appTitle}</h2>
            <p class="sub">${
              mode === "login"
                ? "Masuk menggunakan akun Portal P2B Anda untuk mengakses layanan ini."
                : "Daftar akun Pemesan (Fakultas / Unit / Rektorat / Umum) untuk mengajukan pesanan."
            }</p>
            <div class="p2b-tabs">
              <button type="button" class="p2b-tab ${mode === "login" ? "active" : ""}" data-tab="login">Masuk</button>
              <button type="button" class="p2b-tab ${mode === "register" ? "active" : ""}" data-tab="register">Daftar Pemesan</button>
            </div>
            <div id="p2bAuthErr" class="p2b-err" style="${initialError ? "display:block" : ""}">${esc(initialError)}</div>
            <form id="p2bAuthForm">
              ${
                mode === "login"
                  ? `
                <div class="p2b-field">
                  <label>Pilih Bagian / Peran</label>
                  <select name="bagian" id="p2bBagianSelect">
                    <option value="">Otomatis sesuai akun</option>
                  </select>
                </div>`
                  : `
                <div class="p2b-field">
                  <label>Nama Lengkap / PIC</label>
                  <input name="name" required maxlength="120" placeholder="Contoh: Ahmad Fauzi">
                </div>
                <div class="p2b-field">
                  <label>Asal Unit Pemesan</label>
                  <select name="unit" required>
                    ${PEMESAN_UNITS.map((u) => `<option value="${u}">${u}</option>`).join("")}
                  </select>
                </div>
                <div class="p2b-field">
                  <label>Email (Opsional)</label>
                  <input name="email" type="email" placeholder="nama@uin-malang.ac.id">
                </div>`
              }
              <div class="p2b-field">
                <label>${mode === "login" ? "Username atau Email" : "Username"}</label>
                <input name="username" id="p2bAuthUser" required autocomplete="username" placeholder="${mode === "login" ? "contoh: kepala.p2b" : "contoh: fst.uin"}">
              </div>
              <div class="p2b-field">
                <label>Password</label>
                <input name="password" type="password" required minlength="${mode === "register" ? 8 : 4}" autocomplete="${mode === "login" ? "current-password" : "new-password"}" placeholder="${mode === "register" ? "Minimal 8 karakter" : "••••••••••••"}">
              </div>
              <button type="submit" class="p2b-btn" id="p2bAuthSubmit">${mode === "login" ? "Masuk ke Layanan" : "Daftar & Masuk"}</button>
            </form>
            <div class="p2b-hint">
              <strong>Portal Terpadu P2B:</strong> Gunakan akun yang sama untuk mengakses layanan portal, katering, dan perjalanan dinas.
              ${!isEmbedded ? '<br><a href="/" style="font-weight:700;text-decoration:underline;color:#0f766e">← Kembali ke Beranda P2B</a>' : ""}
            </div>
          </div>`;

        overlay.querySelectorAll(".p2b-tab").forEach((b) => {
          b.addEventListener("click", () => {
            mode = b.dataset.tab;
            initialError = "";
            draw();
          });
        });

        if (mode === "login") {
          apiFetch("/api/auth/bagian", "GET").then((data) => {
            const sel = overlay.querySelector("#p2bBagianSelect");
            const uIn = overlay.querySelector("#p2bAuthUser");
            if (!sel || !Array.isArray(data.items)) return;
            const otherMitra = moduleName === "catering" ? "mitra_travel" : "mitra_catering";
            const items = data.items.filter((b) => b.role !== otherMitra);
            const groups = (data.groups || []).filter((g) => items.some((b) => b.group === g.id));
            sel.innerHTML = `<option value="">Otomatis sesuai akun</option>` + groups.map((g) => {
              const opts = items.filter((b) => b.group === g.id);
              return `<optgroup label="${esc(g.label)}">${opts.map((b) => `<option value="${esc(b.key)}">${esc(b.label)} — @${esc(b.username)}</option>`).join("")}</optgroup>`;
            }).join("");
            sel.addEventListener("change", () => {
              const item = items.find((b) => b.key === sel.value);
              if (item && uIn) uIn.value = item.username;
            });
          }).catch(() => {});
        }

        overlay.querySelector("#p2bAuthForm").addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const errBox = overlay.querySelector("#p2bAuthErr");
          const btn = overlay.querySelector("#p2bAuthSubmit");
          errBox.style.display = "none";
          btn.disabled = true;
          btn.textContent = "Memproses...";
          try {
            let res;
            if (mode === "login") {
              res = await apiFetch("/api/login", "POST", {
                username: String(fd.get("username") || "").trim(),
                password: String(fd.get("password") || ""),
                bagian: String(fd.get("bagian") || "").trim(),
              });
            } else {
              res = await apiFetch("/api/register", "POST", {
                username: String(fd.get("username") || "").trim(),
                email: String(fd.get("email") || "").trim(),
                name: String(fd.get("name") || "").trim(),
                unit: String(fd.get("unit") || "Fakultas"),
                password: String(fd.get("password") || ""),
              });
            }
            token = res.access_token;
            sessionStorage.setItem("p2b_token", token);
            localStorage.setItem("p2b_token", token);
            hideAuthOverlay();
            await loadState(false);
          } catch (err) {
            errBox.textContent = err.message || "Gagal autentikasi";
            errBox.style.display = "block";
            btn.disabled = false;
            btn.textContent =
              mode === "login" ? "Masuk ke Layanan" : "Daftar & Masuk";
          }
        });
      }

      draw();
    }

    async function loadState(quiet = false) {
      if (!token) {
        showAuthOverlay();
        return;
      }
      if (!quiet) setSyncDot("syncing", "Memuat...");
      try {
        const res = await apiFetch(`/api/service/${moduleName}/state`, "GET");
        currentUser = res.user;
        currentRole = res.role;
        currentIdentity = res.identity || "";
        setRoleAndIdentity(currentRole, currentIdentity);
        if (res.db && !Array.isArray(res.db.corrections)) res.db.corrections = [];
        setDb(res.db);
        hideAuthOverlay();
        mountTopbarAccount();
        setSyncDot("", "Server P2B Aktif");
        renderFn();
        updateSeedButtonVisibility();

        if (isEmbedded) {
          window.parent.postMessage(
            {
              type: "p2b-service-ready",
              module: moduleName,
              user: currentUser,
              role: currentRole,
              identity: currentIdentity,
            },
            "*"
          );
        }

        if (!pollTimer) {
          pollTimer = setInterval(() => {
            if (!syncInProgress && !document.getElementById("modalBack") && token) {
              loadState(true);
            }
          }, 12000);
        }

        // Open new order form directly if requested via query param ?action=newOrder
        if (params.get("action") === "newOrder" && !window.__p2bAutoActionDone) {
          window.__p2bAutoActionDone = true;
          setTimeout(() => {
            document.querySelector('[data-action="newOrder"]')?.click();
          }, 120);
        }
      } catch (err) {
        if (err.status === 401) {
          token = "";
          sessionStorage.removeItem("p2b_token");
          localStorage.removeItem("p2b_token");
          showAuthOverlay("Sesi berakhir, silakan masuk kembali.");
        } else if (err.status === 403) {
          showAuthOverlay(err.message || "Akun Anda tidak memiliki akses ke modul ini.");
        } else if (!quiet) {
          setSyncDot("error", "Gagal Sinkron");
          toastFn("Gagal memuat data dari server: " + err.message, true);
        }
      }
    }

    async function syncSave() {
      if (!token) return false;
      syncInProgress = true;
      setSyncDot("syncing", "Menyimpan...");
      try {
        const cur = getDb();
        await apiFetch(`/api/service/${moduleName}/state`, "PUT", {
          settings: cur.settings,
          partners: cur.partners,
          orders: cur.orders,
          corrections: cur.corrections || [],
          audit: cur.audit,
        });
        setSyncDot("", "Tersimpan di Server");
        updateSeedButtonVisibility();
        if (isEmbedded) {
          window.parent.postMessage(
            { type: "p2b-service-updated", module: moduleName },
            "*"
          );
        }
        return true;
      } catch (err) {
        setSyncDot("error", "Gagal Simpan");
        toastFn("Server menolak penyimpanan: " + err.message, true);
        return false;
      } finally {
        syncInProgress = false;
      }
    }

    async function seedDemoToServer() {
      if (!["Kepala P2B", "Admin P2B"].includes(currentRole)) {
        toastFn("Hanya Kepala P2B atau Admin P2B yang dapat memuat data awal.", true);
        return;
      }
      if (!confirm("Muat data awal daftar mitra dan transaksi referensi ke basis data P2B?")) {
        return;
      }
      setSyncDot("syncing", "Memuat data awal...");
      try {
        const seeded = seedFn();
        await apiFetch(`/api/service/${moduleName}/seed`, "POST", {
          settings: {
            version: 2,
            shareRate: defaultShareRate,
            paymentGrace: Number(seeded.settings?.paymentGrace || 7),
            shareGrace: Number(seeded.settings?.shareGrace || 7),
          },
          partners: seeded.partners || [],
          orders: seeded.orders || [],
          corrections: seeded.corrections || [],
          audit: seeded.audit || [],
        });
        await loadState(false);
        toastFn("Data awal berhasil dimuat ke server P2B.");
        if (isEmbedded) {
          window.parent.postMessage(
            { type: "p2b-service-updated", module: moduleName },
            "*"
          );
        }
      } catch (err) {
        setSyncDot("error", "Gagal Muat Data");
        toastFn("Gagal memuat data contoh: " + err.message, true);
      }
    }

    window.addEventListener("message", (ev) => {
      if (!ev.data || typeof ev.data !== "object") return;
      if (ev.data.type === "p2b-token-sync" && ev.data.token) {
        token = ev.data.token;
        sessionStorage.setItem("p2b_token", token);
        loadState(false);
      } else if (ev.data.type === "p2b-refresh") {
        loadState(false);
      } else if (ev.data.type === "p2b-open-new-order") {
        document.querySelector('[data-action="newOrder"]')?.click();
      }
    });

    loadState(false);

    return {
      syncSave,
      seedDemoToFirestore: seedDemoToServer,
      reload: () => loadState(false),
      isAuthenticated: () => Boolean(token && currentUser),
    };
  };
})();
