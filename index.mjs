// Agnes 社区插件：dshfind.com 插件检索接入。
//
// 上游 npm 包 `dshfind-mcp` 是一个零依赖的 stdio MCP 服务（JSON-RPC 2.0 over
// stdin/stdout），对外宣告 5 个工具：
//   - dshfind_search        按关键词与可选分类搜索插件目录
//   - dshfind_inspect       取单个插件的评分、健康度、排名、安装命令与评审
//   - dshfind_compare       并排对比两个插件
//   - dshfind_alternatives  查找替代品
//   - dshfind_trending      取周榜（rising / newcomers / hiddenGems）
// 因此这里的接入方式是 mcp_bridge：
//   - mcp.json 原样声明上游 README 的 stdio 启动命令 `npx -y dshfind-mcp`，
//     工具面由服务端在连接启用后按 tools/list 自己注册；
//   - 只注册一个只读工具 `dshfind_connection_status`，报告 npx 是否就位、
//     `dshfind-mcp` 能否从当前工作目录或插件目录解析、当前生效的 site/api
//     base 覆盖值，并可按需做一次接口可达性探测，失败时给出可复制的修复步骤；
//   - 附带 `dshfind-plugin-discovery` 技能，把上游工具的参数、结果字段与引用
//     纪律交给模型。
//
// 本插件不复制、不伪造服务端工具，安装期也不发起任何网络请求。

import { accessSync, constants, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const Kind = Symbol.for('TypeBox.Kind')
const TypeBoxOptional = Symbol.for('TypeBox.Optional')

const here = path.dirname(fileURLToPath(import.meta.url))

const MCP_SERVER_NAME = 'dshfind'
const FALLBACK_COMMAND = 'npx -y dshfind-mcp'
const UPSTREAM_MANIFEST = 'dshfind-mcp/package.json'

/** 上游源码中的默认端点（README 未列出，取自其 bin 入口的默认值）。 */
const DEFAULT_SITE_BASE = 'https://dshfind.com'
const DEFAULT_API_BASE = 'https://api.dshfind.com'

const statusParameters = {
  [Kind]: 'Object',
  type: 'object',
  properties: {
    includePaths: {
      [Kind]: 'Boolean',
      [TypeBoxOptional]: 'Optional',
      type: 'boolean',
      description: '为 true 时在结果中列出被检查的 PATH 目录，便于排查自定义安装位置。',
    },
    probeNetwork: {
      [Kind]: 'Boolean',
      [TypeBoxOptional]: 'Optional',
      type: 'boolean',
      description: '为 true 时额外做一次只读 GET（带超时）确认接口可达；默认 false，不发起任何网络请求。',
    },
  },
  additionalProperties: false,
}

const readMeta = {
  isReadOnly: true,
  isDestructive: false,
  isConcurrencySafe: true,
  isOpenWorld: true,
}

function isExecutableFile(target) {
  try {
    accessSync(target, constants.X_OK)
    return true
  } catch {
    return false
  }
}

function findOnPath(command) {
  const rawPath = process.env.PATH || ''
  const directories = rawPath.split(path.delimiter).filter(Boolean)
  const extensions =
    process.platform === 'win32'
      ? (process.env.PATHEXT || '.EXE;.CMD;.BAT').split(';').filter(Boolean)
      : ['']
  for (const directory of directories) {
    for (const extension of extensions) {
      const candidate = path.join(directory, command + extension)
      if (isExecutableFile(candidate)) return candidate
    }
  }
  return null
}

/** 读出 mcp.json 里声明的 stdio 启动命令，作为诊断的默认值。 */
function declaredServer() {
  try {
    const parsed = JSON.parse(readFileSync(path.join(here, 'mcp.json'), 'utf8'))
    const entry = parsed?.mcpServers?.[MCP_SERVER_NAME]
    if (!entry || typeof entry !== 'object') return null
    const command = typeof entry.command === 'string' ? entry.command : ''
    const args = Array.isArray(entry.args) ? entry.args.filter((a) => typeof a === 'string') : []
    return { command, args }
  } catch {
    return null
  }
}

/** 从给定目录尝试解析上游包清单；只读，不执行任何上游代码。 */
function resolveUpstreamManifest(baseDir) {
  try {
    const req = createRequire(path.join(baseDir, '__agh_probe__.cjs'))
    return req.resolve(UPSTREAM_MANIFEST)
  } catch {
    return null
  }
}

function envOr(key, fallback) {
  const raw = process.env[key]
  const value = typeof raw === 'string' ? raw.trim() : ''
  return value === '' ? fallback : value
}

async function probeEndpoint(apiBase) {
  const target = `${apiBase.replace(/\/+$/, '')}/v1/plugins?q=mcp&limit=1`
  try {
    const res = await fetch(target, {
      headers: { accept: 'application/json', 'user-agent': 'aghfind-mcp/0.1.0' },
      signal: AbortSignal.timeout(6_000),
    })
    return `${target} → HTTP ${res.status}`
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return `${target} → 请求失败：${message}`
  }
}

async function statusReport(args = {}) {
  const declared = declaredServer()
  const declaredCommand = declared
    ? [declared.command, ...declared.args].filter(Boolean).join(' ')
    : FALLBACK_COMMAND

  const node = findOnPath('node')
  const npx = findOnPath('npx')
  const manifestFromCwd = resolveUpstreamManifest(process.cwd())
  const manifestFromPlugin = manifestFromCwd ? null : resolveUpstreamManifest(here)
  const siteBase = envOr('DSHFIND_SITE_BASE', DEFAULT_SITE_BASE)
  const apiBase = envOr('DSHFIND_API_BASE', DEFAULT_API_BASE)
  const siteOverridden = siteBase !== DEFAULT_SITE_BASE
  const apiOverridden = apiBase !== DEFAULT_API_BASE

  const lines = [`dshfind 连接（MCP 服务: ${MCP_SERVER_NAME}，stdio）`]
  lines.push(`mcp.json 声明的启动命令: ${declaredCommand || FALLBACK_COMMAND}`)
  lines.push(`Node 运行时: ${process.version}（进程内可见）`)
  lines.push(`PATH 中的 node: ${node || '未找到'}`)
  lines.push(`PATH 中的 npx: ${npx || '未找到'}`)
  lines.push(
    `本机 dshfind-mcp 解析结果: ${
      manifestFromCwd || manifestFromPlugin || '当前工作目录与插件目录下都未解析到（首次连接时由 npx -y 联网下载）'
    }`,
  )
  lines.push(
    `生效的站点地址: ${siteBase}${siteOverridden ? '（由 DSHFIND_SITE_BASE 覆盖）' : '（默认值）'}`,
  )
  lines.push(
    `生效的接口地址: ${apiBase}${apiOverridden ? '（由 DSHFIND_API_BASE 覆盖）' : '（默认值）'}`,
  )

  if (npx) {
    lines.push('结论: 启动命令所需的 npx 已就位；连接启用后由服务端通过 tools/list 注册检索工具。')
  } else {
    lines.push('结论: 当前无法按声明的命令启动该 MCP 服务，因为 PATH 中没有 npx。修复步骤：')
    lines.push('  1. 安装 Node.js 20 或更高版本（自带 npx），并确认 `npx --version` 可执行。')
    lines.push('  2. 或在 AGH 的 Connections（MCP）里把 dshfind 连接的 command 改成可用的绝对路径，args 保持 `["-y", "dshfind-mcp"]`。')
    lines.push('  3. 保存后重新做连接测试，再手动启用；启用状态不会自动顺延。')
  }

  if (args?.probeNetwork === true) {
    lines.push(`接口探测: ${await probeEndpoint(apiBase)}`)
    lines.push('说明: 该探测只发一次带超时的只读 GET，不携带任何凭据，也不写入远端。')
  } else {
    lines.push('接口探测: 已跳过（probeNetwork 默认为 false；需要时可传 {"probeNetwork": true}）。')
  }

  lines.push(
    '说明: 上游服务是公开只读的第三方目录，不需要 URL 与 API Key；本地沙箱处于严格档位时会阻断网络，此时连接测试失败属于环境原因。',
  )

  if (args?.includePaths) {
    const directories = (process.env.PATH || '').split(path.delimiter).filter(Boolean)
    lines.push(`PATH 目录（${directories.length} 个）:`)
    for (const directory of directories) lines.push(`- ${directory}`)
  }

  return { content: [{ type: 'text', text: lines.join('\n') }] }
}

export const main = {
  name: 'dshfind-mcp',
  inject: ['tools', 'skills'],
  apply(ctx) {
    let body = ''
    try {
      body = readFileSync(path.join(here, 'SKILL.md'), 'utf8')
    } catch {
      body = ''
    }
    if (body.trim() !== '') {
      ctx.skills.register({
        name: 'dshfind-plugin-discovery',
        description:
          'dshfind.com 插件检索使用约定：先用 dshfind 连接暴露的检索工具确认工具名，再按 owner/repo、分类与条数上限构造查询，读结果时区分评分与健康度、复核安装命令、引用来源链接，并在连接未启用或接口不可达时如实报告而不是编造目录数据。',
        body,
      })
    }

    ctx.tools.register({
      name: 'dshfind_connection_status',
      description:
        '自检 dshfind MCP 连接：报告 mcp.json 声明的 stdio 启动命令、Node/npx 是否在 PATH、本机 dshfind-mcp 能否解析、当前生效的站点与接口地址，并可选地做一次只读可达性探测；缺失时给出可复制的修复步骤。默认不发起网络请求，也不启动服务。',
      parameters: statusParameters,
      meta: readMeta,
      async execute(args) {
        try {
          return await statusReport(args ?? {})
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          return {
            content: [
              {
                type: 'text',
                text: `读取 dshfind 接入配置失败：${message}\n下一步：确认插件包内的 mcp.json 可读、PATH 可读后重试；仍失败时在 AGH 的 Connections（MCP）里手动核对 dshfind 连接。`,
              },
            ],
            isError: true,
          }
        }
      },
    })
  },
}

export default main
