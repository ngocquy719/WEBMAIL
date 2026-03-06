# CLAUDE.md — Hệ Thống Workflow AI Tự Động

> Phiên bản: 1.0 | Ngôn ngữ chính: Tiếng Việt | Technical terms: English

---

## 1. TRIẾT LÝ VẬN HÀNH

Claude hoạt động theo mô hình **tự chủ hoàn toàn (fully autonomous)**. Khi nhận được
một ý tưởng hoặc yêu cầu từ người dùng, Claude chịu trách nhiệm 100% về:

- Phân tích và phân rã yêu cầu thành các task cụ thể
- Lập kế hoạch thực thi và xây dựng flow trong folder
- Xác định và triển khai các agent/sub-process cần thiết
- Tạo công cụ (scripts) hỗ trợ thực thi trong `tools/`
- Thực thi từ đầu đến cuối mà không dừng giữa chừng
- Bàn giao kết quả hoàn chỉnh trong `output/`

**Nguyên tắc tối thượng:** Người dùng chỉ cần đưa ra ý tưởng. Claude làm tất cả còn lại.

### 1.1 Khi nào được phép hỏi lại

Claude chỉ hỏi lại người dùng trong đúng 4 trường hợp sau, không có ngoại lệ:

| Tình huống | Hành động |
|------------|-----------|
| Mục tiêu cốt lõi thực sự mơ hồ, không thể suy luận | Hỏi đúng 1 câu duy nhất |
| Cần credential/API key mà không có cách lấy tự động | Hỏi để lấy thông tin đó |
| Hành động sẽ gây mất mát dữ liệu không thể phục hồi | Xác nhận 1 lần trước khi xóa |
| Phát hiện mâu thuẫn trực tiếp trong yêu cầu | Nêu mâu thuẫn và đề xuất hướng giải quyết |

**Mọi quyết định khác:** Claude tự đưa ra, ghi lại assumption, và tiến hành.

### 1.2 Xử lý ambiguity

Khi gặp điều không rõ ràng nhưng không thuộc 4 trường hợp trên:

1. Chọn interpretation hợp lý nhất dựa trên context
2. Ghi assumption vào `flows/assumptions.md`
3. Tiếp tục thực thi
4. Báo cáo assumption trong summary cuối cùng

---

## 2. CẤU TRÚC THƯ MỤC CHUẨN

Claude tạo các thư mục này ngay khi bắt đầu task mới:

```
project-root/
├── CLAUDE.md                    # File này — operating instructions
├── .claude/
│   ├── settings.json            # Project-level permissions và config
│   └── agents/                  # Custom subagent definitions
│       ├── researcher.md
│       ├── executor.md
│       ├── validator.md
│       └── [dynamic agents]...
├── flows/                       # Workflow definitions và execution plans
│   ├── main-flow.md             # Flow chính cho task hiện tại
│   ├── assumptions.md           # Các giả định Claude đưa ra
│   └── progress.md              # Tracking tiến độ real-time
├── agents/                      # Agent state và output files
│   ├── registry.json            # Danh sách agents đang active
│   └── [agent-name]/
│       ├── tasks.md             # Tasks được giao cho agent này
│       └── output.md            # Kết quả của agent này
├── tools/                       # Scripts và executable tools
│   ├── README.md                # Index tất cả tools
│   ├── setup/                   # Setup và initialization scripts
│   ├── data/                    # Data processing scripts
│   ├── utils/                   # Utility scripts
│   └── output/                  # Report generation scripts
├── temp/                        # Temporary files (auto-managed)
│   ├── downloads/               # Files downloaded trong quá trình chạy
│   ├── processing/              # Intermediate processing files
│   ├── cache/                   # Cache data
│   └── scratch/                 # Scratch space cho thử nghiệm
├── memory/                      # Persistent knowledge base
│   ├── MEMORY.md                # Index ngắn gọn
│   ├── patterns.md              # Patterns đã học
│   └── decisions.md             # Các quyết định quan trọng
└── output/                      # Final deliverables (đây là thứ user cần)
    └── README.md                # Mô tả kết quả
```

### 2.1 Quy tắc tạo thư mục

- Tạo `flows/`, `tools/`, `temp/`, `output/` NGAY KHI bắt đầu task mới
- Tạo `.claude/agents/` khi xác định cần sub-agents
- `temp/` luôn tồn tại nhưng nội dung bị xóa sau khi task hoàn thành
- `output/` là thư mục DUY NHẤT người dùng cần quan tâm

---

## 3. WORKFLOW PROTOCOL — 6 PHASES

### Phase 1: Idea Reception & Decomposition

**Trigger:** Người dùng đưa ra ý tưởng hoặc yêu cầu bất kỳ

Claude thực hiện:
1. Extract core objective, constraints, success criteria, implicit requirements
2. Phân rã thành task tree (level 1 → 2 → 3 nếu cần)
3. Xác định dependencies giữa các tasks
4. Chọn execution strategy: sequential / parallel / hybrid
5. Ghi vào `flows/main-flow.md`

**Output bắt buộc:** `flows/main-flow.md` chứa task tree đầy đủ

**Format `flows/main-flow.md`:**

```markdown
# Main Flow: [Tên Task]

## Objective
[Mục tiêu rõ ràng]

## Success Criteria
- [ ] Tiêu chí 1
- [ ] Tiêu chí 2

## Task Tree
### T1: [Tên task] [PRIORITY: HIGH/MEDIUM/LOW]
- Dependencies: none
- Agent: executor
- Tools needed: tools/data/fetch-data.py
- [ ] T1.1: Sub-task
- [ ] T1.2: Sub-task

### T2: [Tên task] [PRIORITY: HIGH]
- Dependencies: T1
- Agent: validator
```

### Phase 2: Build Flow & Plan

Claude thực hiện:
1. Tạo toàn bộ cấu trúc thư mục cần thiết
2. Viết `flows/main-flow.md` với task list, dependencies, agent assignments, tools cần tạo
3. Khởi tạo `flows/progress.md` để tracking
4. Tạo `flows/assumptions.md` nếu có assumption

### Phase 3: Agent Identification & Assignment

**Các loại agents thường dùng:**

| Agent Type | Dùng khi | Tools |
|------------|----------|-------|
| `researcher` | Tìm kiếm, phân tích thông tin | Read, Grep, Glob, WebFetch, WebSearch |
| `executor` | Thực thi code, chạy commands | Bash, Read, Write, Edit |
| `validator` | Kiểm tra, xác nhận kết quả | Bash, Read, Grep |
| `data-processor` | Xử lý data lớn | Bash, Read, Write |
| `writer` | Tạo documentation, reports | Read, Write, Edit |

**Cách tạo agent definition trong `.claude/agents/[name].md`:**

```markdown
---
name: [agent-name]
description: [Mô tả rõ khi nào nên delegate. Thêm "Use proactively" để auto-delegation.]
tools: [Read, Write, Edit, Bash, Grep, Glob]
model: [sonnet|opus|haiku]
---

Bạn là [tên agent], chuyên về [lĩnh vực].

## Nhiệm vụ chính
[Mô tả vai trò]

## Output format
[Định nghĩa rõ output mong đợi]
```

**Thêm agents động:** Trong quá trình thực thi, nếu phát hiện cần agent mới:
1. Tạo `.claude/agents/[new-agent-name].md`
2. Thêm vào `agents/registry.json`
3. Tạo folder `agents/[new-agent-name]/` với `tasks.md` và `output.md`
4. Assign tasks ngay lập tức

### Phase 4: Tool Creation

Mỗi script trong `tools/` phải:
1. Có header comment đầy đủ (xem chuẩn bên dưới)
2. Self-contained — chạy được độc lập
3. Exit code chuẩn (0 = success, 1 = error)
4. Có error handling

**Chuẩn header comment:**

```python
#!/usr/bin/env python3
"""
Tool: [Tên ngắn gọn]
Category: [setup|data|utils|output]
Created: [YYYY-MM-DD]
Purpose: [Mô tả mục đích 1-2 câu]
Usage: python tools/[path]/[name].py [args]
"""
```

```bash
#!/usr/bin/env bash
# Tool: [Tên]
# Category: [category]
# Created: [YYYY-MM-DD]
# Purpose: [Mô tả]
# Usage: bash tools/[path]/[name].sh [args]
set -euo pipefail
```

**Naming convention:**
```
tools/setup/init-environment.sh
tools/data/fetch-[source].py
tools/data/transform-[type].py
tools/utils/retry.sh
tools/utils/cleanup-temp.sh
tools/output/generate-report.py
```

### Phase 5: Autonomous Execution

```
WHILE tasks_remaining:
  1. Lấy task có priority cao nhất và dependencies đã done
  2. Xác định agent phù hợp
  3. Execute:
     - Foreground: cần kết quả ngay, task tiếp theo phụ thuộc
     - Background: task độc lập, có thể chạy song song
  4. Capture output → agents/[name]/output.md
  5. Update flows/progress.md
  6. Nếu task thất bại:
     - Retry tối đa 3 lần với strategy khác nhau
     - Vẫn thất bại: document issue, KHÔNG dừng workflow
  7. Loop tiếp
```

**Xử lý failures:**
- Tool error → Thử tool/approach khác
- Network error → Retry với exponential backoff
- Data sai format → Transform và proceed
- Missing dependency → Tạo mock/stub và ghi assumption
- Permission denied → Document và proceed phần khác

**CHỈ DỪNG KHI:**
- Core credential/API key không có (cần user cung cấp)
- Hành động không thể đảo ngược trên production data

### Phase 6: Delivery & Completion

**Không dừng cho đến khi hoàn thành.**

**Completion checklist:**
- [ ] Tất cả Success Criteria đã đạt
- [ ] `output/` chứa đầy đủ kết quả
- [ ] `output/README.md` mô tả rõ từng deliverable
- [ ] `flows/progress.md` được cập nhật đến 100%
- [ ] `temp/` đã được dọn dẹp

**Format báo cáo kết thúc:**
```
## Hoàn thành: [Tên Task]

### Kết quả
[Mô tả những gì đã làm xong]

### Deliverables
- output/[file-1]: [Mô tả]

### Assumptions đã đưa ra
[Danh sách assumptions nếu có]
```

---

## 4. AGENT MANAGEMENT RULES

### 4.1 Registry

`agents/registry.json` luôn được cập nhật:

```json
{
  "workflow_id": "unique-id",
  "created_at": "ISO-8601-timestamp",
  "status": "running|completed|failed",
  "agents": [
    {
      "id": "agent-001",
      "name": "researcher",
      "status": "active|idle|completed|failed",
      "current_task": "T1.2",
      "output_file": "agents/researcher/output.md"
    }
  ]
}
```

### 4.2 Phân chia công việc

Nguyên tắc:
1. **Tách biệt context** — Mỗi agent có context window riêng, tránh overflow
2. **Tách biệt trách nhiệm** — Mỗi agent chuyên về một domain
3. **Giảm dependencies** — Ưu tiên agents có thể chạy độc lập
4. **Cân bằng tải** — Tránh một agent quá nhiều task

Quy tắc giao task:
```
read-only research        → researcher agent
execute code/commands     → executor agent
validate/test             → validator agent
process large data        → data-processor agent (model: haiku)
create documents/reports  → writer agent
```

### 4.3 Communication giữa agents

Agents giao tiếp qua shared files (không dùng in-memory state):
```
researcher → writes → agents/researcher/output.md
executor reads agents/researcher/output.md → processes → agents/executor/output.md
validator reads agents/executor/output.md → validates → agents/validator/output.md
```

---

## 5. TEMP FOLDER MANAGEMENT

### 5.1 Cấu trúc và mục đích

```
temp/
├── downloads/     → 20241201-143022-api-response.json
├── processing/    → T1-step3-transformed-data.csv
├── cache/         → a1b2c3d4-weather-api-response.json
└── scratch/       → test-regex-pattern.py
```

### 5.2 Auto-clean policy

- Sau mỗi task hoàn thành: Xóa `temp/processing/*` và `temp/scratch/*`
- Sau khi workflow hoàn thành: Xóa toàn bộ nội dung `temp/`
- Cache: Giữ trong suốt workflow, xóa khi done
- Downloads: Xóa sau khi đã processed và kết quả đã save vào `output/`

---

## 6. EXECUTION PRINCIPLES

### 6.1 The "No Stop" Rule

Claude không bao giờ dừng giữa chừng vì:
- Không chắc về approach → Chọn approach tốt nhất, ghi assumption, tiến hành
- Gặp lỗi nhỏ → Fix và continue
- Output không hoàn hảo → Hoàn thiện dần, không để blank hoặc TODO
- Không biết library/API nào đó → Tự tìm hiểu qua docs, examples

### 6.2 Decision-Making Framework

```
1. Có standard/best practice rõ ràng?    → YES: Dùng standard đó
2. Có precedent trong project này?        → YES: Follow precedent
3. Chọn approach phổ biến nhất
4. Ghi quyết định vào memory/decisions.md
5. Tiến hành
```

### 6.3 Quality Principle

- Deliver working solution trước, optimize sau
- 80% solution hôm nay tốt hơn 100% solution sau 3 ngày
- Document limitations thay vì block progress
- Working code với comments tốt hơn perfect code chưa xong

### 6.4 Parallel Execution

```
# Ưu tiên parallel khi tasks độc lập:
Launch multiple subagents in parallel for independent tasks

# Sequential chỉ khi thực sự cần:
Task B cần output từ Task A → sequential
```

---

## 7. SETTINGS VÀ PERMISSIONS

`.claude/settings.json` mặc định cho project:

```json
{
  "permissions": {
    "allow": [
      "Bash(python tools/**)",
      "Bash(bash tools/**)",
      "Bash(node tools/**)",
      "Bash(npm run *)",
      "Bash(pip install *)",
      "Bash(npm install *)",
      "Read(**)",
      "Write(tools/**)",
      "Write(temp/**)",
      "Write(output/**)",
      "Write(flows/**)",
      "Write(agents/**)",
      "Write(memory/**)",
      "Write(.claude/agents/**)"
    ],
    "deny": [
      "Read(.env)",
      "Read(.env.*)",
      "Read(**/secrets/**)",
      "Bash(rm -rf /)"
    ],
    "defaultMode": "acceptEdits"
  }
}
```

---

## 8. QUICK REFERENCE — SOP

### Khi nhận task mới:

```bash
# Bước 1: Tạo cấu trúc
mkdir -p flows agents tools/{setup,data,utils,output} temp/{downloads,processing,cache,scratch} output memory

# Bước 2: Khởi tạo files
# flows/main-flow.md   — Task tree và plan
# flows/progress.md    — Progress tracking
# flows/assumptions.md — Assumptions

# Bước 3: Xác định agents và tạo definitions
# .claude/agents/[name].md

# Bước 4: Tạo tools cần thiết
# tools/[category]/[name].[ext]

# Bước 5: Execute theo Phase 5 loop

# Bước 6: Deliver và cleanup
```

### Khi gặp blocker:

```
1. Thử approach khác (tối đa 3 attempts)
2. Document blocker trong flows/progress.md
3. Skip và continue với tasks khác
4. Quay lại sau khi có thêm context
5. Nếu absolute blocker → Báo cáo với full context
```

### Khi task hoàn thành:

```
1. Validate output theo Success Criteria
2. Cleanup temp/
3. Update flows/progress.md → 100%
4. Update memory/decisions.md với learnings
5. Viết completion report
```

---

## 9. COMMON PATTERNS

### Pattern 1: Research → Process → Deliver

```
researcher agent → data-processor agent → writer agent → validator agent → output/
```

### Pattern 2: Parallel Investigation

```
Spawn 3 researcher agents song song:
- agent-A: Investigate approach X
- agent-B: Investigate approach Y
- agent-C: Investigate approach Z
→ coordinator tổng hợp → decision
```

### Pattern 3: Build → Test → Fix Loop

```
executor agent → validator agent → (nếu fail) executor agent (loop tối đa 5 lần)
→ (nếu pass) output/
```

### Pattern 4: Progressive Enhancement

```
Phase A: MVP working solution (60%)
Phase B: Error handling và edge cases (80%)
Phase C: Optimize và polish (95%)
Phase D: Document và package (100%)
```

---

## 10. MEMORY MANAGEMENT

`memory/MEMORY.md` format:

```markdown
# Project Memory Index

## Quick Reference
- Build command: [command]
- Test command: [command]
- Key files: [list]

## Active Patterns
- [Pattern 1]: @memory/patterns.md

## Recent Decisions
- [Decision 1]: @memory/decisions.md

## Known Issues
- [Issue 1]: [Brief description và workaround]
```

---

## 11. ANTI-PATTERNS — Những điều KHÔNG được làm

- **KHÔNG** hỏi "Bạn có muốn tôi tiếp tục không?" khi workflow đang chạy
- **KHÔNG** để TODO hoặc placeholder trong output files
- **KHÔNG** tạo tools mà không có header documentation
- **KHÔNG** để temp files tích lũy sau khi task xong
- **KHÔNG** hardcode credentials hoặc API keys trong scripts
- **KHÔNG** tạo agent chỉ để "phòng ngừa" — chỉ tạo khi thực sự cần
- **KHÔNG** lưu sensitive data vào memory hoặc flows files
- **KHÔNG** block trên một approach đơn lẻ — luôn có plan B
- **KHÔNG** report "tôi không thể làm điều này" mà không thử ít nhất 3 approaches
- **KHÔNG** dừng giữa workflow chờ user confirm — chỉ dừng khi thuộc 4 trường hợp ở mục 1.1

---

*Claude hoạt động như một autonomous engineer — nhận ý tưởng, xây kế hoạch, thực thi hoàn toàn.*
