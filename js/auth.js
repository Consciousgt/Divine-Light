/**
 * JAC MARY Group of School - Authentication & Security Handler
 * Powered by BursarIQ
 */

const AUTH_KEY = "richvine_admin_session";

const DEFAULT_ADMIN_CREDS = [
  { username: "admin", password: "password123", role: "Super Administrator", name: "Principal Administrator" },
  { username: "bursar", password: "bursar123", role: "Chief Bursary Officer", name: "Mrs. A. Adeleke (Chief Bursar)" },
  { username: "records", password: "record123", role: "Records Officer", name: "Mr. D. Okon (Academic Secretary)" }
];

function getActiveAdminCredentials() {
  let list = null;
  // 1. Highest priority: explicit admin credentials stored in localStorage
  try {
    const custom = localStorage.getItem("BURSARIQ_ADMIN_CREDS");
    if (custom) {
      const parsed = JSON.parse(custom);
      if (Array.isArray(parsed) && parsed.length > 0) list = parsed;
    }
  } catch (_) {}

  // 2. Check main database config
  if (!list) {
    try {
      const dbRaw = localStorage.getItem("richvine_bursar_db_v6");
      if (dbRaw) {
        const db = JSON.parse(dbRaw);
        if (db && db.config && Array.isArray(db.config.adminCredentials) && db.config.adminCredentials.length > 0) {
          list = db.config.adminCredentials;
        }
      }
    } catch (_) {}
  }

  // 3. Check school config cache
  if (!list) {
    try {
      const cfgRaw = localStorage.getItem("DLS_SCHOOL_CONFIG");
      if (cfgRaw) {
        const cfg = JSON.parse(cfgRaw);
        if (Array.isArray(cfg.adminCredentials) && cfg.adminCredentials.length > 0) {
          list = cfg.adminCredentials;
        }
      }
    } catch (_) {}
  }

  // 4. Check window.BURSARIQ_CONFIG
  if (!list && typeof window !== "undefined" && window.BURSARIQ_CONFIG && Array.isArray(window.BURSARIQ_CONFIG.adminCredentials)) {
    list = window.BURSARIQ_CONFIG.adminCredentials;
  }

  // 5. Default credentials
  if (!list || !Array.isArray(list) || list.length === 0) {
    list = DEFAULT_ADMIN_CREDS;
  }

  // Ensure every account has appropriate role and name metadata
  return list.map(item => {
    const def = DEFAULT_ADMIN_CREDS.find(d => d.username.toLowerCase() === String(item.username || '').toLowerCase());
    return {
      username: String(item.username || '').trim(),
      password: String(item.password || '').trim(),
      role: item.role || (def ? def.role : "Administrator"),
      name: item.name || (def ? def.name : item.username)
    };
  });
}

class RichVineAuth {
  static checkAuth() {
    const session = sessionStorage.getItem(AUTH_KEY);
    if (!session) {
      const path = window.location.pathname;
      // If we are already on an admin login route, do not loop
      if (path.includes("admin") || path.endsWith("login.html") || path.endsWith("index.html") || path.endsWith("/") || path.endsWith("RichVine/")) {
        // do not bounce if on public or login
        if (path.endsWith("dashboard.html")) {
          window.location.href = "admin/index.html";
        }
      }
      return null;
    }
    try {
      return JSON.parse(session);
    } catch (e) {
      this.logout();
      return null;
    }
  }

  static login(username, password) {
    const uClean = String(username || '').trim().toLowerCase();
    const pClean = String(password || '').trim();
    if (!uClean || !pClean) {
      return { success: false, message: "Please enter both username and password." };
    }
    const activeCreds = getActiveAdminCredentials();
    const user = activeCreds.find(u => {
      const matchU = u.username.toLowerCase() === uClean;
      // Strictly match the configured password ONLY — no hardcoded fallback bypasses!
      const matchP = u.password === pClean;
      return matchU && matchP;
    });
    if (user) {
      const sessionData = {
        username: user.username,
        role: user.role,
        name: user.name,
        loginTime: new Date().toISOString()
      };
      sessionStorage.setItem(AUTH_KEY, JSON.stringify(sessionData));
      sessionStorage.setItem("richvine_admin_username", user.name);
      if (window.location.protocol === "file:") {
        try { localStorage.setItem("richvine_admin_session_file", JSON.stringify(sessionData)); } catch (_) {}
      }
      return { success: true, user: sessionData };
    }
    return { success: false, message: "Invalid administrator credentials. Please check your username and passcode." };
  }

  static logout() {
    sessionStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem("richvine_admin_username");
    try { localStorage.removeItem("richvine_admin_session_file"); } catch (_) {}
    window.location.href = "admin/index.html";
  }

  static getCurrentUser() {
    let session = sessionStorage.getItem(AUTH_KEY);
    if (!session && window.location.protocol === "file:") {
      try { session = localStorage.getItem("richvine_admin_session_file"); } catch (_) {}
    }
    if (session) {
      try {
        return JSON.parse(session);
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  static isSuperAdmin() {
    return this.getRoleKey() === "admin";
  }

  static isBursar() {
    return this.getRoleKey() === "bursar";
  }

  static isRecords() {
    return this.getRoleKey() === "records";
  }

  static getRoleKey(user = null) {
    const u = user || this.getCurrentUser();
    if (!u) return "admin";
    const uname = String(u.username || "").trim().toLowerCase();
    const role = String(u.role || "").trim().toLowerCase();
    if (uname === "admin" || role.includes("super admin")) return "admin";
    if (uname === "bursar" || role.includes("bursar")) return "bursar";
    if (uname === "records" || role.includes("record")) return "records";
    return "bursar";
  }

  static getPermissions(user = null) {
    const key = this.getRoleKey(user);
    if (key === "admin") {
      return {
        roleKey: "admin",
        roleLabel: "Super Administrator",
        viewOverview: true,
        viewExpenses: true,
        viewSalary: true,
        viewStocks: true,
        viewReports: true,
        viewSettings: true,
        viewClearance: true,
        enrollStudents: true,
        changeStudentStatus: true,
        deleteStudents: true,
        recordPayments: true,
        editPayments: true,
        deletePayments: true,
        editFeeSheet: true,
        runRollover: true
      };
    }
    if (key === "bursar") {
      return {
        roleKey: "bursar",
        roleLabel: "Chief Bursary Officer",
        viewOverview: true,
        viewExpenses: true,
        viewSalary: true,
        viewStocks: true,
        viewReports: true,
        viewSettings: false,
        viewClearance: true,
        enrollStudents: true,
        changeStudentStatus: true,
        deleteStudents: false,
        recordPayments: true,
        editPayments: true,
        deletePayments: false,
        editFeeSheet: true,
        runRollover: false
      };
    }
    return {
      roleKey: "records",
      roleLabel: "Records & Billing Clerk",
      viewOverview: false,
      viewExpenses: false,
      viewSalary: false,
      viewStocks: true,
      viewReports: false,
      viewSettings: false,
      viewClearance: true,
      enrollStudents: true,
      changeStudentStatus: true,
      deleteStudents: false,
      recordPayments: true,
      editPayments: false,
      deletePayments: false,
      editFeeSheet: false,
      runRollover: false
    };
  }

  static can(perm, user = null) {
    const perms = this.getPermissions(user);
    return Boolean(perms && perms[perm]);
  }

  static resetSuperAdminPassword(recoveryKey, newPassword) {
    if (typeof window !== "undefined" && window.RichVineDB && window.RichVineDB.resetSuperAdminPassword) {
      return window.RichVineDB.resetSuperAdminPassword(recoveryKey, newPassword);
    }
    const expectedKey = (typeof window !== "undefined" && window.BURSARIQ_CONFIG && window.BURSARIQ_CONFIG.recoveryKey)
      ? String(window.BURSARIQ_CONFIG.recoveryKey).trim()
      : "DLS-ADMIN-RESET-2026";
    if (!recoveryKey || String(recoveryKey).trim().toUpperCase() !== expectedKey.toUpperCase()) {
      return { success: false, message: "Invalid Recovery Master Key." };
    }
    if (!newPassword || String(newPassword).trim().length < 6) {
      return { success: false, message: "New password must be at least 6 characters." };
    }
    const creds = getActiveAdminCredentials();
    const adminAcc = creds.find(c => c.username.toLowerCase() === "admin");
    if (adminAcc) adminAcc.password = String(newPassword).trim();
    localStorage.setItem("BURSARIQ_ADMIN_CREDS", JSON.stringify(creds));
    return { success: true, message: "Super Admin password reset successfully." };
  }
}

// Global exposure for JAC MARY Group of School Authentication
if (typeof window !== "undefined") {
  window.getActiveAdminCredentials = getActiveAdminCredentials;
  window.DPSAuth = RichVineAuth;
  window.DePortalSchoolsAuth = RichVineAuth;
  window.RichVineAuth = RichVineAuth;
}
