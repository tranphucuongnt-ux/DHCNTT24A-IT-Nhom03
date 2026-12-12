using System.Text.RegularExpressions;
using LibHubApi.Data;
using LibHubApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace LibHubApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class BooksController : ControllerBase
    {
        private readonly LibraryDbContext _db;
        public BooksController(LibraryDbContext db) => _db = db;

        public record ReserveBookRequest(string BookId, string ReaderId);

        [HttpGet]
        public IActionResult GetAll() => Ok(_db.Books.OrderBy(b => b.Id).ToList());

        [HttpPost]
        public IActionResult Create([FromBody] Book book)
        {
            book.Id = (book.Id ?? string.Empty).Trim();
            book.Name = (book.Name ?? string.Empty).Trim();
            book.Author = (book.Author ?? string.Empty).Trim();
            book.Category = (book.Category ?? string.Empty).Trim();

            if (string.IsNullOrWhiteSpace(book.Id) || string.IsNullOrWhiteSpace(book.Name)
                || string.IsNullOrWhiteSpace(book.Author) || string.IsNullOrWhiteSpace(book.Category))
                return BadRequest(new { message = "Vui lòng điền đầy đủ thông tin sách trước khi lưu." });
            if (!Regex.IsMatch(book.Id, @"^S0\d+$"))
                return BadRequest(new { message = "Mã sách bắt buộc phải có dạng S0... (ví dụ: S001) và không chứa ký tự khác." });
            if (book.Year <= 1500 || book.Year > DateTime.Today.Year)
                return BadRequest(new { message = "Năm xuất bản phải là số nguyên trên năm 1500 (không âm, không chứa chữ cái hay ký tự đặc biệt)." });
            if (book.Quantity < 0)
                return BadRequest(new { message = "Số lượng phải là số nguyên không âm (không chứa chữ cái hay ký tự đặc biệt)." });
            if (_db.Books.Any(b => b.Id == book.Id))
                return BadRequest(new { message = $"Mã sách '{book.Id}' đã tồn tại." });

            _db.Books.Add(book);
            _db.SaveChanges();
            return Ok(book);
        }

        [HttpPut("{id}")]
        public IActionResult Update(string id, [FromBody] Book updated)
        {
            var book = _db.Books.Find(id);
            if (book == null) return NotFound(new { message = "Không tìm thấy sách." });

            updated.Name = (updated.Name ?? string.Empty).Trim();
            updated.Author = (updated.Author ?? string.Empty).Trim();
            updated.Category = (updated.Category ?? string.Empty).Trim();

            if (string.IsNullOrWhiteSpace(updated.Name) || string.IsNullOrWhiteSpace(updated.Author)
                || string.IsNullOrWhiteSpace(updated.Category))
                return BadRequest(new { message = "Vui lòng điền đầy đủ thông tin sách trước khi lưu." });
            if (updated.Year <= 1500 || updated.Year > DateTime.Today.Year)
                return BadRequest(new { message = "Năm xuất bản phải là số nguyên trên năm 1500 (không âm, không chứa chữ cái hay ký tự đặc biệt)." });
            if (updated.Quantity < 0)
                return BadRequest(new { message = "Số lượng phải là số nguyên không âm (không chứa chữ cái hay ký tự đặc biệt)." });

            using var tx = _db.Database.BeginTransaction();
            book.Name = updated.Name;
            book.Author = updated.Author;
            book.Category = updated.Category;
            book.Year = updated.Year;
            book.Quantity = updated.Quantity;
            book.Description = updated.Description;
            book.Cover = updated.Cover;
            FulfillPendingReservations(_db, book);
            _db.SaveChanges();
            tx.Commit();
            return Ok(book);
        }

        internal static void FulfillPendingReservations(LibraryDbContext db, Book book)
        {
            if (book.Quantity <= 0) return;

            var pending = db.BookReservations
                .Where(r => r.BookId == book.Id && r.Status == "Pending")
                .OrderBy(r => r.Id)
                .ToList();

            if (!pending.Any()) return;

            var todayStr = DateTime.Today.ToString("yyyy-MM-dd");
            var dueStr = DateTime.Today.AddDays(14).ToString("yyyy-MM-dd");
            var addedLoansByReader = new Dictionary<string, int>();

            foreach (var reservation in pending)
            {
                if (book.Quantity <= 0) break;

                var reader = db.Readers.Find(reservation.ReaderId);
                if (reader == null)
                {
                    reservation.Status = "Cancelled";
                    continue;
                }

                int existingActiveLoans = db.Loans.Count(l => l.ReaderId == reservation.ReaderId && !l.Returned);
                int batchAdded = addedLoansByReader.GetValueOrDefault(reservation.ReaderId, 0);
                int activeLoans = existingActiveLoans + batchAdded;

                if (activeLoans >= LoansController.MaxBooksPerReader)
                {
                    reservation.Status = "Cancelled";
                    db.ReaderNotifications.Add(new ReaderNotification
                    {
                        ReaderId = reservation.ReaderId,
                        Message = $"Yêu cầu đặt giữ chỗ sách \"{book.Name}\" ({book.Id}) bị huỷ tự động do bạn đã đạt giới hạn mượn tối đa {LoansController.MaxBooksPerReader} quyển sách.",
                        Type = "warning",
                        CreatedDate = todayStr,
                        IsRead = false
                    });
                    continue;
                }

                if (DateTime.TryParse(reader.CardExpiryDate, out var expiry) && expiry.Date < DateTime.Today)
                {
                    reservation.Status = "Cancelled";
                    db.ReaderNotifications.Add(new ReaderNotification
                    {
                        ReaderId = reservation.ReaderId,
                        Message = $"Yêu cầu đặt giữ chỗ sách \"{book.Name}\" ({book.Id}) bị huỷ tự động do thẻ bạn đọc đã hết hạn.",
                        Type = "warning",
                        CreatedDate = todayStr,
                        IsRead = false
                    });
                    continue;
                }

                book.Quantity -= 1;
                addedLoansByReader[reservation.ReaderId] = batchAdded + 1;
                db.Loans.Add(new Loan
                {
                    ReaderId = reservation.ReaderId,
                    BookId = book.Id,
                    BorrowDate = todayStr,
                    DueDate = dueStr,
                    Returned = false,
                    RenewalCount = 0
                });
                reservation.Status = "Fulfilled";
                db.ReaderNotifications.Add(new ReaderNotification
                {
                    ReaderId = reservation.ReaderId,
                    Message = $"Sách đặt giữ chỗ \"{book.Name}\" ({book.Id}) đã có hàng và hệ thống đã tự động tạo phiếu mượn cho bạn (hạn trả {dueStr}).",
                    Type = "success",
                    CreatedDate = todayStr,
                    IsRead = false
                });
            }
        }

        [HttpDelete("{id}")]
        public IActionResult Delete(string id)
        {
            var book = _db.Books.Find(id);
            if (book == null) return NotFound(new { message = "Không tìm thấy sách." });
            if (_db.Loans.Any(l => l.BookId == id && !l.Returned))
                return BadRequest(new { message = "Không thể xóa đầu sách đang có bạn đọc mượn." });

            _db.Books.Remove(book);
            _db.SaveChanges();
            return Ok();
        }

        // Chức năng mở rộng: Đặt giữ chỗ sách trước (Book Reservation)
        [HttpGet("reservations")]
        public IActionResult GetReservations() =>
            Ok(_db.BookReservations.OrderByDescending(r => r.Id).ToList());

        [HttpPost("reservations")]
        public IActionResult ReserveBook([FromBody] ReserveBookRequest req)
        {
            var book = _db.Books.Find(req.BookId);
            if (book == null) return NotFound(new { message = "Không tìm thấy sách." });

            var reader = _db.Readers.Find(req.ReaderId);
            if (reader == null) return NotFound(new { message = "Không tìm thấy bạn đọc." });

            if (book.Quantity > 0)
                return BadRequest(new { message = "Sách vẫn còn trong kho, bạn có thể mượn trực tiếp mà không cần đặt giữ chỗ." });

            bool alreadyReserved = _db.BookReservations.Any(r =>
                r.BookId == req.BookId && r.ReaderId == req.ReaderId && r.Status == "Pending");
            if (alreadyReserved)
                return BadRequest(new { message = "Bạn đọc đã đặt giữ chỗ cuốn sách này rồi." });

            var reservation = new BookReservation
            {
                BookId = req.BookId,
                ReaderId = req.ReaderId,
                ReservedDate = DateTime.Today.ToString("yyyy-MM-dd"),
                Status = "Pending"
            };
            _db.BookReservations.Add(reservation);
            _db.SaveChanges();
            return Ok(reservation);
        }

        [HttpDelete("reservations/{id:int}")]
        public IActionResult CancelReservation(int id)
        {
            var item = _db.BookReservations.Find(id);
            if (item == null) return NotFound(new { message = "Không tìm thấy phiếu đặt giữ chỗ." });

            item.Status = "Cancelled";
            _db.SaveChanges();
            return Ok(item);
        }
    }
}