# dshfind 插件检索使用约定

本技能说明如何通过 AGH 的 `dshfind` 连接（上游 `dshfind-mcp` stdio MCP 服务）
检索、比较和发现第三方插件目录 dshfind.com 里的条目，以及如何如实引用结果。

## 1. 先确认工具面

- 连接启用后，可用工具来自服务端 `tools/list`，名称由 AGH 的 MCP 连接命名空间化
  （形如 `mcp__dshfind__<tool>`）。不要假设固定工具名，先看实际列表。
- 上游 0.1.0 宣告 5 个工具：

| 工具 | 作用 | 必填参数 |
| --- | --- | --- |
| `dshfind_search` | 按关键词与可选分类搜索目录 | `query` |
| `dshfind_inspect` | 取单个插件的质量评分、维护健康、分类排名、安装命令与评审 | `repo`（`owner/repo`） |
| `dshfind_compare` | 并排对比两个插件 | `repo_a`、`repo_b` |
| `dshfind_alternatives` | 查找替代品 | `repo`（`owner/repo` 或短名） |
| `dshfind_trending` | 取周榜 | 无（可选 `section`） |

- 连接未启用、工具列表里没有这些名字时，直接说明「当前没有可用的 dshfind 工具」，
  不要用记忆或猜测代替目录数据。

## 2. 参数约定

- **仓库标识**：一律 `owner/repo`（例：`hikariming/dshfind`）。上游会去掉
  `https://github.com/` 前缀与尾部斜杠，其它写法（三个路径段、缺 owner）会被判为
  格式错误，返回的是提示文本而不是结果。
- **分类**：`category` 为可选字符串，上游示例值为 `memory`、`agent`、`tools`、
  `ui`、`channels`、`mcp`、`models`、`workflow`、`security`。传未知分类不会报错，
  只会让结果变少或为空。
- **条数上限**：`dshfind_search` 的 `limit` 为 1–20（默认 10）；`dshfind_trending`
  的 `limit` 为 1–30（默认 10）。超界会被夹到区间内，不会报错。
- **趋势分区**：`section` 只接受 `weeklyRising`（默认）、`newcomers`、`hiddenGems`，
  其它取值会被回退成 `weeklyRising`。

## 3. 读结果时注意什么

- 结果条目通常包含仓库全名、星数、每周新增星数、评分（可能为 `N/A` 或「unscored」）、
  健康度与站点链接。**评分只是该第三方目录的独立评分**，不等于功能优劣结论；
  用户问「哪个更好」时，先给出可核对的信号（评分、健康度、最近提交、安装命令），
  再说明判断依据。
- `dshfind_inspect` 与 `dshfind_compare` 返回的是站点渲染的 Markdown 文本，适合直接
  摘录要点；引用时保留其中的站点链接。
- **安装命令要复核**：上游把「安装命令」当作目录采集到的建议值展示。把它交给用户前，
  说明它是目录记录的建议命令，并让用户在自己的仓库页面/清单里确认包名与版本。
- 上游 0.1.0 的 `dshfind_search` 从响应的 `items` 或 `plugins` 字段取数组，而该接口
  当前返回 `{"data": [...]}`。因此搜索工具可能返回「No plugins matched」，
  这**不代表该插件不存在**。遇到这种情况：
  1. 改用 `dshfind_inspect`（直接按 `owner/repo` 取详情页）；
  2. 或用 `dshfind_alternatives`、`dshfind_trending` 交叉验证；
  3. 仍无结果时如实说明「目录检索未返回条目」，不要编造插件名、星数或评分。

## 4. 引用纪律

- 结论必须能追到本次调用返回的文本：给出 `owner/repo` 与站点链接，不要补写返回里
  没有的数字。
- 星数、每周新增、评分都是**快照**，回答里带上「按本次检索」的时间限定。
- 目录数据是第三方聚合，覆盖范围以其自述为准（上游 README 称索引 39,000+ 插件），
  不要把它当成某个生态的完整清单。
- 服务不可达（DNS、超时、HTTP 4xx/5xx）时，报告可读的错误与请求目标，不要用旧结果
  冒充本次结果。

## 5. 本技能不做什么

- 不复制、不伪造服务端的检索工具；工具面完全由 MCP 服务端决定。
- 不自动安装插件，也不修改本地插件清单——只做检索与核对。
- 不把目录评分当成安全审计结论；对第三方插件的权限、许可证与代码风险，
  需要用户另行评审。
