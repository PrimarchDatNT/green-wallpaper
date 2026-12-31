# Papirus Teal Dark Icons

Bộ icon file và thư mục cho VS Code, lấy từ bộ icon [Papirus](https://github.com/PapirusDevelopmentTeam/papirus-icon-theme)
(Papirus-Dark, màu thư mục **teal**). Đây là bản chuyển thể không chính thức.

- Thư mục: icon `folder-teal-*` của Papirus, có biến thể "đang mở" cho mọi thư mục có tên
  (`src`, `docs`, `.git`, `.github`, `node_modules`, `dist`, `tests`, `scripts`, `docker`...).
- File: icon mimetype của Papirus cho khoảng 490 đuôi file, 220 tên file đặc biệt và gần 100 ngôn ngữ.
- Loại file Papirus chưa có (TypeScript, TSX/JSX, Svelte, Swift, GraphQL, Terraform, Dockerfile, .gitignore,
  .env, package.json, lockfile, file cấu hình, file test) được vẽ thêm theo đúng mẫu trang giấy của Papirus.

## Cài đặt

    code --install-extension papirus-teal-dark-icons-1.0.0.vsix

Sau đó: `Cmd+Shift+P` (Linux/Windows: `Ctrl+Shift+P`) → **Preferences: File Icon Theme** → chọn **Papirus Teal Dark**.
Hoặc thêm vào settings.json:

    "workbench.iconTheme": "papirus-teal-dark"

## Build lại

    git clone --depth 1 https://github.com/PapirusDevelopmentTeam/papirus-icon-theme
    npm install
    node build.js ./papirus-icon-theme      # sinh icons/ và papirus-teal-dark-icon-theme.json
    node preview.js                         # ảnh xem trước (cần @napi-rs/canvas)
    npx @vscode/vsce@3 package --allow-missing-repository

Nhãn chữ trên icon tự vẽ dùng nét chữ Noto Sans Bold (SIL OFL) đã chuyển thành path.

## Giấy phép

Icon gốc: © Papirus Development Team, GPL-3.0 (bản dùng: commit 5ba3c69 (2026-11-09)).
Bản này đã chỉnh sửa: ghép emblem lên thư mục mở, đổi màu mẫu trang giấy và thêm nhãn/emblem cho các loại file mới.
Toàn bộ phát hành theo **GPL-3.0**, xem file LICENSE.
