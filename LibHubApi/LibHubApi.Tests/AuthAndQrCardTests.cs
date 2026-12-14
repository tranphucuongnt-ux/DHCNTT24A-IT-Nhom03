using LibHubApi.Controllers;
using LibHubApi.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace LibHubApi.Tests
{
    public class AuthAndQrCardTests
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
        public void RegisterReader_ValidInfo_ShouldGenerateQrCardWithOneYearExpiry()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new AuthController(db);
                var result = controller.Register(new AuthController.RegisterRequest(
                    "Phạm Phú Trọng", "0988111222", "2004-01-01", "trong@dthu.edu.vn", "trong01", "12345@"));

                Assert.IsType<OkObjectResult>(result);
                var reader = db.Readers.FirstOrDefault(r => r.Name == "Phạm Phú Trọng");
                Assert.NotNull(reader);
                Assert.StartsWith("LIBHUB-QR-", reader!.CardQrCode);
                Assert.Equal(DateTime.Today.AddYears(1).ToString("yyyy-MM-dd"), reader.CardExpiryDate);
            }
        }

        [Fact]
        public void VerifyQrCard_ExpiredCard_ShouldReturnValidFalse()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new ReadersController(db);
                var result = controller.VerifyQrCard("LIBHUB-QR-DG002");

                var ok = Assert.IsType<OkObjectResult>(result);
                Assert.Contains("False", ok.Value!.ToString());
            }
        }

        [Fact]
        public void RenewCard_ShouldExtendOneYearAndRecordRevenue()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var reader = db.Readers.First(r => r.Id == "DG002");
                var oldExpiry = reader.CardExpiryDate;
                var controller = new ReadersController(db);
                var result = controller.RenewCard("DG002");

                Assert.IsType<OkObjectResult>(result);
                Assert.Equal(DateTime.Today.AddYears(1).ToString("yyyy-MM-dd"), reader.CardExpiryDate);
                Assert.NotEqual(oldExpiry, reader.CardExpiryDate);
                var tx = db.RevenueTransactions.FirstOrDefault(t => t.Type == "Phí gia hạn thẻ độc giả" && t.ReaderId == "DG002");
                Assert.NotNull(tx);
                Assert.Equal(10000m, tx!.Amount);
                Assert.Equal("Thanh toán gia hạn thẻ độc giả", tx.Description);
            }
        }

        [Fact]
        public async Task ForgotPasswordOtpFlow_ValidEmail_ShouldVerifyOtpAndResetPassword()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new AuthController(db);

                var sendResult = await controller.SendForgotPasswordOtp(
                    new AuthController.ForgotPasswordEmailRequest("minhanh@example.com"));
                Assert.True(sendResult is OkObjectResult || (sendResult is ObjectResult obj && obj.StatusCode == 500));

                var otpRecord = db.PasswordResetOtps.FirstOrDefault(o => o.Email == "minhanh@example.com" && !o.IsUsed);
                Assert.NotNull(otpRecord);
                Assert.Equal(6, otpRecord!.OtpCode.Length);

                var badVerify = controller.VerifyForgotPasswordOtp(
                    new AuthController.VerifyOtpRequest("minhanh@example.com", "000000"));
                Assert.IsType<BadRequestObjectResult>(badVerify);

                var verifyResult = controller.VerifyForgotPasswordOtp(
                    new AuthController.VerifyOtpRequest("minhanh@example.com", otpRecord.OtpCode));
                Assert.IsType<OkObjectResult>(verifyResult);

                var resetResult = controller.ResetPassword(
                    new AuthController.ResetPasswordRequest("minhanh@example.com", otpRecord.OtpCode, "NewPass@123"));
                Assert.IsType<OkObjectResult>(resetResult);

                var updatedAccount = db.UserAccounts.First(u => u.ReaderId == "DG001");
                Assert.Equal("NewPass@123", updatedAccount.Password);
                Assert.True(otpRecord.IsUsed);

                var loginResult = controller.Login(new AuthController.LoginRequest(updatedAccount.Username, "NewPass@123"));
                Assert.IsType<OkObjectResult>(loginResult);
            }
        }

        [Fact]
        public async Task SendForgotPasswordOtp_UnknownEmail_ShouldReturnNotFound()
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new AuthController(db);
                var result = await controller.SendForgotPasswordOtp(
                    new AuthController.ForgotPasswordEmailRequest("khongtontai@gmail.com"));
                Assert.IsType<NotFoundObjectResult>(result);
            }
        }

        [Theory]
        [InlineData("Nguyen Van 1", "0988111222", "2000-01-01", "a@gmail.com", "user01", "Abc@1")]
        [InlineData("Nguyễn Văn A", "098811122", "2000-01-01", "a@gmail.com", "user01", "Abc@1")]
        [InlineData("Nguyễn Văn A", "09881112223", "2000-01-01", "a@gmail.com", "user01", "Abc@1")]
        [InlineData("Nguyễn Văn A", "0988111222", "1899-12-31", "a@gmail.com", "user01", "Abc@1")]
        [InlineData("Nguyễn Văn A", "0988111222", "2000-01-01", "invalid-email", "user01", "Abc@1")]
        [InlineData("Nguyễn Văn A", "0988111222", "2000-01-01", "a@gmail.com", "user_01", "Abc@1")]
        [InlineData("Nguyễn Văn A", "0988111222", "2000-01-01", "a@gmail.com", "user01", "123456")]
        [InlineData("Nguyễn Văn A", "0988111222", "2000-01-01", "a@gmail.com", "user01", "Ab@1")]
        public void RegisterReader_InvalidFields_ShouldReturnBadRequest(
            string name, string phone, string dob, string email, string username, string password)
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new AuthController(db);
                var result = controller.Register(new AuthController.RegisterRequest(
                    name, phone, dob, email, username, password));
                Assert.IsType<BadRequestObjectResult>(result);
            }
        }

        [Theory]
        [InlineData("S001", 1500, 1)]
        [InlineData("S001", 2999, 1)]
        [InlineData("B001", 2024, 1)]
        [InlineData("S001", 2024, -1)]
        public void Books_InvalidFields_ShouldReturnBadRequest(string id, int year, int quantity)
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new BooksController(db);
                var result = controller.Create(new LibHubApi.Models.Book
                {
                    Id = id,
                    Name = "Test Book",
                    Author = "Author",
                    Category = "Cat",
                    Year = year,
                    Quantity = quantity
                });
                Assert.IsType<BadRequestObjectResult>(result);
            }
        }

        [Theory]
        [InlineData("RD001", "Nguyễn Văn A", "2000-01-01", "0988111222", "a@gmail.com")]
        [InlineData("DG009", "Nguyen Van 1", "2000-01-01", "0988111222", "a@gmail.com")]
        [InlineData("DG009", "Nguyễn Văn A", "1500-12-31", "0988111222", "a@gmail.com")]
        [InlineData("DG009", "Nguyễn Văn A", "2000-01-01", "098811122", "a@gmail.com")]
        [InlineData("DG009", "Nguyễn Văn A", "2000-01-01", "0988111222", "invalid-email")]
        public void Readers_InvalidFields_ShouldReturnBadRequest(string id, string name, string dob, string phone, string email)
        {
            var (db, conn) = CreateInMemoryDb();
            using (conn) using (db)
            {
                var controller = new ReadersController(db);
                var result = controller.Create(new LibHubApi.Models.Reader
                {
                    Id = id,
                    Name = name,
                    Dob = dob,
                    Phone = phone,
                    Email = email
                });
                Assert.IsType<BadRequestObjectResult>(result);
            }
        }
    }
}