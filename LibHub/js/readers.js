document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("readerForm");
  const dobEl = document.getElementById("readerDob");
  const formErrEl = document.getElementById("readerFormError");
  if (dobEl) dobEl.max = getLocalTodayISO();

  const readerFields = [
    {
      id: "readerId",
      errId: "readerIdError",
      validate: el => {
        const v = el.value.trim();
        const old = document.getElementById("oldReaderId")?.value || "";
        if (!v) return "Vui lòng nhập mã độc giả.";
        if (!/^DG0\d+$/.test(v)) return "Mã độc giả bắt buộc phải có dạng DG0... (ví dụ: DG001) và không chứa ký tự khác.";
        if (!old && (db.readers || []).some(r => r.id === v)) return "Mã độc giả này đã tồn tại trong hệ thống.";
        return "";
      }
    },
    {
      id: "readerName",
      errId: "readerNameError",
      validate: el => {
        const v = el.value.trim();
        return (!v || !/^[\p{L}\s]+$/u.test(v))
          ? "Họ và tên không được để trống, không được chứa chữ số hoặc ký tự đặc biệt."
          : "";
      }
    },
    {
      id: "readerDob",
      errId: "readerDobError",
      validate: el => {
        const v = el.value.trim();
        if (!v || !isValidISODate(v) || Number(v.slice(0, 4)) <= 1500 || v > getLocalTodayISO()) {
          return "Ngày sinh không hợp lệ (năm sinh phải trên năm 1500 và không được vượt quá ngày hiện tại).";
        }
        return "";
      }
    },
    {
      id: "readerPhone",
      errId: "readerPhoneError",
      validate: el => /^\d{10}$/.test(el.value.trim())
        ? ""
        : "Số điện thoại phải bao gồm đúng 10 chữ số."
    },
    {
      id: "readerEmail",
      errId: "readerEmailError",
      validate: el => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim())
        ? ""
        : "Email không đúng cú pháp (ví dụ hợp lệ: example@gmail.com)."
    }
  ];

  const validateReaderField = (field) => {
    const el = document.getElementById(field.id);
    const errEl = document.getElementById(field.errId);
    if (!el) return "";
    const msg = field.validate(el);
    if (errEl) errEl.textContent = msg;
    el.classList.toggle("input-error", Boolean(msg));
    return msg;
  };

  window.clearReaderFormErrors = () => {
    if (formErrEl) formErrEl.textContent = "";
    readerFields.forEach(f => {
      const el = document.getElementById(f.id);
      const errEl = document.getElementById(f.errId);
      if (errEl) errEl.textContent = "";
      el?.classList.remove("input-error");
    });
  };

  readerFields.forEach(field => {
    const el = document.getElementById(field.id);
    if (!el) return;
    el.addEventListener("blur", () => validateReaderField(field));
    el.addEventListener("input", () => {
      if (el.classList.contains("input-error")) validateReaderField(field);
    });
    if (field.id === "readerDob") {
      el.addEventListener("change", () => validateReaderField(field));
    }
  });

  if (form) {
    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (formErrEl) formErrEl.textContent = "";

      let firstInvalidEl = null;
      let firstMsg = "";
      let hasEmpty = false;

      readerFields.forEach(field => {
        const el = document.getElementById(field.id);
        if (el && !el.value.trim()) hasEmpty = true;
        const msg = validateReaderField(field);
        if (msg && !firstInvalidEl) {
          firstInvalidEl = el;
          firstMsg = msg;
        }
      });

      if (firstInvalidEl) {
        if (formErrEl) {
          formErrEl.textContent = hasEmpty
            ? "Vui lòng điền đầy đủ thông tin độc giả trước khi lưu."
            : firstMsg;
        }
        firstInvalidEl.focus();
        return;
      }

      const id = document.getElementById("readerId").value.trim();
      const old = document.getElementById("oldReaderId").value;
      const payload = {
        id: old || id,
        name: document.getElementById("readerName").value.trim(),
        phone: document.getElementById("readerPhone").value.trim(),
        dob: dobEl?.value || "",
        email: document.getElementById("readerEmail")?.value.trim() || ""
      };

      try {
        if (old) {
          await apiRequest(`/Readers/${encodeURIComponent(old)}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await apiRequest("/Readers", { method: "POST", body: JSON.stringify(payload) });
        }
        await syncDatabaseFromApi();
        form.reset();
        if (document.getElementById("oldReaderId")) document.getElementById("oldReaderId").value = "";
        if (document.getElementById("readerId")) document.getElementById("readerId").readOnly = false;
      } catch (err) {
        alert(err.message);
      }
    });
  }
  renderReaders();
});

function renderReaders() {
  const table = document.getElementById("readerTable");
  if (!table) return;
  const today = getLocalTodayISO();
  const q = (document.getElementById("searchReader")?.value || "").toLocaleLowerCase("vi");
  const rows = (db.readers || []).filter(r =>
    [r.id, r.name, r.phone].some(v => String(v || "").toLocaleLowerCase("vi").includes(q))
  );

  table.innerHTML = rows.length
    ? rows.map(r => {
        const expired = r.cardExpiryDate && r.cardExpiryDate < today;
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=64x64&data=${encodeURIComponent(r.cardQrCode || r.id)}`;
        return `<tr>
          <td><strong>${escapeHTML(r.id)}</strong></td>
          <td>${escapeHTML(r.name)}<br><small style="color:#64748b;">Hạn thẻ: ${formatDate(r.cardExpiryDate)} ${expired ? '<span style="color:#dc2626;font-weight:700;">(Hết hạn)</span>' : '<span style="color:#16a34a;">(Còn hạn)</span>'}</small></td>
          <td>${formatDate(r.dob)}</td>
          <td>${escapeHTML(r.phone)}</td>
          <td>${escapeHTML(r.email || "-")}</td>
          <td>
            <div style="display:flex;gap:8px;align-items:center;white-space:nowrap">
              <img src="${qrUrl}" alt="QR ${escapeHTML(r.id)}" width="48" height="48" style="vertical-align:middle;border:1px solid #e2e8f0;border-radius:4px;" />
              <button onclick="editReader('${encodeURIComponent(r.id)}')">Sửa</button>
              <button class="delete" onclick="deleteReader('${encodeURIComponent(r.id)}')">Xóa</button>
            </div>
          </td>
        </tr>`;
      }).join("")
    : emptyRow(6, "Chưa có độc giả");
}

function resetReaderForm() {
  document.getElementById("readerForm")?.reset();
  if (document.getElementById("oldReaderId")) document.getElementById("oldReaderId").value = "";
  if (document.getElementById("readerId")) document.getElementById("readerId").readOnly = false;
  if (typeof window.clearReaderFormErrors === "function") window.clearReaderFormErrors();
}

function editReader(id) {
  const r = db.readers.find(x => x.id === decodeURIComponent(id));
  if (!r) return;
  if (typeof window.clearReaderFormErrors === "function") window.clearReaderFormErrors();
  if (document.getElementById("oldReaderId")) document.getElementById("oldReaderId").value = r.id;
  document.getElementById("readerId").value = r.id;
  document.getElementById("readerId").readOnly = true;
  document.getElementById("readerName").value = r.name;
  document.getElementById("readerPhone").value = r.phone;
  if (document.getElementById("readerDob")) document.getElementById("readerDob").value = r.dob || "";
  if (document.getElementById("readerEmail")) document.getElementById("readerEmail").value = r.email || "";
  document.getElementById("readerForm")?.closest(".content-box")?.scrollIntoView({ behavior: "smooth", block: "start" });
  document.getElementById("readerName")?.focus();
}

async function deleteReader(id) {
  if (!confirm("Xóa độc giả này?")) return;
  try {
    await apiRequest(`/Readers/${id}`, { method: "DELETE" });
    await syncDatabaseFromApi();
  } catch (err) {
    alert(err.message);
  }
}