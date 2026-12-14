using LibHubApi.Data;
using LibHubApi.Models;
using Microsoft.AspNetCore.Mvc;
using System.Globalization;
using System.Security.Cryptography;
using System.Text.RegularExpressions;

namespace LibHubApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly LibraryDbContext _db;
        private readonly IConfiguration? _config;

        public AuthController(LibraryDbContext db, IConfiguration? config = null)
        {
            _db = db;
            _config = config;
        }

        public record LoginRequest(string Username, string Password);
        public record RegisterRequest(string Name, string Phone, string Dob, string Email, string Username, string Password);
        public record ForgotPasswordEmailRequest(string Email);
        public record VerifyOtpRequest(string Email, string Otp);
        public record ResetPasswordRequest(string Email, string Otp, string NewPassword);

        [HttpPost("login")]
        public IActionResult Login([FromBody] LoginRequest req)
        {
            var acc = _db.UserAccounts.FirstOrDefault(u => u.Username == req.Username && u.Password == req.Password);
            if (acc == null) return Unauthorized(new { message = "Tên đăng nhập hoặc mật khẩu không đúng." });

            var reader = acc.ReaderId != null ? _db.Readers.Find(acc.ReaderId) : null;
            return Ok(new
            {
                username = acc.Username,
                role = acc.Role,
                readerId = acc.ReaderId,
                name = reader?.Name ?? "Quản trị viên",
                cardQrCode = reader?.CardQrCode,
                cardExpiryDate = reader?.CardExpiryDate
            });
        }

        [HttpPost("register")]
        public IActionResult Register([FromBody] RegisterRequest req)
        {
            var name = (req.Name ?? string.Empty).Trim();
            var phone = (req.Phone ?? string.Empty).Trim();
            var dob = (req.Dob ?? string.Empty).Trim();
            var email = (req.Email ?? string.Empty).Trim();
            var username = (req.Username ?? string.Empty).Trim();
            var password = req.Password ?? string.Empty;

            if (string.IsNullOrWhiteSpace(name) || !Regex.IsMatch(name, @"^[\p{L}\s]+$"))
                return BadRequest(new { message = "Họ và tên không được để trống, không được chứa số hoặc ký tự đặc biệt." });

            if (!Regex.IsMatch(phone, @"^\d{10}$"))
                return BadRequest(new { message = "Số điện thoại phải bao gồm đúng 10 chữ số." });

            if (!string.IsNullOrEmpty(dob))
            {
                if (!DateTime.TryParseExact(dob, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDob)
                    || parsedDob.Year < 1900
                    || parsedDob.Date > DateTime.Today)
                {
                    return BadRequest(new { message = "Ngày sinh không hợp lệ (năm sinh phải từ 1900 trở đi và không được vượt quá ngày hiện tại)." });
                }
            }

            if (string.IsNullOrWhiteSpace(email) || !Regex.IsMatch(email, @"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$"))
                return BadRequest(new { message = "Email không đúng cú pháp (ví dụ hợp lệ: example@gmail.com)." });

            if (!Regex.IsMatch(username, @"^[a-zA-Z0-9]{3,}$"))
                return BadRequest(new { message = "Tên đăng nhập phải từ 3 ký tự trở lên, viết liền không dấu và không chứa ký tự đặc biệt." });

            if (!Regex.IsMatch(password, @"^(?=.*[^a-zA-Z0-9\s]).{5,}$"))
                return BadRequest(new { message = "Mật khẩu phải có tối thiểu 5 ký tự và chứa ít nhất 1 ký tự đặc biệt." });

            if (_db.UserAccounts.Any(u => u.Username == username))
                return BadRequest(new { message = "Tên đăng nhập đã được sử dụng." });

            int nextNum = _db.Readers.Count() + 1;
            string readerId = $"DG{nextNum:D3}";
            while (_db.Readers.Any(r => r.Id == readerId))
            {
                nextNum++;
                readerId = $"DG{nextNum:D3}";
            }

            var reader = new Reader
            {
                Id = readerId,
                Name = name,
                Phone = phone,
                Dob = dob,
                Email = email,
                CardQrCode = $"LIBHUB-QR-{readerId}",
                CardExpiryDate = DateTime.Today.AddYears(1).ToString("yyyy-MM-dd")
            };

            var account = new UserAccount
            {
                Username = username,
                Password = password,
                Role = "reader",
                ReaderId = readerId
            };

            using var tx = _db.Database.BeginTransaction();
            _db.Readers.Add(reader);
            _db.UserAccounts.Add(account);
            _db.SaveChanges();

            _db.RevenueTransactions.Add(new RevenueTransaction
            {
                UserId = account.Id,
                ReaderId = readerId,
                Amount = 10000m,
                Type = "Phí đăng ký tài khoản",
                Description = "Thu lệ phí đăng ký tài khoản mới",
                CreatedAt = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
            });
            _db.SaveChanges();
            tx.Commit();

            return Ok(new { message = $"Đăng ký thành công! Mã thẻ bạn đọc: {readerId}", readerId });
        }

        [HttpGet("accounts")]
        public IActionResult GetAccounts()
        {
            var list = from a in _db.UserAccounts
                       where a.Role == "reader"
                       join r in _db.Readers on a.ReaderId equals r.Id into gj
                       from sub in gj.DefaultIfEmpty()
                       select new { readerId = a.ReaderId, name = sub != null ? sub.Name : "", username = a.Username };
            return Ok(list.ToList());
        }

        [HttpDelete("accounts/{readerId}")]
        public IActionResult DeleteAccount(string readerId)
        {
            var acc = _db.UserAccounts.FirstOrDefault(a => a.ReaderId == readerId);
            if (acc == null) return NotFound(new { message = "Không tìm thấy tài khoản." });
            _db.UserAccounts.Remove(acc);
            _db.SaveChanges();
            return Ok();
        }

        [HttpPost("forgot-password/send-otp")]
        public async Task<IActionResult> SendForgotPasswordOtp([FromBody] ForgotPasswordEmailRequest req)
        {
            var email = (req.Email ?? string.Empty).Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
                return BadRequest(new { message = "Vui lòng nhập địa chỉ Gmail hợp lệ." });

            var accountInfo = (from r in _db.Readers
                               join u in _db.UserAccounts on r.Id equals u.ReaderId
                               where r.Email != null && r.Email.ToLower() == email
                               select new { Reader = r, Account = u }).FirstOrDefault();

            if (accountInfo == null)
                return NotFound(new { message = "Không tìm thấy tài khoản nào liên kết với email này." });

            var lastOtp = _db.PasswordResetOtps
                .Where(o => o.Email == email)
                .OrderByDescending(o => o.Id)
                .FirstOrDefault();

            if (lastOtp != null)
            {
                var elapsed = (DateTime.UtcNow - lastOtp.CreatedAt).TotalSeconds;
                if (elapsed < 60)
                {
                    var waitSeconds = (int)Math.Ceiling(60 - elapsed);
                    return StatusCode(429, new { message = $"Vui lòng đợi {waitSeconds} giây nữa trước khi gửi lại mã OTP.", retryAfterSeconds = waitSeconds });
                }
            }

            var existingOtps = _db.PasswordResetOtps
                .Where(o => o.Email == email && !o.IsUsed)
                .ToList();
            foreach (var old in existingOtps)
                old.IsUsed = true;

            var otp = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            var now = DateTime.UtcNow;
            _db.PasswordResetOtps.Add(new PasswordResetOtp
            {
                Email = email,
                OtpCode = otp,
                CreatedAt = now,
                ExpiresAt = now.AddMinutes(5),
                IsUsed = false
            });
            _db.SaveChanges();

            var fromName = _config?["Smtp:FromName"] ?? "LibHub Thư Viện";
            var scriptUrl = "https://script.google.com/macros/s/AKfycbwQWSa8JpxV4g7QinQtUbJ_BfIyFBfrDrxPyuX-yj1sZCJRlanR0oWEVS-isLEYCKIcrw/exec";

            try
            {
                var subject = "[LibHub] Mã OTP khôi phục mật khẩu";
                var body = $"Xin chào {accountInfo.Reader.Name},\n\nMã OTP khôi phục mật khẩu LibHub của bạn là: {otp}\nMã có hiệu lực trong 5 phút. Vui lòng không chia sẻ mã này cho người khác.";
                var requestUrl = $"{scriptUrl}?to={Uri.EscapeDataString(email)}&subject={Uri.EscapeDataString(subject)}&body={Uri.EscapeDataString(body)}&fromName={Uri.EscapeDataString(fromName)}";

                using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
                var response = await http.GetAsync(requestUrl);
                var respText = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode || !respText.Contains("OK"))
                {
                    var cleanErr = Regex.Replace(respText, "<.*?>", " ").Trim();
                    if (cleanErr.Length > 200) cleanErr = cleanErr[..200];
                    return StatusCode(500, new { message = $"Lỗi gửi mail ({(int)response.StatusCode}): {cleanErr}" });
                }

                return Ok(new { message = "Mã OTP đã được gửi tới Gmail của bạn. Vui lòng kiểm tra hộp thư." });
            }
            catch (Exception ex)
            {
                var realError = ex.InnerException?.Message ?? ex.Message;
                return StatusCode(500, new { message = $"Không thể gửi email OTP: {realError}" });
            }
        }

        [HttpPost("forgot-password/verify-otp")]
        public IActionResult VerifyForgotPasswordOtp([FromBody] VerifyOtpRequest req)
        {
            var email = (req.Email ?? string.Empty).Trim().ToLowerInvariant();
            var otp = (req.Otp ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(otp))
                return BadRequest(new { message = "Vui lòng nhập đầy đủ email và mã OTP." });

            var validOtp = FindActiveOtp(email, otp);
            if (validOtp == null)
                return BadRequest(new { message = "Mã OTP không đúng hoặc đã hết hạn." });

            return Ok(new { message = "Xác thực mã OTP thành công." });
        }

        [HttpPost("forgot-password/reset-password")]
        public IActionResult ResetPassword([FromBody] ResetPasswordRequest req)
        {
            var email = (req.Email ?? string.Empty).Trim().ToLowerInvariant();
            var otp = (req.Otp ?? string.Empty).Trim();
            var newPassword = req.NewPassword ?? string.Empty;

            if (string.IsNullOrWhiteSpace(email))
                return BadRequest(new { message = "Vui lòng nhập địa chỉ Gmail." });

            if (string.IsNullOrWhiteSpace(otp))
                return BadRequest(new { message = "Vui lòng nhập mã OTP." });

            if (newPassword.Length < 6)
                return BadRequest(new { message = "Mật khẩu mới phải có ít nhất 6 ký tự." });

            var validOtp = FindActiveOtp(email, otp);
            if (validOtp == null)
                return BadRequest(new { message = "Mã OTP không đúng hoặc đã hết hạn." });

            var account = (from r in _db.Readers
                           join u in _db.UserAccounts on r.Id equals u.ReaderId
                           where r.Email != null && r.Email.ToLower() == email
                           select u).FirstOrDefault();

            if (account == null)
                return NotFound(new { message = "Không tìm thấy tài khoản tương ứng." });

            account.Password = newPassword;

            var activeOtps = _db.PasswordResetOtps
                .Where(o => o.Email == email && !o.IsUsed)
                .ToList();
            foreach (var otpRecord in activeOtps)
                otpRecord.IsUsed = true;

            _db.SaveChanges();

            return Ok(new { message = "Đổi mật khẩu thành công! Vui lòng đăng nhập lại.", username = account.Username });
        }

        private PasswordResetOtp? FindActiveOtp(string normalizedEmail, string otp)
        {
            var now = DateTime.UtcNow;
            return _db.PasswordResetOtps
                .OrderByDescending(o => o.Id)
                .FirstOrDefault(o =>
                    o.Email == normalizedEmail &&
                    o.OtpCode == otp &&
                    !o.IsUsed &&
                    o.ExpiresAt > now);
        }
    }
}