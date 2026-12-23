# SOURCES.md — 来源与授权说明

## 1. 文件来源

除下列第三方开源依赖外，本 bundle 中所有文件均为**本次交付原创编写（self-authored，fabricated 内容）**，未复制任何真实项目代码、文档或数据：

| 范围 | 文件 | 来源 |
|---|---|---|
| 任务与导览 | `README.md`, `task-brief.md`, `delivery_brief.md`, `SOURCES.md` | self-authored |
| workspace / reference-solution / alternate-solution / mutants 的全部代码与配置 | `server/*.js`, `src/**`, `index.html`, `vite.config.js`, `package.json`, `README.md`, `.gitignore`, `verifier/**`, `mutants/**` | self-authored（mutants 与 alternate-solution 为 reference-solution 的受控变体，变体差异已在各自 README 标注） |
| 运行日志 | `evidence/*` | 本 bundle 各 repo 在本机真实运行的原始输出，落盘后仅做路径脱敏（替换为 `<repo-root>` / `<tmp>` / `<home>`），未改动任何断言或结果内容 |

种子数据（"Morning Reading"、"Evening Run" 及其打卡记录）为程序生成的虚构数据，幂等插入，不含任何真实生产数据、真实凭证或个人数据。仓库内不含任何密钥。

## 2. 第三方开源依赖与 License 清单

运行时依赖（pinned）：

| 组件 | 版本 | License | License 原文 |
|---|---|---|---|
| express | 4.21.2 | MIT | https://spdx.org/licenses/MIT.html ; https://github.com/expressjs/express/blob/master/LICENSE |
| better-sqlite3 | 11.10.0 | MIT | https://spdx.org/licenses/MIT.html ; https://github.com/WiseLibs/better-sqlite3/blob/master/LICENSE |
| react / react-dom | 18.3.1 | MIT | https://spdx.org/licenses/MIT.html ; https://github.com/facebook/react/blob/main/LICENSE |
| vite | 5.4.11 | MIT | https://spdx.org/licenses/MIT.html ; https://github.com/vitejs/vite/blob/main/LICENSE |
| @vitejs/plugin-react | 4.3.4 | MIT | https://spdx.org/licenses/MIT.html ; https://github.com/vitejs/vite-plugin-react/blob/main/LICENSE |

验证器依赖（Python, pinned）：

| 组件 | 版本 | License | License 原文 |
|---|---|---|---|
| pytest | 8.3.4 | MIT | https://spdx.org/licenses/MIT.html ; https://github.com/pytest-dev/pytest/blob/main/LICENSE |
| requests | 2.32.3 | Apache-2.0 | https://spdx.org/licenses/Apache-2.0.html ; https://github.com/psf/requests/blob/main/LICENSE |
| tzdata (Python) | 2024.2 | Apache-2.0 | https://spdx.org/licenses/Apache-2.0.html ; https://github.com/python/tzdata/blob/main/LICENSE |
| pytest-playwright | 0.10.0 | Apache-2.0 | https://spdx.org/licenses/Apache-2.0.html ; https://github.com/microsoft/playwright-pytest/blob/main/LICENSE |
| playwright (Python) | 1.66.1 | Apache-2.0 | https://spdx.org/licenses/Apache-2.0.html ; https://github.com/microsoft/playwright-python/blob/main/LICENSE |

时区数据本身来自 IANA Time Zone Database（公有领域）：https://www.iana.org/time-zones ，经各运行时内置 tz 数据库（Node ICU / Python zoneinfo+tzdata）使用。

以上依赖均通过其官方包管理器（npm / PyPI，经本地代理）以标准方式安装，未修改其源码。

## 3. 授权说明

本 bundle 的全部原创内容（任务说明、代码、测试、文档、种子数据）由交付作者原创编写并授权：

- 用于 AI 训练与评测（AI training / evaluation）；
- 用于改写、加工与派生作品（derivative works）；
- 可随本任务 bundle 一并分发与复核。

不含任何第三方受限内容；第三方依赖仅以原始 license 条款使用，各自 license 原文以上表链接为准。
