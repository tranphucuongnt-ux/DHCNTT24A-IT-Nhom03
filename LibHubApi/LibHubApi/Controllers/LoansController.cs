using System.Globalization;
using LibHubApi.Data;
using LibHubApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace LibHubApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class LoansController : ControllerBase
    {
        private readonly LibraryDbContext _db;
        public const int MaxBooksPerReader = 5;
        public const decimal DailyFineRate = 5000m;
        public const decimal RenewalFee = 10000m;

        public LoansController(LibraryDbContext db) => _db = db;

        public record CreateLoanRequest(string ReaderId, string BookId, string? BorrowDate, string? DueDate);

        [HttpGet]
        public IActionResult GetAllLoans() => Ok(_db.Loans.OrderByDescending(l => l.Id).ToList());

        [HttpGet("returns")]
        public IActionResult GetReturnHistory() => Ok(_db.ReturnRecords.OrderByDescending(r => r.Id).ToList());

        [HttpPost]
        public IActionResult BorrowBook([FromBody] CreateLoanRequest req)
        {
            var reader = _db.Readers.Find(req.ReaderId);
            if (reader == null)
                return NotFound(new { message = "Không tìm thấy bạn đọc." });

            if (DateTime.TryParse(reader.CardExpiryDate, out var expiry) && expiry.Date < DateTime.Today)
                return BadRequest(new { message = $"Thẻ bạn đọc {reader.Id} đã hết hạn ngày {reader.CardExpiryDate}. Không thể mượn sách." });

            int activeLoans = _db.Loans.Count(l => l.ReaderId == req.ReaderId && !l.Returned);
            if (activeLoans >= MaxBooksPerReader)   
                return BadRequest(new { message = $"Vi phạm quy định: Mỗi bạn đọc chỉ được mượn tối đa {MaxBooksPerReader} cuốn sách cùng lúc." });

            var book = _db.Books.Find(req.BookId);
            if (book == null)
                return NotFound(new { message = "Không tìm thấy đầu sách." });

            if (book.Quantity <= 0)
                return BadRequest(new { message = "Sách trong kho đã hết bản sao. Bạn có thể đặt giữ chỗ trước." });

            var borrowDate = string.IsNullOrWhiteSpace(req.BorrowDate) ? DateTime.Today.ToString("yyyy-MM-dd") : req.BorrowDate.Trim();
            var dueDate = string.IsNullOrWhiteSpace(req.DueDate) ? DateTime.Today.AddDays(14).ToString("yyyy-MM-dd") : req.DueDate.Trim();

            if (!DateTime.TryParseExact(borrowDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedBorrow))
                return BadRequest(new { message = "Ngày mượn không đúng định dạng hợp lệ (yyyy-MM-dd)." });

            if (parsedBorrow.Date < DateTime.Today)
                return BadRequest(new { message = "Ngày mượn không được chọn ngày trong quá khứ." });

            if (!DateTime.TryParseExact(dueDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDue))
                return BadRequest(new { message = "Ngày hẹn trả không đúng định dạng hợp lệ (yyyy-MM-dd)." });

            if (parsedDue.Date <= parsedBorrow.Date)
                return BadRequest(new { message = "Ngày hẹn trả bắt buộc phải sau ngày mượn ít nhất 1 ngày." });

            book.Quantity -= 1;
            var loan = new Loan
            {
                ReaderId = req.ReaderId,
                BookId = req.BookId,
                BorrowDate = borrowDate,
                DueDate = dueDate,
                Returned = false,
                RenewalCount = 0
            };

            _db.Loans.Add(loan);
            _db.SaveChanges();
            return Ok(loan);
        }

        [HttpPost("{id:int}/request-renew")]
        public IActionResult RequestRenewLoan(int id)
        {
            var loan = _db.Loans.Find(id);
            if (loan == null) return NotFound(new { message = "Không tìm thấy phiếu mượn." });
            if (loan.Returned) return BadRequest(new { message = "Phiếu mượn này đã được trả." });
            if (loan.RenewalCount >= 1)
                return BadRequest(new { message = "Mỗi phiếu mượn chỉ được gia hạn tối đa 1 lần." });
            if (loan.RenewalRequested)
                return BadRequest(new { message = "Phiếu mượn này đang chờ quản trị viên duyệt gia hạn." });

            if (DateTime.TryParse(loan.DueDate, out var currentDue) && currentDue.Date < DateTime.Today)
                return BadRequest(new { message = "Phiếu mượn đã quá hạn, không thể yêu cầu gia hạn. Vui lòng trả sách và nộp phạt." });

            using var tx = _db.Database.BeginTransaction();
            loan.RenewalRequested = true;

            var loanTag = $"(Phiếu #{loan.Id})";
            if (!_db.RevenueTransactions.Any(t => t.Type == "Phí gia hạn sách" && t.Description.Contains(loanTag)))
            {
                var acc = _db.UserAccounts.FirstOrDefault(u => u.ReaderId == loan.ReaderId);
                var book = _db.Books.Find(loan.BookId);
                _db.RevenueTransactions.Add(new RevenueTransaction
                {
                    UserId = acc?.Id,
                    ReaderId = loan.ReaderId,
                    Amount = RenewalFee,
                    Type = "Phí gia hạn sách",
                    Description = $"Gia hạn sách (+7 ngày) - Sách: {book?.Name ?? loan.BookId} {loanTag}",
                    CreatedAt = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                });
            }

            _db.SaveChanges();
            tx.Commit();

            return Ok(loan);
        }

        [HttpPost("{id:int}/renew")]
        public IActionResult RenewLoan(int id)
        {
            var loan = _db.Loans.Find(id);
            if (loan == null) return NotFound(new { message = "Không tìm thấy phiếu mượn." });
            if (loan.Returned) return BadRequest(new { message = "Phiếu mượn này đã được trả." });
            if (loan.RenewalCount >= 1)
                return BadRequest(new { message = "Mỗi phiếu mượn chỉ được gia hạn tối đa 1 lần." });

            if (DateTime.TryParse(loan.DueDate, out var currentDue) && currentDue.Date < DateTime.Today)
                return BadRequest(new { message = "Phiếu mượn đã quá hạn, không thể gia hạn. Vui lòng trả sách và nộp phạt." });

            bool hasReservation = _db.BookReservations.Any(r => r.BookId == loan.BookId && r.ReaderId != loan.ReaderId && r.Status == "Pending");
            if (hasReservation)
                return BadRequest(new { message = "Sách đang có bạn đọc khác đặt giữ chỗ, không thể gia hạn." });

            using var tx = _db.Database.BeginTransaction();
            var loanTag = $"(Phiếu #{loan.Id})";
            bool alreadyPaid = loan.RenewalRequested || _db.RevenueTransactions.Any(t => t.Type == "Phí gia hạn sách" && t.Description.Contains(loanTag));

            var baseDate = DateTime.TryParse(loan.DueDate, out var d) ? d : DateTime.Today;
            loan.DueDate = baseDate.AddDays(7).ToString("yyyy-MM-dd");
            loan.RenewalCount += 1;
            loan.RenewalRequested = false;

            if (!alreadyPaid)
            {
                var acc = _db.UserAccounts.FirstOrDefault(u => u.ReaderId == loan.ReaderId);
                var book = _db.Books.Find(loan.BookId);
                _db.RevenueTransactions.Add(new RevenueTransaction
                {
                    UserId = acc?.Id,
                    ReaderId = loan.ReaderId,
                    Amount = RenewalFee,
                    Type = "Phí gia hạn sách",
                    Description = $"Gia hạn sách (+7 ngày) - Sách: {book?.Name ?? loan.BookId} {loanTag}",
                    CreatedAt = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                });
            }

            _db.SaveChanges();
            tx.Commit();

            return Ok(loan);
        }

        [HttpPost("{id:int}/return")]
        public IActionResult ReturnBook(int id)
        {
            var loan = _db.Loans.Find(id);
            if (loan == null) return NotFound(new { message = "Không tìm thấy phiếu mượn." });
            if (loan.Returned) return BadRequest(new { message = "Phiếu mượn này đã trả trước đó." });

            if (DateTime.TryParseExact(loan.BorrowDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var borrowDt)
                && DateTime.Today < borrowDt.Date)
            {
                return BadRequest(new { message = "Ngày trả thực tế không được nhỏ hơn ngày mượn." });
            }

            int overdueDays = 0;
            if (DateTime.TryParse(loan.DueDate, out var due) && DateTime.Today > due.Date)
            {
                overdueDays = (DateTime.Today - due.Date).Days;
            }
            decimal fineAmount = overdueDays * DailyFineRate;

            using var tx = _db.Database.BeginTransaction();
            loan.Returned = true;
            loan.RenewalRequested = false;
            var book = _db.Books.Find(loan.BookId);
            if (book != null)
            {
                book.Quantity += 1;
                BooksController.FulfillPendingReservations(_db, book);
            }

            var record = new ReturnRecord
            {
                LoanId = loan.Id,
                ReaderId = loan.ReaderId,
                BookId = loan.BookId,
                ReturnDate = DateTime.Today.ToString("yyyy-MM-dd"),
                OverdueDays = overdueDays,
                FineAmount = fineAmount
            };

            _db.ReturnRecords.Add(record);
            if (fineAmount > 0)
            {
                var acc = _db.UserAccounts.FirstOrDefault(u => u.ReaderId == loan.ReaderId);
                _db.RevenueTransactions.Add(new RevenueTransaction
                {
                    UserId = acc?.Id,
                    ReaderId = loan.ReaderId,
                    Amount = fineAmount,
                    Type = "Phí phạt trả sách trễ hạn",
                    Description = $"Trả trễ {overdueDays} ngày - Sách: {book?.Name ?? loan.BookId}",
                    CreatedAt = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                });
            }
            _db.SaveChanges();
            tx.Commit();
            return Ok(record);
        }
    }
}