let revenueData = { totalRevenue: 0, totalCount: 0, transactions: [] };

function formatVnd(amount) {
  return Number(amount || 0).toLocaleString("vi-VN") + " VNĐ";
}

function formatDateTime(value) {
  if (!value) return "-";
  const str = String(value);
  const [datePart, timePart] = str.split(" ");
  const formattedDate = formatDate(datePart);
  return timePart ? `${formattedDate} ${timePart}` : formattedDate;
}

function getRevenueBadgeClass(type) {
  if (String(type).includes("đăng ký")) return "register";
  if (String(type).includes("phạt")) return "fine";
  if (String(type).includes("gia hạn")) return "renew";
  return "other";
}

async function loadRevenues() {
  try {
    const data = await apiRequest("/Revenues");
    revenueData = data || { totalRevenue: 0, totalCount: 0, transactions: [] };

    const typeSelect = document.getElementById("filterRevenueType");
    if (typeSelect) {
      const currentVal = typeSelect.value;
      const defaultTypes = ["Phí đăng ký tài khoản", "Phí phạt trả sách trễ hạn", "Phí gia hạn sách", "Phí gia hạn thẻ độc giả"];
      const types = [...new Set([...defaultTypes, ...(revenueData.transactions || []).map(t => t.type).filter(Boolean)])];
      typeSelect.innerHTML = '<option value="">-- Tất cả loại khoản thu --</option>' +
        types.map(t => `<option value="${escapeHTML(t)}">${escapeHTML(t)}</option>`).join("");
      if (currentVal && types.includes(currentVal)) typeSelect.value = currentVal;
    }

    renderRevenues();
  } catch (err) {
    const table = document.getElementById("revenueTable");
    if (table) table.innerHTML = emptyRow(6, err.message || "Không thể tải dữ liệu doanh thu");
  }
}

function renderRevenues() {
  const totalEl = document.getElementById("totalRevenueAmount");
  const countEl = document.getElementById("totalRevenueCount");
  if (totalEl) totalEl.textContent = formatVnd(revenueData.totalRevenue);
  if (countEl) countEl.textContent = revenueData.totalCount || 0;

  const table = document.getElementById("revenueTable");
  if (!table) return;

  const q = (document.getElementById("searchRevenue")?.value || "").trim().toLocaleLowerCase("vi");
  const selectedType = document.getElementById("filterRevenueType")?.value || "";

  const rows = (revenueData.transactions || []).filter(t => {
    const matchType = !selectedType || t.type === selectedType;
    const matchQuery = !q || [t.username, t.fullName, t.readerId, t.email, t.description]
      .some(v => String(v || "").toLocaleLowerCase("vi").includes(q));
    return matchType && matchQuery;
  });

  table.innerHTML = rows.length
    ? rows.map((t, index) => {
        const accountDisplay = t.username
          ? `<strong>${escapeHTML(t.username)}</strong>${t.fullName ? ` — ${escapeHTML(t.fullName)}` : ""}`
          : (t.fullName ? `<strong>${escapeHTML(t.fullName)}</strong>` : escapeHTML(t.readerId || "-"));
        const subInfo = [t.readerId, t.email].filter(Boolean).map(escapeHTML).join(" • ");
        const badgeClass = getRevenueBadgeClass(t.type);

        return `<tr>
          <td>${index + 1}</td>
          <td>
            <div>${accountDisplay}</div>
            ${subInfo ? `<small style="color:#64748b">${subInfo}</small>` : ""}
          </td>
          <td><span class="rev-badge ${badgeClass}">${escapeHTML(t.type)}</span></td>
          <td>${escapeHTML(t.description || "-")}</td>
          <td><strong>${formatVnd(t.amount)}</strong></td>
          <td>${formatDateTime(t.createdAt)}</td>
        </tr>`;
      }).join("")
    : emptyRow(6, "Chưa có giao dịch doanh thu phù hợp");
}

document.addEventListener("DOMContentLoaded", () => {
  loadRevenues();
});
