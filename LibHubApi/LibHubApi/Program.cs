using LibHubApi.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

Directory.CreateDirectory("data");
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=data/libhub.db";

builder.Services.AddDbContext<LibraryDbContext>(options => options.UseSqlite(connectionString));
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
    db.Database.EnsureCreated();
    try { db.Database.ExecuteSqlRaw("ALTER TABLE Loans ADD COLUMN RenewalRequested INTEGER NOT NULL DEFAULT 0;"); } catch { }
    try
    {
        db.Database.ExecuteSqlRaw(@"
            CREATE TABLE IF NOT EXISTS ReaderNotifications (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ReaderId TEXT NOT NULL,
                Message TEXT NOT NULL,
                Type TEXT NOT NULL DEFAULT 'info',
                CreatedDate TEXT NOT NULL,
                IsRead INTEGER NOT NULL DEFAULT 0
            );");
    }
    catch { }
    try
    {
        db.Database.ExecuteSqlRaw(@"
            CREATE TABLE IF NOT EXISTS RevenueTransactions (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                UserId INTEGER NULL,
                ReaderId TEXT NULL,
                Amount REAL NOT NULL DEFAULT 0,
                Type TEXT NOT NULL,
                Description TEXT NOT NULL DEFAULT '',
                CreatedAt TEXT NOT NULL
            );");
    }
    catch { }
    try
    {
        db.Database.ExecuteSqlRaw(@"
            CREATE TABLE IF NOT EXISTS PasswordResetOtps (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Email TEXT NOT NULL,
                OtpCode TEXT NOT NULL,
                ExpiresAt TEXT NOT NULL,
                IsUsed INTEGER NOT NULL DEFAULT 0,
                CreatedAt TEXT NOT NULL
            );");
    }
    catch { }
    LibraryDbContext.SeedData(db);

    if (!db.RevenueTransactions.Any())
    {
        var fineReturns = db.ReturnRecords.Where(r => r.FineAmount > 0).ToList();
        foreach (var fr in fineReturns)
        {
            var acc = db.UserAccounts.FirstOrDefault(u => u.ReaderId == fr.ReaderId);
            var book = db.Books.Find(fr.BookId);
            db.RevenueTransactions.Add(new LibHubApi.Models.RevenueTransaction
            {
                UserId = acc?.Id,
                ReaderId = fr.ReaderId,
                Amount = fr.FineAmount,
                Type = "Phí phạt trả sách trễ hạn",
                Description = $"Trả trễ {fr.OverdueDays} ngày - Sách: {book?.Name ?? fr.BookId}",
                CreatedAt = fr.ReturnDate
            });
        }
        if (fineReturns.Any()) db.SaveChanges();
    }
}

// Bật Swagger ở mọi môi trường (kể cả khi chạy Docker Production)
app.UseSwagger();
app.UseSwaggerUI();
app.UseCors();

// Tự động tìm thư mục giao diện LibHub trên cả Windows local và Linux Docker container
var candidatePaths = new[]
{
    Path.Combine(Directory.GetCurrentDirectory(), "LibHub"),
    Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "LibHub")),
    Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "..", "LibHub"))
};
var frontendPath = candidatePaths.FirstOrDefault(Directory.Exists);

if (frontendPath != null)
{
    var fileProvider = new PhysicalFileProvider(frontendPath);
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = fileProvider });
    app.UseStaticFiles(new StaticFileOptions { FileProvider = fileProvider });
}

app.MapControllers();
app.Run();