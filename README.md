# CueCam

Teleprompter tiếng Việt chạy trên web, dùng cho cá nhân.

- Cuộn tự động hoặc **cuộn theo giọng nói** (Web Speech, tiếng Việt; tốt nhất trên Chrome)
- **Quay video** bằng camera trước/sau, chữ chạy ở nửa trên màn hình sát ống kính, lưu từng take
- Cỡ chữ, giãn dòng, vạch đọc, lật gương, đếm ngược, phím tắt, remote bấm slide (PageUp/PageDown)
- Nút Dán, nhập file PDF, Word (.docx), TXT, Markdown (thư viện pdf.js và mammoth nằm trong `lib/`)
- Kịch bản lưu ngay trong trình duyệt; nút "Sao lưu" xuất ra file JSON
- Mục "Liên hệ & ủng hộ" có mã VietQR

Mở: https://vanhoa2191.github.io/cue-cam/

Mô tả chi tiết, việc đã làm và định hướng: [docs/MO-TA-DU-AN.md](docs/MO-TA-DU-AN.md)

Toàn bộ app nằm trong `index.html` (cộng thư viện trong `lib/`), không cần build.

- Ghi âm MP3 dùng [lamejs](https://github.com/zhuker/lamejs) (LGPL-3.0), file gốc ở `lib/lame.min.js`.
- Lọc ồn chế độ Studio dùng RNNoise qua [@sapphi-red/web-noise-suppressor](https://github.com/sapphi-red/web-noise-suppressor) (MIT), file ở `lib/ns/`.
