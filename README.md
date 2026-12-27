# WDLab04 — JavaScript, DOM, Events & API

Bài thực hành môn Thiết kế Web của **Đoàn Nguyễn Minh Huy (22110073)**. Repository gồm hai ứng dụng dùng HTML, CSS và JavaScript thuần. Mỗi ứng dụng tải dữ liệu mẫu từ JSON, dựng giao diện từ dữ liệu và lưu thay đổi bằng `localStorage`.

## Chạy trên máy

Mở Terminal tại thư mục gốc của repository, nơi có `ReadNest-extended/` và `RecipeBox/`. Chạy:

```sh
python3 -m http.server 5500
```

| Ứng dụng | Địa chỉ |
| --- | --- |
| ReadNest-extended | [localhost:5500/ReadNest-extended/](http://localhost:5500/ReadNest-extended/) |
| RecipeBox | [localhost:5500/RecipeBox/](http://localhost:5500/RecipeBox/) |

Mở qua HTTP để trình duyệt tải được JSON bằng `fetch`. Phần khám phá sách và món ăn cần Internet để gọi API công khai.

## ReadNest-extended

[ReadNest-extended](ReadNest-extended/) mở rộng mã nền ReadNest của bài lab. Tủ sách có 10 cuốn mẫu, hỗ trợ tìm kiếm, lọc, sắp xếp, thêm, sửa, xóa và tìm sách trên Open Library.

| Mã | Tính năng bổ sung |
| --- | --- |
| F1 | Đổi chế độ sáng/tối và nhớ lựa chọn khi tải lại. |
| F2 | Cộng 10 trang hoặc nhập tổng số trang đã đọc. Đọc đủ trang thì tự chuyển sang **Đã đọc**. |
| F3 | Dùng `/` để focus ô tìm kiếm và Esc để xóa từ khóa. Khi hộp thoại mở, Esc đóng hộp thoại. |
| F6 | Phân trang 8 cuốn. Đổi từ khóa, bộ lọc hoặc cách sắp xếp thì về trang đầu. |
| F7 | Hoàn tác lần xóa gần nhất trong 5 giây và đưa sách về vị trí cũ. |
| F8 | Xuất `books-export.json`, kiểm tra file nhập và xem trước ID trùng. Có thể nhập thêm hoặc xác nhận thay toàn bộ tủ. |
| F9 | Hiện biểu đồ số sách theo thể loại. Biểu đồ tự cập nhật theo toàn bộ tủ sách. |

## RecipeBox

[RecipeBox](RecipeBox/) là sổ công thức cá nhân với 12 món mẫu. Người dùng có thể:

- Tìm theo tên món hoặc nguyên liệu, kết hợp lọc theo loại món, độ khó, yêu thích và sắp xếp.
- Xem thống kê, đánh dấu yêu thích và mở hộp thoại xem chi tiết công thức.
- Thêm, sửa và xóa món. Form báo lỗi theo từng ô, có thanh trượt khẩu phần và nhận một nguyên liệu trên mỗi dòng.
- Tìm món trên TheMealDB rồi thêm vào sổ. Các trường thời gian, độ khó và khẩu phần dùng giá trị mặc định có thể chỉnh sửa.
- Tải lại trang để tiếp tục với dữ liệu đã lưu hoặc dùng nút **Khôi phục dữ liệu gốc** để trở về bộ món mẫu.

## Cấu trúc thư mục

```text
.
├── ReadNest-extended/
│   ├── index.html
│   ├── styles.css
│   ├── js/app.js
│   └── data/books.json
├── RecipeBox/
│   ├── index.html
│   ├── styles.css
│   ├── js/app.js
│   └── data/recipes.json
└── README.md
```

Hai ứng dụng dùng khóa dữ liệu riêng là `readnest.extended.books` và `recipebox.recipes`. Các luồng thêm, sửa, xóa, lưu sau khi tải lại và xử lý lỗi tải dữ liệu đã được kiểm thử trên Chrome. Bố cục đã được kiểm tra ở 390 px và 1440 px.
