using LibHubApi.Controllers;
using LibHubApi.Data;
using LibHubApi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace LibHubApi.Tests
{
    public class ReturnFineAndStatsTests
    {
        private static (LibraryDbContext db, SqliteConnection conn) CreateInMemoryDb()
        {
            var conn = new SqliteConnection("DataSource=:memory:");
            conn.Open();
            var options = new DbContextOptionsBuilder<LibraryDbContext>().UseSqlite(conn).Options;
            var db = new LibraryDbContext(options);
            db.Database.EnsureCreated();
            LibraryDbContext.SeedData(db);
            return (db, conn);
        }

        [Fact]
        public void ReturnBook_OverdueByFourDays_ShouldCalculateTwentyThousandVndFine()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new LoansController(db);
                var overdueLoan = db.Loans.First(l => !l.Returned);

                var result = controller.ReturnBook(overdueLoan.Id);
                var ok = Assert.IsType<OkObjectResult>(result);
                var record = Assert.IsType<ReturnRecord>(ok.Value);

                Assert.Equal(4, record.OverdueDays);
                Assert.Equal(20000m, record.FineAmount);
            }
        }

        [Fact]
        public void GetLibraryStatistics_AfterFineRecorded_ShouldAggregateRevenue()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var loansController = new LoansController(db);
                loansController.ReturnBook(db.Loans.First().Id);

                var statsController = new StatisticsController(db);
                var result = statsController.GetLibraryStatistics();
                var ok = Assert.IsType<OkObjectResult>(result);

                Assert.Contains("20000", ok.Value!.ToString());
            }
        }
    }
}