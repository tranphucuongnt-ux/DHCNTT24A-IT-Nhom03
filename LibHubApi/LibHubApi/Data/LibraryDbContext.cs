using LibHubApi.Models;
using Microsoft.EntityFrameworkCore;

namespace LibHubApi.Data
{
    public class LibraryDbContext : DbContext
    {
        public LibraryDbContext(DbContextOptions<LibraryDbContext> options) : base(options) { }

        public DbSet<Book> Books => Set<Book>();
        public DbSet<BookReservation> BookReservations => Set<BookReservation>();
        public DbSet<Reader> Readers => Set<Reader>();
        public DbSet<UserAccount> UserAccounts => Set<UserAccount>();
        public DbSet<Loan> Loans => Set<Loan>();
        public DbSet<ReturnRecord> ReturnRecords => Set<ReturnRecord>();
        public DbSet<ReaderNotification> ReaderNotifications => Set<ReaderNotification>();
        public DbSet<RevenueTransaction> RevenueTransactions => Set<RevenueTransaction>();
        public DbSet<PasswordResetOtp> PasswordResetOtps => Set<PasswordResetOtp>();

        public static void SeedData(LibraryDbContext db)
        {
            if (!db.UserAccounts.Any())
            {
                db.UserAccounts.AddRange(
                    new UserAccount { Username = "admin", Password = "Admin@123", Role = "admin" },
                    new UserAccount { Username = "reader1", Password = "123456", Role = "reader", ReaderId = "DG001" },
                    new UserAccount { Username = "reader2", Password = "123456", Role = "reader", ReaderId = "DG002" }
                );
            }

            if (!db.Readers.Any())
            {
                db.Readers.AddRange(
                    new Reader
                    {
                        Id = "DG001",
                        Name = "Nguyễn Minh Anh",
                        Dob = "2003-05-12",
                        Phone = "0901234567",
                        Email = "minhanh@example.com",
                        CardQrCode = "LIBHUB-QR-DG001",
                        CardExpiryDate = DateTime.Today.AddYears(1).ToString("yyyy-MM-dd")
                    },
                    new Reader
                    {
                        Id = "DG002",
                        Name = "Trần Hoàng Nam",
                        Dob = "2002-09-21",
                        Phone = "0912345678",
                        Email = "hoangnam@example.com",
                        CardQrCode = "LIBHUB-QR-DG002",
                        CardExpiryDate = DateTime.Today.AddDays(-10).ToString("yyyy-MM-dd") // Thẻ đã hết hạn để test quy tắc chặn mượn
                    }
                );
            }

            var initialBooks = new List<Book>
            {
                new Book { Id = "S001", Name = "Đắc nhân tâm", Author = "Dale Carnegie", Category = "Kỹ năng sống", Year = 2020, Quantity = 12, Description = "Nghệ thuật thu phục lòng người và xây dựng các mối quan hệ bền vững trong cuộc sống lẫn công việc." },
                new Book { Id = "S002", Name = "Nhà giả kim", Author = "Paulo Coelho", Category = "Tiểu thuyết", Year = 2019, Quantity = 8, Description = "Hành trình theo đuổi vận mệnh và lắng nghe tiếng gọi trái tim của chàng chăn cừu Santiago." },
                new Book { Id = "S003", Name = "Tuổi trẻ đáng giá bao nhiêu", Author = "Rosie Nguyễn", Category = "Phát triển bản thân", Year = 2018, Quantity = 10, Description = "Những trải nghiệm và lời khuyên thực tế giúp người trẻ học hỏi, đi và trưởng thành." },
                new Book { Id = "S004", Name = "Cây cam ngọt của tôi", Author = "José Mauro de Vasconcelos", Category = "Tiểu thuyết", Year = 2021, Quantity = 7, Description = "Câu chuyện cảm động về cậu bé Zezé giàu trí tưởng tượng và tình bạn kỳ diệu với cây cam ngọt." },
                new Book { Id = "S005", Name = "Sherlock Holmes Toàn Tập", Author = "Arthur Conan Doyle", Category = "Trinh thám", Year = 2022, Quantity = 6, Description = "Những vụ án ly kỳ và khả năng suy luận sắc bén bậc thầy của thám tử lừng danh phố Baker." },
                new Book { Id = "S006", Name = "Dune - Xứ Cát", Author = "Frank Herbert", Category = "Khoa học viễn tưởng", Year = 2021, Quantity = 0, Description = "Thiên sử thi khoa học viễn tưởng về hành tinh sa mạc Arrakis (tạm hết bản sao để test đặt giữ chỗ)." },
                new Book { Id = "S007", Name = "Tâm lý học tội phạm", Author = "Diệp Hồng Vũ", Category = "Tâm lý học", Year = 2023, Quantity = 9, Description = "Phân tích chân dung tâm lý, động cơ và hành vi ẩn sau những vụ án phức tạp." },
                new Book { Id = "S008", Name = "Sapiens: Lược sử loài người", Author = "Yuval Noah Harari", Category = "Lịch sử", Year = 2022, Quantity = 11, Description = "Bức tranh toàn cảnh về hành trình tiến hóa của loài người từ thời đồ đá đến kỷ nguyên hiện đại." },
                new Book { Id = "S009", Name = "Tôi thấy hoa vàng trên cỏ xanh", Author = "Nguyễn Nhật Ánh", Category = "Văn học", Year = 2020, Quantity = 14, Description = "Ký ức tuổi thơ trong trẻo, rung động đầu đời và tình anh em nơi làng quê Việt Nam." },
                new Book { Id = "S010", Name = "Bí mật tư duy triệu phú", Author = "T. Harv Eker", Category = "Kinh tế", Year = 2019, Quantity = 6, Description = "Khám phá bản kế hoạch tài chính trong tâm thức và thói quen quản lý tiền bạc hiệu quả." },
                new Book { Id = "S011", Name = "Hai vạn dặm dưới đáy biển", Author = "Jules Verne", Category = "Phiêu lưu", Year = 2021, Quantity = 8, Description = "Chuyến thám hiểm đại dương kỳ thú trên con tàu ngầm Nautilus cùng thuyền trưởng Nemo." },
                new Book { Id = "S012", Name = "Clean Code - Mã sạch", Author = "Robert C. Martin", Category = "Công nghệ", Year = 2023, Quantity = 5, Description = "Cẩm nang viết mã nguồn rõ ràng, dễ bảo trì và chuẩn mực cho lập trình viên chuyên nghiệp." },
                new Book { Id = "S013", Name = "Quẳng gánh lo đi và vui sống", Author = "Dale Carnegie", Category = "Kỹ năng sống", Year = 2020, Quantity = 9, Description = "Phương pháp thực tế giúp loại bỏ lo âu, cân bằng tinh thần và tận hưởng cuộc sống tích cực." },
                new Book { Id = "S014", Name = "7 Thói quen hiệu quả", Author = "Stephen R. Covey", Category = "Kỹ năng sống", Year = 2021, Quantity = 7, Description = "Bảy nguyên tắc nền tảng giúp rèn luyện tính chủ động, tư duy win-win và quản lý bản thân." },
                new Book { Id = "S015", Name = "Nghệ thuật giao tiếp để thành công", Author = "Leil Lowndes", Category = "Kỹ năng sống", Year = 2022, Quantity = 8, Description = "92 bí quyết giao tiếp tinh tế giúp tạo thiện cảm và kết nối tự nhiên với mọi người." },
                new Book { Id = "S016", Name = "Đời ngắn đừng ngủ dài", Author = "Robin Sharma", Category = "Kỹ năng sống", Year = 2020, Quantity = 10, Description = "Những bài học súc tích truyền cảm hứng sống có mục tiêu và hành động mỗi ngày." },
                new Book { Id = "S017", Name = "Rừng Na Uy", Author = "Haruki Murakami", Category = "Tiểu thuyết", Year = 2020, Quantity = 6, Description = "Bản tình ca man mác buồn về tuổi trẻ, tình yêu và sự trưởng thành tại Tokyo thập niên 1960." },
                new Book { Id = "S018", Name = "Hoàng tử bé", Author = "Antoine de Saint-Exupéry", Category = "Tiểu thuyết", Year = 2022, Quantity = 11, Description = "Câu chuyện triết lý sâu sắc qua góc nhìn trong sáng của cậu bé đến từ tiểu hành tinh B-612." },
                new Book { Id = "S019", Name = "Không gia đình", Author = "Hector Malot", Category = "Tiểu thuyết", Year = 2019, Quantity = 8, Description = "Hành trình phiêu bạt đầy nghị lực của cậu bé Rémi cùng gánh xiếc cụ Vitalis qua nước Pháp." },
                new Book { Id = "S020", Name = "Atomic Habits - Thay đổi tí hon", Author = "James Clear", Category = "Phát triển bản thân", Year = 2023, Quantity = 12, Description = "Hệ thống khoa học giúp xây dựng thói quen tốt và loại bỏ thói quen xấu từ những bước nhỏ 1%." },
                new Book { Id = "S021", Name = "Cà phê cùng Tony", Author = "Tony Buổi Sáng", Category = "Phát triển bản thân", Year = 2019, Quantity = 10, Description = "Những câu chuyện dí dỏm, gần gũi khuyến khích người trẻ tự lập, học hỏi và vươn ra thế giới." },
                new Book { Id = "S022", Name = "Đời thay đổi khi chúng ta thay đổi", Author = "Andrew Matthews", Category = "Phát triển bản thân", Year = 2020, Quantity = 9, Description = "Góc nhìn lạc quan và hài hước giúp bạn thay đổi thái độ sống để đón nhận hạnh phúc." },
                new Book { Id = "S023", Name = "Dám bị ghét", Author = "Kishimi Ichiro & Koga Fumitake", Category = "Phát triển bản thân", Year = 2022, Quantity = 7, Description = "Cuộc đối thoại triết lý Adler giúp giải phóng bản thân khỏi ánh nhìn của người khác." },
                new Book { Id = "S024", Name = "Phía sau nghi can X", Author = "Higashino Keigo", Category = "Trinh thám", Year = 2021, Quantity = 8, Description = "Màn đấu trí nghẹt thở giữa nhà toán học thiên tài và giáo sư vật lý trong vụ án hoàn hảo." },
                new Book { Id = "S025", Name = "Án mạng trên chuyến tàu tốc hành phương Đông", Author = "Agatha Christie", Category = "Trinh thám", Year = 2020, Quantity = 7, Description = "Vụ án kinh điển trong toa tàu bị tuyết vùi dưới sự phá án tài tình của Hercule Poirot." },
                new Book { Id = "S026", Name = "Mật mã Da Vinci", Author = "Dan Brown", Category = "Trinh thám", Year = 2019, Quantity = 6, Description = "Cuộc truy tìm mật mã cổ xưa ẩn giấu sau những kiệt tác nghệ thuật khắp châu Âu." },
                new Book { Id = "S027", Name = "Bạch dạ hành", Author = "Higashino Keigo", Category = "Trinh thám", Year = 2022, Quantity = 5, Description = "Bi kịch kéo dài gần hai thập kỷ gắn kết hai số phận bằng những bí mật đen tối." },
                new Book { Id = "S028", Name = "Tam thể", Author = "Lưu Từ Hân", Category = "Khoa học viễn tưởng", Year = 2023, Quantity = 7, Description = "Tác phẩm đoạt giải Hugo về cuộc tiếp xúc đầu tiên giữa nhân loại và nền văn minh Tam Thể." },
                new Book { Id = "S029", Name = "1984", Author = "George Orwell", Category = "Khoa học viễn tưởng", Year = 2021, Quantity = 9, Description = "Tiểu thuyết phản địa đàng kinh điển về xã hội giám sát toàn trị và tự do tư tưởng." },
                new Book { Id = "S030", Name = "Người về từ sao Hỏa", Author = "Andy Weir", Category = "Khoa học viễn tưởng", Year = 2020, Quantity = 6, Description = "Cuộc sinh tồn đầy trí tuệ và hài hước của phi hành gia Mark Watney bị mắc kẹt trên sao Hỏa." },
                new Book { Id = "S031", Name = "Trò chơi của Ender", Author = "Orson Scott Card", Category = "Khoa học viễn tưởng", Year = 2019, Quantity = 5, Description = "Hành trình huấn luyện của cậu bé thiên tài Ender Wiggin tại trường chiến đấu không gian." },
                new Book { Id = "S032", Name = "Tư duy nhanh và chậm", Author = "Daniel Kahneman", Category = "Tâm lý học", Year = 2022, Quantity = 8, Description = "Khám phá hai hệ thống tư duy chi phối mọi phán đoán và quyết định của con người." },
                new Book { Id = "S033", Name = "Đọc vị bất kỳ ai", Author = "David J. Lieberman", Category = "Tâm lý học", Year = 2020, Quantity = 10, Description = "Phương pháp tâm lý học ứng dụng giúp nhận biết suy nghĩ và cảm xúc ẩn sau lời nói." },
                new Book { Id = "S034", Name = "Phi lý trí", Author = "Dan Ariely", Category = "Tâm lý học", Year = 2021, Quantity = 6, Description = "Những thí nghiệm thú vị chứng minh các thiên kiến vô hình ảnh hưởng đến lựa chọn hằng ngày." },
                new Book { Id = "S035", Name = "Việt Nam sử lược", Author = "Trần Trọng Kim", Category = "Lịch sử", Year = 2020, Quantity = 9, Description = "Bộ thông sử súc tích, mạch lạc ghi lại tiến trình dựng nước và giữ nước của dân tộc Việt Nam." },
                new Book { Id = "S036", Name = "Homo Deus: Lược sử tương lai", Author = "Yuval Noah Harari", Category = "Lịch sử", Year = 2022, Quantity = 7, Description = "Dự phóng những bước ngoặt của nhân loại trong kỷ nguyên trí tuệ nhân tạo và công nghệ sinh học." },
                new Book { Id = "S037", Name = "Súng, vi trùng và thép", Author = "Jared Diamond", Category = "Lịch sử", Year = 2021, Quantity = 6, Description = "Giải mã lý do địa lý và sinh thái định hình sự phát triển khác biệt giữa các nền văn minh." },
                new Book { Id = "S038", Name = "Mắt biếc", Author = "Nguyễn Nhật Ánh", Category = "Văn học", Year = 2021, Quantity = 11, Description = "Mối tình đơn phương da diết của Ngạn dành cho Hà Lan từ làng Đo Đo đến thành thị." },
                new Book { Id = "S039", Name = "Số đỏ", Author = "Vũ Trọng Phụng", Category = "Văn học", Year = 2019, Quantity = 8, Description = "Kiệt tác trào phúng sắc sảo phơi bày xã hội thành thị Việt Nam những năm 1930 qua nhân vật Xuân Tóc Đỏ." },
                new Book { Id = "S040", Name = "Chí Phèo", Author = "Nam Cao", Category = "Văn học", Year = 2020, Quantity = 10, Description = "Tác phẩm hiện thực xuất sắc về bi kịch bị tha hóa và khát vọng hoàn lương của người nông dân." },
                new Book { Id = "S041", Name = "Cha giàu cha nghèo", Author = "Robert Kiyosaki", Category = "Kinh tế", Year = 2021, Quantity = 12, Description = "Những bài học nền tảng về tư duy tài sản, dòng tiền và tự do tài chính cá nhân." },
                new Book { Id = "S042", Name = "Nhà đầu tư thông minh", Author = "Benjamin Graham", Category = "Kinh tế", Year = 2022, Quantity = 6, Description = "Kinh thánh của trường phái đầu tư giá trị và nguyên tắc biên an toàn trên thị trường tài chính." },
                new Book { Id = "S043", Name = "Tâm lý học về tiền", Author = "Morgan Housel", Category = "Kinh tế", Year = 2023, Quantity = 10, Description = "19 câu chuyện ngắn cho thấy hành vi và cảm xúc quyết định thành công tài chính nhiều hơn công thức." },
                new Book { Id = "S044", Name = "Đảo giấu vàng", Author = "Robert Louis Stevenson", Category = "Phiêu lưu", Year = 2020, Quantity = 8, Description = "Chuyến hải trình săn kho báu kịch tính của cậu bé Jim Hawkins trước băng cướp biển Long John Silver." },
                new Book { Id = "S045", Name = "80 ngày vòng quanh thế giới", Author = "Jules Verne", Category = "Phiêu lưu", Year = 2021, Quantity = 7, Description = "Cuộc chạy đua kỳ thú với thời gian của quý ông Phileas Fogg qua các châu lục." },
                new Book { Id = "S046", Name = "Robinson Crusoe", Author = "Daniel Defoe", Category = "Phiêu lưu", Year = 2019, Quantity = 6, Description = "Câu chuyện kinh điển về ý chí sinh tồn suốt 28 năm trên hoang đảo của Robinson Crusoe." },
                new Book { Id = "S047", Name = "The Pragmatic Programmer", Author = "David Thomas & Andrew Hunt", Category = "Công nghệ", Year = 2022, Quantity = 6, Description = "Tư duy kỹ thuật phần mềm thực dụng, viết mã linh hoạt và nâng cao tay nghề lập trình." },
                new Book { Id = "S048", Name = "Designing Data-Intensive Applications", Author = "Martin Kleppmann", Category = "Công nghệ", Year = 2023, Quantity = 5, Description = "Kiến trúc hệ thống phân tán, cơ sở dữ liệu và xử lý dữ liệu quy mô lớn hiện đại." },
                new Book { Id = "S049", Name = "Algorithms - Giải thuật", Author = "Robert Sedgewick", Category = "Công nghệ", Year = 2021, Quantity = 7, Description = "Giáo trình trực quan về cấu trúc dữ liệu, sắp xếp, tìm kiếm và giải thuật đồ thị." }
            };

            var existingBooksById = db.Books.ToDictionary(b => b.Id);
            var missingBooks = initialBooks.Where(b => !existingBooksById.ContainsKey(b.Id)).ToList();
            if (missingBooks.Any())
            {
                db.Books.AddRange(missingBooks);
            }

            foreach (var seedBook in initialBooks)
            {
                if (existingBooksById.TryGetValue(seedBook.Id, out var existingBook) &&
                    (string.IsNullOrWhiteSpace(existingBook.Description) ||
                     existingBook.Description.Trim() == "Tài liệu học tập & nghiên cứu tại thư viện LibHub."))
                {
                    existingBook.Description = seedBook.Description;
                }
            }

            if (!db.Loans.Any())
            {
                // Phiếu mượn quá hạn 4 ngày của DG001 để test tính tiền phạt trả trễ
                db.Loans.Add(new Loan
                {
                    ReaderId = "DG001",
                    BookId = "S002",
                    BorrowDate = DateTime.Today.AddDays(-18).ToString("yyyy-MM-dd"),
                    DueDate = DateTime.Today.AddDays(-4).ToString("yyyy-MM-dd"),
                    Returned = false,
                    RenewalCount = 0
                });
            }

            db.SaveChanges();
        }
    }
}