using LibHubApi.Controllers;
using LibHubApi.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace LibHubApi.Tests
{
    public class BorrowLimitAndRenewTests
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
        public void BorrowBook_ExceedMaxFiveBooksLimit_ShouldReturnBadRequest()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new LoansController(db);
                // DG001 đã có sẵn 1 phiếu trong SeedData -> mượn thêm 4 cuốn nữa (tổng 5 cuốn)
                controller.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S001", null, null));
                controller.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S003", null, null));
                controller.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S004", null, null));
                controller.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S005", null, null));

                // Cuốn thứ 6 phải bị chặn
                var sixthBorrow = controller.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S001", null, null));
                Assert.IsType<BadRequestObjectResult>(sixthBorrow);
            }
        }

        [Fact]
        public void BorrowBook_ExpiredReaderCard_ShouldReturnBadRequest()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new LoansController(db);
                var result = controller.BorrowBook(new LoansController.CreateLoanRequest("DG002", "S001", null, null));
                Assert.IsType<BadRequestObjectResult>(result);
            }
        }

        [Fact]
        public void RenewLoan_ActiveNonOverdueLoan_ShouldExtendDueDateBySevenDays()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new LoansController(db);
                controller.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S001",
                    DateTime.Today.ToString("yyyy-MM-dd"),
                    DateTime.Today.AddDays(14).ToString("yyyy-MM-dd")));

                var newLoan = db.Loans.OrderByDescending(l => l.Id).First();
                var renewResult = controller.RenewLoan(newLoan.Id);

                Assert.IsType<OkObjectResult>(renewResult);
                Assert.Equal(DateTime.Today.AddDays(21).ToString("yyyy-MM-dd"), db.Loans.Find(newLoan.Id)!.DueDate);
            }
        }

        [Fact]
        public void BorrowBook_PastBorrowDateOrInvalidDueDate_ShouldReturnBadRequest()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new LoansController(db);
                var today = DateTime.Today;

                var pastBorrow = controller.BorrowBook(new LoansController.CreateLoanRequest(
                    "DG001", "S001", today.AddDays(-1).ToString("yyyy-MM-dd"), today.AddDays(5).ToString("yyyy-MM-dd")));
                Assert.IsType<BadRequestObjectResult>(pastBorrow);

                var sameDayDue = controller.BorrowBook(new LoansController.CreateLoanRequest(
                    "DG001", "S001", today.ToString("yyyy-MM-dd"), today.ToString("yyyy-MM-dd")));
                Assert.IsType<BadRequestObjectResult>(sameDayDue);

                var earlierDue = controller.BorrowBook(new LoansController.CreateLoanRequest(
                    "DG001", "S001", today.AddDays(5).ToString("yyyy-MM-dd"), today.AddDays(2).ToString("yyyy-MM-dd")));
                Assert.IsType<BadRequestObjectResult>(earlierDue);
            }
        }
    }
}