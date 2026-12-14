using LibHubApi.Data;
using Microsoft.AspNetCore.Mvc;

namespace LibHubApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class StatisticsController : ControllerBase
    {
        private readonly LibraryDbContext _db;
        public StatisticsController(LibraryDbContext db) => _db = db;

        [HttpGet]
        public IActionResult GetLibraryStatistics()
        {
            var todayStr = DateTime.Today.ToString("yyyy-MM-dd");
            var totalBookTitles = _db.Books.Count();
            var totalCopies = _db.Books.Sum(b => b.Quantity);
            var totalReaders = _db.Readers.Count();
            var activeLoans = _db.Loans.Count(l => !l.Returned);
            var overdueLoans = _db.Loans.Count(l => !l.Returned && string.Compare(l.DueDate, todayStr) < 0);
            var totalFineRevenue = _db.ReturnRecords.AsEnumerable().Sum(r => r.FineAmount);

            var topBorrowedBooks = _db.Loans
                .GroupBy(l => l.BookId)
                .Select(g => new
                {
                    bookId = g.Key,
                    borrowCount = g.Count()
                })
                .OrderByDescending(x => x.borrowCount)
                .Take(5)
                .ToList()
                .Select(x => new
                {
                    x.bookId,
                    bookName = _db.Books.Find(x.bookId)?.Name ?? x.bookId,
                    x.borrowCount
                });

            return Ok(new
            {
                totalBookTitles,
                totalCopies,
                totalReaders,
                activeLoans,
                overdueLoans,
                totalFineRevenue,
                topBorrowedBooks
            });
        }
    }
}