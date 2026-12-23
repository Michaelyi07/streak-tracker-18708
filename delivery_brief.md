# delivery_brief.md — 订单 #18708 交付对照表

## 一、订单验收标准（AC）逐字引用（中文原文）

1. 一道完整的「React + Node·功能开发」题：任务说明、初始 workspace、参考解、verifier 齐全。
2. 环境能独立启动并稳定复现。
3. verifier 由工程师独立设计复核，覆盖功能与回归，含正确性检查，适用时含性能/交互。
4. 不完整实现与规避测试不通过；不同正确实现均通过。
5. 附来源与授权说明。

## 二、AC → 交付物 → 验证方式 映射表

| AC（逐字） | 交付物文件 | 验证方式 |
|---|---|---|
| AC1 完整题目（任务说明/初始 workspace/参考解/verifier 齐全） | `task-brief.md`（3 轮任务说明 + keep-list）、`workspace/`（挖坑初始 repo）、`reference-solution/`（参考解 repo，tags r1/r2/r3）、`verifier/`（22 pytest cases） | 文件树齐全；workspace 与 reference-solution 均为独立 git repo 且有 commit；verifier 全套可执行 |
| AC2 环境能独立启动并稳定复现 | `workspace/README.md` 一键启动（`npm install && npm start` 一条命令）、`server/index.js` 内置 `/health`、幂等 seed、`verifier/run.sh`/`run.ps1` | evidence/01：workspace fresh checkout 启动 → `/health` 200；reference/alternate 以相同方式启动并可重复运行 |
| AC3 verifier 工程师独立设计复核，覆盖功能与回归，含正确性检查，适用时含性能/交互 | `verifier/` 22 cases 分 round1/round2/round3 三个 marker；`run.sh` 分三阶段执行（round1 → round1+2 → 全量），早期轮次 case 在后续轮次实现后重跑=回归 | evidence/02：三阶段 pytest 真实输出；22 cases 全绿；正确性断言具体 payload 与 status code；交互项（tooltip/optimistic update）在 task-brief 中描述并由 round3 case 覆盖服务端对应行为 |
| AC4 不完整实现与规避测试不通过；不同正确实现均通过 | `mutants/mutant-utc-streak/`（streak 用 UTC 天计算 → traveler case 红）、`mutants/mutant-double-forgive/`（7 天窗口内二次补签放行 → 对应 case 红）、`alternate-solution/`（存 local dates 而非 instants 的第二正确实现） | evidence/03：mutant-utc-streak → `test_round3.py::test_traveler_utc_plus14_to_utc_minus10_streak_preserved` FAIL；evidence/04：mutant-double-forgive → `test_round2.py::test_cover_within_7_day_window_conflict_409` FAIL；evidence/05：alternate-solution 22 cases 全绿 |
| AC5 附来源与授权说明 | `SOURCES.md`（self-authored 文件清单 + OSS license 清单含原文链接；授权覆盖 AI 训练/评测与改写加工；无真实生产数据/凭证/个人数据） | SOURCES.md 逐文件核对 |

## 三、投标承诺逐项兑现清单

| 投标承诺 | 兑现位置 | 兑现状态 |
|---|---|---|
| task-brief.md（3 rounds with keep-lists） | `task-brief.md`：round1 基础 streak + heatmap；round2 covered miss（补签，7 天窗口 ≤1 次）+ tooltip；round3 时区鲁棒性（traveler/DST）+ optimistic update。每轮 keep-list 列明不得破坏的既有行为 | ✅ |
| workspace/（git repo, pinned deps, seed data, README one-command start, health check） | `workspace/`：独立 git repo；deps 全部 pinned（express 4.21.2 / better-sqlite3 11.10.0 / react 18.3.1 / vite 5.4.11）；幂等 seed；README 一条命令启动；`/health` 端点 | ✅ |
| 挖坑：移除 streak 计算实现（保留接口签名与调用方、保留数据模型与配置），环境仍可启动 | `workspace/server/streak.js` 全部函数为 TODO stub（路由调用方、SQLite schema、seed、配置全部保留），`npm start` 可启动、`/health` 200 | ✅（evidence/01） |
| reference-solution/（implements all rounds, git tags r1/r2/r3） | 3 个 commit 分别实现 round1/2/3，打 tag r1/r2/r3 | ✅（git tag -l） |
| API contracts: Node 20 + Express + SQLite；streak = consecutive user-local days with check or covered miss；23:59/00:01 不同天；DST gap day 由本地日历处理非 UTC 偏移 | `task-brief.md` API 契约节 + `server/streak.js` 实现；运行环境为 Node 22（≥20，向下兼容），Express + better-sqlite3 | ✅ |
| Client: React 18 heatmap grid (53x7) with tooltip；streak count optimistic update | `src/components/Heatmap.jsx`（53×7 网格 + tooltip）+ App 内 optimistic update（round2/round3 commit） | ✅ |
| 主题唯一性：habit streak tracker with heatmap，不与其他主题混合 | 全 bundle 仅此一题 | ✅ |
| verifier: 22 pytest cases incl. DST spring-forward and traveler case (UTC+14 to UTC-10)；heatmap cell count equals days elapsed；正确性断言具体 payload/status code；回归=earlier-round cases rerun；每轮含边界 case | `verifier/tests/test_round{1,2,3}.py` 共 22 cases；case 17/18 DST spring-forward（America/New_York 2026-03-08）；case 19 traveler（Pacific/Kiritimati → Pacific/Honolulu）；case 8/9 heatmap cell count；run.sh 三阶段重跑 | ✅（evidence/02） |
| mutant pack：streak uses UTC days（traveler case fail）；forgiveness consumes two misses（case fail） | `mutants/mutant-utc-streak/`、`mutants/mutant-double-forgive/`，各自 README 声明预期红 case | ✅（evidence/03、04） |
| second solution storing local dates instead of instants passes all 22 cases | `alternate-solution/`（checks 表只存 local date，不存 instant），22 cases 全绿 | ✅（evidence/05） |
| SOURCES.md：文件来源（self-authored）+ OSS license 清单；授权覆盖 AI 训练/评测与改写加工；无真实生产数据、凭证、个人数据 | `SOURCES.md` | ✅ |

## 四、环境事实记录（如实）

- 运行时：Node v22.23.4（满足 Node ≥20；订单词「Node 20 + Express + SQLite」在 task-brief 中逐字保留为契约描述）。
- SQLite 驱动：按承诺首选 `better-sqlite3@11.10.0`（pinned），本机经代理安装成功（预编译二进制可用）。安装前已实测 Node 22 内置 `node:sqlite` 作为备选通路可用；最终无需降级，未采用。
- Python：3.13.14，独立 venv `D:/tmp/delivery-venvs/18708`，pip 安装带 `--isolated -i https://mirrors.aliyun.com/pypi/simple/`（绕开本机坏代理 127.0.0.1:7892 与默认源 403）。
- npm 安装走显式代理 `http://127.0.0.1:7893` + `--userconfig`（空配置文件覆盖全局坏配置）。
- 脱敏：evidence/ 中原始输出落盘后，本机绝对路径统一替换为 `<repo-root>`（bundle 根）与 `<home>`；bundle 内容全部为 fabricated，不含任何真实凭证/个人数据/真实生产数据。
