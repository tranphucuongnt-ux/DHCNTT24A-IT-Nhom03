using LibHubApi.Controllers;
using LibHubApi.Data;
using LibHubApi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace LibHubApi.Tests
{
    public class BookAndReservationTests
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
        public void CreateBook_ValidData_ShouldAddBookToDatabase()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new BooksController(db);
                var result = controller.Create(new Book
                {
                    Id = "S099",
                    Name = "Domain-Driven Design",
                    Author = "Eric Evans",
                    Category = "Software Engineering",
                    Year = 2003,
                    Quantity = 4
                });

                Assert.IsType<OkObjectResult>(result);
                Assert.NotNull(db.Books.Find("S099"));
            }
        }

        [Fact]
        public void DeleteBook_BookCurrentlyBorrowed_ShouldReturnBadRequest()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new BooksController(db);
                var result = controller.Delete("S002"); // S002 đang được mượn trong SeedData

                Assert.IsType<BadRequestObjectResult>(result);
            }
        }

        [Fact]
        public void ReserveBook_OutOfStockBook_ShouldCreatePendingReservation()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new BooksController(db);
                var result = controller.ReserveBook(new BooksController.ReserveBookRequest("S006", "DG001"));

                Assert.IsType<OkObjectResult>(result);
                Assert.Single(db.BookReservations, r => r.BookId == "S006" && r.ReaderId == "DG001" && r.Status == "Pending");
            }
        }

        [Fact]
        public void UpdateBookQuantity_FifoQueue_ShouldCancelAtFiveLoansAndFulfillNextEligibleReader()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                // DG001 has 1 active loan in SeedData; add 4 more so DG001 reaches 5/5
                var loansController = new LoansController(db);
                loansController.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S001", null, null));
                loansController.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S003", null, null));
                loansController.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S004", null, null));
                loansController.BorrowBook(new LoansController.CreateLoanRequest("DG001", "S005", null, null));

                // Add eligible reader DG003
                db.Readers.Add(new Reader
                {
                    Id = "DG003",
                    Name = "Eligible Reader",
                    Phone = "0999888777",
                    CardQrCode = "LIBHUB-QR-DG003",
                    CardExpiryDate = DateTime.Today.AddYears(1).ToString("yyyy-MM-dd")
                });
                db.SaveChanges();

                var booksController = new BooksController(db);
                // DG001 reserves S006 first, DG003 reserves S006 second
                booksController.ReserveBook(new BooksController.ReserveBookRequest("S006", "DG001"));
                booksController.ReserveBook(new BooksController.ReserveBookRequest("S006", "DG003"));

                // Admin increases S006 quantity to 2
                var book = db.Books.Find("S006")!;
                var updateResult = booksController.Update("S006", new Book
                {
                    Id = book.Id,
                    Name = book.Name,
                    Author = book.Author,
                    Category = book.Category,
                    Year = book.Year,
                    Quantity = 2,
                    Description = book.Description
                });

                Assert.IsType<OkObjectResult>(updateResult);

                var res1 = db.BookReservations.First(r => r.BookId == "S006" && r.ReaderId == "DG001");
                var res2 = db.BookReservations.First(r => r.BookId == "S006" && r.ReaderId == "DG003");
                Assert.Equal("Cancelled", res1.Status);
                Assert.Equal("Fulfilled", res2.Status);

                // 1 copy given to DG003, 1 copy remains in stock
                Assert.Equal(1, db.Books.Find("S006")!.Quantity);
                Assert.Single(db.Loans, l => l.BookId == "S006" && l.ReaderId == "DG003" && !l.Returned);

                // Both readers received notifications
                Assert.Single(db.ReaderNotifications, n => n.ReaderId == "DG001" && n.Type == "warning");
                Assert.Single(db.ReaderNotifications, n => n.ReaderId == "DG003" && n.Type == "success");
            }
        }
    }
}