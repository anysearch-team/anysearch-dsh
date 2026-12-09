# AnySearch DSH 插件前端（Settings / 凭据 / 原生 Provider）背景与设计

> 适用范围：`@anysearch/anysearch-dsh` 的 Client 半（`src/client/`、`lib/row-page.js`），以及它与 Host 半 `ctx.remote.credentials`、`ctx.configForms`、`anysearchStatus` 的协作方式。对应实现：PR #34 的前端改动，以及后续合并 `fix_availability_quota_recovery` 后的联合分支 `pr34_quota_combo`。版本：`0.1.9`（在 npm `latest` `0.1.8` 基础上升级一个 patch）。状态：设计已落地并完成真机 UI 验收，`pnpm run check` 124 tests 通过；DSH `0.2.3-alpha.3` 兼容检查通过。

## 摘要

PR #34 之前，插件只有 Host 半：配置 Key 要手工编辑 `.credentials.yaml`，Provider 选择要改 profile，用户看不到凭据状态，也看不到 `web_search` / `web_fetch` 当前由谁提供。PR #34 增加 Client 半，用 DSH 官方的插槽和凭据/配置服务补齐三个入口：

- 设置 → AnySearch；
- 插件行 → 配置；
- 插件详情页 → 原生 Provider 卡片。

本设计的关键点不是「多画一个表单」，而是四件事：

1. **只写引用，不写 Key**：Key 进入受管凭据文件，不进入 profile 配置，浏览器只拿 `configured` / `writable` / `source` 元数据。
2. **按来源决定动作**：只有文件来源显示「清除」；环境变量来源显示「由环境变量提供」，隐藏清除，避免「清除成功但状态不变」的假象。
3. **让 Provider 选择可见、可逆**：Provider 卡片读官方 `configForms` 镜像，显示 bundle / profile 层，并提供带 revision fence 的切换。
4. **让运行状态可见**：一个只读 `anysearchStatus/status` Typert Remote 暴露 `available` / `unavailableReason` / `lastFailure`；设置页打开时读一次，可手动刷新，不轮询也不做流。

本文件描述前端需求、设计、修前/修后行为，以及与 `fix_availability_quota_recovery` 的配合边界；可用性状态机本身见 `docs/availability-quota-design.md`。

## 1. 背景

### 1.1 插件在 DSH 中的位置

`@anysearch/anysearch-dsh` 是 Host-plane 插件。它不新增搜索入口，而是把 AnySearch 注册成 DSH 原生联网工具背后的 Provider：

| 工具 | 作用 |
| --- | --- |
| `web_search` | DSH 原生网页搜索 |
| `web_fetch` | DSH 原生 URL 正文提取（AnySearch Extract） |
| `anysearch_capabilities` | 发现垂直领域、tag 与参数 |
| `anysearch_search` | 带 tag / params / zone / language 的垂直搜索 |
| `anysearch_batch_search` | 1–5 个独立搜索并发 |

默认由 `cordis.patch.yml` 显式指定：

```yaml
- id: web
  config:
    searchProvider: anysearch
    fetchProvider: anysearch
```

因此，宿主在 `search()` / `fetch()` 时走的是 **configured provider** 分支，而不是「在多个可用 Provider 中自动挑选」的分支。

### 1.2 没有前端时的用户路径

在 PR #34 之前，插件只有 Host 半，没有 `dsh.client`，也没有任何浏览器端产物。用户要完成三件事，都只能绕开插件：

1. **配置 API Key**：手工编辑 `$DSH_HOME/.credentials.yaml`，或设置启动环境变量 `ANYSEARCH_API_KEY`。
2. **确认当前状态**：没有页面可看。用户不知道自己有没有配 Key、Key 来自文件还是环境变量、当前能不能清除。
3. **切换原生 Provider**：编辑 profile 的用户配置层，或依赖 DSH 自带的 Web Search 设置页；插件自己的详情页不展示 `web_search` / `web_fetch` 当前指向谁。

这条路径有五个具体问题。

#### P1：发现性差

DSH 的插件页只有一个条目。没有 `plugins.row.config` 贡献时，用户看不到「配置」入口；没有 `settings.section` 时，设置导航里也没有 AnySearch。用户必须先读 README，知道 `.credentials.yaml` 在哪里，才能开始。

#### P2：凭据状态不可见

`.credentials.yaml` 是受管文件，但用户从界面上看不出：

- 是否已经配置；
- 值是来自文件、进程环境、Windows 用户环境，还是项目 `.env`；
- 当前来源能不能从插件里清除。

#### P3：环境变量 Key 造成「清除无效」的假象

DSH 的本地凭据 Provider 解析优先级是：

```text
$DSH_HOME/.credentials.yaml
> 启动进程环境
> 当前调用目录的 .env
> $DSH_HOME/.env
```

`credentials.unset()` 只删除受管文件里的条目，不会删除环境变量。更关键的是，本地 Provider 对文件、`env`、`user-env` 都返回 `writable: true`。如果前端只看 `writable`，就会给一个实际删不掉的环境变量 Key 显示「清除密钥」；用户点了之后，下一次读取仍然返回 `configured: true`。

这不是 UI 小问题，而是把「删除失败」错误地呈现成「删除成功」。

#### P4：原生 Provider 选择不透明

用户看到 `web_search` / `web_fetch` 能用，却不知道它们当前由 AnySearch 提供，也不知道怎么切回官方 Provider。配置来源（bundle 默认还是 profile 覆盖）同样不可见，排查时只能去读 profile 补丁。

#### P5：错误反馈太晚，且容易泄露 Key

没有页面时，用户往往把 Key 贴在聊天、issue 或截图里，再让助手改文件。插件没有机会说「请把 Key 写进受管凭据，不要贴进对话」。错误也要等到第一次搜索才出现，且没有「去哪里获取 Key」的入口。

### 1.3 DSH Client 的约束

DSH 的浏览器端不是普通 React 应用，而是一个模块表 + 插槽系统：

- Client 产物是一个 classic script，通过 `window.__ModuleLoader__.load` 注册懒工厂；不能假设有 bundler、cannot import Host 包。
- 页面通过 `ctx.slots` 认领插槽；本项目使用：
  - `plugins.row.config`：插件行上的配置页；
  - `plugins.detail.section`：插件详情页里的卡片；
  - `settings.section`：设置导航里的独立分区。
- 数据通过官方 Client 服务读取/写入：
  - `ctx.remote.credentials.describe/set/unset`：凭据元数据与受管写入；
  - `ctx.configForms`：官方共享配置表单，带 revision fence 的写入队列。
- 凭据服务只向浏览器返回 `configured` / `writable` / `source`，**不回传 Key 值**。这是设计前提，不是前端额外做的脱敏。

### 1.4 需求来源

需求来自三类输入：

1. **产品可用性**：用户应该能在 DSH 内完成 Key 的配置、替换、清除，不需要先读文件路径。
2. **真实状态一致性**：界面必须区分「文件里的 Key」和「环境变量提供的 Key」，不能把后者显示成可清除。
3. **与可用性/额度恢复的配合**：401/403 冷却、402 额度耗尽、注册提示、`WEB_PROVIDER_CONFIGURED_UNAVAILABLE` 都要在界面上有可理解的解释。

## 2. 需求

### 2.1 用户目标

1. 在 DSH 里能找到 AnySearch，而不是只看到一个插件条目。
2. 能安全地保存、替换、清除 API Key，Key 不回显、不进 profile 配置。
3. 能看出 Key 当前来自哪里，以及为什么有些来源不能在这里清除。
4. 能看出 `web_search` / `web_fetch` 当前由谁提供，并能 reversible 地切换。
5. 不配置 Key 时也能用匿名额度；额度耗尽时能看到去哪里注册/获取 Key。
6. 能看到一个只读的运行状态快照：是否可用、冷却原因、最近一次失败。
7. 旧版 DSH 或缺少 primitives 时按能力降级，不白屏；低于 Client UI 门槛时 Host 工具仍可用。

### 2.2 功能需求

| ID | 需求 | 验收标准 |
| --- | --- | --- |
| R1 | 设置导航入口 | 设置侧栏出现 AnySearch，点击后能看到凭据与原生 Provider 两张卡 |
| R2 | 插件行配置 | 插件行出现「配置」，打开后与 Settings 页共用同一套凭据逻辑 |
| R3 | 保存 Key | 写入 `apiKeyEnv` 指定的引用；不写 profile 配置；不回显值 |
| R4 | 替换 Key | 保存新值后，下一次请求解析到新值；冷却期除外 |
| R5 | 清除 Key | 文件来源显示确认步骤；清除后回到未配置或回退到环境变量 |
| R6 | 来源识别 | 文件 / 进程环境 / Windows 用户环境 / 项目环境分别显示；环境来源隐藏清除 |
| R7 | 未配置引导 | 显示「未配置（匿名限额）」、`粘贴 API Key` 和「获取 API Key」链接 |
| R8 | 原生 Provider 卡片 | 显示 `web_search` / `web_fetch` 的 provider 与配置层；提供切换/恢复 |
| R9 | 安全 | Key 不出现在页面、配置、日志；README 只出现引用名 |
| R10 | 兼容/降级 | 缺少 primitives 时显示升级提示；低于 DSH `0.1.7-alpha.1` 的 Client 半不激活，Host 工具仍可用 |
| R11 | 运行状态快照 | 通过只读 Remote 读取 `available` / `unavailableReason` / `lastFailure`；打开页面读取一次，可手动刷新 |

### 2.3 非目标

- 不新增自动注册账号、自动创建 Key 或账号管理。
- 不显示真实 Key 值，也不提供「查看密钥」。
- 不在浏览器里修改 Windows 用户环境变量；环境变量只能由用户删除。
- 不做实时流式状态卡；只读状态快照已通过 `anysearchStatus/status` 实现，实时倒计时/推送仍不在范围内。
- 不替代 DSH 官方的 Web Search 设置页；只补 AnySearch 自己的可见性。
- 不改变 Host 半的 Provider 注册、工具定义或请求协议。

## 3. 设计

### 3.1 Host / Client 分工

```text
Host (src/index.ts, src/provider.ts, src/client.ts, src/status.ts)
  ├─ 注册 anysearch 搜索 / 抓取 Provider
  ├─ 注册高级工具
  ├─ 每次操作通过 ctx.credentials 解析 apiKeyEnv
  └─ 注册 anysearchStatus 只读 Remote（src/typert.host.ts manifest）
        │
        │  浏览器只拿元数据与状态，不拿 Key
        ▼
Client (src/row-page.ts -> lib/row-page.js)
  ├─ settings.section        ─┐
  ├─ plugins.row.config       ├─ ApiKeyCard（凭据 + 运行状态）
  └─ plugins.detail.section   ── WebSourceCard
        │
        ├─ ctx.remote.credentials.describe/set/unset
        ├─ ctx.configForms.describe/getSnapshot/mutate
        └─ ctx.remote.anysearchStatus.status
```

Host 负责「请求时真正解析 Key」；Client 负责「让用户安全地管理这个引用」。两端通过同一个引用名（默认 `ANYSEARCH_API_KEY`）对齐，而不是复制 Key 值。

### 3.2 三个入口

| 插槽 | 出现位置 | 组件 | 数据来源 |
| --- | --- | --- | --- |
| `settings.section` | 设置侧栏 → AnySearch | `AnySearchSettingsSection` + `ApiKeyCard` + 运行状态卡 + `WebSourceCard` | 凭据服务；固定的默认引用；`anysearchStatus` |
| `plugins.row.config` | 插件 → AnySearch 行 → 配置 | `ApiKeyCard` + 运行状态卡 | 行配置的 `apiKeyEnv`；`anysearchStatus` |
| `plugins.detail.section` | 插件详情页 | `WebSourceSection` | `ctx.configForms` |

设置页的 `id` 是 `anysearch`，`order` 为 40；详情页卡片的 `id` 是 `@anysearch/anysearch-dsh.web-source`，`order` 为 50。插件行通过 `<package name>#<row id>` 认领 `web-search-anysearch` 这一行。

### 3.3 凭据卡片

#### 引用名的来源

- 插件行：从行配置的 `apiKeyEnv` 读取；为空、非字符串或全空白时回退到 `ANYSEARCH_API_KEY`。
- 设置页：固定管理 `ANYSEARCH_API_KEY`。这是当前已知边界，见 §7。

#### 读取状态

```text
describe(ref)
  ├─ configured: false                 -> 未配置（匿名限额）
  ├─ configured: true, source: file    -> 已配置密钥
  ├─ configured: true, source: env     -> 由环境变量提供
  ├─ configured: true, source: user-env/project-env -> 对应来源
  └─ 读取失败 / 服务不可用 / 只读       -> 对应错误或只读提示
```

`writable` 只说明「Provider 是否允许写」，不能单独决定是否显示清除。环境变量来源同样可能是 `writable: true`，所以前端必须结合 `source` 判断：

```ts
const ambient = credential.loaded && credential.configured && !isManagedSource(credential.source)
```

`isManagedSource` 只把 `undefined` 或 `file` 视为受管来源。只有受管来源才显示「清除密钥」，其余来源显示来源说明，并提示删除环境变量或保存新 Key 覆盖。

#### 写入与清除

- 保存：`ctx.remote.credentials.set(ref, trimmedValue)`。
- 清除：先进入确认态，再 `ctx.remote.credentials.unset(ref)`。
- `set` / `unset` 都走 Host 的受管凭据文件，不写 `cordis.patch.yml`。
- 保存空字符串不是删除：删除是 Clear 的职责。
- 清除后重新 `describe`：
  - 文件里没有、环境变量也没有 -> 未配置；
  - 文件里没有、环境变量仍有 -> 回退到环境变量，提示「仍由该来源提供」。

#### 文案状态

| 状态 | 徽标 | placeholder | 清除按钮 | 提示 |
| --- | --- | --- | --- | --- |
| 未配置 | 未配置（匿名限额） | 粘贴 API Key | 无 | 保存后不会在页面回显 |
| 文件已配置 | 已配置密钥 | 已保存；留空表示不修改 | 有 | 留空表示保持当前密钥 |
| 环境变量 | 由环境变量提供 | 由环境变量提供；保存可覆盖 | 无 | 删除对应环境变量并重启，或保存新 Key 覆盖 |
| 读取中 | 正在读取… | — | — | — |
| 读取失败 | — | 保留输入框 | — | 读取凭据状态失败 |
| 只读来源 | — | 输入框禁用 | 无 | 凭据来源是只读的 |

保存成功后的提示必须考虑可用性分支的冷却：

> 已保存；下一次搜索生效。若旧 Key 刚被拒绝，需要等冷却结束（默认 30 秒，最多 5 分钟）才会使用新 Key。

这句不是文案润色。`fix_availability_quota_recovery` 把 401/403 做成半开冷却，宿主在冷却期会在 Provider 选择阶段直接拒绝请求，新 Key 也读不到。前端如果继续写「下一次搜索立即生效」，就会制造一个看起来像 bug 的体验。

### 3.4 运行状态卡片

Host 侧新增 `AnySearchStatusService`（`src/status.ts`），注册 `anysearchStatus`
Typert Remote；`src/typert.host.ts` 通过包的 `./typert` 导出
`anysearchStatus/status` 描述符。Client 侧在 `apply` 中 `$mount` 一个只读
contribution，打开设置页或插件行配置页时读取一次。

- 返回值只有 `available`、`unavailableReason`、`lastFailure`、`checkedAt`。
- 它是投影，不是探测：不发 HTTP 请求，也不解析凭据，只读共享 client 的现有状态。
- Host 描述符用严格 parser 校验输出；Client 侧用 `src-json` 透传，不把 schema
  运行时塞进浏览器。
- `$mount`、namespace 或 Host Remote 不可用时，状态卡不出现，凭据表单照常
  工作；这是可降级增强，不是前置条件。
- 刷新按钮重新读一次；没有轮询、没有流。

### 3.5 原生 Provider 卡片

Provider 卡片不解析 profile 补丁，而是读 `ctx.configForms` 的共享镜像：

1. 从 schema 或 live value 里找到 `web` 条目；
2. 读 `searchProvider` / `fetchProvider`；
3. 判断值来自 bundle 默认还是 profile 覆盖；
4. 写入时通过 `configForms.mutate` 带 revision fence 提交：
   - 切到 AnySearch：写入 `searchProvider: anysearch`、`fetchProvider: anysearch`；
   - 恢复官方：写入 `deepseek-search-api` / `deepseek-fetch-api`。

写入失败或 revision 冲突时，卡片显示「写入未成功；配置可能在别处被改动，已重新读取」，不假装切换成功。

这张卡还负责解释两个错误码：

- 插件被停用：`WEB_PROVIDER_CONFIGURED_MISSING`；
- 凭据被拒、处于冷却：`WEB_PROVIDER_CONFIGURED_UNAVAILABLE`，冷却后自动恢复。

### 3.6 安全设计

- 浏览器只读取 `configured` / `writable` / `source`，Key 值不进入 DOM。
- 输入框保存后清空，placeholder 只表达「已保存」，不伪造圆点或掩码值。
- Key 不写进 `cordis.patch.yml`，只写受管凭据文件。
- 清除环境变量 Key 不能由插件完成；UI 明确说明这一点，避免「假清除」。
- 手动测试文档不进入 npm 包：`package.json` 的 `files` 排除 `docs/manual-test-*.md`，`check-package.mjs` 再加一道断言。
- 错误文案中的上游文本被标记为不可信数据；Key 不出现在错误里。

### 3.7 兼容与降级

| 缺失能力 | 行为 |
| --- | --- |
| 没有 `configForms`（DSH < `0.1.7-alpha.1`） | `configForms` 是必需的 inject，Client 半不会激活；Settings、插件行、详情卡都不出现，Host 工具仍可用 |
| 没有 `client-ui-primitives` | 显示升级提示，不白屏 |
| 没有凭据服务 | 显示「本部署没有提供凭据服务」 |
| 没有 Typert remote / `$mount` / `./typert` loader | 状态卡隐藏；凭据与 Provider 卡不受影响 |
| 凭据来源只读 | 输入框禁用，显示只读提示 |
| 自定义 `apiKeyEnv` | 插件行跟随该引用；Settings 页仍管理默认引用 |
| `cordis` 预发布版本 | peer 为 `*`，由兼容矩阵提供 tested 证据 |

### 3.8 DSH 版本门槛

按 npm 包内容和 slot 类型检查，三个入口不是同一版本就能用：

| 能力 | 首次出现 | 对本插件的意义 |
| --- | --- | --- |
| `dsh.client` / `ClientModuleLoader` | `0.0.1-rc.1` | 插件可以加载浏览器端产物 |
| `settings.section` | `0.0.1-rc.1` | 设置导航分区可以注册 |
| Plugins 页 / `plugins.row.config` | `0.1.6-alpha.2` | 插件行可以增加「配置」页 |
| `ctx.configForms` | `0.1.7-alpha.1` | 共享配置表单；本插件 Client 的必需 inject |
| `plugins.detail.section` | `0.1.7-alpha.1` | 详情页 Provider 卡片可以注册 |

结论：

- **本插件三入口 UI 的完整最低版本是 `0.1.7-alpha.1`**。`0.1.6-alpha.2` 虽有 `plugins.row.config`，但没有 `ctx.configForms`，当前实现会因必需 inject 不满足而不激活 Client 半。
- `settings.section` 本身更早，但「能挂设置分区」不等于「能挂插件行配置 + 详情卡 + 共享配置表单」。
- 本仓库的兼容矩阵在 `0.2.1-rc.4` 做过 Client-half gate，并覆盖到 `0.2.3-alpha.3`；更早版本主要验证 Host/工具，不把浏览器 UI 作为已验证项。
- 状态卡额外依赖 Typert Remote（`ctx.remote.$mount` + 包的 `./typert` 导出）；缺失时只隐藏状态卡，不改变上面的三入口门槛。

### 3.9 构建与样式

- `src/row-page.ts` 是一个 IIFE 形式的 classic script，构建脚本 `scripts/build-client.mjs` 去掉 module marker，产出 `lib/row-page.js`。
- 不引入新的 Client bundler；沿用仓库现有的 `tsc` + 小构建脚本。
- 样式全部使用 Host token（`--dsw-*`），不写 hex，不占用别人的 `ops-` 前缀。
- 中英文词典放在同一文件，key 必须完全一致；测试会检查注册与词典。
- `package.json` 的 `dsh.client` 声明 `platform: web` 和 inject 列表。
- Host 侧 `src/status.ts` 注册 `anysearchStatus` Remote；`src/typert.host.ts` 是手写
  `./typert` manifest，`create()` 返回输出 parser。
- Client 侧通过 `ctx.remote.$mount` 挂只读 contribution；结果用 `src-json`
  透传，浏览器不需要 schema 运行时。

## 4. 为什么这么修

### 4.1 为什么用 `settings.section`，而不是只做详情页小箭头

DSH 生态里的主流插件（Lark、Vision Toolkit、ImageGen、DirectorX）都把配置放在设置导航里。插件详情页的 `›` 入口很小，用户很难发现。独立 Settings 分区符合用户「设置 → 找插件 → 配 Key」的心智模型，也让插件在设置搜索里可见。

### 4.2 为什么复用官方凭据服务，而不是直接写 YAML

直接写 `.credentials.yaml` 需要自己处理：

- 文件锁、原子写、跨进程并发；
- 注释和格式保留；
- 文件权限；
- 与 Host 的热更新/缓存同步；
- 不同平台的路径和编码。

`ctx.remote.credentials` 已经封装了这些。前端只表达「写这个引用」，由 Host 决定写到哪里、怎么加锁。这样 Key 也不会经过 profile 配置或对话。

### 4.3 为什么必须读 `source`，不能只看 `writable`

这是本次前端最重要的修正。`dsh-credentials-local` 对文件、`env`、`user-env` 都返回 `writable: true`。如果只看 `writable`：

- 环境变量 Key 会显示「已配置密钥」；
- 会显示「清除密钥」；
- 用户点了清除，文件条目被删掉，但环境变量还在；
- 下一次 `describe` 仍然 `configured: true`，看起来像清除失败。

正确做法是读 `source`：只有受管文件来源才显示清除；环境来源显示「由环境变量提供」，并给出删除环境变量或保存覆盖的建议。这不是「多显示一个标签」，而是修正一个会误导用户的动作。

### 4.4 为什么不伪造密钥值

浏览器拿不到 Key 值。用固定圆点、假值或 DOM 桥接去「看起来像已保存」会让用户以为页面持有密钥，也会让「留空表示不修改」的语义变得可疑。当前做法是：

- 状态徽标说明是否已配置；
- placeholder 说明「已保存；留空表示不修改」；
- 输入框永远不回显真实值。

### 4.5 为什么不直接改 profile YAML

Provider 选择属于 DSH 的共享配置。直接解析/写 profile：

- 会绕过 revision fence，和官方设置页并发写入时可能互相覆盖；
- 需要自己处理 YAML 注释、层级、bundle/profile 覆盖关系；
- 无法可靠判断「这个值来自 bundle 还是 profile」。

`ctx.configForms` 是官方设置页同源的镜像和写入队列，复用它比自己写一套更安全，也让「bundle 默认 / profile 覆盖」的展示有事实依据。

### 4.6 为什么先做只读快照，而不是实时状态卡

`lastFailure()` / `unavailable()` 在 Host 侧 client 实例里，Client 页面没有读取通道。现在通过最小只读 `anysearchStatus/status` Remote 暴露快照：打开页面读一次，刷新再读一次。不做流或轮询，是因为：

- 状态变化频率低，30 秒冷却不需要逐秒倒计时；
- 流需要快照 + 增量协议、重连和更多测试，成本高于收益；
- 先用 `pluginInventory/list` / `mcpPanel/status` 同款快照模式验证需求，后续再决定是否升级为 `watch`。

实时流和一次性日志仍记录在 `docs/availability-quota-design.md` 的后续工作里。

### 4.7 为什么加「获取 API Key」链接

匿名额度是试用额度，耗尽后产品行为是提示注册，而不是自动建号。用户需要在出问题之前就知道去哪里获取 Key。链接指向公开控制台：

```text
https://www.anysearch.com/console/api-keys
```

放在凭据卡片内、API Key 提示下方，未配置和已配置状态都能看到。

### 4.8 为什么继续用 classic script，而不是引入 bundler

DSH 的 Client 模块表加载的是 classic script，通过 `window.__ModuleLoader__.load` 注册工厂。引入自己的 bundler 会：

- 复制 DSH 已有的模块加载逻辑；
- 引入额外的构建依赖和产物格式；
- 增加 React / primitives 重复打包的风险；
- 让「浏览器实际加载的文件」和「源码」之间多一层不透明的映射。

当前做法是 `tsc` 直接产出 IIFE，再由 `scripts/build-client.mjs` 去掉 module marker。文件约 64 KB，运行时只依赖 DSH 提供的 `react` 和 primitives，不新增运行时依赖。对这样一个单页配置卡片，复杂度是合适的。

### 4.9 为什么设置页和插件行共用同一个 `ApiKeyCard`

两处入口面对的是同一份凭据、同一套状态和同一组动作。共用组件可以保证：

- 保存/清除的提示一致；
- 环境变量来源的判断一致；
- 冷却期文案一致；
- 新增状态（例如来源标签或链接）只改一处。

区别只在引用名的来源：插件行读行配置的 `apiKeyEnv`，设置页固定默认引用。

### 4.10 类似项目的 Host→Client 状态通道

有，而且 DSH 自己就提供了通用通道。`@deepseek-ai/dsh-api-gateway` 是双向 Typert RPC：Host 侧用 `@Remote` / `@RemoteScope` 暴露方法和流，Client 侧通过 `ctx.remote` 调用；事件、快照流、取消、重连都由 Gateway/Connection 处理。官方包已经把它用在多种「状态」场景：

| 项目 / 包 | 通道形态 | 用途 |
| --- | --- | --- |
| `@deepseek-ai/dsh-api-account-controller` | `watch` 流：先发完整状态，再推后续完整状态 | 登录 / 账号状态 |
| `@deepseek-ai/dsh-api-job-controller` | `job.list` 名册流 + `job.follow` 输出流 | 后台任务进度与输出 |
| `@deepseek-ai/dsh-api-workspace-files` | `workspaceFiles.changes` 流 | 文件 / 目录变更通知 |
| `@deepseek-ai/dsh-client-ui-settings` | `settings.describe` 共享镜像 + `settings/document-updated` 事件 | 配置状态与写入 |
| `@deepseek-ai/dsh-host-plugin-inventory` | `pluginInventory/list` 只读快照 | 当前插件装载状态 |
| `dsh-mcp-panel`（第三方） | `mcpPanel/status` Typert Remote 快照 | MCP 连接状态、最近错误、重连计数 |
| `dsh-lazy-mcp`（第三方） | `/lazy-mcp/state` HTTP 轮询（5 秒） | MCP 侧栏状态面板 |

结论：

- **只读状态快照**是最小实现：一个 Host Remote 方法返回 `{ available, unavailableReason, lastFailure, checkedAt }`，Client 在打开页面时拉一次，或手动刷新。`pluginInventory/list`、`mcpPanel/status` 都是这个模式。
- **需要持续变化时才上流**：例如冷却倒计时、额度实时变化、后台任务进度。可以用 `watch` / `follow` / `changes` 这种「先快照、再增量/完整帧」的流，像 account 或 job controller。
- 我们已经先做了只读快照：Host `AnySearchStatusService` 注册 `anysearchStatus` Remote，`src/typert.host.ts` 导出 `./typert` manifest；Client 通过 `ctx.remote.$mount` 挂载 contribution，设置页打开时读一次，刷新按钮再读一次。
- 状态卡不做轮询，也不做流；冷却倒计时、实时额度变化仍属于后续工作。这样成本最低，也符合 `pluginInventory/list` 的先例。

## 5. 修前 / 修后行为对比

### 5.1 产品层面：没有前端 vs 有前端

| 场景 | 修前（main / 0.1.8） | 修后（PR #34 / 0.2.1） |
| --- | --- | --- |
| 首次安装后找配置入口 | 只能读 README，手工找 `.credentials.yaml` | 设置 → AnySearch；插件行 → 配置；详情页 Provider 卡片 |
| 保存 Key | 手工编辑 YAML 或设置环境变量 | 页面输入并保存到受管凭据；不写 profile |
| 替换 Key | 手工改文件；不确定何时生效 | 页面保存；下一次请求解析新值（冷却期除外） |
| 清除 Key | 手工删 YAML 行；环境变量需自己找 | 文件来源有确认清除；环境来源明确隐藏清除 |
| 查看当前状态 | 无界面 | 未配置 / 已配置 / 由环境变量提供 + 来源说明 |
| 查看运行状态 | 无界面 | 可用 / 冷却中 / 不可用 + 最近失败（只读快照） |
| 判断 Key 来自哪里 | 只能自己猜 | 文件 / 进程环境 / Windows 用户环境 / 项目环境 |
| 获取 Key | README 里找链接 | 卡片内「获取 API Key」直达控制台 |
| 查看原生 Provider | 读 profile 补丁或官方设置页 | 详情页显示 `web_search` / `web_fetch` 和配置层 |
| 切回官方 Provider | 手工改 profile | 卡片一键恢复，revision fence 保护 |
| Key 泄露风险 | 容易贴进聊天/配置 | 只进受管凭据；页面不回显 |
| 多语言/主题 | 无 | 中英文 + Host token |

### 5.2 前端迭代：首版 vs 修正后

| 场景 | 首版前端 | 修正后 | 修正原因 |
| --- | --- | --- | --- |
| 未配置 placeholder | 空 | 粘贴 API Key | 空输入框没有行动提示 |
| 未配置 hint | 留空表示保持当前密钥 | 保存后不会在页面回显 | 未配置时没有「当前密钥」 |
| 环境变量 Key | 已配置密钥 + 清除按钮 | 由环境变量提供；无清除 | `unset` 删不掉环境变量 |
| 清除确认 | 上一条「已保存」还挂着 | 进入确认态时清空 notice | 避免把旧成功当成本次结果 |
| env + 文件 Key 清除 | 提示回到匿名限额 | 提示仍由环境来源提供 | 实际回退到 env，不是匿名 |
| 获取 Key | 无入口 | 获取 API Key 链接 | 产品需要注册引导 |
| 运行状态 | 无 | 只读快照 + 刷新 | 让 `available()` / `lastFailure()` 可见 |
| 401/403 后保存 | 下一次搜索即生效 | 冷却结束（30 秒/最多 5 分钟）后生效 | Host 冷却期不会发出请求 |
| 插件停用提示 | 只提 MISSING | 同时提 UNAVAILABLE 冷却 | 对齐可用性分支的宿主错误 |

### 5.3 状态与错误对比

| 状态 | 修前 | 修后 |
| --- | --- | --- |
| 未配置 | 无 UI | 未配置（匿名限额）；粘贴 API Key；获取链接 |
| 文件已配置 | 无 UI | 已配置密钥；清除按钮；留空不修改 |
| 环境变量已配置 | 无 UI，清除可能无效 | 由环境变量提供；来源说明；无清除 |
| 读取失败 | 无 UI | 保留输入框，显示读取失败；写入可报告真实拒绝 |
| 凭据服务缺失 | 无 UI | 「本部署没有提供凭据服务」 |
| 凭据只读 | 无 UI | 输入框禁用 + 只读提示 |
| 保存失败 | 无 UI | 错误提示；徽标不假装成功 |
| 清除失败 | 无 UI | 错误提示；徽标不变 |
| 401/403 冷却 | 只能看到搜索错误 | 运行状态卡显示「冷却中」；冷却后显示「可重试」；保存提示说明延迟 |
| 402 额度耗尽 | 只能看到搜索错误 | 运行状态卡显示「匿名额度耗尽」或「账号额度耗尽」；错误带注册链接，设置页有获取入口 |
| Provider 写入冲突 | 无 UI | 「写入未成功，已重新读取」 |
| 插件被停用 | 只能看到 `WEB_PROVIDER_CONFIGURED_MISSING` | Provider 卡片提示该错误 |
| 旧版 DSH 缺 primitives | 无 UI | 升级提示，不白屏 |

### 5.4 安全与维护对比

| 项目 | 修前 | 修后 |
| --- | --- | --- |
| Key 是否进 profile | 用户可能手工写错位置 | 只写受管凭据 |
| Key 是否回显 | 无 UI，但可能贴进聊天 | 页面只显示状态，不回显值 |
| 清除环境变量 | 页面无法完成 | 明确说明，隐藏清除，给出替代路径 |
| Provider 配置漂移 | 只能读文件 | 共享镜像 + revision fence |
| 测试文档打包 | `docs/**/*.md` 会带上手动测试 | `files` 排除 + 打包断言 |
| 样式/主题 | 无 | 只使用 Host token |
| 多语言 | 无 | zh/en 词典 |

## 6. 修之后理论上会解决什么问题

### 6.1 降低首次配置成本

用户不需要先读 README 找 `.credentials.yaml`。设置导航、插件行、详情页三个入口都能到达凭据卡片，配置路径从「读文档 + 找文件 + 编辑 YAML」变成「打开设置 + 粘贴 + 保存」。

### 6.2 消除「清除成功但状态不变」的假象

环境变量来源不再显示清除按钮。用户看到的是「由环境变量提供」，以及「删除对应环境变量并重启，或保存新 Key 覆盖」。这直接消除了一个高支持成本的「清除无效」问题。

### 6.3 让凭据状态成为可解释的事实

未配置、文件已配置、环境变量提供、只读、读取失败、服务不可用分别有不同文案。用户不需要猜测「为什么我明明配了 Key 还显示未配置」或「为什么清除按钮点了没反应」。

### 6.4 让 Provider 选择可见、可逆

`web_search` / `web_fetch` 当前指向谁、配置来自 bundle 还是 profile，都能在卡片里看到；切回官方 Provider 是一步可逆操作，不需要编辑 profile。对排查「为什么搜索走的是 AnySearch」尤其有用。

### 6.5 降低 Key 泄露面

Key 只进受管凭据文件，不进入 profile 配置、不进入浏览器 DOM、不进入错误文本。用户不再需要把 Key 贴进聊天让助手改文件；「获取 API Key」链接也把注册动作引到官方控制台。

### 6.6 与可用性/额度分支对齐

- 402 额度耗尽：错误文案带注册链接，设置页有获取入口；
- 401/403 冷却：保存提示说明「冷却期最多 5 分钟」，Provider 卡片解释 `WEB_PROVIDER_CONFIGURED_UNAVAILABLE`；
- 换 Key：文件来源下一次请求生效，环境来源仍遵循 Host 的解析顺序。

### 6.7 提升兼容性与可维护性

- `configForms` 是必需 inject，低于 DSH `0.1.7-alpha.1` 时 Client 半不激活；缺少 primitives 时显示升级提示，不白屏；
- 运行状态通过可选的只读 Remote 暴露；Host 不提供 Typert 时只隐藏状态卡，凭据与 Provider UI 不受影响；
- 插件行和 Settings 页共用同一套凭据组件，避免两套逻辑漂移；
- Provider 卡片复用官方配置镜像，不自己解析 YAML；
- 手动测试文档不进包，减少发布内容和支持噪音。

### 6.8 降低支持成本

用户能自己看到状态、来源和下一步动作。支持人员不需要先问「你 Key 写在哪」，也不需要解释「环境变量不能被网页删除」。

## 7. 已知边界与后续

1. **Settings 页固定管理默认引用** Settings 页当前固定管理 `ANYSEARCH_API_KEY`；如果用户在插件行把 `apiKeyEnv` 改成别的引用，Settings 页不会自动跟随。插件行会跟随。后续可以让 Settings 页读取 row config 的 `apiKeyEnv`。

2. **只有只读快照，没有实时流** Settings 页通过 `anysearchStatus/status` 展示 `available` / `unavailableReason` / `lastFailure`；打开页面时读取一次，刷新按钮再读一次。没有轮询或推送，所以冷却倒计时不会自动走；实时流是后续工作。

3. **没有测试连接按钮** 当前没有「用这个 Key 试一次搜索」的按钮。它需要 Host 提供一个受控的测试端点，工程量大于本 PR 的范围。

4. **环境变量不能在页面删除** 浏览器无法修改 Host 进程或 Windows 用户环境变量。页面只能说明并隐藏清除。

5. **DSH 版本门槛** 完整 Client UI 需要 DSH `0.1.7-alpha.1`+（`ctx.configForms` + `plugins.detail.section`）。低于该版本时 Client 半不激活，设置、插件行、详情卡都不出现，Host 工具仍可用。`0.1.6-alpha.2` 有 `plugins.row.config`，但缺 `ctx.configForms`。

6. **冷却期宿主错误较泛** 401/403 冷却期间，宿主只报 `WEB_PROVIDER_CONFIGURED_UNAVAILABLE`，不带 client 的诊断原因。卡片能解释，但聊天错误本身仍较泛。

7. **Provider 卡片依赖 `configForms`** 如果部署没有把 `web` 条目暴露成可编辑表单，卡片显示不可用，而不是猜测一个不存在的条目。

## 8. 验证与证据

### 8.1 自动化

```text
pnpm run check
PASS committed build matches source (26 files)
Test Files  8 passed (8)
Tests       119 passed (119)
PASS package contents (44 files, 3 local README images checked)
```

```text
node scripts/check-dsh-compat.mjs 0.0.1-rc.5 0.1.7-alpha.1 0.2.1-rc.4 0.2.3-alpha.3
PASS 0.0.1-rc.5
PASS 0.1.7-alpha.1
PASS 0.2.1-rc.4
PASS 0.2.3-alpha.3
```

`tests/row-page.spec.ts` 覆盖：

- Client 产物是 classic script，声明包名与行 id；
- `plugins.row.config`、`settings.section`、两套词典注册；
- 行配置的 `apiKeyEnv` 引用跟随；
- 一次 render 不重复读取凭据；
- 读取失败时输入框仍可编辑；
- 卡片结构、Save/Clear 顺序、清除确认；
- 保存时使用按下按钮时看到的引用；
- Provider 卡片的读取、切换、恢复、冲突、只读、加载、缺失；
- 「获取 API Key」链接的 href、target、rel；
- 状态卡的可用 / 冷却快照与最近失败事实；
- `tests/status.spec.ts` 的只读快照投影与 `./typert` manifest parser。

### 8.2 真实 DSH 手动验证

在 DSH `0.2.1-rc.4` + 本地构建的插件上，用 Playwright 实测：

| 状态 | 结果 |
| --- | --- |
| 未配置 | 未配置（匿名限额）；粘贴 API Key；无清除；有获取链接 |
| 文件已配置 | 已配置密钥；清除出现；保存提示含冷却说明 |
| 清除确认 | 确认/取消；旧「已保存」提示消失 |
| 取消清除 | 回到已配置状态 |
| 清除成功 | 回到未配置 |
| 环境变量来源 | 由环境变量提供；无清除；提示删除环境变量或覆盖 |
| env 下保存文件 Key | 变为已配置密钥；清除出现 |
| 清除文件 Key 回退 env | 回到由环境变量提供；提示仍由该来源提供 |
| Provider AnySearch | `web_search` / `web_fetch` = anysearch；bundle 默认 |
| Provider 官方 | `deepseek-search-api` / `deepseek-fetch-api`；profile 覆盖 |
| Provider 切回 | 恢复 anysearch / bundle 默认 |
| 获取 API Key | 链接指向 `https://www.anysearch.com/console/api-keys`，新标签打开 |
| 运行状态 | 显示「可用」「最近没有失败记录」；刷新可用；无控制台错误 |

### 8.3 可用性分支联合验证

用本地 mock 验证合并后的 client：

| 场景 | 结果 |
| --- | --- |
| 401 + `retry-after: 1` | 第一次 gate；1 秒后恢复；第二次请求到达 API |
| 402 匿名额度 | 两次请求都到达 API；`available()` 保持 true；错误含注册链接 |
| 403 `extract_target_blocked` | 不 gate；`available()` 保持 true |

### 8.4 运行状态 UI 矩阵

在 DSH `0.2.1-rc.4` + 本地 mock `baseURL` 上逐项实测：

| 场景 | 状态卡徽标 | 状态卡细节 |
| --- | --- | --- |
| 未配置、尚未请求 | 可用 | 最近没有失败记录 |
| 匿名 402（`daily_free_quota_exhausted`） | 匿名额度耗尽 | 最近失败 402 · anonymous；提示注册（注册后获取 API Key） |
| 账号 402（`auth credential`） | 账号额度耗尽 | 最近失败 402 · credential；提示检查套餐或等待重置 |
| 401 凭据被拒 | 冷却中 | 最近失败 401 · credential；原因含下一次探测时间 |
| 401 冷却结束、尚未成功 | 可重试 | 最近失败仍保留；下一次请求是半开探测 |
| 403 通用凭据拒绝 | 冷却中 | 最近失败 403 · credential；原因含下一次探测时间 |
| 403 `extract_target_blocked` | 可用 | 最近失败 403 · `extract_target_blocked`；不进入冷却 |
| 429 限流 | 可用 | 最近失败 429 · credential · `retry-after` |
| 502 上游错误 | 可用 | 最近失败 502 · credential |
| 随后一次成功请求 | 可用 | 最近没有失败记录（失败状态被清除） |
| Typert Remote 不可用 | 不显示状态卡 | 凭据与 Provider 卡继续工作 |

关键截图：

- `matrix-402-anon.png`
- `matrix-402-cred.png`
- `matrix-401.png`
- `matrix-401-after-cooldown.png`
- `matrix-403-generic.png`
- `matrix-403-target.png`
- `matrix-429.png`
- `matrix-500-retry.png`
- `matrix-success.png`

## 9. 代码地图

| 位置 | 内容 |
| --- | --- |
| `src/row-page.ts` | Client 半：三个插槽、凭据卡片、运行状态卡、Provider 卡片、词典、CSS |
| `lib/row-page.js` | 构建后的 classic script，DSH 浏览器实际加载的产物 |
| `src/index.ts` | Host 半：注册 Provider/工具、逐请求解析 `apiKeyEnv`、注册状态 Remote |
| `src/status.ts` | `anysearchStatus` Typert Remote 与只读快照投影 |
| `src/typert.host.ts` | 手写 `./typert` manifest 与状态输出 parser |
| `src/client.ts` | AnySearch HTTP client，凭据解析、可用性冷却、错误诊断 |
| `src/provider.ts` | 原生 `web_search` / `web_fetch` Provider 适配 |
| `cordis.patch.yml` | 默认把 `searchProvider` / `fetchProvider` 指向 anysearch |
| `package.json` | `dsh.client`、`./typert`、exports、files 排除手动测试文档 |
| `tests/row-page.spec.ts` | Client 产物、卡片行为、运行状态卡测试 |
| `tests/status.spec.ts` | 状态快照投影与 manifest parser 测试 |
| `scripts/build-client.mjs` | 去掉 module marker，产出 classic script |
| `scripts/check-package.mjs` | 打包内容与「测试文档不得进包」断言 |

### 9.1 提交形态

最终交付历史已压缩为 `origin/main` 上的单个提交，分支为 `pr34_quota_combo`，不再包含 PR #34 / `fix_availability_quota_recovery` 的 merge commit。拆分过程保留在本地备份分支 `backup_pr34_quota_combo`，不对外发布。

## 10. 与相关 PR 的区别

这里按两个最相关的基线来列：PR #34（前端分支 `pr34_demo`）和 `fix_availability_quota_recovery`（可用性与额度恢复分支）。如果你指的是另一个 PR，把编号给我，我再补一列。

### 10.1 我们 vs PR #34（`pr34_demo`）

| 维度 | PR #34（`pr34_demo`） | 我们（`pr34_quota_combo`） |
| --- | --- | --- |
| 定位 | 增加前端：Settings、插件行配置、Provider 卡片 | 在前端基础上合并可用性与额度恢复，并做联合适配 |
| 凭据解析 | `resolveCredential()` 一次返回 key + reference | 同左；合并冲突解决后保留 fix 分支的失败状态机 |
| 401/403 | 前端只展示配置状态，搜索错误由 Host 返回 | 30 秒 / `retry-after` 半开冷却；前端说明冷却和保存延迟 |
| 402 额度耗尽 | Host 行为由原实现决定 | 不 gate；错误带注册链接；设置页有「获取 API Key」 |
| 凭据来源 | 读 `configured` / `writable` / `source`，环境来源隐藏清除 | 同左（PR #34 已完成，无差异） |
| API Key 链接 | 无 | 卡片内「获取 API Key」，指向控制台 |
| Provider 卡片 | 有：显示、切换、恢复官方 | 同左；补 `WEB_PROVIDER_CONFIGURED_MISSING` / `UNAVAILABLE` 说明 |
| 运行状态 | 无 | 只读 `anysearchStatus/status` 快照 + 手动刷新 |
| 文档 | 基础 README / 用户指南 | 修正「环境变量优先于文件」为文件优先；补 Settings 路径和冷却说明 |
| 手动测试 | 无该联合指南（指南来自 fix 分支，本地） | 可用性/额度指南 + Q-21 Settings 联合冒烟，仍只留本地 |
| 打包 | `files` 未排除 `docs/manual-test-*.md`，也没有断言 | `files` 排除 `docs/manual-test-*.md`，并加打包断言 |
| 测试 | 前端卡片与注册测试 | 119 tests；增加 `resolveCredential` 轮换、401/402/403 联合覆盖、状态快照/卡片 |
| 版本 | `0.2.1` | `0.1.9`（在已发布 `0.1.8` 基础上 +1 patch） |

### 10.2 我们 vs `fix_availability_quota_recovery`

| 维度 | `fix_availability_quota_recovery` | 我们（`pr34_quota_combo`） |
| --- | --- | --- |
| 范围 | Host client：`available()`、401/403 冷却、402 不 gate、诊断字段 | 前端的三个入口 + 合并该状态机 + 联合适配 |
| GUI | 无；设计文档明确把 PR #34 GUI 列为非目标 | Settings / 插件行 / 详情页 Provider 卡片 + 运行状态卡 |
| 401/403 | 实现半开冷却与恢复 | 沿用；在凭据卡和 Provider 卡解释延迟 |
| 402 | 保持 `available()` true，错误追加注册链接 | 沿用；设置页提供「获取 API Key」入口 |
| `lastFailure()` / `unavailable()` | 实现结构化 API | 通过 `anysearchStatus/status` 在 UI 展示；实时流不在范围 |
| 凭据解析 | `resolveApiKey()`（string） | 适配 PR #34 的 `resolveCredential()`（key + reference） |
| 主要文件 | `src/client.ts`、`src/limits.ts`、`src/index.ts`、tests、docs | `src/row-page.ts`、`src/status.ts`、`src/typert.host.ts`、`client.ts` 合并适配、`package.json`、docs、tests |
| 版本 | `0.1.8` | `0.1.9` |
| 测试 | 85 tests（独立分支） | 119 tests（合并后） |
| 手动测试 | 可用性/额度用例 | 增加 Q-21 Settings 联合冒烟 |
| 设计文档 | `docs/availability-quota-design.md` | 额外有 `docs/web-frontend-design.md` |
| 与 PR #34 的关系 | 直接合并会在 `src/client.ts` 冲突 | 已解决冲突并补 `resolveCredential` 回归测试 |

一句话区分：

- **PR #34** 解决「看得见、配得上」：用户能在 DSH 里找到配置、写 Key、看 Provider。
- **`fix_availability_quota_recovery`** 解决「失败后能恢复」：402 不锁死、401/403 半开冷却。
- **我们** 把两者接起来，并修正前端里会误导人的状态，尤其是环境变量来源和冷却期保存。

## 11. 参考资料

- PR #34：插件行、Settings 分区、Provider 卡片、凭据来源感知。
- PR #37 / `relax_cordis_peer`：Cordis peer `*` 与 Agent fallback 修复。
- `docs/availability-quota-design.md`：402 不 gate、401/403 冷却、`lastFailure()` / `unavailable()` 的设计。
- DSH `dsh-credentials-local`：文件 > 启动环境 > 项目 `.env` > DSH `.env` 的解析顺序，以及 `file` / `env` / `user-env` 的 `writable` 语义。
- DSH `dsh-client-ui-settings-web-search`：Provider 选择与设置镜像的参考实现。
- `manual-test-availability-quota.md`：可用性与额度恢复的黑盒测试指南（本地文档，不发布）。
