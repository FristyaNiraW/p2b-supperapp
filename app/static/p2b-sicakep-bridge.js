/**
 * SiCAKeP v1.5 Unified API Bridge
 * Menghubungkan aplikasi SiCAKeP ke backend FastAPI + SQLite/PostgreSQL terpadu
 * dengan sesi JWT yang sama (1 Login).
 */
(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);
  const isEmbedded = params.get("embedded") === "1" || window.self !== window.top;
  const initialPage = params.get("page") || "";

  let token = sessionStorage.getItem("p2b_token") || localStorage.getItem("p2b_token") || "";
  let currentUser = null;
  let currentRole = "";
  let canSwitchRole = false;
  let readOnly = false;
  let syncInProgress = false;
  let pollTimer = null;
  let initialPageApplied = false;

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
    if (document.getElementById("p2b-sicakep-bridge-styles")) return;
    const style = document.createElement("style");
    style.id = "p2b-sicakep-bridge-styles";
    style.textContent = `
      .sc-bar { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .sc-pill {
        display: inline-flex; align-items: center; gap: 6px;
        background: #ecf9f6; border: 1px solid #cce7df; color: #005935;
        padding: 5px 10px; border-radius: 999px; font-size: 12px; font-weight: 700;
      }
      .sc-dot { width: 8px; height: 8px; border-radius: 50%; background: #00AA98; display: inline-block; }
      .sc-dot.syncing { background: #CF9937; }
      .sc-dot.error { background: #b53b44; }
      .sc-chip-btn {
        border: 1px solid #cde0d8; background: #fff; color: #005935;
        padding: 6px 11px; border-radius: 8px; font-size: 12px; font-weight: 700;
        cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 5px;
      }
      .sc-chip-btn:hover { background: #f2f8f5; }
      .sc-chip-btn.primary { background: #005935; color: #fff; border-color: #005935; }
      .sc-chip-btn.primary:hover { background: #00472a; }
      .sc-chip-btn.danger { color: #b53b44; border-color: #f0cfd2; }
      .sc-auth-backdrop {
        position: fixed; inset: 0; z-index: 9999;
        background: rgba(0, 89, 53, 0.72); backdrop-filter: blur(6px);
        display: flex; align-items: center; justify-content: center; padding: 20px;
      }
      .sc-auth-card {
        width: 100%; max-width: 420px; background: #fff; color: #17352e;
        border-radius: 16px; padding: 26px; box-shadow: 0 24px 64px rgba(0,0,0,0.28);
      }
      .sc-auth-card h2 { margin: 6px 0 6px; font-size: 20px; color: #005935; }
      .sc-auth-err {
        display: none; background: #fff1f2; color: #b53b44; border: 1px solid #fecdd3;
        border-radius: 9px; padding: 9px 12px; font-size: 12px; margin-bottom: 12px;
      }
      .sc-seed-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        flex-wrap: wrap; background: #fff8e8; border: 1px solid #ead7a5;
        color: #73571e; border-radius: 10px; padding: 11px 14px; margin-bottom: 12px; font-size: 13px;
      }
    `;
    document.head.appendChild(style);
  }

  function setSyncDot(cls, label) {
    const dot = document.getElementById("scSyncDot");
    const txt = document.getElementById("scSyncText");
    if (dot) dot.className = "sc-dot" + (cls ? " " + cls : "");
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
      const msg = typeof data.detail === "string" ? data.detail : `Permintaan gagal (${res.status})`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function mountTopbar() {
    const roleBox = document.querySelector(".rolebox");
    if (!roleBox) return;

    const oldChip = roleBox.querySelector(".chip");
    const roleSelect = document.getElementById("role");
    const roleLabel = roleBox.querySelector(".role-label");
    if (roleSelect) {
      roleSelect.disabled = !canSwitchRole;
      roleSelect.title = canSwitchRole
        ? "Kepala P2B dapat menyimulasikan alur peran SiCAKeP"
        : "Peran mengikuti bagian akun Anda";
    }
    if (roleLabel && currentUser) {
      roleLabel.innerHTML = `${esc(currentUser.name || currentUser.username)} <small>${canSwitchRole ? "Simulasi peran aktif" : esc(currentUser.sicakep_role || "Akun aktif")}</small>`;
    }

    if (isEmbedded) {
      document.getElementById("scBridgeBar")?.remove();
      if (oldChip) {
        oldChip.style.display = "inline-flex";
        oldChip.innerHTML = `<span id="scSyncDot" class="sc-dot"></span><span id="scSyncText">Server P2B</span>`;
      }
      return;
    }

    if (oldChip) oldChip.style.display = "none";
    let bar = document.getElementById("scBridgeBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "scBridgeBar";
      bar.className = "sc-bar";
      roleBox.appendChild(bar);
    }

    bar.innerHTML = `
      <span class="sc-pill" title="Tersambung ke basis data terpusat P2B">
        <span id="scSyncDot" class="sc-dot"></span>
        <span id="scSyncText">Server P2B Aktif</span>
      </span>
      <button type="button" id="scReloadBtn" class="sc-chip-btn" title="Muat ulang dari server">↻ Segarkan</button>
      <a href="/" class="sc-chip-btn">← Beranda P2B</a>
      <button type="button" id="scLogoutBtn" class="sc-chip-btn danger">Keluar</button>
    `;

    document.getElementById("scReloadBtn")?.addEventListener("click", () => loadState(false));
    document.getElementById("scLogoutBtn")?.addEventListener("click", () => {
      token = "";
      sessionStorage.removeItem("p2b_token");
      localStorage.removeItem("p2b_token");
      if (pollTimer) clearInterval(pollTimer);
      showAuthOverlay();
    });
  }

  function injectSeedBannerIfNeeded(hasData) {
    const content = document.getElementById("content");
    if (!content) return;
    const existing = document.getElementById("scSeedBanner");
    if (existing) existing.remove();
    if (hasData) return;

    const canSeed = ["Kepala P2B", "Perencana / Staf PPK"].includes(currentRole);
    const div = document.createElement("div");
    div.id = "scSeedBanner";
    div.className = "sc-seed-bar";
    div.innerHTML = `
      <div>
        <strong>Basis data SiCAKeP masih kosong di server.</strong>
        ${canSeed ? " Anda dapat memuat data contoh awal atau mulai mengisi target &amp; pagu anggaran baru." : " Hubungi Kepala P2B atau Perencana untuk mengisi target/pagu awal."}
      </div>
      ${canSeed ? `<button type="button" id="scSeedServerBtn" class="sc-chip-btn primary">Muat Data Contoh SiCAKeP</button>` : ""}
    `;
    content.prepend(div);
    document.getElementById("scSeedServerBtn")?.addEventListener("click", seedToServer);
  }

  function hideAuthOverlay() {
    document.getElementById("scAuthOverlay")?.remove();
  }

  function showAuthOverlay(initialError = "") {
    if (isEmbedded) {
      window.parent.postMessage({ type: "p2b-require-auth" }, "*");
    }
    let ov = document.getElementById("scAuthOverlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "scAuthOverlay";
      ov.className = "sc-auth-backdrop";
      document.body.appendChild(ov);
    }
    ov.innerHTML = `
      <div class="sc-auth-card">
        <div style="font-size:11px;font-weight:800;color:#005935;text-transform:uppercase;letter-spacing:.7px">P2B • Maliki Islamic University</div>
        <h2>SiCAKeP — Masuk per Bagian</h2>
        <p style="margin:0 0 16px;font-size:13px;color:#5f746f;line-height:1.5">Pilih bagian dan masuk menggunakan akun staf / pimpinan / anggaran P2B.</p>
        <div id="scAuthErr" class="sc-auth-err" style="${initialError ? "display:block" : ""}">${esc(initialError)}</div>
        <form id="scAuthForm" style="display:grid;gap:11px">
          <label class="field">Bagian / Peran
            <select name="bagian" id="scBagianSelect">
              <option value="">Otomatis sesuai akun</option>
            </select>
          </label>
          <label class="field">Username atau Email<input name="username" id="scAuthUser" required autocomplete="username" placeholder="contoh: kepala.p2b"></label>
          <label class="field">Password<input name="password" type="password" required autocomplete="current-password" placeholder="••••••••••••"></label>
          <button type="submit" class="btn primary" id="scAuthSubmit" style="width:100%">Masuk Sesuai Bagian</button>
        </form>
        ${!isEmbedded ? `<div style="margin-top:14px;text-align:center;font-size:12px"><a href="/" style="color:#005935;font-weight:700">← Kembali ke Beranda P2B</a></div>` : ""}
      </div>
    `;

    apiFetch("/api/auth/bagian", "GET").then((data) => {
      const sel = ov.querySelector("#scBagianSelect");
      const uIn = ov.querySelector("#scAuthUser");
      if (!sel || !Array.isArray(data.items)) return;
      const staffItems = data.items.filter((b) => !["pemesan", "mitra_catering", "mitra_travel"].includes(b.role));
      const groups = (data.groups || []).filter((g) => staffItems.some((b) => b.group === g.id));
      sel.innerHTML = `<option value="">Otomatis sesuai akun</option>` + groups.map((g) => {
        const opts = staffItems.filter((b) => b.group === g.id);
        return `<optgroup label="${esc(g.label)}">${opts.map((b) => `<option value="${esc(b.key)}">${esc(b.label)} — @${esc(b.username)}</option>`).join("")}</optgroup>`;
      }).join("");
      sel.addEventListener("change", () => {
        const item = staffItems.find((b) => b.key === sel.value);
        if (item && uIn) uIn.value = item.username;
      });
    }).catch(() => {});

    ov.querySelector("#scAuthForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const err = ov.querySelector("#scAuthErr");
      const btn = ov.querySelector("#scAuthSubmit");
      err.style.display = "none";
      btn.disabled = true;
      btn.textContent = "Memproses...";
      try {
        const res = await apiFetch("/api/login", "POST", {
          username: String(fd.get("username") || "").trim(),
          password: String(fd.get("password") || ""),
          bagian: String(fd.get("bagian") || "").trim(),
        });
        token = res.access_token;
        sessionStorage.setItem("p2b_token", token);
        localStorage.setItem("p2b_token", token);
        hideAuthOverlay();
        await loadState(false);
      } catch (ex) {
        err.textContent = ex.message || "Gagal login";
        err.style.display = "block";
        btn.disabled = false;
        btn.textContent = "Masuk ke SiCAKeP";
      }
    });
  }

  async function loadState(quiet = false) {
    const app = window.__p2bSicakepApp;
    if (!app) return;
    if (!token) {
      showAuthOverlay();
      return;
    }
    if (!quiet) setSyncDot("syncing", "Memuat...");
    try {
      const res = await apiFetch("/api/sicakep/state", "GET");
      currentUser = res.user;
      currentRole = res.role;
      canSwitchRole = Boolean(res.can_switch_role);
      readOnly = Boolean(res.read_only);
      app.setState(res.state);
      if (!quiet || !canSwitchRole) {
        app.setRole(currentRole);
      }
      hideAuthOverlay();
      mountTopbar();
      setSyncDot("", readOnly ? "Mode Baca (Server)" : "Server P2B Aktif");
      if (!initialPageApplied && initialPage) {
        initialPageApplied = true;
        app.choosePage(initialPage);
      } else {
        app.render();
      }
      injectSeedBannerIfNeeded(Boolean(res.has_data));

      if (isEmbedded) {
        window.parent.postMessage(
          { type: "p2b-service-ready", module: "sicakep", user: currentUser, role: currentRole },
          "*"
        );
      }

      if (!pollTimer) {
        pollTimer = setInterval(() => {
          if (!syncInProgress && !document.querySelector("#modal .modal") && token) {
            loadState(true);
          }
        }, 15000);
      }
    } catch (err) {
      if (err.status === 401) {
        token = "";
        sessionStorage.removeItem("p2b_token");
        localStorage.removeItem("p2b_token");
        showAuthOverlay("Sesi berakhir, silakan masuk kembali.");
      } else if (err.status === 403) {
        showAuthOverlay(err.message || "Akun Anda tidak memiliki akses ke SiCAKeP.");
      } else if (!quiet) {
        setSyncDot("error", "Gagal Sinkron");
        app.toast("Gagal memuat data SiCAKeP: " + err.message);
      }
    }
  }

  async function syncSave() {
    const app = window.__p2bSicakepApp;
    if (!app || !token) return false;
    if (readOnly) {
      app.toast("Peran Pembaca / Auditor tidak dapat menyimpan perubahan ke server.");
      return false;
    }
    syncInProgress = true;
    setSyncDot("syncing", "Menyimpan...");
    try {
      await apiFetch("/api/sicakep/state", "PUT", { state: app.getState() });
      setSyncDot("", "Tersimpan di Server");
      document.getElementById("scSeedBanner")?.remove();
      if (isEmbedded) {
        window.parent.postMessage({ type: "p2b-service-updated", module: "sicakep" }, "*");
      }
      return true;
    } catch (err) {
      setSyncDot("error", "Gagal Simpan");
      app.toast("Server menolak penyimpanan: " + err.message);
      return false;
    } finally {
      syncInProgress = false;
    }
  }

  async function seedToServer() {
    const app = window.__p2bSicakepApp;
    if (!app || !token) return;
    setSyncDot("syncing", "Memuat contoh...");
    try {
      const res = await apiFetch("/api/sicakep/seed", "POST", {});
      app.setState(res.state);
      app.render();
      setSyncDot("", "Tersimpan di Server");
      app.toast("Data contoh SiCAKeP berhasil dimuat ke server.");
      if (isEmbedded) {
        window.parent.postMessage({ type: "p2b-service-updated", module: "sicakep" }, "*");
      }
    } catch (err) {
      setSyncDot("error", "Gagal Muat");
      app.toast("Gagal memuat data contoh: " + err.message);
    }
  }

  injectBridgeStyles();

  window.addEventListener("message", (ev) => {
    if (!ev.data || typeof ev.data !== "object") return;
    if (ev.data.type === "p2b-token-sync" && ev.data.token) {
      token = ev.data.token;
      sessionStorage.setItem("p2b_token", token);
      loadState(false);
    } else if (ev.data.type === "p2b-refresh") {
      loadState(false);
    } else if (ev.data.type === "p2b-sicakep-nav" && ev.data.page) {
      window.__p2bSicakepApp?.choosePage(ev.data.page);
    }
  });

  window.__p2bSicakep = {
    syncSave,
    reload: () => loadState(false),
    isAuthenticated: () => Boolean(token && currentUser),
  };

  loadState(false);
})();
