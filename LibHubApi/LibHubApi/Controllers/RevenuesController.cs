using LibHubApi.Data;
using Microsoft.AspNetCore.Mvc;

namespace LibHubApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class RevenuesController : ControllerBase
    {
        private readonly LibraryDbContext _db;
        public RevenuesController(LibraryDbContext db) => _db = db;

        private bool IsAdminRequest()
        {
            var role = HttpContext?.Request.Headers["X-User-Role"].ToString();
            if (!string.Equals(role, "admin", StringComparison.OrdinalIgnoreCase))
                return false;

            var username = HttpContext?.Request.Headers["X-User-Name"].ToString();
            if (!string.IsNullOrWhiteSpace(username))
            {
                return _db.UserAccounts.Any(u => u.Username == username && u.Role == "admin");
            }
            return true;
        }

        [HttpGet]
        public IActionResult GetRevenues()
        {
            if (!IsAdminRequest())
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Chỉ quản trị viên mới có quyền xem doanh thu." });

            var accounts = _db.UserAccounts.ToList();
            var readers = _db.Readers.ToList();
            var items = _db.RevenueTransactions
                .OrderByDescending(t => t.Id)
                .ToList()
                .Select(t =>
                {
                    var acc = t.UserId.HasValue
                        ? accounts.FirstOrDefault(a => a.Id == t.UserId.Value)
                        : accounts.FirstOrDefault(a => a.ReaderId == t.ReaderId);
                    var reader = !string.IsNullOrWhiteSpace(t.ReaderId)
                        ? readers.FirstOrDefault(r => r.Id == t.ReaderId)
                        : (acc?.ReaderId != null ? readers.FirstOrDefault(r => r.Id == acc.ReaderId) : null);

                    return new
                    {
                        id = t.Id,
                        userId = t.UserId,
                        readerId = t.ReaderId ?? acc?.ReaderId ?? "",
                        username = acc?.Username ?? "",
                        fullName = reader?.Name ?? "",
                        email = reader?.Email ?? "",
                        amount = t.Amount,
                        type = t.Type,
                        description = t.Description,
                        createdAt = t.CreatedAt
                    };
                })
                .ToList();

            var totalRevenue = items.Sum(i => i.amount);
            return Ok(new
            {
                totalRevenue,
                totalCount = items.Count,
                transactions = items
            });
        }
    }
}
