# Lộ trình giao – nhận đa kho: trang học kiến thức khoá luận

Xem trang: **https://nguyenhieu443818.github.io/MDVRPTW-web/**

Trang web tĩnh để học kiến thức của khoá luận "Nghiên cứu và ứng dụng trí tuệ nhân tạo xây dựng hệ thống hỗ trợ lập lộ trình giao – nhận hàng cho mạng lưới đa kho". Nội dung bám theo bố cục đề cương:

| Trang | Nội dung |
|---|---|
| Học theo buổi | 26 bài nhỏ xếp sẵn thành 16 buổi khoảng 1 giờ, bắt đầu từ khái niệm nền cho người mới (thêm 4 buổi đọc mã tuỳ chọn); đánh dấu hiểu rõ / chưa chắc, bài chưa chắc được gom để ôn lại |
| Chương 1 | Khái niệm nền và cách đọc ký hiệu, VRP và tự lập tuyến, so sánh ba nhóm phương pháp tối ưu, biên Pareto, công cụ |
| Mục 2.1 | Mô tả bài toán: hai loại kho, ba dạng tuyến, ví dụ 6 khách tính tay; ký hiệu, hàm mục tiêu TOC/NV, 20 ràng buộc kèm trò chơi tìm lỗi, mô hình thời gian |
| Mục 2.2 | Chín khái niệm GA minh hoạ trên ví dụ 6 khách, GA chạy từng bước (mỗi phương án là một thẻ bản đồ), các thành phần (mã hoá, giải mã, chọn lọc, PMX, đột biến), NSGA-II, tìm kiếm cục bộ, phân cụm AP, phân cụm hai tầng, khởi tạo góc cực |
| Chương 3 | 30 bài toán, kết quả 8 thuật toán, kiểm định Wilcoxon từng bước, kiến trúc hệ thống và bản chạy thử 6 khối |
| Phòng thí nghiệm | Chạy NSGA-II thật trong trình duyệt trên ví dụ 6 khách hoặc 30 bài toán |
| Kế hoạch | 13 tuần theo đề cương, đánh dấu tiến độ (lưu trên trình duyệt) |
| Hỏi đáp | 105 câu hỏi tìm được không dấu, 35 câu trắc nghiệm |

Mọi minh hoạ chạy trên cùng mô hình chi phí với mã Python của đề tài. Mô hình JavaScript đã được đối chiếu với 240 lời giải thực nghiệm (khớp 240/240, sai lệch lớn nhất 0.005 USD).

## Chạy thử trên máy

Không cần cài gì, không có bước build. Mở `index.html` trực tiếp hoặc chạy máy chủ tĩnh:

```bash
python3 -m http.server 8000
# mở http://localhost:8000
```

Công thức dùng KaTeX và phông chữ Google Fonts qua CDN. Khi không có mạng, công thức hiện dạng TeX và trang vẫn dùng được.

## Cấu trúc

```
index.html          toàn bộ nội dung, định tuyến theo #hash
css/site.css
js/model.js         mô hình: khoảng cách, tải, chọn giờ rời kho, giải mã, TOC/NV
js/ap.js            phân cụm Affinity Propagation, độ đo 3D và STD-AP, hai tầng
js/ga.js            NSGA-II: PMX, đột biến, xếp tầng, khoảng cách đám đông, phá – sửa
js/ui.js            vẽ bản đồ, trục, đường
js/demos.js         các minh hoạ trong chương
js/demos2.js        minh hoạ cho người mới: chín khái niệm GA, GA từng bước, tự lập tuyến, tìm lỗi ràng buộc, Wilcoxon, hệ thống
js/lab.js           phòng thí nghiệm và hình chính ở trang chủ
js/hoidap.js        tìm kiếm hỏi đáp, trắc nghiệm, kế hoạch
js/lichhoc.js       học theo buổi: hiển thị các buổi, đánh dấu tiến độ, danh sách cần ôn
js/app.js           định tuyến, khởi tạo minh hoạ, KaTeX
data/*.js           dữ liệu (instances.js, results.js sinh bằng tools/build_data.py; còn lại viết tay)
tools/              sinh dữ liệu và kiểm tra
```

## Sửa nội dung

- Hỏi đáp và trắc nghiệm: `data/hoidap.js` (trường `c` là chương, `l` là liên kết tới mục, `k` là từ khoá tìm kiếm).
- Bài học và buổi học: `data/baihoc.js` (mỗi bài có thời gian ước lượng `m` bằng tổng thời gian các bước; `hoi` là phần đầu câu hỏi trong hỏi đáp; giữ nguyên `id`; cách chia buổi ở `DATA.buoi` cuối file).
- Kế hoạch 13 tuần: `data/kehoach.js` (giữ nguyên `id` của việc đã có để không mất đánh dấu của người dùng).
- Nội dung chương: `index.html`.

## Sinh lại dữ liệu và kiểm tra

Cần thư mục dự án gốc `MDVRPTW` đặt cạnh thư mục này.

```bash
python3 tools/build_data.py ../MDVRPTW/std_ap_solver   # data/instances.js, data/results.js
node tools/kiem_tra_js.mjs                             # đối chiếu 240 lời giải .sol và ví dụ 6 khách
node tools/kiem_tra_ga.mjs 1 150                       # PMX, AP, xếp tầng, chạy GA trên Bài toán 1
```

## Đưa lên GitHub Pages

Lần đầu:

```bash
brew install gh
gh auth login                                   # đăng nhập GitHub
gh repo create MDVRPTW-web --public --source . --push
gh api repos/NguyenHieu443818/MDVRPTW-web/pages -X POST -f "source[branch]=main" -f "source[path]=/"
```

Sau vài phút trang có ở `https://nguyenhieu443818.github.io/MDVRPTW-web/`. GitHub Pages miễn phí yêu cầu repo công khai.

Cập nhật về sau: sửa file, rồi `git commit` và `git push`; GitHub Pages tự đăng lại.
