# aghfind-mcp

AGH 社区插件：把 [dshfind.com](https://dshfind.com) 的插件检索 MCP 服务声明为 AGH 连接。

上游 `dshfind-mcp` 是一个零依赖的 stdio MCP 服务，对外提供 5 个工具：

| 上游工具 | 作用 |
| --- | --- |
| `dshfind_search` | 按关键词与可选分类搜索插件目录 |
| `dshfind_inspect` | 取单个插件的质量评分、维护健康、分类排名、安装命令与评审 |
| `dshfind_compare` | 并排对比两个插件 |
| `dshfind_alternatives` | 查找活跃维护的替代插件 |
| `dshfind_trending` | 查看周榜：rising / newcomers / hiddenGems |

## 本插件提供什么

- `mcp.json`：原样声明上游 README 的 stdio 启动命令 `npx -y dshfind-mcp`，
  工具面由服务端 `tools/list` 自己注册，本插件不复制、不伪造这些工具。
- 只读工具 `dshfind_connection_status`：报告声明的启动命令、PATH 中的 `node`/`npx`、
  本机 `dshfind-mcp` 能否解析、当前生效的站点与接口地址；可选 `probeNetwork`
  做一次带超时的只读可达性探测。失败时返回可复制的修复步骤，不抛错。
- 技能 `dshfind-plugin-discovery`：检索参数、结果字段、引用纪律，以及搜索工具
  与当前接口字段不一致时的交叉验证路径。

## 安装与配置

见 [SETUP.md](./SETUP.md)。要点：stdio 服务，**不需要 URL，也不需要 API Key**，
但需要 Node.js 20+ 与出站网络。

## 许可

MIT，与上游 `dshfind-mcp` 一致。目录数据与站点内容归 dshfind.com 所有。
