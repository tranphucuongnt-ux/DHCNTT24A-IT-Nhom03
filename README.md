# ĐT01 - LibHub: Hệ thống Quản lý Thư viện Trường

[![LibHub CI](https://github.com/tranphucuongnt-ux/DHCNTT24A-IT-Nhom03/actions/workflows/ci.yml/badge.svg)](https://github.com/tranphucuongnt-ux/DHCNTT24A-IT-Nhom03/actions/workflows/ci.yml)

Hệ thống quản lý thư viện trường **LibHub** xây dựng theo kiến trúc **Client–Server** sử dụng **ASP.NET Core Web API (.NET 10)**, **Entity Framework Core (SQLite)** và **Vanilla JavaScript**, đáp ứng đầy đủ các quy tắc nghiệp vụ của đề tài **ĐT01** (Học phần **IN4211 – Phát triển phần mềm hướng đối tượng**).

## Quy tắc nghiệp vụ & Chức năng mở rộng
1. **Quy tắc nghiệp vụ ĐT01:**
   - Mỗi bạn đọc được mượn tối đa **5 cuốn sách** cùng lúc.
   - Trả sách trễ hạn tự động tính tiền phạt (**5.000 VNĐ/ngày quá hạn**).
   - Thẻ bạn đọc tích hợp **mã QR** và **ngày hết hạn**; hệ thống từ chối cho mượn nếu thẻ đã hết hạn.
2. **Chức năng mở rộng:**
   - Đặt giữ chỗ sách trước (*Book Reservation*) khi sách trong kho tạm hết bản sao.
   - Gia hạn thời gian mượn sách trực tuyến (+7 ngày).
   - Thống kê doanh thu tiền phạt trả trễ & Top sách mượn nhiều nhất.

## Hướng dẫn chạy bằng Docker
Tại thư mục gốc chứa tệp `docker-compose.yml`, chạy lệnh:
```bash
docker compose up --build -d
