# CueCam: mô tả dự án

Cập nhật: 23/12/2026. Bản đang chạy: **21.12 · 20**.
Mở app: https://vanhoa2191.github.io/cue-cam/

## 1. CueCam là gì

CueCam là teleprompter (máy nhắc chữ) tiếng Việt chạy trên trình duyệt. Người quay đọc chữ ngay gần ống kính, chữ chạy theo giọng nói, và quay video luôn trong app.

- **Người dùng chính:** tác giả dùng cá nhân, chủ yếu trên điện thoại Android. App để công khai, miễn phí, có mục ủng hộ tự nguyện.
- **Ưu tiên:** (1) cuộn chữ theo giọng nói, (2) quay video bằng camera điện thoại.
- **Nguyên tắc:** không cần máy chủ, không cần cài đặt. Kịch bản và video nằm trên máy người dùng. Chữ trong app viết dễ hiểu, không đưa thông số kỹ thuật.

## 2. Tính năng trên bản đang chạy

### Kịch bản
- Tạo, sửa, tìm, nhân bản, xoá. Tự lưu trong trình duyệt, sao lưu ra file JSON.
- Dán nhanh, hoặc nhập file PDF, Word (.docx), TXT, Markdown.
- Dòng bắt đầu bằng `##` là mốc đoạn, nhảy đoạn bằng PageUp/PageDown hoặc remote bấm slide.
- Đếm số từ và ước lượng thời gian đọc.

### Màn đọc
- Hai chế độ: **theo giọng nói** (mặc định) và **tự cuộn**.
- Chỉnh cỡ chữ, giãn dòng, độ rộng cột, vị trí dòng đang đọc, màu chữ, lật gương, đếm ngược, phím tắt.
- Đo tốc độ nói (từ/phút).

### Quay video và ghi âm
- Camera trước/sau, khung 9:16, 3:4, 16:9, thu phóng nếu máy hỗ trợ.
- Chọn micro, tự chuyển sang mic rời khi cắm, nhắc khi mic không có tiếng.
- Lọc giọng: Gốc, Giọng rõ, Studio (lọc ồn).
- Tạm dừng, tập dượt không ghi, xem lại ngay sau khi quay.
- Ghi âm riêng, xuất MP3. Xuất phụ đề `.srt` (thời gian lấy theo vị trí chữ chạy).

### Làm đẹp, bộ lọc, phông nền
Tất cả là tuỳ chọn, xử lý ngay trên máy, hiệu ứng được ghi thẳng vào video.
- Mịn da, sáng da, che quầng thâm, mắt sáng, tông màu, đèn studio, son môi, nút chỉnh tự động.
- 10 bộ lọc màu.
- Làm mờ hoặc thay phông nền (ảnh có sẵn hoặc ảnh riêng), có chế độ chất lượng cao cho máy đủ mạnh.
- Trang thử nghiệm [`matte.html`](https://vanhoa2191.github.io/cue-cam/matte.html): xử lý lại video đã quay để viền tóc, vai đẹp hơn.

### Lưu trữ
- Thư viện video và bản ghi âm theo kịch bản, đổi tên, đánh dấu take tốt.
- Tải lên Google Drive (app chỉ thấy file do chính nó tạo), có tuỳ chọn tự tải sau khi quay.
- Mở được khi không có mạng sau lần tải đầu (riêng phần nhận từng chữ cần mạng).

### Khác
Giao diện điện thoại tách màn danh sách và màn soạn thảo, ba nút Đọc, Quay, Ghi âm ở đáy. Có mục liên hệ tác giả và ủng hộ qua VietQR.

## 3. Cách cuộn theo giọng nói hoạt động

- App dùng nhận giọng nói tiếng Việt của trình duyệt (Web Speech), so vài từ vừa nghe với kịch bản để tìm đúng vị trí. Cách so chấp nhận sai lệch nhỏ.
- **Hạn chế trên điện thoại:** nhiều máy không cho nhận giọng trong lúc đang quay. Khi đó app chuyển sang chạy theo nhịp nói: chữ chạy khi có tiếng, dừng khi ngừng, với tốc độ từ/phút chỉnh được.

## 4. Công nghệ

| Phần | Cách làm |
|---|---|
| Ứng dụng | HTML, CSS, JavaScript thuần, gần như toàn bộ trong `index.html`, không cần build |
| Lưu dữ liệu | localStorage (kịch bản, cài đặt), IndexedDB (video, ghi âm) |
| Quay | MediaRecorder; WebGL và `captureStream` khi có hiệu ứng |
| AI trên máy | MediaPipe (mặt, tách người), MODNet và Robust Video Matting qua ONNX Runtime Web (WebGPU) |
| Âm thanh | Web Audio, RNNoise, lamejs |
| Nhập file | pdf.js, mammoth |
| Offline | Service worker (`sw.js`) |

**Triển khai:** GitHub Pages phát từ nhánh `gh-pages`. Đây là nhánh chứa bản mới nhất. Nhánh `main` đang cũ hơn, chưa có phần làm đẹp, phông nền và giao diện điện thoại mới. Mỗi lần phát hành cần tăng `APP_VERSION` trong `index.html`.

## 5. Những gì đã làm

| Ngày | Công việc |
|---|---|
| 19/11 | Lên kế hoạch, làm bản đầu: kịch bản, tự cuộn, cuộn theo giọng, quay camera, nhập file |
| 19/11 | Mic rời, thư viện video, đo tốc độ nói, lọc giọng, tải lên Google Drive |
| 19/11 | Đánh giá giao diện và sửa: thanh nút gọn, màn xem lại, tạm dừng, phụ đề, khung dọc/ngang |
| 19–20/11 | Làm đẹp, bộ lọc, phông nền, son môi, trang thử làm nét phông |
| 20–24/11 | Nút ủng hộ tác giả, mic rời và offline tốt hơn |
| 24/11 | Sửa video quay bị giật (PR #3, #4) |
| 30/11 | Đóng gói thử file APK Android; làm hướng dẫn cài theo thiết bị (PR #5) |
| 21–22/12 | Làm lại màn điện thoại, sửa lỗi giao diện (PR #6) |
| 22/12 | Làm bốn tính năng mới (PR #7) |

## 6. Đã làm nhưng chưa phát hành

- **[PR #7](https://github.com/vanhoa2191/cue-cam/pull/7)** (bản 22.12 · 21): cắt đầu đuôi video; phụ đề canh theo tiếng nói, sửa được và gắn vào video; quay theo từng đoạn rồi ghép; đồng bộ kịch bản giữa các máy qua Google Drive. Chưa thử với giọng người thật, tài khoản Drive thật và xuất MP4.
- **[PR #5](https://github.com/vanhoa2191/cue-cam/pull/5)**: tự nhận diện thiết bị và hướng dẫn cài app. PR này nhắm vào `main` nên gộp xong vẫn cần đưa sang `gh-pages`.
- **File APK Android** (bản TWA và bản Capacitor): đã build, chưa đăng lên GitHub Releases, chưa thử trên máy thật, ký bằng khoá thử nghiệm. Mã đóng gói chưa đưa vào repo.

## 7. Hạn chế và việc chưa kiểm chứng

- Phần lớn tính năng mới được thử trên trình duyệt giả lập. Độ mượt khi bật hiệu ứng, chất lượng giọng và phụ đề cần thử trên điện thoại thật.
- Cuộn theo giọng phụ thuộc trình duyệt. Chrome cho kết quả tốt nhất; iPhone cần Safari và bật Đọc chính tả.
- Video lưu trong trình duyệt có thể mất nếu xoá dữ liệu trang hoặc máy hết chỗ. Nên lưu về máy hoặc Drive.
- `index.html` đã lớn (khoảng 180 KB), ngày càng khó bảo trì.
- Robust Video Matting dùng giấy phép **GPL-3.0**, trong khi repo công khai và chưa có file giấy phép. Nên rà lại trước khi phát hành rộng.

## 8. Định hướng (đề xuất, chưa chốt)

**Trước mắt**
1. Phát hành PR #7 và thử trên điện thoại thật: phụ đề, đồng bộ Drive, xuất MP4.
2. Đo độ mượt và chất lượng khi bật làm đẹp, phông nền; chỉnh theo kết quả.
3. Đưa hướng dẫn cài app (PR #5) lên bản đang chạy.
4. Đồng bộ `main` với `gh-pages` để chỉ còn một nguồn mã chính.

**Tiếp theo**
- Phát hành APK chính thức: khoá ký riêng, đưa mã đóng gói vào repo (không kèm khoá), thử trên máy thật.
- Cải thiện cuộn theo giọng khi đang quay trên Android.
- Quyết định giữ, hoàn thiện hay bỏ trang làm nét phông thử nghiệm.
- Tách `index.html` thành các phần nhỏ, thêm kiểm thử tự động.
- Thêm file giấy phép và danh sách thư viện bên thứ ba.

## 9. Thư viện bên thứ ba

pdf.js, mammoth, lamejs (LGPL-3.0), RNNoise qua web-noise-suppressor (MIT), MediaPipe, ONNX Runtime Web, MODNet, Robust Video Matting (GPL-3.0), mediabunny. Phần lớn bản giấy phép đi kèm nằm trong `lib/` trên nhánh `gh-pages` (MODNet chưa có).
