# TMS — Hệ thống Quản lý Đào tạo (ICTU)

Repo quản lý yêu cầu (Requirements Management) cho dự án TMS, dùng GitHub Issues & Projects.

## Thông tin dự án

- **Môn học:** Phân tích và Quản lý Yêu cầu (AMS331)
- **Thời gian:** 12 tháng
- **Team:** 12 người (3 BA, 5 Dev, 2 QA, 1 PO, 1 RE Lead)
- **Mô hình:** Hybrid (upfront planning + Agile/Scrum)

## Cấu trúc quản lý yêu cầu

### Phân cấp yêu cầu

| Tầng | Cách biểu diễn trên GitHub |
|------|----------------------------|
| NEED | Issue `[NEED-xx]` + label `NEED-01`, `NEED-02`, ... (label này gắn cho mọi yêu cầu thuộc NEED đó) |
| FEAT | Issue `[FEAT-xx]` có label `feature` (đóng vai trò Epic của các UC) |
| UC | Issue `[UC-xx-nn]` có label `use-case` |
| SUPL | Issue `[SUPL-x-nn]` có label `non-functional` + label `FURPS-x` |
| Phase | Milestone: Phase 1 — MVP, Phase 2 — Enhanced, Phase 3 — Advanced |

Quan hệ cha-con NEED → FEAT → UC được thể hiện bằng **sub-issues** (và task list trong mô tả).

### Trạng thái yêu cầu

| Cột Projects | Ý nghĩa |
|--------------|---------|
| Backlog | Chưa được ưu tiên cho sprint hiện tại |
| In Analysis | BA đang phân tích |
| Specified | Đã có acceptance criteria |
| In Development | Developer đang code |
| In Review | QA đang test |
| Done | Đã hoàn thành, đã merge |

### Traceability

- Mỗi UC issue ghi rõ `FEAT ID` của FEAT cha; mỗi FEAT liệt kê các UC con.
- Mỗi Pull Request phải mention ít nhất 1 issue (ví dụ `Closes #12`).
- Workflow **Check Traceability** chạy hằng tuần để phát hiện UC chưa liên kết FEAT.

### Liên kết nhanh

- [Kanban Board](https://github.com/users/dtc245200188-nhl/projects/1)
- [Tạo issue mới từ template](https://github.com/dtc245200188-nhl/tms-requirements/issues/new/choose)
- [Hướng dẫn thiết lập ban đầu](docs/SETUP.md)
