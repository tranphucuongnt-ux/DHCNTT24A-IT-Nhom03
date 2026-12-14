let publicCategory = "";
let publicSearch = "";

function showToast(message) {
  const toast = document.getElementById("toastNotification");
  const msgEl = document.getElementById("toastMessage");
  if (!toast || !msgEl) return;
  msgEl.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.add("hidden"), 3200);
}

function renderAdminStats() {
  const totalBooksEl = document.getElementById("totalBooks");
  const totalReadersEl = document.getElementById("totalReaders");
  const totalLoansEl = document.getElementById("totalLoans");
  const totalReturnsEl = document.getElementById("totalReturns");
  if (!totalBooksEl && !totalReadersEl && !totalLoansEl && !totalReturnsEl) return;

  const books = db.books || [];
  const readers = db.readers || [];
  const loans = db.loans || [];
  const returns = db.returns || [];

  if (totalBooksEl) totalBooksEl.textContent = db.statistics?.totalCopies ?? books.reduce((sum, b) => sum + Number(b.quantity || 0), 0);
  if (totalReadersEl) totalReadersEl.textContent = readers.length;
  if (totalLoansEl) totalLoansEl.textContent = loans.filter(l => !l.returned).length;
  if (totalReturnsEl) totalReturnsEl.textContent = returns.length;
}

function renderPublicAuthArea() {
  const area = document.getElementById("publicAuthArea");
  if (!area || typeof getSession !== "function") return;
  const s = getSession();
  if (!s) return;

  const targetUrl = s.role === "admin" ? "admin.html" : "reader-home.html";
  const label = s.role === "admin" ? "Trang quản trị" : `👤 ${escapeHTML(s.name || s.username)}`;
  area.innerHTML = `
    <a href="${targetUrl}" class="user">${label}</a>
    <button type="button" class="auth-logout" onclick="logout()">Đăng xuất</button>`;
}

function renderHeroHighlights() {
  const wrap = document.getElementById("heroHighlights");
  if (!wrap) return;
  const books = (db.books || []).slice(0, 3);
  if (!books.length) {
    wrap.innerHTML = `<div class="art-item"><span>Đang tải dữ liệu kho sách...</span></div>`;
    return;
  }

  wrap.innerHTML = books.map((b, idx) => `
    <div class="art-item" style="cursor:pointer" onclick="openPublicBookModal('${encodeURIComponent(b.id)}')">
      <div style="display:flex;align-items:center;gap:12px;min-width:0">
        <div class="art-code ${idx === 1 ? "amber" : ""}">${escapeHTML(b.id)}</div>
        <div style="min-width:0">
          <div style="font-weight:700;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHTML(b.name)}</div>
          <div style="font-size:12px;color:rgba(255,255,255,.78);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHTML(b.author)}</div>
        </div>
      </div>
      <span class="art-status">${b.quantity > 0 ? `Còn ${b.quantity}` : "Hết sách"}</span>
    </div>`).join("");
}

function renderBooks() {
  const grid = document.getElementById("booksGrid");
  if (!grid) return;

  renderHeroHighlights();

  const books = db.books || [];
  const categories = [...new Set(books.map(b => b.category).filter(Boolean))];
  const filtersEl = document.getElementById("categoryFilters");
  if (filtersEl) {
    filtersEl.innerHTML = [`<button type="button" class="cat-btn ${!publicCategory ? "active" : ""}" data-cat="">Tất cả</button>`]
      .concat(categories.map(c => `<button type="button" class="cat-btn ${publicCategory === c ? "active" : ""}" data-cat="${escapeHTML(c)}">${escapeHTML(c)}</button>`))
      .join("");
    filtersEl.querySelectorAll(".cat-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        publicCategory = btn.dataset.cat;
        renderBooks();
      });
    });
  }

  const kw = publicSearch.trim().toLocaleLowerCase("vi");
  const filtered = books.filter(b => {
    const matchCat = !publicCategory || b.category === publicCategory;
    const matchKw = !kw || [b.id, b.name, b.author, b.category].some(v => String(v || "").toLocaleLowerCase("vi").includes(kw));
    return matchCat && matchKw;
  });

  const banner = document.getElementById("searchStatusBanner");
  const bannerText = document.getElementById("searchStatusText");
  if (banner && bannerText) {
    if (publicCategory || kw) {
      banner.classList.remove("hidden");
      const parts = [];
      if (publicCategory) parts.push(`Thể loại: "${publicCategory}"`);
      if (kw) parts.push(`Từ khóa: "${publicSearch.trim()}"`);
      bannerText.textContent = `Đang hiển thị ${filtered.length} đầu sách (${parts.join(" • ")})`;
    } else {
      banner.classList.add("hidden");
    }
  }

  const emptyEl = document.getElementById("emptyState");
  if (!filtered.length) {
    grid.innerHTML = "";
    emptyEl?.classList.remove("hidden");
    return;
  }

  emptyEl?.classList.add("hidden");
  grid.innerHTML = filtered.map(b => {
    const hasStock = Number(b.quantity || 0) > 0;
    const hasCover = b.cover && String(b.cover).trim();
    return `
      <article class="book-card">
        <div class="book-cover">
          ${hasCover ? `<img class="real-cover" src="${escapeHTML(b.cover)}" alt="${escapeHTML(b.name)}">` : ""}
          <div class="book-cover-scrim"></div>
          <div class="book-spine"></div>
          <div class="book-cover-circle"></div>
          <div class="book-cover-top">
            <span class="book-code-pill">${escapeHTML(b.id)}</span>
            <span class="book-year">${b.year || ""}</span>
          </div>
          <div class="book-cover-mid">
            <p class="book-cover-cat">${escapeHTML(b.category)}</p>
            <h3 class="book-cover-title">${escapeHTML(b.name)}</h3>
          </div>
          <div class="book-cover-author">${escapeHTML(b.author)}</div>
        </div>
        <div class="book-body">
          <div>
            <div class="book-badges">
              <span class="stock-badge ${hasStock ? "avail" : "empty"}">${hasStock ? `Còn ${b.quantity} quyển` : "Tạm hết"}</span>
              <span class="book-id-label">${escapeHTML(b.category)}</span>
            </div>
            <h4 class="book-name" title="${escapeHTML(b.name)}">${escapeHTML(b.name)}</h4>
            <p class="book-sub">${escapeHTML(b.author)}</p>
          </div>
          <button type="button" class="book-btn" onclick="openPublicBookModal('${encodeURIComponent(b.id)}')">Xem chi tiết &amp; Mượn</button>
        </div>
      </article>`;
  }).join("");
}

function openPublicBookModal(encodedId) {
  const id = decodeURIComponent(encodedId);
  const book = (db.books || []).find(b => b.id === id);
  const modal = document.getElementById("bookModal");
  const body = document.getElementById("bookModalBody");
  if (!book || !modal || !body) return;

  const hasStock = Number(book.quantity || 0) > 0;
  const session = typeof getSession === "function" ? getSession() : null;
  const hasCover = book.cover && String(book.cover).trim();

  body.innerHTML = `
    <div class="modal-detail-grid">
      <div class="book-cover" style="border-radius:16px;height:250px">
        ${hasCover ? `<img class="real-cover" src="${escapeHTML(book.cover)}" alt="${escapeHTML(book.name)}">` : ""}
        <div class="book-cover-scrim"></div>
        <div class="book-spine"></div>
        <div class="book-cover-top">
          <span class="book-code-pill">${escapeHTML(book.id)}</span>
          <span class="book-year">${book.year || ""}</span>
        </div>
        <div class="book-cover-mid">
          <p class="book-cover-cat">${escapeHTML(book.category)}</p>
          <h3 class="book-cover-title">${escapeHTML(book.name)}</h3>
        </div>
        <div class="book-cover-author">${escapeHTML(book.author)}</div>
      </div>
      <div>
        <span class="stock-badge ${hasStock ? "avail" : "empty"}">${hasStock ? `Còn ${book.quantity} quyển trong kho` : "Tạm hết bản sao"}</span>
        <h2 style="margin:10px 0 6px;color:var(--slate-900);font-size:22px">${escapeHTML(book.name)}</h2>
        <p style="margin:0 0 12px;font-size:14px;color:var(--slate-600)">Tác giả: <strong>${escapeHTML(book.author)}</strong> • Thể loại: <strong>${escapeHTML(book.category)}</strong> • Năm XB: <strong>${book.year || "-"}</strong></p>
        ${(book.description || "").trim() ? `<p style="margin:0 0 18px;font-size:14px;color:var(--slate-600);line-height:1.6">${escapeHTML(book.description.trim())}</p>` : ""}
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          ${session && session.role === "reader"
            ? `<button type="button" class="cta-primary" style="border:0;cursor:pointer" onclick="handlePublicBookAction('${encodeURIComponent(book.id)}')">${hasStock ? "Mượn sách ngay" : "Đặt giữ chỗ"}</button>`
            : `<a href="login.html" class="cta-primary">${hasStock ? "Đăng nhập để mượn sách" : "Đăng nhập để giữ chỗ"}</a>`}
        </div>
      </div>
    </div>`;

  modal.classList.remove("hidden");
}

async function handlePublicBookAction(encodedId) {
  const id = decodeURIComponent(encodedId);
  const book = (db.books || []).find(b => b.id === id);
  const session = typeof getSession === "function" ? getSession() : null;
  if (!book || !session?.readerId) {
    location.href = "login.html";
    return;
  }

  try {
    if (Number(book.quantity || 0) > 0) {
      await apiRequest("/Loans", {
        method: "POST",
        body: JSON.stringify({ readerId: session.readerId, bookId: book.id })
      });
      showToast(`Mượn sách "${book.name}" thành công!`);
    } else {
      await apiRequest("/Books/reservations", {
        method: "POST",
        body: JSON.stringify({ bookId: book.id, readerId: session.readerId })
      });
      showToast(`Đặt giữ chỗ "${book.name}" thành công!`);
    }
    document.getElementById("bookModal")?.classList.add("hidden");
    await syncDatabaseFromApi();
  } catch (err) {
    showToast(err.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  renderAdminStats();
  renderPublicAuthArea();
  renderBooks();

  const headerSearch = document.getElementById("headerSearchInput");
  const mobileSearch = document.getElementById("mobileSearchInput");
  const clearBtn = document.getElementById("clearSearchBtn");

  const applySearch = val => {
    publicSearch = val;
    if (headerSearch && headerSearch.value !== val) headerSearch.value = val;
    if (mobileSearch && mobileSearch.value !== val) mobileSearch.value = val;
    clearBtn?.classList.toggle("hidden", !val.trim());
    renderBooks();
  };

  headerSearch?.addEventListener("input", e => applySearch(e.target.value));
  mobileSearch?.addEventListener("input", e => applySearch(e.target.value));
  clearBtn?.addEventListener("click", () => applySearch(""));

  const resetFilters = () => {
    publicCategory = "";
    applySearch("");
  };
  document.getElementById("resetFilterBtn")?.addEventListener("click", resetFilters);
  document.getElementById("emptyResetBtn")?.addEventListener("click", resetFilters);

  document.getElementById("navFocusSearch")?.addEventListener("click", () => {
    setTimeout(() => headerSearch?.focus(), 120);
  });

  document.getElementById("closeBookModalBtn")?.addEventListener("click", () => {
    document.getElementById("bookModal")?.classList.add("hidden");
  });
  document.getElementById("bookModal")?.addEventListener("click", e => {
    if (e.target.id === "bookModal") e.target.classList.add("hidden");
  });
});
