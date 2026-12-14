let readerFilterGenre = "";
let readerFilterCurated = "";
let readerSearchQuery = "";
let activeModalBookId = null;

function getReaderSession() {
  return (typeof getSession === "function" ? getSession() : null) ||
    JSON.parse(sessionStorage.getItem("libhub_session_v1") || "null");
}

function getBookCover(book) {
  if (book.cover && String(book.cover).trim()) return book.cover;
  const title = String(book.name || "LibHub").slice(0, 26);
  const author = String(book.author || "Thư viện").slice(0, 22);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#172b55"/><stop offset="100%" stop-color="#4267a8"/>
    </linearGradient></defs>
    <rect width="300" height="450" fill="url(#g)"/>
    <rect x="0" y="0" width="14" height="450" fill="rgba(0,0,0,0.28)"/>
    <text x="26" y="56" fill="#bfd0ee" font-family="Segoe UI,Arial" font-size="14" font-weight="700">${escapeHTML(book.id || "")}</text>
    <text x="26" y="116" fill="#ffffff" font-family="Segoe UI,Arial" font-size="22" font-weight="800">${escapeHTML(title)}</text>
    <text x="26" y="405" fill="#dbe7ff" font-family="Segoe UI,Arial" font-size="15">${escapeHTML(author)}</text>
  </svg>`;
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

function showReaderToast(message, type = "success") {
  const toast = document.getElementById("readerToast");
  const text = document.getElementById("readerToastText");
  if (!toast || !text) { alert(message); return; }
  toast.className = `toast ${type}`;
  text.textContent = message;
  toast.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderElectronicCard(reader, activeLoansCount, totalFine) {
  const page = document.querySelector("main.page");
  if (!page || !reader) return;

  let card = document.getElementById("electronicReaderCard");
  if (!card) {
    card = document.createElement("div");
    card.id = "electronicReaderCard";
    card.style.cssText = "background:#fff;border:1px solid #dce4f0;border-radius:14px;padding:18px 22px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;box-shadow:0 4px 14px rgba(23,43,85,.06)";
    page.insertBefore(card, page.firstChild);
  }

  const today = getLocalTodayISO();
  const isExpired = reader.cardExpiryDate && reader.cardExpiryDate < today;
  const qrValue = reader.cardQrCode || `LIBHUB-QR-${reader.id}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(qrValue)}`;

  card.innerHTML = `
    <div>
      <div style="font-size:17px;font-weight:800;color:#172b55;margin-bottom:6px">
        Thẻ Bạn Đọc Điện Tử: ${escapeHTML(reader.name)} (${escapeHTML(reader.id)})
      </div>
      <div style="font-size:13.5px;margin-bottom:4px">
        Mã QR định danh: <strong>${escapeHTML(qrValue)}</strong>
      </div>
      <div style="font-size:13.5px;margin-bottom:4px">
        Hạn sử dụng thẻ: <strong>${formatDate(reader.cardExpiryDate)}</strong> —
        <span style="font-weight:800;color:${isExpired ? "#c62828" : "#047857"}">
          ${isExpired ? "ĐÃ HẾT HẠN" : "ĐANG HOẠT ĐỘNG"}
        </span>
      </div>
      <div style="font-size:13.5px">
        Số sách đang mượn: <strong>${activeLoansCount} / 5 cuốn</strong> | Tổng tiền phạt đã ghi nhận: <strong>${formatCurrency(totalFine)}</strong>
      </div>
    </div>
    <div style="text-align:center">
      <img src="${qrImgUrl}" alt="QR Code" style="width:92px;height:92px;border:1px solid #dce4f0;border-radius:8px;padding:4px;background:#fff"
           onerror="this.style.display='none'">
    </div>`;
}

async function renderReaderNotifications(readerId) {
  const page = document.querySelector("main.page");
  if (!page || !readerId) return;

  try {
    const items = await apiRequest(`/Readers/${encodeURIComponent(readerId)}/notifications`);
    let box = document.getElementById("readerNotificationsBox");
    if (!items || !items.length) {
      if (box) box.remove();
      return;
    }

    if (!box) {
      box = document.createElement("div");
      box.id = "readerNotificationsBox";
      box.style.cssText = "background:#fff;border:1px solid #dce4f0;border-radius:14px;padding:14px 18px;margin-bottom:20px;box-shadow:0 4px 14px rgba(23,43,85,.06)";
      const card = document.getElementById("electronicReaderCard");
      if (card && card.nextSibling) page.insertBefore(box, card.nextSibling);
      else page.insertBefore(box, page.firstChild);
    }

    box.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px">
        <strong style="color:#172b55;font-size:14.5px">🔔 Thông báo đặt giữ chỗ (${items.length})</strong>
        <button type="button" class="reset-filter" onclick="markReaderNotificationsRead('${encodeURIComponent(readerId)}')">Đã xem</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${items.map(n => `
          <div style="padding:10px 12px;border-radius:8px;font-size:13.5px;background:${n.type === "warning" ? "#fef3c7" : "#eaf7ee"};color:${n.type === "warning" ? "#92400e" : "#1b5e20"};border:1px solid ${n.type === "warning" ? "#fde68a" : "#c3e6cb"}">
            ${escapeHTML(n.message)}
          </div>`).join("")}
      </div>`;
  } catch {}
}

window.markReaderNotificationsRead = async function (encodedId) {
  const readerId = decodeURIComponent(encodedId);
  try {
    await apiRequest(`/Readers/${encodeURIComponent(readerId)}/notifications/read`, { method: "POST" });
    document.getElementById("readerNotificationsBox")?.remove();
  } catch {}
};

function buildReaderBookCard(book, featured = false, myActiveBookIds = new Set()) {
  const isBorrowing = myActiveBookIds.has(book.id);
  const outOfStock = Number(book.quantity || 0) <= 0;
  const stockClass = isBorrowing ? "borrowed" : outOfStock ? "empty" : "";
  const stockText = isBorrowing ? "Đang mượn" : outOfStock ? "Hết sách" : `Còn ${book.quantity}`;
  const btnText = isBorrowing ? "Đang mượn" : outOfStock ? "Đặt giữ chỗ" : "Mượn ngay";

  return `
    <div class="book-card ${featured ? "featured" : ""}" onclick="openReaderBookModal('${escapeHTML(book.id)}')">
      <div class="cover-box">
        <img class="cover-img" src="${getBookCover(book)}" alt="${escapeHTML(book.name)}">
        <span class="cover-stock ${stockClass}">${stockText}</span>
        <button type="button" class="cover-overlay-btn ${outOfStock && !isBorrowing ? "cancel always" : "borrow"}"
          ${isBorrowing ? "disabled" : ""}
          onclick="event.stopPropagation(); quickBorrowOrReserve('${escapeHTML(book.id)}')">
          ${btnText}
        </button>
      </div>
      <h4 class="book-title" title="${escapeHTML(book.name)}">${escapeHTML(book.name)}</h4>
      <span class="book-tag">${escapeHTML(book.category)}</span>
      <div class="book-meta">${escapeHTML(book.author)}</div>
    </div>`;
}

function renderReaderHome() {
  const user = getReaderSession();
  const books = db.books || [];
  const readers = db.readers || [];
  const loans = db.loans || [];
  const returns = db.returns || [];

  const matchedReader = readers.find(r => r.id === user?.readerId);
  const reader = matchedReader || {
    id: user?.readerId || "DG001",
    name: user?.name || user?.fullName || user?.username || "Độc giả",
    phone: "",
    dob: "",
    email: ""
  };

  const myLoans = loans.filter(l => l.readerId === reader.id);
  const myActiveLoans = myLoans.filter(l => !l.returned);
  const myActiveBookIds = new Set(myActiveLoans.map(l => l.bookId));
  const myReturns = returns.filter(r => r.readerId === reader.id);
  const totalFine = myReturns.reduce((s, r) => s + Number(r.fineAmount || 0), 0);

  // Header & Profile Info
  const initial = (reader.name || "Đ").trim().charAt(0).toUpperCase();
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText("readerAvatar", initial);
  setText("readerWelcome", reader.name);
  setText("activeLoanBadge", myActiveLoans.length);
  setText("profileAvatarLg", initial);
  setText("profileFullName", reader.name);
  setText("profileReaderId", reader.id);
  setText("profileUsername", user?.username || reader.id);
  setText("statActiveLoans", myActiveLoans.length);
  setText("statReturnedLoans", myLoans.filter(l => l.returned).length);
  setText("statTotalLoans", myLoans.length);

  const today = getLocalTodayISO();
  const isExpired = reader.cardExpiryDate && reader.cardExpiryDate < today;
  const expiryEl = document.getElementById("profileCardExpiry");
  if (expiryEl) {
    expiryEl.innerHTML = `Hạn sử dụng thẻ: <strong>${formatDate(reader.cardExpiryDate)}</strong> —
      <span style="font-weight:800;color:${isExpired ? "#c62828" : "#047857"}">${isExpired ? "ĐÃ HẾT HẠN" : "ĐANG HOẠT ĐỘNG"}</span>`;
  }

  const profName = document.getElementById("profName");
  if (profName && matchedReader && !profName.dataset.loaded) {
    profName.value = reader.name || "";
    document.getElementById("profPhone").value = reader.phone || "";
    document.getElementById("profDob").value = reader.dob || "";
    document.getElementById("profEmail").value = reader.email || "";
    profName.dataset.loaded = "1";
  }

  renderElectronicCard(reader, myActiveLoans.length, totalFine);
  if (matchedReader) renderReaderNotifications(reader.id);

  // Pills & Mega-menu thể loại
  const genres = [...new Set(books.map(b => b.category).filter(Boolean))];
  const pillsEl = document.getElementById("genrePills");
  if (pillsEl) {
    pillsEl.innerHTML = [`<button type="button" class="pill ${!readerFilterGenre && !readerFilterCurated ? "active" : ""}" data-genre="">Tất cả</button>`]
      .concat(genres.map(g => `<button type="button" class="pill ${readerFilterGenre === g ? "active" : ""}" data-genre="${escapeHTML(g)}">${escapeHTML(g)}</button>`))
      .join("");
    pillsEl.querySelectorAll(".pill").forEach(btn => {
      btn.onclick = () => {
        readerFilterGenre = btn.dataset.genre;
        readerFilterCurated = "";
        switchToExploreView();
        renderReaderHome();
      };
    });
  }

  const exploreGenresEl = document.getElementById("exploreGenres");
  if (exploreGenresEl) {
    exploreGenresEl.innerHTML = genres.map(g => `
      <button type="button" class="genre-link ${readerFilterGenre === g ? "active" : ""}" data-genre="${escapeHTML(g)}">
        ${escapeHTML(g)}
      </button>`).join("");
    exploreGenresEl.querySelectorAll(".genre-link").forEach(btn => {
      btn.onclick = () => {
        readerFilterGenre = btn.dataset.genre;
        readerFilterCurated = "";
        document.getElementById("exploreMenu")?.classList.remove("open");
        switchToExploreView();
        renderReaderHome();
      };
    });
  }

  // Khu vực lọc / tìm kiếm
  const filteredSec = document.getElementById("filteredSection");
  const homeShelves = document.getElementById("homeShelves");
  const profileView = document.getElementById("profileView");
  const isFiltering = Boolean(readerFilterGenre || readerFilterCurated || readerSearchQuery.trim());

  if (profileView && !profileView.classList.contains("hidden")) {
    // Đang xem hồ sơ
  } else if (isFiltering) {
    filteredSec?.classList.remove("hidden");
    homeShelves?.classList.add("hidden");

    const kw = readerSearchQuery.trim().toLowerCase();
    let list = books.filter(b => {
      const matchG = !readerFilterGenre || b.category === readerFilterGenre;
      const matchK = !kw ||
        String(b.name).toLowerCase().includes(kw) ||
        String(b.author).toLowerCase().includes(kw) ||
        String(b.category).toLowerCase().includes(kw) ||
        String(b.id).toLowerCase().includes(kw);
      return matchG && matchK;
    });

    if (readerFilterCurated === "available") list = list.filter(b => b.quantity > 0);
    if (readerFilterCurated === "newest") list = [...list].sort((a, b) => (b.year || 0) - (a.year || 0));

    setText("filteredTitle", readerFilterGenre
      ? `Thể loại: ${readerFilterGenre} (${list.length} sách)`
      : readerSearchQuery
        ? `Kết quả tìm kiếm "${readerSearchQuery}" (${list.length} sách)`
        : `Danh sách chọn lọc (${list.length} sách)`);

    const grid = document.getElementById("filteredGrid");
    if (grid) {
      grid.innerHTML = list.length
        ? list.map(b => buildReaderBookCard(b, false, myActiveBookIds)).join("")
        : `<div class="empty-box" style="grid-column:1/-1">Không tìm thấy cuốn sách phù hợp.</div>`;
    }
  } else {
    filteredSec?.classList.add("hidden");
    homeShelves?.classList.remove("hidden");

    const featured = books.slice(0, 12);
    const recommended = books.slice(12, 24);
    const liked = books.slice(24, 36);
    const newest = [...books].sort((a, b) => (b.year || 0) - (a.year || 0)).slice(0, 14);

    const fillTrack = (id, arr, isFeat) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = arr.map(b => buildReaderBookCard(b, isFeat, myActiveBookIds)).join("");
    };
    fillTrack("featuredTrack", featured, true);
    fillTrack("recommendedTrack", recommended, false);
    fillTrack("likedTrack", liked, false);
    fillTrack("newestTrack", newest, false);
  }

  // Bảng Phiếu mượn của tôi
  const myLoansBody = document.getElementById("myLoans");
  if (myLoansBody) {
    myLoansBody.innerHTML = myLoans.length ? myLoans.map(l => {
      const book = books.find(b => b.id === l.bookId) || { id: l.bookId, name: l.bookId };
      const isLate = !l.returned && l.dueDate && l.dueDate < today;
      const overdueDays = isLate ? Math.max(1, Math.ceil((new Date(today) - new Date(l.dueDate)) / 86400000)) : 0;
      const estimatedFine = overdueDays * 5000;
      const returnRec = l.returned ? returns.find(r => r.loanId === l.id) : null;

      const statusBadge = l.returned
        ? `<span class="status done">Đã trả</span>${returnRec && returnRec.fineAmount > 0 ? `<div style="font-size:12px;color:#c62828;font-weight:700;margin-top:4px">Trễ ${returnRec.overdueDays} ngày — Đã phạt ${formatCurrency(returnRec.fineAmount)}</div>` : ""}`
        : isLate
          ? `<span class="status late">Quá hạn ${overdueDays} ngày — Phạt tạm tính ${formatCurrency(estimatedFine)}</span>`
          : `<span class="status">Đang mượn (Gia hạn: ${l.renewalCount || 0}/1)</span>`;

      const actions = l.returned
        ? "—"
        : l.renewalCount >= 1
          ? `<span class="status done">Gia hạn thành công</span>`
          : l.renewalRequested
            ? `<button type="button" class="reset-filter" style="background:#fef3c7;color:#92400e;cursor:default" disabled>Đang chờ duyệt</button>`
            : isLate
              ? `<button type="button" class="reset-filter" style="opacity:.55;cursor:not-allowed" disabled>Quá hạn</button>`
              : `<button type="button" class="reset-filter" onclick="renewReaderLoan(${l.id}, this)">Yêu cầu gia hạn 7 ngày</button>`;

      return `<tr>
        <td><strong>#${l.id}</strong></td>
        <td>
          <div class="loan-book-cell">
            <img class="loan-thumb" src="${getBookCover(book)}" alt="">
            <div><strong>${escapeHTML(book.name)}</strong><div style="font-size:12px;color:#667085">${escapeHTML(book.id)}</div></div>
          </div>
        </td>
        <td>${formatDate(l.borrowDate)}</td>
        <td>${formatDate(l.dueDate)}</td>
        <td>${statusBadge}</td>
        <td>${actions}</td>
      </tr>`;
    }).join("") : emptyRow(6, "Bạn chưa có phiếu mượn nào.");
  }
}

function switchToExploreView() {
  document.getElementById("profileView")?.classList.add("hidden");
  document.getElementById("profileBtn")?.classList.remove("active");
}

window.openReaderBookModal = function (bookId) {
  const book = (db.books || []).find(b => b.id === bookId);
  const modal = document.getElementById("bookModal");
  if (!book || !modal) return;
  activeModalBookId = book.id;

  document.getElementById("modalCover").src = getBookCover(book);
  document.getElementById("modalGenre").textContent = `${book.category} • Mã ${book.id}`;
  document.getElementById("modalTitle").textContent = book.name;
  document.getElementById("modalAuthor").textContent = `Tác giả: ${book.author} • Năm XB: ${book.year || "—"}`;
  const descEl = document.getElementById("modalDesc");
  const desc = (book.description || "").trim();
  descEl.textContent = desc;
  descEl.style.display = desc ? "" : "none";
  document.getElementById("modalStats").innerHTML = `
    <span>Kho hiện tại: <strong>${book.quantity > 0 ? `Còn ${book.quantity} quyển` : "Hết bản sao"}</strong></span>
    <span>Giới hạn: <strong>Tối đa 5 cuốn / bạn đọc</strong></span>`;

  const todayStr = getLocalTodayISO();
  const modalLoanEl = document.getElementById("modalLoanDate");
  const modalDueEl = document.getElementById("modalDueDate");
  const modalDateErrEl = document.getElementById("modalDateError");
  if (modalLoanEl) {
    modalLoanEl.min = todayStr;
    modalLoanEl.value = todayStr;
    modalLoanEl.style.borderColor = "";
  }
  if (modalDueEl) {
    modalDueEl.min = addDaysISO(todayStr, 1);
    modalDueEl.value = addDaysISO(todayStr, 14);
    modalDueEl.style.borderColor = "";
  }
  if (modalDateErrEl) modalDateErrEl.textContent = "";

  const datesWrap = document.getElementById("modalDatesWrap");
  const actionBtn = document.getElementById("modalActionBtn");
  if (book.quantity > 0) {
    datesWrap?.classList.remove("hidden");
    actionBtn.className = "modal-submit";
    actionBtn.textContent = "Mượn sách ngay";
  } else {
    datesWrap?.classList.add("hidden");
    actionBtn.className = "modal-submit cancel";
    actionBtn.textContent = "Đặt giữ chỗ sách này";
  }

  modal.classList.add("open");
};

window.quickBorrowOrReserve = async function (bookId) {
  const user = getReaderSession();
  const book = (db.books || []).find(b => b.id === bookId);
  if (!user?.readerId || !book) return;

  try {
    if (book.quantity > 0) {
      await apiRequest("/Loans", {
        method: "POST",
        body: JSON.stringify({ readerId: user.readerId, bookId: book.id })
      });
      showReaderToast(`Mượn thành công "${book.name}"!`);
    } else {
      await apiRequest("/Books/reservations", {
        method: "POST",
        body: JSON.stringify({ bookId: book.id, readerId: user.readerId })
      });
      showReaderToast(`Đã đặt giữ chỗ trước cuốn "${book.name}"!`);
    }
    await syncDatabaseFromApi();
  } catch (err) {
    showReaderToast(err.message, "error");
  }
};

window.renewReaderCard = async function () {
  const user = getReaderSession();
  const reader = (db.readers || []).find(r => r.id === user?.readerId);
  if (!reader) {
    showReaderToast("Không tìm thấy thông tin độc giả.", "error");
    return;
  }

  const submitRenewCard = async () => {
    try {
      await apiRequest(`/Readers/${encodeURIComponent(reader.id)}/renew-card`, { method: "POST" });
      showReaderToast("Thanh toán gia hạn thẻ độc giả thành công! Thời hạn thẻ đã được cộng thêm 1 năm.");
      await syncDatabaseFromApi();
    } catch (err) {
      showReaderToast(err.message, "error");
      throw err;
    }
  };

  if (typeof openQrPaymentModal === "function") {
    openQrPaymentModal({
      title: "Thanh toán gia hạn thẻ độc giả",
      subtitle: "Thanh toán gia hạn thẻ độc giả. Lệ phí: 10.000 VNĐ. Vui lòng quét mã QR bên dưới rồi bấm xác nhận.",
      feeLabel: "Thanh toán gia hạn thẻ độc giả",
      amount: 10000,
      addInfo: `GIA HAN THE ${reader.id}`,
      onConfirm: submitRenewCard
    });
  } else {
    await submitRenewCard();
  }
};

window.renewReaderLoan = async function (loanId, btnEl) {
  const user = getReaderSession();
  const loan = (db.loans || []).find(l => l.id === loanId);
  const book = loan ? (db.books || []).find(b => b.id === loan.bookId) : null;
  const bookLabel = book ? `${book.name} (${book.id})` : `Phiếu #${loanId}`;
  const addInfo = `GIA HAN SACH ${loanId}`;

  const submitRenewRequest = async () => {
    if (btnEl) btnEl.disabled = true;
    try {
      await apiRequest(`/Loans/${loanId}/request-renew`, { method: "POST" });
      showReaderToast("Thanh toán và gửi yêu cầu gia hạn (+7 ngày) thành công! Vui lòng chờ quản trị viên duyệt.");
      await syncDatabaseFromApi();
    } catch (err) {
      if (btnEl) btnEl.disabled = false;
      showReaderToast(err.message, "error");
    }
  };

  if (typeof openQrPaymentModal === "function") {
    openQrPaymentModal({
      title: "Thanh toán phí gia hạn sách - MB Bank",
      subtitle: `Gia hạn thêm 7 ngày cho sách "${bookLabel}". Vui lòng quét mã QR bên dưới rồi bấm xác nhận.`,
      bankName: "MB Bank",
      accountName: "LibHub",
      itemLabel: "Phí gia hạn sách (+7 ngày)",
      amount: 10000,
      addInfo,
      onConfirm: submitRenewRequest
    });
  } else {
    await submitRenewRequest();
  }
};

document.addEventListener("DOMContentLoaded", () => {
  // Nút Khám phá dropdown
  const exploreBtn = document.getElementById("exploreBtn");
  const exploreMenu = document.getElementById("exploreMenu");
  exploreBtn?.addEventListener("click", e => {
    e.stopPropagation();
    exploreMenu?.classList.toggle("open");
  });
  document.addEventListener("click", e => {
    if (!document.getElementById("exploreWrapper")?.contains(e.target)) {
      exploreMenu?.classList.remove("open");
    }
  });

  document.querySelectorAll(".curated-link").forEach(btn => {
    btn.addEventListener("click", () => {
      readerFilterGenre = "";
      readerFilterCurated = btn.dataset.curated;
      exploreMenu?.classList.remove("open");
      switchToExploreView();
      renderReaderHome();
    });
  });

  // Thanh tìm kiếm
  const searchInput = document.getElementById("readerSearchInput");
  const clearBtn = document.getElementById("searchClearBtn");
  searchInput?.addEventListener("input", e => {
    readerSearchQuery = e.target.value;
    clearBtn?.classList.toggle("show", Boolean(readerSearchQuery));
    switchToExploreView();
    renderReaderHome();
  });
  clearBtn?.addEventListener("click", () => {
    readerSearchQuery = "";
    if (searchInput) searchInput.value = "";
    clearBtn.classList.remove("show");
    renderReaderHome();
  });

  document.getElementById("resetFilterBtn")?.addEventListener("click", () => {
    readerFilterGenre = "";
    readerFilterCurated = "";
    readerSearchQuery = "";
    if (searchInput) searchInput.value = "";
    clearBtn?.classList.remove("show");
    renderReaderHome();
  });

  // Nút mũi tên cuộn kệ sách ngang
  document.querySelectorAll(".carousel-arrow").forEach(arrow => {
    arrow.addEventListener("click", () => {
      const track = document.getElementById(arrow.dataset.scrollTarget);
      const dir = Number(arrow.dataset.dir || 1);
      track?.scrollBy({ left: dir * 540, behavior: "smooth" });
    });
  });

  // Chuyển qua lại giữa Trang khám phá & Hồ sơ / Phiếu mượn
  const openProfile = (scrollToLoans = false) => {
    document.getElementById("filteredSection")?.classList.add("hidden");
    document.getElementById("homeShelves")?.classList.add("hidden");
    document.getElementById("profileView")?.classList.remove("hidden");
    document.getElementById("profileBtn")?.classList.add("active");
    if (scrollToLoans) {
      document.getElementById("myLoansSection")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  document.getElementById("profileBtn")?.addEventListener("click", () => openProfile(false));
  document.getElementById("jumpLoansBtn")?.addEventListener("click", () => openProfile(true));
  document.getElementById("backHomeBtn")?.addEventListener("click", () => {
    switchToExploreView();
    renderReaderHome();
  });
  document.getElementById("brandHome")?.addEventListener("click", () => {
    readerFilterGenre = "";
    readerFilterCurated = "";
    readerSearchQuery = "";
    switchToExploreView();
    renderReaderHome();
  });

  // Lưu cập nhật thông tin cá nhân
  document.getElementById("renewCardBtn")?.addEventListener("click", () => {
    window.renewReaderCard();
  });

  const profDobEl = document.getElementById("profDob");
  const profDobErrEl = document.getElementById("profDobError");
  if (profDobEl) profDobEl.max = getLocalTodayISO();
  const validateProfDob = () => {
    if (!profDobEl) return true;
    const msg = validateDobValue(profDobEl.value);
    if (profDobErrEl) profDobErrEl.textContent = msg;
    profDobEl.style.borderColor = msg ? "#c62828" : "";
    return !msg;
  };
  profDobEl?.addEventListener("change", validateProfDob);
  profDobEl?.addEventListener("blur", validateProfDob);

  document.getElementById("profileForm")?.addEventListener("submit", async e => {
    e.preventDefault();
    if (!validateProfDob()) {
      showReaderToast(profDobErrEl?.textContent || "Ngày sinh không hợp lệ.", "error");
      profDobEl?.focus();
      return;
    }
    const user = getReaderSession();
    const reader = (db.readers || []).find(r => r.id === user?.readerId);
    if (!reader) return;
    try {
      await apiRequest(`/Readers/${reader.id}`, {
        method: "PUT",
        body: JSON.stringify({
          ...reader,
          name: document.getElementById("profName").value.trim(),
          phone: document.getElementById("profPhone").value.trim(),
          dob: profDobEl?.value || "",
          email: document.getElementById("profEmail").value.trim()
        })
      });
      showReaderToast("Cập nhật thông tin cá nhân thành công!");
      await syncDatabaseFromApi();
    } catch (err) {
      showReaderToast(err.message, "error");
    }
  });

  // Modal Mượn / Đặt giữ chỗ
  const modalLoanDateEl = document.getElementById("modalLoanDate");
  const modalDueDateEl = document.getElementById("modalDueDate");
  const modalDateErrEl = document.getElementById("modalDateError");

  const clearModalDateError = () => {
    if (modalLoanDateEl) modalLoanDateEl.style.borderColor = "";
    if (modalDueDateEl) modalDueDateEl.style.borderColor = "";
    if (modalDateErrEl) modalDateErrEl.textContent = "";
  };

  const showModalDateError = (result) => {
    clearModalDateError();
    if (result.field === "borrow" && modalLoanDateEl) {
      modalLoanDateEl.style.borderColor = "#c62828";
      modalLoanDateEl.focus();
    } else if (result.field === "due" && modalDueDateEl) {
      modalDueDateEl.style.borderColor = "#c62828";
      modalDueDateEl.focus();
    }
    if (modalDateErrEl) modalDateErrEl.textContent = result.message;
    showReaderToast(result.message, "error");
  };

  modalLoanDateEl?.addEventListener("change", () => {
    clearModalDateError();
    const borrowVal = modalLoanDateEl.value;
    if (modalDueDateEl) modalDueDateEl.min = addDaysISO(borrowVal || getLocalTodayISO(), 1);
    if (borrowVal && isValidISODate(borrowVal)) {
      if (borrowVal < getLocalTodayISO()) {
        showModalDateError({ field: "borrow", message: "Ngày mượn không được chọn ngày trong quá khứ." });
        return;
      }
      if (modalDueDateEl && (!modalDueDateEl.value || modalDueDateEl.value <= borrowVal)) {
        const nextMinDue = addDaysISO(borrowVal, 1);
        modalDueDateEl.value = nextMinDue;
        if (modalDateErrEl) {
          modalDateErrEl.textContent = `Ngày hẹn trả đã tự động cập nhật thành ${formatDate(nextMinDue)} (sau ngày mượn ít nhất 1 ngày).`;
        }
        showReaderToast(`Ngày hẹn trả đã tự động đẩy lên ${formatDate(nextMinDue)}.`);
      }
    }
  });

  modalDueDateEl?.addEventListener("change", () => {
    clearModalDateError();
    const result = validateBorrowReturnDates(modalLoanDateEl?.value, modalDueDateEl.value);
    if (!result.valid) {
      showModalDateError(result);
    }
  });

  document.getElementById("modalCloseBtn")?.addEventListener("click", () => {
    document.getElementById("bookModal")?.classList.remove("open");
  });
  document.getElementById("bookModal")?.addEventListener("click", e => {
    if (e.target.id === "bookModal") e.target.classList.remove("open");
  });
  document.getElementById("modalActionBtn")?.addEventListener("click", async () => {
    if (!activeModalBookId) return;
    const user = getReaderSession();
    const book = (db.books || []).find(b => b.id === activeModalBookId);
    if (!user?.readerId || !book) return;

    try {
      if (book.quantity > 0) {
        clearModalDateError();
        const borrowDate = modalLoanDateEl?.value || "";
        const dueDate = modalDueDateEl?.value || "";
        const dateResult = validateBorrowReturnDates(borrowDate, dueDate);
        if (!dateResult.valid) {
          showModalDateError(dateResult);
          return;
        }
        await apiRequest("/Loans", {
          method: "POST",
          body: JSON.stringify({
            readerId: user.readerId,
            bookId: book.id,
            borrowDate,
            dueDate
          })
        });
        showReaderToast(`Mượn sách "${book.name}" thành công!`);
      } else {
        await apiRequest("/Books/reservations", {
          method: "POST",
          body: JSON.stringify({ bookId: book.id, readerId: user.readerId })
        });
        showReaderToast(`Đặt giữ chỗ sách "${book.name}" thành công!`);
      }
      document.getElementById("bookModal")?.classList.remove("open");
      await syncDatabaseFromApi();
    } catch (err) {
      showReaderToast(err.message, "error");
    }
  });

  document.getElementById("readerToastClose")?.addEventListener("click", () => {
    document.getElementById("readerToast").className = "toast";
  });

  renderReaderHome();
});