# Thiết lập ban đầu (làm một lần)

## 1. Chạy workflow "Bootstrap TMS"

1. Vào tab **Actions**. Nếu GitHub hỏi, bấm nút bật workflows ("I understand my workflows, go ahead and enable them").
2. Chọn **Bootstrap TMS** ở cột trái → **Run workflow**.
   - Muốn xem trước, tick `dry_run` rồi chạy. Chỉ ghi log, không tạo gì.
3. Chờ dấu ✓ xanh (khoảng 1–2 phút). Kết quả (danh sách ID → số issue) nằm ở tab **Summary** của lần chạy.

Workflow sẽ tự làm:

- Điền username GitHub của bạn vào `README.md` và `.github/ISSUE_TEMPLATE/config.yml` (thay `OWNER`).
- Tạo 21 labels, 3 milestones (Phase 1 / 2 / 3).
- Tạo 22 issue: 3 NEED, 6 FEAT, 11 UC, 2 SUPL; gắn label, milestone, nội dung theo template.
- Gắn quan hệ cha-con bằng sub-issues: NEED → FEAT → UC.

Chạy lại nhiều lần cũng an toàn: issue nào đã có sẽ được bỏ qua.

## 2. Tạo Project Kanban (làm tay, khoảng 5 phút)

GitHub chưa cho tạo project và cấu hình automation bằng file, nên phần này làm trên giao diện:

1. Tab **Projects** → **New project** → chọn template **Board** → đặt tên `TMS — Requirement Tracker`.
2. Menu ⋯ → **Settings** → field **Status** → sửa thành 6 giá trị theo đúng thứ tự:
   `Backlog`, `In Analysis`, `Specified`, `In Development`, `In Review`, `Done`.
3. Menu ⋯ → **Workflows**, bật:
   - **Item added to project** → Status = `Backlog`
   - **Item closed** → Status = `Done`
   - **Item reopened** → Status = `In Analysis`
   - **Auto-add to project** → repo của bạn, filter `is:issue` (gói GitHub Free chỉ có 1 workflow auto-add, và workflow này chỉ thêm item tạo sau khi bật).
4. Thêm các issue đã tạo ở bước 1: trong board bấm **+** ở cuối cột → **Add item from repository** → chọn tất cả issue.
5. Mở lại README.md, sửa link Kanban nếu số project không phải `1`.

## 3. Kiểm tra traceability

Tab **Actions** → **Check Traceability** → **Run workflow**. Nếu có UC thiếu FEAT, run sẽ báo đỏ và liệt kê trong tab Summary. Workflow cũng tự chạy lúc 9h sáng thứ Hai hằng tuần (giờ Việt Nam).

## Cấu trúc repo

| Đường dẫn | Công dụng |
|-----------|-----------|
| `.github/ISSUE_TEMPLATE/` | 4 template (Feature Request, User Story, Bug Report, Change Request) + `config.yml` |
| `.github/seed/requirements.json` | Dữ liệu NEED / FEAT / UC / SUPL, labels, milestones (sửa nội dung ở đây trước khi chạy Bootstrap nếu muốn) |
| `.github/scripts/bootstrap.js` | Script tạo labels, milestones, issues từ file seed |
| `.github/workflows/bootstrap.yml` | Chạy script trên (thủ công, một lần) |
| `.github/workflows/check-traceability.yml` | Kiểm tra UC thiếu FEAT hằng tuần |
| `.github/workflows/auto-label-issues.yml` | Tự gắn `needs-analysis` cho issue mới (trừ bug) |
