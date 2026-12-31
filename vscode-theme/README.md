# Frog Green

Theme tối cho VS Code: nền xám trung tính `#252525`, chữ trắng như terminal, xanh lá `#7ed957`
chỉ dùng cho điểm nhấn (tab đang mở, mục đang chọn, con trỏ, vùng chọn, kết quả tìm, badge, nút CTA).
Đỏ / vàng chỉ còn cho lỗi và cảnh báo.

- **Frog Green**: code chủ yếu trắng; từ khoá xanh lá, kiểu dữ liệu và chuỗi là các sắc xanh nhạt, comment xám.
- **Frog Green Terminal**: code trắng trơn như shell; chỉ từ khoá màu xanh lá, comment xám.

Terminal tích hợp: nền `#252525`, chữ `#e8e8e8`, con trỏ xanh lá, 16 màu ANSI chuẩn dễ đọc.

## Cài đặt

    code --install-extension frog-green-theme-1.1.0.vsix

Sau đó: `Ctrl+K Ctrl+T` (macOS: `Cmd+K Cmd+T`) → chọn **Frog Green** hoặc **Frog Green Terminal**.

## Cho cảm giác "terminal console" hơn (tuỳ chọn, thêm vào settings.json)

    "editor.fontFamily": "'JetBrains Mono', 'Ubuntu Mono', monospace",
    "editor.cursorStyle": "block",
    "editor.cursorBlinking": "phase",
    "terminal.integrated.cursorStyle": "block",
    "terminal.integrated.cursorBlinking": true
