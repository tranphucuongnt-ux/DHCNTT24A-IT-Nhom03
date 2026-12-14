using LibHubApi.Controllers;
using LibHubApi.Data;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace LibHubApi.Tests
{
    public class RevenueTests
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
        public void RegisterAndOverdueReturn_ShouldRecordRevenueTransactions()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var authController = new AuthController(db);
                authController.Register(new AuthController.RegisterRequest(
                    "Nguyễn Văn B", "0909111222", "2000-01-01", "b@example.com", "userb", "12345@"));

                var regTx = db.RevenueTransactions.FirstOrDefault(t => t.Type == "Phí đăng ký tài khoản");
                Assert.NotNull(regTx);
                Assert.Equal(10000m, regTx!.Amount);
                Assert.NotNull(regTx.UserId);

                var loansController = new LoansController(db);
                loansController.ReturnBook(db.Loans.First().Id);

                var fineTx = db.RevenueTransactions.FirstOrDefault(t => t.Type == "Phí phạt trả sách trễ hạn");
                Assert.NotNull(fineTx);
                Assert.Equal(20000m, fineTx!.Amount);

                var revController = new RevenuesController(db);
                revController.ControllerContext = new ControllerContext
                {
                    HttpContext = new DefaultHttpContext()
                };
                // Non-admin should receive 403
                revController.HttpContext.Request.Headers["X-User-Role"] = "reader";
                var forbid = Assert.IsType<ObjectResult>(revController.GetRevenues());
                Assert.Equal(403, forbid.StatusCode);

                // Admin should receive 200 with totalRevenue = 30000
                revController.HttpContext.Request.Headers["X-User-Role"] = "admin";
                revController.HttpContext.Request.Headers["X-User-Name"] = "admin";
                var ok = Assert.IsType<OkObjectResult>(revController.GetRevenues());
                Assert.Contains("30000", ok.Value!.ToString());
            }
        }

        [Fact]
        public void RequestRenewAndAdminApprove_ShouldRecordRenewalFeeOnceWithoutDuplicate()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var loansController = new LoansController(db);
                loansController.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S001",
                    DateTime.Today.ToString("yyyy-MM-dd"),
                    DateTime.Today.AddDays(14).ToString("yyyy-MM-dd")));
                var loan = db.Loans.OrderByDescending(l => l.Id).First();

                var reqRes = loansController.RequestRenewLoan(loan.Id);
                Assert.IsType<OkObjectResult>(reqRes);

                var approveRes = loansController.RenewLoan(loan.Id);
                Assert.IsType<OkObjectResult>(approveRes);

                var renewalTxs = db.RevenueTransactions.Where(t => t.Type == "Phí gia hạn sách").ToList();
                Assert.Single(renewalTxs);
                Assert.Equal(10000m, renewalTxs[0].Amount);
                Assert.Equal(DateTime.Today.AddDays(21).ToString("yyyy-MM-dd"), db.Loans.Find(loan.Id)!.DueDate);
            }
        }
    }
}
