# dshfind 接入配置

本插件通过 `mcp.json` 把上游的 **dshfind.com 插件检索 MCP 服务**声明为 AGH 连接。
该服务用 **stdio** 协议在本机运行（`npx -y dshfind-mcp`），**不需要填写 URL，也不需要
API Key**：上游 README 只提供了这一条启动命令，没有托管端点，也没有账号或令牌流程。

## 1. 要填的是什么

`mcp.json` 已经写好上游 README 的启动命令，安装后一般无需改动：

```json
{
  "mcpServers": {
    "dshfind": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "dshfind-mcp"]
    }
  }
}
```

- **没有 URL**：这是本机 stdio 服务，不是远程 HTTP 端点。上游 README 的
  `mcpServers` 示例同样是 `npx -y dshfind-mcp`，可直接粘到 Claude Code / Cursor /
  Codex 等客户端。
- **没有 API Key**：dshfind.com 的检索接口是公开只读的，上游包不读任何令牌。
  不要把真实凭据写进本文件。
- **`command` / `args`**：保持 `npx` + `["-y", "dshfind-mcp"]` 即可。首次连接时
  `npx` 会联网下载该包（零依赖，体积很小）。

## 2. 在哪里改

- 本包内的 `mcp.json`：安装前的声明来源，随插件包一起发布。
- 安装后：在 AGH 的 **Connections（MCP）** 里编辑 `dshfind` 连接，改启动命令、参数或
  环境变量；改动后需要重新做连接测试并手动启用，旧定义的启用状态不会顺延。
- 可用性的第一手信息来自只读工具 `dshfind_connection_status`：它会报告声明的启动
  命令、PATH 中的 `node`/`npx`、本机 `dshfind-mcp` 能否解析，以及当前生效的站点与
  接口地址。

## 3. 可选环境变量（不是凭据）

上游入口支持两个地址覆盖，在 AGH 启动环境里设置即可，不必改 `mcp.json`：

| 变量 | 默认值 | 作用 |
| --- | --- | --- |
| `DSHFIND_SITE_BASE` | `https://dshfind.com` | 详情页/对比页/榜单数据的站点根地址 |
| `DSHFIND_API_BASE` | `https://api.dshfind.com` | 搜索接口根地址（`/v1/plugins`） |

只有在镜像、代理或自建同构端点时才需要改；两者都填**根地址**，不要带 `/v1/plugins`
之类的路径。改完需要重连才会对新启动的服务进程生效。

## 4. 需要预先准备什么

- **Node.js 20 或更高版本**（自带 `npx`）：

  ```bash
  node --version
  npx --version
  ```

- `npx` 不在 `PATH` 时，`dshfind_connection_status` 会显示「PATH 中的 npx: 未找到」，
  并可把 Connections 里的 command 改成可用绝对路径。
- 出站访问 `https://api.dshfind.com` 与 `https://dshfind.com`。本地沙箱处于严格档位
  时会阻断网络；此时连接测试失败属于环境原因，不是配置写错。

## 5. 启用顺序与排错

1. 先跑一次 `dshfind_connection_status`（默认不发网络请求）：确认 `npx` 就位、
   上游包状态、地址覆盖值。
2. 需要确认网络时再传 `{"probeNetwork": true}`，它会发一次带超时的只读 GET 并回报
   HTTP 状态。
3. 在 **Connections（MCP）** 里做连接测试；测试成功后仍要手动启用。
4. 启用后 `tools/list` 会出现 5 个检索工具（`dshfind_search`、`dshfind_inspect`、
   `dshfind_compare`、`dshfind_alternatives`、`dshfind_trending`），由服务端自己注册，
   本插件不复制这些工具。
5. 常见失败：
   - **`npx` 缺失**：安装 Node 20+，或改用绝对路径。
   - **下载失败**：检查 npm registry 可达性与代理设置。
   - **接口 4xx/5xx 或超时**：检查出站访问与沙箱网络档位；
     `dshfind_search` 返回「No plugins matched」时优先用 `dshfind_inspect` 按
     `owner/repo` 复核，不要据此判断插件不存在。

## 6. 本插件不做什么

- 不内置、不伪造服务端工具，工具面完全由 MCP 服务端决定。
- 安装期不发起任何网络请求，也不执行上游代码。
- 不代替用户安装任何被检索到的插件，也不修改本地插件清单。
