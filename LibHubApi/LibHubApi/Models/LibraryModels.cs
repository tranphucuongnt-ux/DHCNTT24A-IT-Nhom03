using System.ComponentModel.DataAnnotations;

namespace LibHubApi.Models
{
    public class Book
    {
        [Key]
        public string Id { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Author { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public int Year { get; set; }
        public int Quantity { get; set; }
        public string Description { get; set; } = string.Empty;
        public string? Cover { get; set; }
    }

    public class BookReservation
    {
        [Key]
        public int Id { get; set; }
        public string BookId { get; set; } = string.Empty;
        public string ReaderId { get; set; } = string.Empty;
        public string ReservedDate { get; set; } = string.Empty;
        public string Status { get; set; } = "Pending"; // Pending, Fulfilled, Cancelled
    }

    public class Reader
    {
        [Key]
        public string Id { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Phone { get; set; } = string.Empty;
        public string Dob { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string CardQrCode { get; set; } = string.Empty;
        public string CardExpiryDate { get; set; } = string.Empty;
    }

    public class UserAccount
    {
        [Key]
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string Role { get; set; } = "reader"; // admin | reader
        public string? ReaderId { get; set; }
    }

    public class Loan
    {
        [Key]
        public int Id { get; set; }
        public string ReaderId { get; set; } = string.Empty;
        public string BookId { get; set; } = string.Empty;
        public string BorrowDate { get; set; } = string.Empty;
        public string DueDate { get; set; } = string.Empty;
        public bool Returned { get; set; }
        public int RenewalCount { get; set; }
        public bool RenewalRequested { get; set; }
    }

    public class ReturnRecord
    {
        [Key]
        public int Id { get; set; }
        public int LoanId { get; set; }
        public string ReaderId { get; set; } = string.Empty;
        public string BookId { get; set; } = string.Empty;
        public string ReturnDate { get; set; } = string.Empty;
        public int OverdueDays { get; set; }
        public decimal FineAmount { get; set; }
    }

    public class ReaderNotification
    {
        [Key]
        public int Id { get; set; }
        public string ReaderId { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public string Type { get; set; } = "info"; // success | warning | info
        public string CreatedDate { get; set; } = string.Empty;
        public bool IsRead { get; set; }
    }

    public class RevenueTransaction
    {
        [Key]
        public int Id { get; set; }
        public int? UserId { get; set; }
        public string? ReaderId { get; set; }
        public decimal Amount { get; set; }
        public string Type { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string CreatedAt { get; set; } = string.Empty;
    }

    public class PasswordResetOtp
    {
        [Key]
        public int Id { get; set; }
        public string Email { get; set; } = string.Empty;
        public string OtpCode { get; set; } = string.Empty;
        public DateTime ExpiresAt { get; set; }
        public bool IsUsed { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}