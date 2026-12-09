# Cordis Peer 与 web_fetch Agent 兼容设计

- 状态：已实现（分支 `relax_cordis_peer`）
- 提交：`19f221a`、`097c331`、`ca8f5c6`
- 范围：Cordis peer 声明、`dsh-tool-web` fallback 注册、DSH `0.2.3-alpha.3` 兼容测试
- 不包含：版本号 bump、Schemastery 范围调整、运行时 major 断言

## 摘要

这次修的是两个独立但同源的问题：

1. **安装期**：Cordis peer 范围枚举了少量预发布线，DSH 每发一个带新 Cordis 预发布的 alpha，npm 严格安装就会 ERESOLVE，插件根本没有机会加载。
2. **激活期**：新版 `@deepseek-ai/dsh-tool-web` 把原生 `web_fetch` 改成按 Agent 注册，会读 `ctx.agents`；插件在没有原生 `web_fetch` 的组合里直接调用宿主 helper，缺少 `agents` 注入，激活时抛错。

方案是：

- Cordis peer 改为 `*`，把“测试过什么”交给兼容矩阵和用户报告，不再维护预发布枚举；
- fallback `web_fetch` 在需要时通过注入 `agents` 的子上下文注册，并在注册前二次检查，避免延迟回调重复注册；
- 兼容测试补上 DSH `0.2.3-alpha.3`，同时覆盖旧/新两代工具执行 API。

## 1. 背景

### 1.1 DSH 的发布模型

DeepSeek Harness 仍处于 developer preview，`alpha` / `rc` 发布频繁。插件声明了两类 peer：

- `@deepseek-ai/dsh-*`：全部 `*`，表示“跟随宿主”，新版本默认允许；
- `@deepseek-ai/cordis`：基础框架，之前保留了显式范围：
  ```
  >=4.0.1-rc.1 <5 || 4.0.5-alpha.1
  ```

Cordis 的预发布线会随 DSH 升级而变化。DSH `0.2.3-alpha.3` 带的是 Cordis `~4.2.0-alpha.2`，而旧范围只覆盖 `4.0.1` 和 `4.0.5` 这两个元组。

### 1.2 npm 的预发布匹配规则

npm 不是简单比较版本大小。一个预发布版本要满足范围，范围里必须有一个**比较器，其预发布标签位于相同的 `major.minor.patch` 元组**。

因此旧范围：

```
>=4.0.1-rc.1 <5 || 4.0.5-alpha.1
```

不匹配 `4.2.0-alpha.2`。实测结果：

| Cordis 版本 | 旧范围 | `*` |
| --- | --- | --- |
| `4.2.0-alpha.2` | 失败 | 通过 |
| `4.2.0-alpha.3` | 失败 | 通过 |
| `4.3.0-alpha.1` | 失败 | 通过 |
| `4.2.0`（稳定） | 通过 | 通过 |

注意一个反直觉点：`semver` 命令行里 `*` 默认**不**匹配预发布，但 npm/pnpm 的安装器对 `*` 有特殊处理，实测会放行。`^4.0.0`、`>=4.0.0-0`、`>=4.0.0 <5` 都不行，这是范围表达力的限制。

### 1.3 dsh-tool-web 的 Agent 化

`@deepseek-ai/dsh-tool-web@0.2.3-alpha.3` 的 `inject` 导出包含 `agents`：

```js
const inject = ['tools', 'web', 'systemPrompt', 'agents']
```

`applyWebFetchTool` 内部通过 `addWhenRouteReady`：

- 遍历 `ctx.agents.list()`；
- 订阅 `agent/created`、`model/selection` 等事件；
- 执行时要求 `exec.agent` 存在。

插件原来的 fallback 直接调用：

```ts
applyWebFetchTool(ctx, DEFAULT_WEB_TOOL_TIMEOUT_MS, DEFAULT_FETCH_MAX_OUTPUT_CHARS)
```

插件的 `inject` 只有 `['web', 'credentials', 'systemPrompt', 'tools']`，没有 `agents`，于是 Cordis 在激活时抛：

```
cannot get property "agents" without inject
```

这个 fallback 只在宿主没有原生 `web_fetch` 时执行，所以问题很隐蔽：有原生 `web_fetch` 的组合看起来正常，没有的组合直接激活失败。

## 2. 问题定义

### P1：安装期 ERESOLVE

在 DSH `0.2.3-alpha.3` 上，npm 严格安装会在加载插件前失败：

```
Found: @deepseek-ai/cordis@4.2.0-alpha.2
Could not resolve dependency:
peer @deepseek-ai/cordis@">=4.0.1-rc.1 <5 || 4.0.5-alpha.1" from @anysearch/anysearch-dsh@0.1.8
```

后果：用户无法安装，配置、工具、搜索全部不可用。

### P2：激活期缺少 agents 注入

即使安装通过，在宿主没有原生 `web_fetch` 的组合里，插件 `apply` 调用 fallback 时抛错，entry 激活失败。启动日志表现为：

```
1 entry did not activate
```

后果：`web_search`、`web_fetch`、`anysearch_*` 工具全部缺失，而不是只缺 `web_fetch`。

### P3：每个 DSH alpha 都要改 peer

Cordis 每开一条新的预发布线（`4.2.0-alpha.x`、`4.3.0-alpha.x`……），旧 peer 范围就会挡住安装。维护者被迫在每次上游发布后补 comparator，这是本次要消除的重复劳动。

## 3. 设计目标与非目标

### 目标

- DSH `0.2.3-alpha.3` 能正常安装、激活、调用。
- 未来 DSH alpha 带新的 Cordis 预发布线时，不再需要改 peer。
- 兼容性证据仍然可查：测试矩阵、CI、README 说明。
- 保持最小改动，不引入运行时版本检查、元数据标准或额外依赖。

### 非目标

- 不保证未来 Cordis major（5.x）的运行时兼容。
- 不解决 Schemastery 的类型/范围漂移。
- 不在本次做版本号 bump 和发布。
- 不把 Cordis 3.x/5.x 的安装期硬门禁保留下来。

## 4. 方案

### 4.1 Cordis peer 改为 `*`

```json
"peerDependencies": {
  "@deepseek-ai/cordis": "*",
  "@deepseek-ai/dsh-credentials": "*",
  "@deepseek-ai/dsh-system-prompt": "*",
  "@deepseek-ai/dsh-tool-web": "*",
  "@deepseek-ai/dsh-tools": "*",
  "@deepseek-ai/dsh-web": "*"
}
```

理由：

- Cordis 由 DSH 宿主提供，插件无法替换宿主的那份；peer 范围主要影响安装期。
- `*` 是唯一能同时放行所有 4.x 预发布、又不需要枚举的写法。
- 保留 peer 声明（而不是删掉）以保留类型解析和 npm 自动安装语义。

### 4.2 fallback `web_fetch` 的 Agent 修复

```ts
import { inject as TOOL_WEB_INJECT } from '@deepseek-ai/dsh-tool-web'

function registerFallbackFetch(ctx: Context): void {
  const register = (context: Context): void => {
    // 注入回调可能晚于本组合注册自己的 web_fetch，且 Agents 变化时会重跑；
    // 重复注册会被 tools registry 拒绝，所以注册前再查一次。
    if (context.tools.get('web_fetch') !== undefined) return
    applyWebFetchTool(context, DEFAULT_WEB_TOOL_TIMEOUT_MS, DEFAULT_FETCH_MAX_OUTPUT_CHARS)
  }

  if (Array.isArray(TOOL_WEB_INJECT) && TOOL_WEB_INJECT.includes('agents')) {
    ctx.inject(['agents'], register)
  } else {
    register(ctx)
  }
}
```

- **新版 helper**：在注入 `agents` 的子上下文里注册；
- **旧版 helper**：保持直接调用；
- **二次检查**：防止延迟回调或 Agents 变化导致重复注册冲突；
- **能力探测**而不是版本判断：不依赖具体版本号，兼容 backport/fork。

### 4.3 测试与矩阵

- `scripts/dsh-compat-smoke.mjs` 同时支持：
  - 旧的单调用 `ctx.tools.execute({ callId, name, arguments, signal })`；
  - 新的 batch/root registry 调用；
  - 原生 web 工具用 stub Agent 调用，覆盖 Agent-scoped 执行。
- `scripts/dsh-compat-versions.json` 增加 `0.2.3-alpha.3`。
- `.github/workflows/dsh-compat.yml` 安装矩阵增加 `0.2.3-alpha.3`。
- README 覆盖版本从 28 更新到 29，范围到 `0.2.3-alpha.3`。
- 兼容文档说明 Cordis 也是 `*`，矩阵是测试证据而非安装白名单。

## 5. 为什么这么修

### 5.1 为什么不继续枚举预发布线

枚举能通过安装，但每开一条新预发布线就要补一次。`4.2.0-alpha.1` 之后还有 `4.2.0-alpha.2`、`4.3.0-alpha.1`……这是持续维护成本，而且总会在用户安装时才暴露。`*` 把这个循环一次性去掉。

### 5.2 为什么不是 `^4` / `>=4` / `>=4.0.0-0`

这些范围仍然排除预发布。实测 `4.2.0-alpha.2` 全部失败。只有 `*` 能放行。

### 5.3 为什么不是删掉 Cordis peer

删掉也能安装，但会失去：

- 公开 `.d.ts` 对 `Context` 类型的解析；
- npm 自动安装 peer 的语义；
- manifest 里“Cordis 由宿主提供”的声明。

`*` 一行更稳。

### 5.4 为什么本次不加运行时 major 断言

运行时断言（例如 `semver.major(version) !== 4` 就抛错）能保留 major 门禁，但会引入：

- 读版本、`semver` 依赖、错误处理；
- 启动期抛错，而不是安装期提示；
- 对 DSH 宿主版本的额外假设。

本次选择更小的改动：接受“未来 Cordis 5 可能运行时失败，由用户报告”。如果将来 5.x 真的出现，再加运行时检查也不迟。

## 6. 行为对比

| 场景 | 修之前 | 修之后 |
| --- | --- | --- |
| DSH `0.2.3-alpha.3` + npm 严格安装 | Cordis peer ERESOLVE，插件未加载 | 安装通过，插件可加载 |
| DSH `0.2.3-alpha.3` + pnpm | 取决于 pnpm 的预发布匹配；旧范围可能通过 | 安装通过 |
| 宿主没有原生 `web_fetch` | fallback 直接调用新 helper，抛 `cannot get property "agents" without inject`，entry 未激活 | 在注入 `agents` 的子上下文注册，entry 正常激活 |
| 宿主已有原生 `web_fetch` | 不执行 fallback；插件通常可激活 | 行为不变；仍复用宿主工具 |
| `web_search` / `anysearch_*` | 因 entry 激活失败而全部缺失 | 正常注册 |
| fallback 延迟/重跑 | 可能重复注册，被 registry 拒绝 | 注册前二次检查，避免重复 |
| 未来 DSH alpha（新 Cordis 预发布线） | 需要补 peer comparator，否则安装失败 | 无需改 peer，安装通过 |
| 未来 Cordis 5.x | 安装期被 `<5` 挡住 | 安装通过；运行时可能失败，由用户报告 |
| 维护成本 | 每个 DSH alpha 可能需要改 peer | 只在测试矩阵/文档上跟进 |
| 兼容测试 | 矩阵止于 `0.2.1-alpha.1` | 覆盖 `0.2.3-alpha.3`，两代工具 API |

## 7. 理论上修之后会解决什么

1. **当前 alpha 用户装不上**：DSH `0.2.3-alpha.3` 不再被 Cordis peer 挡住。
2. **没有原生 `web_fetch` 的宿主激活失败**：fallback 注册不再缺 `agents` 注入。
3. **入口失败导致的工具全缺失**：插件 entry 能正常激活，`web_search`、`web_fetch`、`anysearch_*` 都可注册。
4. **未来 DSH alpha 的安装阻塞**：新 Cordis 预发布线不再需要改 peer。
5. **重复的 peer 维护**：不再为每个预发布线补 comparator。
6. **兼容测试覆盖**：`0.2.3-alpha.3` 进入矩阵，且同时覆盖旧/新工具执行 API。
7. **延迟注册冲突**：注册前二次检查，避免 Agents 回调重跑造成重复定义。

## 8. 边界与不解决的问题

- **未来 Cordis major**：`*` 不提供 major 门禁；Cordis 5.x 如果改 API，会在运行时暴露，需要用户报告后再修。
- **Schemastery 类型/范围**：这是独立问题，本次没有调整 `dependencies` 范围。
- **版本号**：当前仍是 `0.1.8`；发布前需要 bump 到 `0.1.9`。
- **静态 ESM import 的缺失导出**：如果未来某个 DSH 包删掉导出，模块加载阶段会失败，`apply` 无法捕获；需要动态 import/preflight 才能给出更友好的错误。
- **Cordis 3.x**：npm 上目前不存在；`*` 理论上允许，但实际 DSH 宿主不会提供。

## 9. 验证

```sh
pnpm run check
# PASS committed build matches source (20 files)
# 72 tests passed (5 files)
# PASS package contents (32 files, 3 local README images checked)

node scripts/check-dsh-compat.mjs 0.2.3-alpha.3
# PASS 0.2.3-alpha.3
```

另外验证了：

- `pnpm install --lockfile-only` 不需要改 `pnpm-lock.yaml`（pnpm v9 importer 不记录 peer 范围）；
- `*` 对 `4.2.0-alpha.2`、`4.2.0-alpha.3`、`4.3.0-alpha.1` 的安装匹配（实测）；
- `dsh-tool-web@0.2.3-alpha.3` 的 `inject` 包含 `agents`（实测 tarball）。

## 10. 发布与后续

- 本分支包含 3 个提交：Cordis `*`、Agent fallback 修复、`0.2.3-alpha.3` 测试覆盖。
- 发布前需要单独 bump 版本号（建议 `0.1.9`）。
- PR #37 的 Cordis 枚举部分由本分支取代；它的 `dsh-tool-web` Agent 修复和 `0.2.3-alpha.3` 测试覆盖已包含在本分支。PR #37 剩余的 Schemastery/版本/bump 内容是否还需要，取决于后续是否要放宽 Schemastery 范围。
- 如果未来 Cordis 5 出现运行时不兼容，再补运行时 major 断言；本次不提前引入。

## 附录 A：npm 预发布匹配实测

| 范围 | `4.2.0-alpha.2` | `4.3.0-alpha.1` |
| --- | --- | --- |
| `*` | 通过 | 通过 |
| `>=4.0.1-rc.1 <5 \|\| 4.0.5-alpha.1` | 失败 | 失败 |
| `^4.0.0` | 失败 | 失败 |
| `>=4.0.0-0 <5` | 失败 | 失败 |
| `>=4.2.0-alpha.0 <5` | 通过 | 失败 |

## 附录 B：关键代码位置

- `package.json`：Cordis peer 改为 `*`
- `src/index.ts`：`registerFallbackFetch`、`TOOL_WEB_INJECT` 能力探测、注册前二次检查
- `lib/index.js`：构建产物，与 `src/index.ts` 同步
- `scripts/dsh-compat-smoke.mjs`：两代工具执行 API、stub Agent
- `scripts/dsh-compat-versions.json`：`0.2.3-alpha.3`
- `.github/workflows/dsh-compat.yml`：安装矩阵
- `docs/dsh-compatibility.md`：Cordis `*` 说明、测试矩阵
