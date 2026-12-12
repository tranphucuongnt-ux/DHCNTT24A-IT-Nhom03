window.db = {
  books: [],
  reservations: [],
  readers: [],
  loans: [],
  returns: [],
  accounts: [],
  statistics: null
};

const API_BASE = "/api";

async function apiRequest(endpoint, options = {}) {
  let session = null;
  try { session = JSON.parse(sessionStorage.getItem("libhub_session_v1") || "null"); } catch {}
  const authHeaders = session ? {
    "X-User-Role": session.role || "",
    "X-User-Name": session.username || ""
  } : {};

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...authHeaders, ...(options.headers || {}) }
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }
  if (!res.ok) {
    throw new Error(data?.message || data?.title || `Lỗi hệ thống (${res.status})`);
  }
  return data;
}

async function syncDatabaseFromApi() {
  const [books, readers, loans, returns, accounts, reservations, statistics] = await Promise.all([
    apiRequest("/Books").catch(() => []),
    apiRequest("/Readers").catch(() => []),
    apiRequest("/Loans").catch(() => []),
    apiRequest("/Loans/returns").catch(() => []),
    apiRequest("/Auth/accounts").catch(() => []),
    apiRequest("/Books/reservations").catch(() => []),
    apiRequest("/Statistics").catch(() => null)
  ]);

  window.db = { books, readers, loans, returns, accounts, reservations, statistics };

  if (typeof renderBooks === "function") renderBooks();
  if (typeof renderReservations === "function") renderReservations();
  if (typeof renderReaders === "function") renderReaders();
  if (typeof renderLoans === "function") renderLoans();
  if (typeof renderReturns === "function") renderReturns();
  if (typeof renderAccounts === "function") renderAccounts();
  if (typeof renderAdminStats === "function") renderAdminStats();
  if (typeof renderReaderHome === "function") renderReaderHome();
}

function saveDatabase() {}

function escapeHTML(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(dateStr) {
  if (!dateStr) return "-";
  const parts = String(dateStr).slice(0, 10).split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
}

function formatCurrency(amount) {
  return Number(amount || 0).toLocaleString("vi-VN") + " đ";
}

function emptyRow(colspan, message = "Chưa có dữ liệu") {
  return `<tr><td colspan="${colspan}" style="text-align:center;color:#64748b;">${escapeHTML(message)}</td></tr>`;
}

function getLocalTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isValidISODate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || "").trim())) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function addDaysISO(dateStr, days) {
  const base = isValidISODate(dateStr) ? dateStr : getLocalTodayISO();
  const [y, m, d] = base.split("-").map(Number);
  const dt = new Date(y, m - 1, d + Number(days || 0));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function validateDobValue(dobStr) {
  const v = String(dobStr || "").trim();
  if (!v) return "";
  if (!isValidISODate(v)) {
    return "Ngày sinh không hợp lệ (năm sinh phải từ 1900 trở đi và không được vượt quá ngày hiện tại).";
  }
  const year = Number(v.slice(0, 4));
  const today = getLocalTodayISO();
  if (year < 1900 || v > today) {
    return "Ngày sinh không hợp lệ (năm sinh phải từ 1900 trở đi và không được vượt quá ngày hiện tại).";
  }
  return "";
}

function validateBorrowReturnDates(borrowDate, dueDate) {
  const b = String(borrowDate || "").trim();
  const d = String(dueDate || "").trim();
  const today = getLocalTodayISO();

  if (!b || !isValidISODate(b)) {
    return { valid: false, field: "borrow", message: "Vui lòng chọn ngày mượn hợp lệ." };
  }
  if (b < today) {
    return { valid: false, field: "borrow", message: "Ngày mượn không được chọn ngày trong quá khứ." };
  }
  if (!d || !isValidISODate(d)) {
    return { valid: false, field: "due", message: "Vui lòng chọn ngày hẹn trả hợp lệ." };
  }
  if (d <= b) {
    return { valid: false, field: "due", message: "Ngày hẹn trả bắt buộc phải sau ngày mượn ít nhất 1 ngày." };
  }
  return { valid: true, field: null, message: "" };
}

function readCoverFileAsDataUrl(file, onSuccess, onError) {
  if (!file.type.startsWith("image/")) { onError?.("Vui lòng chọn tệp hình ảnh."); return; }
  const reader = new FileReader();
  reader.onload = () => onSuccess?.(reader.result);
  reader.onerror = () => onError?.("Không thể đọc tệp ảnh.");
  reader.readAsDataURL(file);
}

document.addEventListener("DOMContentLoaded", () => {
  syncDatabaseFromApi();
});