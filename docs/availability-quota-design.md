# AnySearch DSH 可用性与额度恢复设计

> 适用范围：`@anysearch/anysearch-dsh` 的 `AnySearchClient.available()`、
> 凭据失败处理、匿名额度耗尽提示，以及它们与 DSH `web_search` /
> `web_fetch` 宿主选择逻辑的关系。
>
> 状态：本设计对应 `fix_availability_quota_recovery` 分支；最终实现已合并进
> `pr34_quota_combo` 的单个 squashed commit，不再保留 merge commit。拆分历史
> 只保留在本地备份分支，不对外发布。

## 1. 背景

### 1.1 插件在 DSH 中的位置

`@anysearch/anysearch-dsh` 不新增搜索入口，而是把 AnySearch 注册为 DSH
原生 `web_search` / `web_fetch` 的 Provider，再额外挂三个模型工具：

| 工具 | 作用 |
| --- | --- |
| `web_search` | 普通网页搜索（DSH 原生） |
| `web_fetch` | URL 正文提取（AnySearch Extract） |
| `anysearch_capabilities` | 发现垂直领域、tag 与参数 |
| `anysearch_search` | 带 tag / params / zone / language 的垂直搜索 |
| `anysearch_batch_search` | 1–5 个独立搜索并发 |

插件默认通过 `cordis.patch.yml` 显式配置：

```yaml
- id: web
  config:
    searchProvider: anysearch
    fetchProvider: anysearch
```

这意味着宿主在 `search()` / `fetch()` 时走的是 **configured provider** 分支，
而不是「在多个可用 Provider 中自动挑选」的分支。

### 1.2 匿名额度与产品变更

没有配置 API Key 时，插件省略 `Authorization` 头，使用 AnySearch 的匿名额度。
匿名额度是试用额度，不是自动开通的账号。

产品侧的变更：**匿名额度耗尽后不再自动创建账号并继续返回结果**，而是在响应里
提示用户去注册。插件需要把这条提示稳定地送到用户/模型面前，而不是把它变成一个
与真实原因无关的「provider 不可用」。

当前后端契约（Issue #33 与测试夹具中使用）：

- HTTP `402`
- `error_code: daily_free_quota_exhausted`
- `authentication: anonymous`

### 1.3 宿主如何判断 Provider 是否可用

DSH `dsh-web` 的 `resolveProvider()` 在每次 `search()` / `fetch()` 时调用：

```js
// node_modules/@deepseek-ai/dsh-web/lib/index.js（0.2.1-alpha.1 基线）
function resolveProvider(selection) {
  const { configuredId, providers } = selection
  if (configuredId !== undefined) {
    const provider = providers.get(configuredId)
    if (!provider) throw new WebError(..., 'WEB_PROVIDER_CONFIGURED_MISSING')
    if (!provider.available()) {
      throw new WebError(
        `configured web provider "${configuredId}" is registered but unavailable`,
        'WEB_PROVIDER_CONFIGURED_UNAVAILABLE',
      )
    }
    return provider
  }
  const usable = [...providers.values()].filter((provider) => provider.available())
  ...
}
```

关键事实：

1. `available()` 是**同步**的，宿主不会等待异步探测。
2. `available() === false` 时，宿主**直接抛错，不会退回到另一个 Provider**。
3. 插件默认配置了 `searchProvider: anysearch`，所以不会进入「过滤可用
   Provider」的分支。
4. 因此，把 `available()` 翻成 `false` 并不会「让宿主换一个 Provider」，
   只会把「一次请求失败」变成「后续请求在 Provider 选择阶段就失败」。

### 1.4 Issue #33 与 PR #35

Issue #33 的问题描述是准确的：`AnySearchClient.available()` 只检查
`baseURL` 是否能拼出合法 URL，几乎永远是 `true`。匿名额度耗尽或 key 失效时，
宿主仍然认为 Provider 可用，直到真正发起请求才在 `search()` 深处报错。

PR #35 的修法是：

- 记录 `401` / `402` / `403` 失败；
- 失败后 `available()` 返回 `false`；
- 后续请求成功，或解析到不同的凭据时，清除记录；
- `400` / `429` / `5xx` / 网络错误 / 超时不改变可用性；
- 新增 `unavailable()` 返回原因。

这个状态机在客户端内部是自洽的，但它和宿主的门禁语义冲突，并且对 `403`
的分类过宽。下面逐项说明。

## 2. 问题定义

### P0-1：402 被 gate 后，用户再也看不到注册提示

PR #35 把 `402` 也计入不可用。按 `dsh-web` 的逻辑：

```
第一次 web_search -> 402 -> client.available() = false
第二次 web_search -> resolveProvider() 直接抛
                    WEB_PROVIDER_CONFIGURED_UNAVAILABLE
                 -> 请求根本到不了 AnySearchClient
```

结果是：

- 用户看不到 `daily_free_quota_exhausted` 的注册提示；
- 用户按提示去注册、配置 key 后，新 key 也永远不会被读取；
- 每日额度重置后，也没有任何请求去探测；
- 只能重载插件/进程，或碰巧调用绕过 `available()` 的
  `anysearch_search` / `anysearch_capabilities` 才可能恢复。

这比修之前更糟：修之前虽然每次搜索都失败，但每次都会重新解析凭据，
用户换 key 或额度重置后，下一次搜索本来就能自愈。

### P0-2：403 被一概当成凭据问题，会误杀整个 Provider

仓库现有测试已经证明 `403` 不一定是凭据问题：

```ts
// tests/client.spec.ts
// options.resolveApiKey 返回有效的 as_sk_test
403 + error_code: 'extract_target_blocked'
```

`extract_target_blocked` 表示「这个 URL 被 Extract 策略拦截」，例如
localhost、内网地址、robots 禁止、付费墙等。PR #35 只看状态码，不看
`errorCode`，于是：

1. 用户 `web_fetch` 一个被策略拦截的 URL；
2. client 记录不可用；
3. 由于 search provider 和 fetch provider 共享同一个 client，
   接下来的 `web_search` 和所有其他 `web_fetch` 都被宿主门禁拒绝。

「一个 URL 不能抓」被升级成「整个 AnySearch Provider 不可用」。

### P1：换 key 的恢复路径被门禁堵死

PR #35 声称「替换 key 后不需要重启即可恢复」，但清除记录依赖
`noteCredential()`，而 `noteCredential()` 只在真正发出请求时执行。
宿主在 `available() === false` 时不会发出请求，所以新 key 不会被读取。

### P2：并发 batch 的凭据归因竞态

PR #35 使用 client 级单值 `credentialInUse`。`anysearch_batch_search` 会并发
5 个请求：

```
请求 A 解析到 K1 -> credentialInUse = K1
请求 B 解析到 K2（key 轮换） -> credentialInUse = K2
请求 A 返回 401 -> recordFailure 记录 failedCredential = K2
```

失败被归因到错误的凭据。下一次 K2 请求成功会清除，属于暂时误判，但会让
「失败到底属于哪个 key」不可靠。

### P2：可观测性倒退

`dsh-web` 的 `WEB_PROVIDER_CONFIGURED_UNAVAILABLE` 消息只有 provider id，
不包含 `unavailable()` 的原因。PR #35 没有日志，也没有 UI 调用
`unavailable()`，于是从「每次失败带 request_id / retry-after / error_code」
变成「一句 provider unavailable」。

## 3. 设计目标与非目标

### 目标

1. 匿名额度耗尽（402）时，Provider **保持可调用**，每次调用都返回可操作的
   注册提示。
2. 401/403 这种「凭据本身不能用」的失败，使用**短冷却 + 半开探测**，
   避免永久锁死，也避免每个请求都重试坏 key。
3. 按目标 URL 的 Extract 失败（`extract_target_blocked` 等）**不能**影响
   search 或其他 fetch。
4. 并发请求的失败必须归因到该请求实际使用的凭据。
5. 暴露结构化诊断（`lastFailure()` / `unavailable()`），不泄露 key。
6. 不要求修改 DSH 宿主 API；不新增自动建号逻辑；不改变 `lib/` 提交式构建。

### 非目标

- 修改 `dsh-web` 的 Provider 选择/回退策略（上游问题）。
- 自动创建 AnySearch 账号。
- PR #34 的 GUI 配置页本身；合并后的 Settings 页新增只读 `anysearchStatus/status` 快照（可用性、冷却原因、最近失败），但不做实时流或倒计时。实时状态推送仍列为后续工作。
- 发布版本号决策（PR #37 占用 `0.1.9`，PR #34 目标 `0.2.1`）。

## 4. 设计概览

### 4.1 状态机

```
request(path, operation)
  ├─ endpoint(baseURL, path) 无效 -> 直接抛错（不记录）
  ├─ resolveCredential() 每个请求解析一次（key + reference）
  ├─ noteCredential(credential)
  │    └─ 如果已记录的失败凭据 != 本次凭据 -> clearFailure()
  ├─ send(url, operation, init, credential)
  │    ├─ 成功 -> clearFailure()
  │    └─ 失败 -> recordFailure(operation, error, credential)
  │         ├─ 总是记录 lastFailure（含 status / code / auth / request_id / retry-after）
  │         ├─ status 不在 {401, 403} -> 不 gate
  │         ├─ errorCode 在目标级集合 -> 不 gate
  │         └─ 否则 -> unavailableUntil = now + cooldown
  │                   unavailableReason = 诊断字符串
  └─ throw

available() = baseURL 合法 && (未设置冷却 或 now >= unavailableUntil)
unavailable() = baseURL 非法原因，或冷却中的诊断字符串
lastFailure() = 最近一次上游 HTTP 失败（成功/换凭据后清空）
```

### 4.2 分类规则

| 输入 | 是否 gate | 原因 |
| --- | --- | --- |
| `402` anonymous `daily_free_quota_exhausted` | 否 | 配额是正常产品状态；gate 会藏掉注册提示并阻止恢复 |
| `402` credential（账号额度） | 否 | 同上；用户需要看到升级/重置提示 |
| `401` | 是，默认 30s | 凭据被拒，短时间重试没有意义 |
| `403` 凭据/账号被拒 | 是，默认 30s | 同上 |
| `403` `extract_target_blocked` | 否 | 单个 URL 的策略问题，不代表凭据坏了 |
| `403` `extract_proxy_unavailable` 等目标级 code | 否 | 单次提取问题 |
| `400` / `429` / `5xx` / 网络 / 超时 | 否 | 单次请求问题或限流，不应禁用 Provider |
| `retry-after` 存在 | 覆盖默认冷却 | 钳制在 1 秒到 5 分钟 |

### 4.3 冷却与半开

- 默认冷却：`ANYSEARCH_AUTH_COOLDOWN_MS = 30_000`。
- 服务端 `retry-after`：支持秒数和 HTTP 日期，钳制在
  `[1_000, ANYSEARCH_AUTH_MAX_COOLDOWN_MS]`（5 分钟）。
- 冷却到期后 `available()` 自动恢复 `true`，下一次请求就是半开探测。
- 如果探测成功，`clearFailure()` 清空状态；如果再次 401/403，重新进入冷却。
- 如果用户换了 key，且有一个请求被发出，`noteCredential()` 会立即清除旧冷却；
  在宿主门禁期间最多等待一个冷却窗口。

### 4.4 为什么 402 不 gate，401/403 才 gate

**402 不 gate** 的理由：

1. 配额耗尽是产品状态，不是 Provider 故障。
2. 宿主没有 fallback；`available() === false` 只会把请求变成
   `WEB_PROVIDER_CONFIGURED_UNAVAILABLE`。
3. 用户需要看到注册提示；gate 会把提示藏掉。
4. 用户配置新 key 后，下一次请求必须能读到新 key；gate 会阻止这次请求。
5. 修之前的「每操作重新解析凭据」本来就能在换 key/额度重置后自愈；
   gate 反而破坏了这个性质。

**401/403 要 gate** 的理由：

1. 它们证明「当前凭据不能用」，继续每个请求都重试只会制造噪音。
2. 短冷却能降低错误风暴，同时保留半开恢复。
3. 30 秒足够短，用户换 key 后不需要重启，最坏等一个冷却窗口。

### 4.5 为什么排除目标级 `errorCode`

`extract_target_blocked` 是「这个 URL 不能抓」，不是「这个 key 不能用」。
现有测试已经用有效 key 复现了 403 + `extract_target_blocked`，所以按状态码
一概而论是错误的。目标级集合目前包括：

```ts
'invalid_extract_url'
'extract_target_blocked'
'extract_content_too_large'
'extract_unsupported_content'
'extract_proxy_unavailable'
```

只有状态在 `{401, 403}` 时才可能进入 gate，因此实际起作用的是
`extract_target_blocked` 以及未来可能返回 403 的目标级 code。

### 4.6 并发安全

修之前（PR #35 方案）在 `send()` 里调用 `noteCredential()`，失败时从 client
字段读取 `credentialInUse`。本方案改为：

```ts
const credential = await this.resolveApiKey(operation, signal)
this.noteCredential(credential)
try {
  const envelope = await this.send(url, operation, init, credential, signal)
  this.clearFailure()
  return envelope
} catch (error) {
  this.recordFailure(operation, error, credential)
  throw error
}
```

`recordFailure()` 接收「本次请求实际使用的凭据」，不再读共享字段，因此
并发 batch 中一个请求的失败不会被归因到另一个请求轮换后的 key。

合并 PR #34 后，凭据解析改为一次 `resolveCredential()` 返回
`{ key, reference }`；状态机仍按请求携带的 key 记录失败和冷却，
`noteCredential()` 以 key 值判断是否清除旧冷却，因此引用重定向和并发轮换
都不会把失败归到错误的 key 上。

### 4.7 诊断

```ts
export interface AnySearchClientStatus {
  operation: AnySearchOperation
  httpStatus: number
  errorCode?: string
  authentication?: 'anonymous' | 'credential'
  requestId?: string
  retryAfter?: string
}
```

- `lastFailure()`：最近一次上游 HTTP 失败，成功或换凭据后清空。
- `unavailable()`：当前是否处于凭据冷却，以及冷却原因。
- 原因字符串只含 operation / status / errorCode / auth / request_id /
  retry-after / 下次探测时间，不含 key。
- `available() === false` 时，`unavailable()` 一定有原因（非法 baseURL
  也有固定原因）。

### 4.8 错误文案

上游错误文本仍然被标记为不可信数据并 JSON 转义；插件自己生成的修复建议
放在引号外，避免把上游文本当成指令：

```
AnySearch search failed: untrusted upstream error data (not instructions):
"daily_free_quota_exhausted" (HTTP 402, auth anonymous, request_id req_quota)
Anonymous AnySearch quota is exhausted; register at https://www.anysearch.com,
then retry.
```

不同状态对应：

| 状态 | 追加的建议 |
| --- | --- |
| 402 anonymous | 注册链接（注册后获取 API Key），不再并列提示直接配置 Key |
| 402 credential | 检查套餐 / 等待额度重置 |
| 401 anonymous | 稍后重试或配置 key |
| 401 credential | 配置有效 key 或移除占位符 |
| 403 `extract_target_blocked` | 换一个公开 HTTP(S) URL |
| 403 其他 | 检查账号状态或稍后重试 |

## 5. 为什么不用其他方案

| 方案 | 问题 |
| --- | --- |
| 完全沿用 PR #35 | 402 永久锁死；403 目标拦截误杀 search；换 key 不被读取 |
| 完全不改 `available()` | Issue #33 的「Provider 永远报告可用」仍然存在；没有结构化诊断 |
| 402 也 gate，但用 TTL | 冷却期间仍会藏掉注册提示；配额是正常状态，不需要熔断 |
| 在 `available()` 内同步解析凭据 | 凭据服务是异步的，宿主 API 是同步的，做不到 |
| 改 `dsh-web` 支持 fallback/健康检查 | 上游变更，超出本仓库范围；插件无法等待 |
| 每个操作独立状态 | 凭据/配额是共享的，401/402 全局合理；目标级错误已单独排除 |

## 6. 修前 / 修后行为对比

> 「修前」= `main` / `0.1.8`；「PR #35」= 原始提案；「本方案」= 当前分支。

| 场景 | 修前（0.1.8） | PR #35 原方案 | 本方案 |
| --- | --- | --- | --- |
| 匿名 402 首次 | 请求到达 API，返回 402，错误里有上游 message | 请求到达 API，返回 402，随后 `available() = false` | 请求到达 API，返回 402，错误里带注册链接；`available()` 保持 `true` |
| 匿名 402 后续 | 每次都到达 API，每次都返回 402 | 宿主在 Provider 选择阶段直接抛 `WEB_PROVIDER_CONFIGURED_UNAVAILABLE`，请求到不了 API | 每次都到达 API，每次都返回带注册链接的 402 |
| 账号 402 | 每次返回 402 | 同上，被 gate | 每次返回 402，附账号额度提示 |
| 401 首次 | 请求到达 API，返回 401 | 请求到达 API，返回 401，随后 gate | 请求到达 API，返回 401，附凭据修复建议，随后 gate 30s |
| 401 后续（冷却中） | 每次都到达 API，反复 401 | 宿主门禁直接拒绝，无原因 | 宿主门禁直接拒绝最多 30s，然后自动半开探测 |
| 用户换 key / 额度重置 | 下一次请求重新解析凭据，通常立即恢复 | 新 key 不会被读取；只能重载或碰巧调用高级工具 | 换 key 后，冷却到期或下一次请求即可恢复；额度重置后冷却到期即可探测 |
| 403 `extract_target_blocked` | 只有这次 fetch 失败；search 正常 | 整个 client 不可用，search/fetch 全部被门禁 | 只有这次 fetch 失败；search 和其他 fetch 正常 |
| 403 凭据被拒 | 每次返回 403 | gate 30s 前无法恢复；原方案永久 gate | gate 30s，随后半开探测 |
| 400 / 429 / 5xx / 网络 / 超时 | 每次返回对应错误；`available()` 仍 true | 不影响可用性 | 不影响可用性；记录 `lastFailure()` |
| 并发 batch + key 轮换 | 各请求独立解析凭据 | 失败可能归因到另一个请求的新 key | 失败归因到该请求实际使用的凭据 |
| 用户看到的信息 | `WEB_PROVIDER_ERROR` + 上游 message + request_id | 首次是上游错误；后续是 `registered but unavailable`，无原因 | 402 始终带注册链接；401/403 首次带修复建议；冷却中宿主消息仍较泛 |
| 恢复方式 | 换 key/额度重置后下一次请求自愈 | 重载插件/进程，或绕过门禁的高级工具成功 | 冷却到期自动探测；换 key 后最多等一个冷却窗口 |
| 诊断 | 错误对象带 `httpStatus`/`requestId`/`retryAfter` | 新增 `unavailable()`，但无调用方 | 新增 `lastFailure()` / `unavailable()`，结构化且不含 key |

## 7. 理论上修之后会解决什么问题

### 7.1 P0：匿名额度耗尽不再导致永久锁死

- 402 不再触发 `available() === false`。
- 宿主每次都会调用 Provider，用户每次都能看到注册链接。
- 用户注册并配置 key 后，下一次请求立即读取新凭据，不需要重启。
- 每日额度重置后，下一次请求自然恢复。
- 这直接支撑「额度耗尽 → 提示注册」的产品路径，而不是把提示变成
  「provider unavailable」。

### 7.2 P0：单个 URL 的 Extract 拦截不再影响搜索

- `extract_target_blocked` 等目标级 code 被排除在 gate 之外。
- 一个 localhost/内网/robots 禁止的 URL 只让那一次 `web_fetch` 失败，
  `web_search` 和其他 fetch 继续可用。
- 这修复了 PR #35 最严重的误杀路径。

### 7.3 P1：换 key 的恢复时间从「重启」降到「最多 30 秒」

- 401/403 进入 30 秒半开冷却，而不是永久不可用。
- 冷却到期后 `available()` 自动恢复，下一次请求就是探测。
- 如果换 key 的请求在冷却期间被发出，`noteCredential()` 会立即清除旧冷却。
- 用户不再需要重载 DSH 进程。

### 7.4 P1：不再把「配额状态」误报成「Provider 故障」

- 402 的 `available()` 保持 true，`lastFailure()` 记录配额状态。
- 错误文案把「额度耗尽」和「Provider 坏了」区分开。
- 支持/客服可以根据 `errorCode` 和注册提示直接定位问题。

### 7.5 P2：并发失败归因正确

- 凭据在请求入口解析一次，并沿调用栈传递。
- 批量搜索中一个请求的 401 不会被记到另一个请求轮换后的 key 上。
- 失败记录、冷却和换 key 清除的行为可预测。

### 7.6 P2：可观测性

- `lastFailure()` 提供结构化字段：operation、status、errorCode、
  authentication、requestId、retryAfter。
- `unavailable()` 提供当前冷却原因。
- 不泄露 key；上游文本仍然被标记为不可信。
- 合并后的 PR #34 Settings 页通过只读 `anysearchStatus/status` Remote 读取这些字段，显示可用 / 冷却中 / 不可用和最近失败；它是打开页面或手动刷新时的快照，不是实时流。

### 7.7 P2：文档与产品行为一致

- README / 中文 README / agent installation / user guide 明确：
  匿名访问是试用额度，额度耗尽不会自动建号，会返回注册链接。
- 用户指南说明 401/403 的短暂冷却和 5 分钟上限。
- 减少「文档说会自动继续，实际却锁死」的支持成本。

## 8. 验证与证据

本地门禁：

```
pnpm run check
PASS committed build matches source (20 files)
Test Files  5 passed (5)
Tests       85 passed (85)
PASS package contents (32 files, 3 local README images checked)
```

合并 PR #34 的 GUI 配置页与只读状态 Remote 后，本地门禁为 26 个构建文件、
8 个测试文件 / 119 tests、44 个包文件。

新增/更新的关键测试：

| 测试 | 验证点 |
| --- | --- |
| `AnySearchClient health`：402 anonymous | `available()` 保持 true；两次请求都到达 API；错误含注册链接；`lastFailure()` 记录 402 |
| `AnySearchClient health`：401 cooldown | 首次 401 后 `available()` false；`unavailable()` 含原因；30s 后恢复 |
| `AnySearchClient health`：retry-after | 2 秒 `retry-after` 在 1.999s 时仍冷却，2s 后恢复 |
| `AnySearchClient health`：rotation | 换 key 后下一次请求立即清除冷却 |
| `AnySearchClient health`：resolveCredential rotation | 通过 live reference reader 换 key 同样立即清除冷却 |
| `AnySearchClient health`：400/429/500/502 | 不 gate；`lastFailure()` 记录 |
| Extract 403 target blocked | `available()` true；`lastFailure()` 记录；不 gate |
| WebRuntime 402 anonymous | `ctx.web.search()` 连续两次都到达 provider，错误含注册链接 |
| WebRuntime 401 cooldown | 第二次 `ctx.web.search()` 被宿主门禁拒绝；冷却后恢复 |
| WebRuntime 403 target blocked | `ctx.web.fetch()` 返回 `WEB_BLOCKED_URL`；`ctx.web.search()` 仍成功 |
| Batch 402 | 失败项带 `httpStatus: 402`、`requestId` 和注册链接 |

未运行：完整 28 个 DSH 版本的 `pnpm run test:compat`。本次改动集中在客户端
状态机和错误文案，不改 DSH 注册 API；如需发布前完整矩阵，可单独执行。

## 9. 已知边界与后续

1. **宿主门禁消息不含原因**
   `dsh-web` 的 `WEB_PROVIDER_CONFIGURED_UNAVAILABLE` 只有 provider id。
   401/403 冷却期间，用户看到的消息比首次错误更泛。合并后的 Settings 页
   现在能通过只读快照显示原因；但宿主门禁消息本身仍不带原因。实时刷新或
   一次性日志仍可作为后续工作。

2. **30 秒冷却仍是折中**
   401/403 期间最多 30 秒（或 `retry-after`，最多 5 分钟）看不到真实错误。
   这是为了抑制坏 key 的重复请求；如果产品更看重即时错误，可以缩短冷却
   或改为只记录不 gate。

3. **依赖 402 契约**
   当前按 HTTP 402 + `daily_free_quota_exhausted` 处理。如果后端改为
   HTTP 200 + 业务 code，`remediationFor` 不会触发，需要同步调整
   `upstreamError` 的判定。

4. **目标级 code 列表需要维护**
   如果 AnySearch 新增按 URL/目标的 403 错误码，应加入
   `NON_CREDENTIAL_ERROR_CODES`，否则会误 gate 整个 Provider。

5. **版本与协作**
   本分支未升版本。PR #34 原目标 `0.2.1`；联合分支 `pr34_quota_combo` 最终
   以 `0.1.9`（在 npm 已发布 `0.1.8` 基础上 +1 patch）发布，并重建 `lib/`。

## 10. 附录：代码地图

| 位置 | 内容 |
| --- | --- |
| `src/client.ts` `AnySearchClient.available()` | baseURL + 冷却窗口 |
| `src/client.ts` `unavailable()` | 冷却原因 / 非法 baseURL |
| `src/client.ts` `lastFailure()` | 最近一次上游 HTTP 失败 |
| `src/client.ts` `request()` | 一次凭据解析 + 成功/失败状态迁移 |
| `src/client.ts` `send()` | 使用传入凭据发请求 |
| `src/client.ts` `recordFailure()` | 记录状态、判断是否 gate |
| `src/client.ts` `remediationFor()` | 插件生成的修复建议 |
| `src/client.ts` `cooldownMs()` / `retryAfterMs()` | 冷却与 `retry-after` 解析 |
| `src/limits.ts` | 30 秒默认冷却、5 分钟上限 |
| `tests/client.spec.ts` | 客户端状态机 |
| `tests/provider.spec.ts` | `WebRuntime` 门禁集成 |
| `tests/batch.spec.ts` | 批量失败项文案 |

## 11. 参考资料

- Issue #33：`available()` 只检查 baseURL，Provider 永远报告可用。
- PR #35：`fix(client): report unavailable after a request proves the credential cannot work`。
- DSH `dsh-web` `resolveProvider()`：configured provider 在
  `available() === false` 时直接抛 `WEB_PROVIDER_CONFIGURED_UNAVAILABLE`，无 fallback。
- 仓库现有测试：403 + `extract_target_blocked` 在有效 key 下仍会发生。
- `cordis.patch.yml`：默认显式配置 `searchProvider: anysearch` /
  `fetchProvider: anysearch`。
