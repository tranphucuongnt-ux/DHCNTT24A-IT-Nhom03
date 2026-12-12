document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("bookForm");
  const formErrEl = document.getElementById("bookFormError");

  const bookFields = [
    {
      id: "bookId",
      errId: "bookIdError",
      validate: el => {
        const v = el.value.trim();
        const old = document.getElementById("oldBookId")?.value || "";
        if (!v) return "Vui lòng nhập mã sách.";
        if (!/^S0\d+$/.test(v)) return "Mã sách bắt buộc phải có dạng S0... (ví dụ: S001) và không chứa ký tự khác.";
        if (!old && (db.books || []).some(b => b.id === v)) return "Mã sách này đã tồn tại trong hệ thống.";
        return "";
      }
    },
    {
      id: "bookName",
      errId: "bookNameError",
      validate: el => el.value.trim() ? "" : "Vui lòng nhập tên sách."
    },
    {
      id: "bookAuthor",
      errId: "bookAuthorError",
      validate: el => el.value.trim() ? "" : "Vui lòng nhập tên tác giả."
    },
    {
      id: "bookCategory",
      errId: "bookCategoryError",
      validate: el => el.value.trim() ? "" : "Vui lòng nhập thể loại."
    },
    {
      id: "bookYear",
      errId: "bookYearError",
      validate: el => {
        const raw = el.value.trim();
        if (!raw) return "Vui lòng nhập năm xuất bản.";
        const currentYear = new Date().getFullYear();
        const yearNum = Number(raw);
        if (!/^\d+$/.test(raw) || yearNum <= 1500 || yearNum > currentYear) {
          return "Năm xuất bản phải là số nguyên trên năm 1500 (không âm, không chứa chữ cái hay ký tự đặc biệt).";
        }
        return "";
      }
    },
    {
      id: "bookQuantity",
      errId: "bookQuantityError",
      validate: el => {
        const raw = el.value.trim();
        if (!raw) return "Vui lòng nhập số lượng.";
        if (!/^\d+$/.test(raw)) {
          return "Số lượng phải là số nguyên không âm (không chứa chữ cái hay ký tự đặc biệt).";
        }
        return "";
      }
    }
  ];

  const validateBookField = (field) => {
    const el = document.getElementById(field.id);
    const errEl = document.getElementById(field.errId);
    if (!el) return "";
    const msg = field.validate(el);
    if (errEl) errEl.textContent = msg;
    el.classList.toggle("input-error", Boolean(msg));
    return msg;
  };

  window.clearBookFormErrors = () => {
    if (formErrEl) formErrEl.textContent = "";
    bookFields.forEach(f => {
      const el = document.getElementById(f.id);
      const errEl = document.getElementById(f.errId);
      if (errEl) errEl.textContent = "";
      el?.classList.remove("input-error");
    });
  };

  bookFields.forEach(field => {
    const el = document.getElementById(field.id);
    if (!el) return;
    el.addEventListener("blur", () => validateBookField(field));
    el.addEventListener("input", () => {
      if (el.classList.contains("input-error")) validateBookField(field);
    });
  });

  if (form) {
    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (formErrEl) formErrEl.textContent = "";

      let firstInvalidEl = null;
      let firstMsg = "";
      let hasEmpty = false;

      bookFields.forEach(field => {
        const el = document.getElementById(field.id);
        if (el && !el.value.trim()) hasEmpty = true;
        const msg = validateBookField(field);
        if (msg && !firstInvalidEl) {
          firstInvalidEl = el;
          firstMsg = msg;
        }
      });

      if (firstInvalidEl) {
        if (formErrEl) {
          formErrEl.textContent = hasEmpty
            ? "Vui lòng điền đầy đủ thông tin sách trước khi lưu."
            : firstMsg;
        }
        firstInvalidEl.focus();
        return;
      }

      const id = document.getElementById("bookId").value.trim();
      const old = document.getElementById("oldBookId").value;
      const yearRaw = document.getElementById("bookYear").value.trim();

      const payload = {
        id: old || id,
        name: document.getElementById("bookName").value.trim(),
        author: document.getElementById("bookAuthor").value.trim(),
        category: document.getElementById("bookCategory").value.trim(),
        year: Number(yearRaw),
        quantity: Number(document.getElementById("bookQuantity").value),
        description: "",
        cover: document.getElementById("bookCover")?.value.trim() || null
      };

      try {
        if (old) {
          await apiRequest(`/Books/${encodeURIComponent(old)}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await apiRequest("/Books", { method: "POST", body: JSON.stringify(payload) });
        }
        await syncDatabaseFromApi();
        resetBookForm();
      } catch (err) {
        alert(err.message);
      }
    });
  }
  document.getElementById("bookCoverFile")?.addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (!file) return;
    readCoverFileAsDataUrl(file, dataUrl => {
      const coverInput = document.getElementById("bookCover");
      if (coverInput) coverInput.value = dataUrl;
      updateCoverPreview(dataUrl);
    }, msg => alert(msg));
  });
  document.getElementById("bookCover")?.addEventListener("input", e => {
    updateCoverPreview(e.target.value.trim());
  });
  document.getElementById("clearBookCoverBtn")?.addEventListener("click", () => {
    if (document.getElementById("bookCover")) document.getElementById("bookCover").value = "";
    if (document.getElementById("bookCoverFile")) document.getElementById("bookCoverFile").value = "";
    updateCoverPreview("");
  });

  renderBooks();
  renderReservations();
});

function updateCoverPreview(src) {
  const wrap = document.getElementById("bookCoverPreviewWrap");
  const img = document.getElementById("bookCoverPreview");
  if (!wrap || !img) return;
  if (src) {
    img.src = src;
    wrap.style.display = "flex";
  } else {
    img.removeAttribute("src");
    wrap.style.display = "none";
  }
}

function renderBooks() {
  const table = document.getElementById("bookTable");
  if (!table) return;
  const q = (document.getElementById("searchBook")?.value || "").toLocaleLowerCase("vi");
  const rows = (db.books || []).filter(b => [b.id, b.name, b.author].some(v => String(v).toLocaleLowerCase("vi").includes(q)));
  table.innerHTML = rows.length
    ? rows.map(b => `<tr>
        <td><strong>${escapeHTML(b.id)}</strong></td>
        <td>${escapeHTML(b.name)}</td>
        <td>${escapeHTML(b.author)}</td>
        <td>${escapeHTML(b.category)}</td>
        <td>${b.year}</td>
        <td>${b.quantity === 0 ? '<span style="color:#dc2626;font-weight:600;">0 (Hết sách)</span>' : b.quantity}</td>
        <td>
          <div style="display:flex;gap:8px;align-items:center;white-space:nowrap">
            <button onclick="editBook('${encodeURIComponent(b.id)}')">Sửa</button>
            <button class="delete" onclick="deleteBook('${encodeURIComponent(b.id)}')">Xóa</button>
          </div>
        </td>
      </tr>`).join("")
    : emptyRow(7, "Không tìm thấy sách phù hợp");
}

function renderReservations() {
  const container = document.querySelector(".main-content") || document.querySelector(".main") || document.body;
  if (!document.getElementById("bookTable") || !container) return;

  let panel = document.getElementById("reservationAdminPanel");
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "reservationAdminPanel";
    panel.className = "content-box space-top";
    container.appendChild(panel);
  }

  const list = db.reservations || [];
  panel.innerHTML = `
    <h3 style="margin-bottom:12px;">Danh sách Đặt giữ chỗ sách trước (Book Reservations)</h3>
    <table>
      <thead>
        <tr><th>Mã phiếu</th><th>Mã sách</th><th>Mã bạn đọc</th><th>Ngày đặt</th><th>Trạng thái</th><th>Thao tác</th></tr>
      </thead>
      <tbody>
        ${list.length ? list.map(r => {
          const book = (db.books || []).find(b => b.id === r.bookId);
          const canCancel = r.status === "Pending" && (!book || Number(book.quantity || 0) <= 0);
          return `<tr>
          <td>#${r.id}</td>
          <td><strong>${escapeHTML(r.bookId)}</strong></td>
          <td>${escapeHTML(r.readerId)}</td>
          <td>${formatDate(r.reservedDate)}</td>
          <td>${escapeHTML(r.status)}</td>
          <td>${canCancel ? `<button class="delete" onclick="cancelBookReservation(${r.id})">Hủy giữ chỗ</button>` : "-"}</td>
        </tr>`;
        }).join("") : emptyRow(6, "Chưa có lượt đặt giữ chỗ nào")}
      </tbody>
    </table>`;
}

async function cancelBookReservation(id) {
  if (!confirm("Hủy phiếu đặt giữ chỗ này?")) return;
  try {
    await apiRequest(`/Books/reservations/${id}`, { method: "DELETE" });
    await syncDatabaseFromApi();
  } catch (err) {
    alert(err.message);
  }
}

function editBook(x) {
  const b = db.books.find(v => v.id === decodeURIComponent(x));
  if (!b) return;
  document.getElementById("oldBookId").value = b.id;
  document.getElementById("bookId").value = b.id;
  document.getElementById("bookId").readOnly = true;
  document.getElementById("bookName").value = b.name;
  document.getElementById("bookAuthor").value = b.author;
  document.getElementById("bookCategory").value = b.category;
  document.getElementById("bookYear").value = b.year;
  document.getElementById("bookQuantity").value = b.quantity;
  if (document.getElementById("bookCover")) document.getElementById("bookCover").value = b.cover || "";
  updateCoverPreview(b.cover || "");
  document.getElementById("bookForm")?.closest(".content-box")?.scrollIntoView({ behavior: "smooth", block: "start" });
  document.getElementById("bookName")?.focus();
}

async function deleteBook(x) {
  const id = decodeURIComponent(x);
  if (!confirm("Bạn có chắc muốn xóa sách này?")) return;
  try {
    await apiRequest(`/Books/${encodeURIComponent(id)}`, { method: "DELETE" });
    await syncDatabaseFromApi();
  } catch (err) {
    alert(err.message);
  }
}

function resetBookForm() {
  document.getElementById("bookForm")?.reset();
  if (document.getElementById("oldBookId")) document.getElementById("oldBookId").value = "";
  if (document.getElementById("bookId")) document.getElementById("bookId").readOnly = false;
  if (document.getElementById("bookCover")) document.getElementById("bookCover").value = "";
  if (document.getElementById("bookCoverFile")) document.getElementById("bookCoverFile").value = "";
  updateCoverPreview("");
  if (typeof window.clearBookFormErrors === "function") window.clearBookFormErrors();
}