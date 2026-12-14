document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("loanForm");
  const loanDateEl = document.getElementById("loanDate");
  const dueDateEl = document.getElementById("dueDate");
  const loanDateErrEl = document.getElementById("loanDateError");
  const dueDateErrEl = document.getElementById("dueDateError");
  const formErrEl = document.getElementById("loanFormError");

  const clearDateErrors = () => {
    loanDateEl?.classList.remove("input-error");
    dueDateEl?.classList.remove("input-error");
    if (loanDateErrEl) loanDateErrEl.textContent = "";
    if (dueDateErrEl) dueDateErrEl.textContent = "";
    if (formErrEl) formErrEl.textContent = "";
  };

  const applyDateConstraints = () => {
    const today = getLocalTodayISO();
    if (loanDateEl) loanDateEl.min = today;
    const borrowVal = loanDateEl?.value || today;
    if (dueDateEl) dueDateEl.min = addDaysISO(borrowVal, 1);
  };

  const showDateValidationError = (result) => {
    clearDateErrors();
    if (result.field === "borrow" && loanDateEl) {
      loanDateEl.classList.add("input-error");
      if (loanDateErrEl) loanDateErrEl.textContent = result.message;
      loanDateEl.focus();
    } else if (result.field === "due" && dueDateEl) {
      dueDateEl.classList.add("input-error");
      if (dueDateErrEl) dueDateErrEl.textContent = result.message;
      dueDateEl.focus();
    }
    if (formErrEl) formErrEl.textContent = result.message;
  };

  applyDateConstraints();

  loanDateEl?.addEventListener("change", () => {
    clearDateErrors();
    applyDateConstraints();
    const borrowVal = loanDateEl.value;
    if (borrowVal && isValidISODate(borrowVal)) {
      if (borrowVal < getLocalTodayISO()) {
        showDateValidationError({ field: "borrow", message: "Ngày mượn không được chọn ngày trong quá khứ." });
        return;
      }
      if (dueDateEl && (!dueDateEl.value || dueDateEl.value <= borrowVal)) {
        const nextMinDue = addDaysISO(borrowVal, 1);
        dueDateEl.value = nextMinDue;
        if (dueDateErrEl) {
          dueDateErrEl.textContent = `Ngày hẹn trả đã tự động cập nhật thành ${formatDate(nextMinDue)} (sau ngày mượn ít nhất 1 ngày).`;
        }
      }
    }
  });

  dueDateEl?.addEventListener("change", () => {
    clearDateErrors();
    const result = validateBorrowReturnDates(loanDateEl?.value, dueDateEl.value);
    if (!result.valid) {
      showDateValidationError(result);
    }
  });

  if (form) {
    form.addEventListener("submit", async e => {
      e.preventDefault();
      clearDateErrors();
      const borrowDate = loanDateEl?.value || "";
      const dueDate = dueDateEl?.value || "";
      const result = validateBorrowReturnDates(borrowDate, dueDate);
      if (!result.valid) {
        showDateValidationError(result);
        return;
      }

      const payload = {
        readerId: document.getElementById("loanReader").value.trim(),
        bookId: document.getElementById("loanBook").value.trim(),
        borrowDate,
        dueDate
      };

      try {
        await apiRequest("/Loans", { method: "POST", body: JSON.stringify(payload) });
        await syncDatabaseFromApi();
        form.reset();
        renderLoans();
      } catch (err) {
        if (formErrEl) formErrEl.textContent = err.message;
        alert(err.message);
      }
    });
  }
  renderLoans();
});

function renderLoans() {
  const readerSelect = document.getElementById("loanReader");
  if (readerSelect) {
    const prevReader = readerSelect.value;
    readerSelect.innerHTML = '<option value="">-- Chọn độc giả --</option>' +
      (db.readers || []).map(r => `<option value="${escapeHTML(r.id)}">${escapeHTML(r.id)} - ${escapeHTML(r.name)}</option>`).join("");
    if (prevReader) readerSelect.value = prevReader;
  }

  const bookSelect = document.getElementById("loanBook");
  if (bookSelect) {
    const prevBook = bookSelect.value;
    bookSelect.innerHTML = '<option value="">-- Chọn sách --</option>' +
      (db.books || []).map(b => `<option value="${escapeHTML(b.id)}">${escapeHTML(b.id)} - ${escapeHTML(b.name)} (Còn ${b.quantity})</option>`).join("");
    if (prevBook) bookSelect.value = prevBook;
  }

  const loanDateEl = document.getElementById("loanDate");
  const dueDateEl = document.getElementById("dueDate");
  const today = getLocalTodayISO();
  if (loanDateEl) {
    loanDateEl.min = today;
    if (!loanDateEl.value) loanDateEl.value = today;
  }
  if (dueDateEl) {
    dueDateEl.min = addDaysISO(loanDateEl?.value || today, 1);
    if (!dueDateEl.value) {
      dueDateEl.value = addDaysISO(loanDateEl?.value || today, 14);
    }
  }

  const table = document.getElementById("loanTable");
  if (!table) return;
  const q = (document.getElementById("searchLoan")?.value || "").toLocaleLowerCase("vi");
  const activeLoans = (db.loans || []).filter(l => {
    if (l.returned) return false;
    return [`#${l.id}`, l.id, l.readerId, l.bookId].some(v =>
      String(v || "").toLocaleLowerCase("vi").includes(q)
    );
  });

  table.innerHTML = activeLoans.length
    ? activeLoans.map(l => {
        const overdue = l.dueDate && l.dueDate < today;
        const overdueDays = overdue ? Math.max(1, Math.ceil((new Date(today) - new Date(l.dueDate)) / 86400000)) : 0;
        const estimatedFine = overdueDays * 5000;
        return `<tr>
          <td>#${l.id}</td>
          <td><strong>${escapeHTML(l.readerId)}</strong></td>
          <td><strong>${escapeHTML(l.bookId)}</strong></td>
          <td>${formatDate(l.borrowDate)}</td>
          <td>${formatDate(l.dueDate)} ${overdue ? `<span style="color:#dc2626;font-weight:700;">(Quá hạn ${overdueDays} ngày — Phạt ${formatCurrency(estimatedFine)})</span>` : ""}</td>
          <td>
            ${l.renewalCount >= 1
              ? '<button disabled>Đã gia hạn</button>'
              : l.renewalRequested && !overdue
                ? `<button onclick="renewLoanItem(${l.id})" style="background:#f59e0b;color:#fff;font-weight:700;border:0;border-radius:6px;padding:6px 10px;cursor:pointer">Xác nhận yêu cầu gia hạn</button>`
                : `<button onclick="renewLoanItem(${l.id})" ${overdue ? "disabled" : ""}>Gia hạn (+7 ngày)</button>`}
          </td>
        </tr>`;
      }).join("")
    : emptyRow(6, "Không có phiếu đang mượn");
}

async function renewLoanItem(id) {
  try {
    await apiRequest(`/Loans/${id}/renew`, { method: "POST" });
    alert("Gia hạn phiếu mượn thành công (+7 ngày)!");
    await syncDatabaseFromApi();
  } catch (err) {
    alert(err.message);
  }
}