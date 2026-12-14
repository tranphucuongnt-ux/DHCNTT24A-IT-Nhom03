document.addEventListener("DOMContentLoaded", () => {
  renderReturns();
});

function renderReturns() {
  const activeTable = document.getElementById("returnTable");
  const historyTable = document.getElementById("returnedTable");
  const today = getLocalTodayISO();
  const books = db.books || [];
  const readers = db.readers || [];
  const q = (document.getElementById("searchReturn")?.value || "").toLocaleLowerCase("vi");

  if (activeTable) {
    const pending = (db.loans || []).filter(l => {
      if (l.returned) return false;
      const reader = readers.find(r => r.id === l.readerId);
      const book = books.find(b => b.id === l.bookId);
      return [`#${l.id}`, l.id, l.readerId, reader?.name, l.bookId, book?.name].some(v =>
        String(v || "").toLocaleLowerCase("vi").includes(q)
      );
    });
    activeTable.innerHTML = pending.length
      ? pending.map(l => {
          const overdue = l.dueDate && l.dueDate < today;
          const overdueDays = overdue ? Math.max(1, Math.ceil((new Date(today) - new Date(l.dueDate)) / 86400000)) : 0;
          const estimatedFine = overdueDays * 5000;
          const reader = readers.find(r => r.id === l.readerId);
          const book = books.find(b => b.id === l.bookId);
          return `<tr>
            <td>#${l.id}</td>
            <td>${escapeHTML(reader ? `${l.readerId} - ${reader.name}` : l.readerId)}</td>
            <td>${escapeHTML(book ? book.name : l.bookId)}</td>
            <td>${formatDate(l.borrowDate)}</td>
            <td>${formatDate(l.dueDate)}</td>
            <td>${overdue ? `<span style="color:#dc2626;font-weight:700;">Quá hạn ${overdueDays} ngày — Phạt tạm tính ${formatCurrency(estimatedFine)}</span>` : '<span style="color:#16a34a;">Đang mượn</span>'}</td>
            <td><button onclick="confirmReturnBook(${l.id})">Xác nhận trả</button></td>
          </tr>`;
        }).join("")
      : emptyRow(7, "Không có phiếu chờ trả");
  }

  if (historyTable) {
    const records = (db.returns || []).filter(r => {
      const reader = readers.find(x => x.id === r.readerId);
      const book = books.find(b => b.id === r.bookId);
      return [`#${r.loanId}`, r.loanId, r.readerId, reader?.name, r.bookId, book?.name].some(v =>
        String(v || "").toLocaleLowerCase("vi").includes(q)
      );
    });
    historyTable.innerHTML = records.length
      ? records.map(r => {
          const reader = readers.find(x => x.id === r.readerId);
          const book = books.find(b => b.id === r.bookId);
          return `<tr>
          <td>#${r.loanId}</td>
          <td>${escapeHTML(reader ? `${r.readerId} - ${reader.name}` : r.readerId)}</td>
          <td>${escapeHTML(book ? book.name : r.bookId)}</td>
          <td>${formatDate(r.returnDate)}</td>
          <td>${r.overdueDays > 0 ? `<span style="color:#dc2626;font-weight:700;">Trễ ${r.overdueDays} ngày — Phạt ${formatCurrency(r.fineAmount)}</span>` : '<span style="color:#16a34a;">Đúng hạn (0 đ)</span>'}</td>
        </tr>`;
        }).join("")
      : emptyRow(5, "Chưa có lịch sử trả sách");
  }
}

async function confirmReturnBook(loanId) {
  const loan = (db.loans || []).find(l => l.id === loanId);
  const today = getLocalTodayISO();
  if (loan && loan.borrowDate && today < loan.borrowDate) {
    alert("Ngày trả thực tế không được nhỏ hơn ngày mượn.");
    return;
  }
  if (loan && loan.dueDate && loan.dueDate < today) {
    const overdueDays = Math.max(1, Math.ceil((new Date(today) - new Date(loan.dueDate)) / 86400000));
    const estimatedFine = overdueDays * 5000;
    if (!confirm(`Trễ ${overdueDays} ngày - Thu phí phạt ${formatCurrency(estimatedFine)}.\nXác nhận trả sách và ghi nhận doanh thu?`)) {
      return;
    }
  }
  try {
    const res = await apiRequest(`/Loans/${loanId}/return`, { method: "POST" });
    if (res.overdueDays > 0) {
      alert(`Trả sách thành công! Trễ ${res.overdueDays} ngày — Thu phí phạt: ${formatCurrency(res.fineAmount)}`);
    } else {
      alert("Trả sách đúng hạn thành công!");
    }
    await syncDatabaseFromApi();
  } catch (err) {
    alert(err.message);
  }
}