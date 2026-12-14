using System.Globalization;
using System.Text.RegularExpressions;
using LibHubApi.Data;
using LibHubApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace LibHubApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ReadersController : ControllerBase
    {
        private readonly LibraryDbContext _db;
        public ReadersController(LibraryDbContext db) => _db = db;

        [HttpGet]
        public IActionResult GetAll() => Ok(_db.Readers.OrderBy(r => r.Id).ToList());

        [HttpPost]
        public IActionResult Create([FromBody] Reader reader)
        {
            reader.Id = (reader.Id ?? string.Empty).Trim();
            reader.Name = (reader.Name ?? string.Empty).Trim();
            reader.Dob = (reader.Dob ?? string.Empty).Trim();
            reader.Phone = (reader.Phone ?? string.Empty).Trim();
            reader.Email = (reader.Email ?? string.Empty).Trim();

            var validationError = ValidateReaderFields(reader.Id, reader.Name, reader.Dob, reader.Phone, reader.Email, checkIdFormat: true);
            if (validationError != null)
                return BadRequest(new { message = validationError });
            if (_db.Readers.Any(r => r.Id == reader.Id))
                return BadRequest(new { message = "Mã độc giả này đã tồn tại trong hệ thống." });

            if (string.IsNullOrWhiteSpace(reader.CardQrCode))
                reader.CardQrCode = $"LIBHUB-QR-{reader.Id}";
            if (string.IsNullOrWhiteSpace(reader.CardExpiryDate))
                reader.CardExpiryDate = DateTime.Today.AddYears(1).ToString("yyyy-MM-dd");

            _db.Readers.Add(reader);
            _db.SaveChanges();
            return Ok(reader);
        }

        [HttpPut("{id}")]
        public IActionResult Update(string id, [FromBody] Reader updated)
        {
            var reader = _db.Readers.Find(id);
            if (reader == null) return NotFound(new { message = "Không tìm thấy độc giả." });

            updated.Name = (updated.Name ?? string.Empty).Trim();
            updated.Dob = (updated.Dob ?? string.Empty).Trim();
            updated.Phone = (updated.Phone ?? string.Empty).Trim();
            updated.Email = (updated.Email ?? string.Empty).Trim();

            var validationError = ValidateReaderFields(reader.Id, updated.Name, updated.Dob, updated.Phone, updated.Email, checkIdFormat: false);
            if (validationError != null)
                return BadRequest(new { message = validationError });

            reader.Name = updated.Name;
            reader.Phone = updated.Phone;
            reader.Dob = updated.Dob;
            reader.Email = updated.Email;
            if (!string.IsNullOrWhiteSpace(updated.CardExpiryDate))
                reader.CardExpiryDate = updated.CardExpiryDate;

            _db.SaveChanges();
            return Ok(reader);
        }

        // Chức năng mở rộng: Gia hạn thời hạn thẻ bạn đọc & xác thực mã QR
        [HttpPost("{id}/renew-card")]
        public IActionResult RenewCard(string id)
        {
            var reader = _db.Readers.Find(id);
            if (reader == null) return NotFound(new { message = "Không tìm thấy độc giả." });

            var baseDate = DateTime.TryParse(reader.CardExpiryDate, out var exp) && exp > DateTime.Today
                ? exp
                : DateTime.Today;

            reader.CardExpiryDate = baseDate.AddYears(1).ToString("yyyy-MM-dd");
            reader.CardQrCode = $"LIBHUB-QR-{reader.Id}";

            var account = _db.UserAccounts.FirstOrDefault(u => u.ReaderId == reader.Id);
            _db.RevenueTransactions.Add(new RevenueTransaction
            {
                UserId = account?.Id,
                ReaderId = reader.Id,
                Amount = 10000m,
                Type = "Phí gia hạn thẻ độc giả",
                Description = "Thanh toán gia hạn thẻ độc giả",
                CreatedAt = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
            });

            _db.SaveChanges();
            return Ok(reader);
        }

        [HttpGet("verify-qr/{qrCode}")]
        public IActionResult VerifyQrCard(string qrCode)
        {
            var reader = _db.Readers.FirstOrDefault(r => r.CardQrCode == qrCode);
            if (reader == null) return NotFound(new { valid = false, message = "Mã QR thẻ bạn đọc không hợp lệ." });

            bool isExpired = DateTime.TryParse(reader.CardExpiryDate, out var exp) && exp.Date < DateTime.Today;
            return Ok(new
            {
                valid = !isExpired,
                readerId = reader.Id,
                name = reader.Name,
                cardExpiryDate = reader.CardExpiryDate,
                message = isExpired ? "Thẻ bạn đọc đã hết hạn!" : "Thẻ bạn đọc hợp lệ."
            });
        }

        [HttpDelete("{id}")]
        public IActionResult Delete(string id)
        {
            var reader = _db.Readers.Find(id);
            if (reader == null) return NotFound(new { message = "Không tìm thấy độc giả." });
            if (_db.Loans.Any(l => l.ReaderId == id && !l.Returned))
                return BadRequest(new { message = "Không thể xóa độc giả đang mượn sách." });

            _db.Readers.Remove(reader);
            _db.SaveChanges();
            return Ok();
        }

        [HttpGet("{id}/notifications")]
        public IActionResult GetNotifications(string id)
        {
            var list = _db.ReaderNotifications
                .Where(n => n.ReaderId == id && !n.IsRead)
                .OrderByDescending(n => n.Id)
                .ToList();
            return Ok(list);
        }

        private static string? ValidateReaderFields(string id, string name, string dob, string phone, string email, bool checkIdFormat)
        {
            if (checkIdFormat && !Regex.IsMatch(id, @"^DG0\d+$"))
                return "Mã độc giả bắt buộc phải có dạng DG0... (ví dụ: DG001) và không chứa ký tự khác.";
            if (string.IsNullOrWhiteSpace(name) || !Regex.IsMatch(name, @"^[\p{L}\s]+$"))
                return "Họ và tên không được để trống, không được chứa chữ số hoặc ký tự đặc biệt.";
            if (string.IsNullOrWhiteSpace(dob) || !DateTime.TryParseExact(dob, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDob)
                || parsedDob.Year <= 1500 || parsedDob.Date > DateTime.Today)
                return "Ngày sinh không hợp lệ (năm sinh phải trên năm 1500 và không được vượt quá ngày hiện tại).";
            if (!Regex.IsMatch(phone, @"^\d{10}$"))
                return "Số điện thoại phải bao gồm đúng 10 chữ số.";
            if (!Regex.IsMatch(email, @"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$"))
                return "Email không đúng cú pháp (ví dụ hợp lệ: example@gmail.com).";
            return null;
        }

        [HttpPost("{id}/notifications/read")]
        public IActionResult MarkNotificationsRead(string id)
        {
            var unread = _db.ReaderNotifications.Where(n => n.ReaderId == id && !n.IsRead).ToList();
            foreach (var n in unread) n.IsRead = true;
            _db.SaveChanges();
            return Ok();
        }
    }
}