# dsh-av-suite 实现与运维说明（Instructions）

面向开发者与运维人员的机制、配置表、契约、边界与验证说明。使用者指南见 [README.md](README.md)。

## 1. 包结构

```text
dsh-av-suite/
  package.json                    # Suite bundle manifest (dsh.bundle)
  cordis.patch.yml                # 插入 media-models 与 av-transcribe 两条裸包名行
  packages/
    dsh-media-models/             # Host + Client 能力层（供工作台内嵌的语音识别设置使用）
      index.js                    # 注册 ctx.mediaModels、工具、settings auto:false、test-connection 路由
      client.js                   # lazy-CJS Web Client：向工作台声明的子 slot 注册内嵌 ASR 设置面板（不再注册侧栏）
      lib/
        errors.js                 # MediaModelsError、脱敏、Retry-After 解析
        config.js                 # 纯校验与快照（零外部依赖）
        schema.js                 # schemastery 配置 schema
        credentials.js            # ctx.credentials 安全封装
        adapters/asr-openai.js    # OpenAI 兼容 /audio/transcriptions + /models & 0.5s 静音 WAV 探针
        service.js                # createMediaModelsCore（纯逻辑）
        tools.js                  # media_model_list / media_asr_transcribe
        routes.js                 # POST /api/dsh-media-models/test-connection
    dsh-av-transcribe/            # Host + Client 编排与单一侧栏入口的人工校对工作台
      index.js                    # inject: tools, jobs, llm, mediaModels（可选 inject connection 注册工作台路由）
      client.js                   # lazy-CJS Web Client（左侧栏“转写工作台”唯一入口 + 听审/差异/编辑/定稿主区 + 模型设置弹窗）
      lib/
        config.js                 # 静态校验与快照（零外部依赖）
        schema.js                 # schemastery 配置 schema
        time.js                   # IANA 时区 ISO 时间戳与 YYYYMMDD-HHMMSS-<4hex> 任务 ID
        fs-utils.js               # 原子写、磁盘检测、双层独占锁与 stale lock 回收
        wav.js                    # 纯 PCM16 WAV 解析、静音切块、动态重切（零 ffprobe）
        ffmpeg.js                 # ffmpeg 编码器检测、抽音与压缩块编码
        draft-import.js           # SRT/WebVTT/LRC/带时间戳文本与纯文本导入解析
        lexicon.js                # 校准词库与术语表（active / candidate 分离持久化）
        merge.js                  # 清洗、字/词锚点去重合并与 token diff
        timeline.js               # 句级音文时间轴（主稿/字幕真实时间戳 → WAV 静音停顿估算）
        text-guard.js             # 校对风险守卫、规整严格等价守卫、diff 生成
        llm-runner.js             # ctx.llm.stream（无 tools）与任务级粘性模型回退
        state.js                  # 任务目录布局、taskId 安全校验、历史记录与 task.json 状态汇总
        orchestrator.js           # 完整流水线、人工草稿、确认门禁、音频信息、异步规整与续跑
        routes.js                 # /api/dsh-av-transcribe/* 认证同源路由（含 HTTP Range 206 音频流）
        tools.js                  # av_transcribe / av_status
```

### 1.1 Web 界面组合

- 侧栏：仅 `dsh-av-transcribe` 注册 `sidebar.panellist`（`id: dsh-av-transcribe`，`order: 46`）；`dsh-media-models` 不再注册任何侧栏入口。
- 主区：`dsh-av-transcribe` 的 `main` 入口声明子 slot `av-transcribe.settings.asr`（`single` / `root`），在 ⚙ 模型设置弹窗的「语音识别模型」标签内通过 `renderSlot()` 渲染。
- 内嵌设置面板：`dsh-media-models/client.js` 用 `ctx.slots.inject('av-transcribe.settings.asr')` 注册组件，并接收 `{ embedded: true }` owner prop 调整布局；若工作台未加载，该面板不会显示。
- 模型设置弹窗：两个标签「文本模型」（`av-transcribe` 命名空间：默认 LLM 与跨提供商候选链）和「语音识别模型」（`media-models` 命名空间：ASR profile、默认项、只写密钥与连接测试）。两个命名空间保持独立，避免配置迁移。
- 语音识别页为两级结构：第一级是厂商列表（按 `adapter + baseURL + credentialRef` 聚合，显示厂商名称、模型数、密钥状态和默认模型），点击「编辑厂商」进入第二级编辑页，填写可编辑的 `providerName`、Base URL、凭据引用/密钥与模型列表（含启用、默认、单独的上限）。`providerName` 保存在同组每个 profile 上；留空时显示 Base URL 主机名。编辑页会按当前 Base URL 显示实际拼接出的 `POST <baseURL>/audio/transcriptions` 与 `GET <baseURL>/models`。

## 2. `ctx.mediaModels` 服务契约（`apiVersion: 1`）

- `list(kind?)`：返回 `MediaModelProfileView[]`（不含密钥，可含非密钥引用名 `credentialRef` 与 `credentialConfigured`）。
- `get(profileId)`：返回单个视图或 `undefined`。
- `transcribe({ profileId, audioPath, language?, prompt?, signal?, timeoutMs? })`：`profileId` 必传；单次请求，不自动重试、不切换模型。
- `testConnection({ profileId? | baseURL, model, adapter, credentialRef, mode?: 'models' | 'transcribe' })`：仅内部与认证路由使用；不接受也不返回明文密钥。

### `MediaModelsError` 映射

| 场景 | `code` | `category` | `retryable` |
| --- | --- | --- | --- |
| profile 不存在 / 无默认 / 未知 adapter | `media/profile-not-found` | `config` | `false` |
| profile 已停用 | `media/profile-disabled` | `config` | `false` |
| 声明 `credentialRef` 但未解析到值 | `media/credential-missing` | `config` | `false` |
| `kind` 未实现 | `media/unsupported-kind` | `config` | `false` |
| 非绝对路径 / URL / 空文件 / 非普通文件 / 非 `http(s)` URL | `media/invalid-input` | `invalid_request` | `false` |
| 超 `limits.maxBytes` / HTTP 413 / 超限文本 | `media/request-failed` | `payload_too_large` | `false` |
| HTTP 401 / 403 | `media/request-failed` | `auth` | `false` |
| HTTP 429（透传 `retryAfterMs`） | `media/request-failed` | `rate_limit` | `true` |
| HTTP 5xx / 网络波动 | `media/request-failed` | `transient` | `true` |
| 超时 | `media/request-failed` | `timeout` | `true` |
| 主动取消 | `media/request-failed` | `aborted` | `false` |
| 400 / 415 / 模型或格式不支持 | `media/request-failed` | `invalid_request` | `false` |
| 空文本 / 非 JSON / 缺少 `text` | `media/response-invalid` | `invalid_response` | `false` |

## 3. 配置项

### `dsh-media-models`（条目标识 `media-models`）

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `profiles` | `[]` | ASR profile 数组：`id`/`kind`/`label`/`providerName`/`adapter`/`baseURL`/`model`/`credentialRef`/`enabled`/`limits` |
| `defaults.asr` | `""` | 工具 `media_asr_transcribe` 省略 `profile` 时使用的默认 profile ID |

- `baseURL` 仅允许 `http:` / `https:`，禁止嵌入用户名/密码与 `#fragment`；显式放行 `127.0.0.1`、`localhost` 与内网 HTTP 地址（可配合空 `credentialRef`）。
- **Base URL 拼接规则**：`validateBaseURL()` 会去掉末尾所有斜杠；转写请求固定为 `POST <normalized>/audio/transcriptions`，连接测试固定为 `GET <normalized>/models`，音频探针也走转写路径。该规则只适用于 OpenAI 兼容端点，Base URL 需包含版本前缀（如 `.../v1`）；Azure OpenAI、Deepgram 等非标准路径/私有协议厂商需先经兼容网关。`providerName` 仅用于界面显示，不影响请求。
- 客户端使用 `ctx.remote.settings.replace(ns, payload, expectedRevision)` 与 `ctx.remote.credentials.describe/set/unset`；`client.js` 只注册内嵌工作台子 slot，不再有独立侧栏页面。

### `dsh-av-transcribe`（条目标识 `av-transcribe`）

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `outputRoot` | `""` | 必须为绝对路径（运行前预检校验；例如用户自定义 `/path/to/av-transcribe-output`） |
| `ffmpegPath` | `"ffmpeg"` | ffmpeg 命令或绝对路径 |
| `ffmpegThreads` | `2` | 传给 `ffmpeg -threads` 的线程上限 |
| `minFreeDiskBytes` | `2147483648` | 预检要求输出盘剩余字节数（默认 2 GiB） |
| `timeZone` | `"Asia/Shanghai"` | 任务 ID 与 `createdAt` 使用的 IANA 时区 |
| `asr.targetChunkSeconds` | `480` | 目标块长（秒） |
| `asr.overlapSeconds` | `10` | 相邻块重叠窗口（秒） |
| `asr.uploadFormat` | `"flac"` | 临时上传格式（`flac`/`mp3`/`opus`/`wav`），与本地 WAV 母带解耦 |
| `asr.keepUploadChunks` | `false` | 完成后是否保留临时上传块 |
| `proofread.enabled` | `false` | 是否启用机器校对（需填 `provider` 与 `models[]`） |
| `format.enabled` | `false` | 是否启用确认后异步规整（需填 `provider` 与 `models[]`） |
| `proofread.followDefault` / `format.followDefault` | `false` | 为 `true` 时优先使用 DSH `agentDefaultModel.currentSelection()` 作为首个候选 |
| `proofread.candidates` / `format.candidates` | `[]` | 有序跨提供商候选链 `[{ provider, model }]`（兼容旧 `provider` + `models[]`；401/403 仅跳过同提供商，402/429/5xx 直接回退到下一项） |
| `maxConcurrentTasks` | `1` | v1 固定为 1 |

## 4. 任务目录与锁机制

- 全局运行锁：`<outputRoot>/.runner.lock`
- 任务目录锁：`<outputRoot>/<taskId>/.task.lock`
- 锁字段：`{ pid, token, taskId, jobId, startedAt, heartbeatAt }`；定时续租，若 PID 已退出或心跳超时，安全回收 stale lock 并记录 warning。
- 后台任务：`ctx.jobs.start` **不传 `owner`**（unowned 模式），使长任务脱离原会话生命周期存活；终态以磁盘 `task.json` 与 `av_status` 为准。
- 确认流程：仅通过「转写工作台」执行（无斜杠命令、无 AI 定稿工具）→ 校验任务产物完整性（原视频消失仅写 warning）→ 支持先保存 `proofread/human.txt`（并在工作台同时提供相对 AI 校对稿与主 ASR 原稿的词级人工校对对比）→ 写 `sourceKind: 'human_edited' | 'llm_draft' | 'rule_fallback_draft' | 'raw_asr'` → 备份到 `history/` → 原子替换 `transcript.txt` → 异步启动 `av_format` 后台任务并立即返回 `job_id`。
- 工作台路由（均为 `ctx.connection.fetch.register()` 认证同源路由，仅 owner 可访问）：
  - `GET /api/dsh-av-transcribe/tasks`：任务列表与状态标志（`needs_review`、`confirmed`、`has_audio` 等）
  - `GET /api/dsh-av-transcribe/task?taskId=...`：任务详情、各版本文本、报告、词级 diff、`timeline` 句级时间轴与历史备份
  - `GET /api/dsh-av-transcribe/llm-options?refresh=1`：读取已注册 LLM 提供商/模型列表（30s 缓存、单提供商 4s 超时隔离、无密钥与计费探测）及当前默认配置
  - `GET /api/dsh-av-transcribe/asr-options`：读取 `ctx.mediaModels.list('asr')` 脱敏 ASR profile 列表供「新建转写」弹窗使用
  - `GET /api/dsh-av-transcribe/proofread-diff?taskId=...&base=...&target=...`：任意两版校对/ASR 稿件词级 A/B 对比（`primary` / `current` / `human` / `archiveId`，严格符号链接与路径穿越校验）
  - `GET|HEAD /api/dsh-av-transcribe/audio?taskId=...`：归档 `audio.wav` 流式输出（支持 RFC 7233 `Range` / `206` / `416`）
  - `POST /api/dsh-av-transcribe/start`：在工作台直接启动新转写任务（支持单任务 `proofreadOverride`）
  - `POST /api/dsh-av-transcribe/import-draft`：导入已有文稿/时间戳字幕（免 ASR，可选关联本地音频或触发校对）
  - `POST /api/dsh-av-transcribe/upload-audio`：为已导入任务流式上传音视频（上限 512 MB，转码为 `audio.wav` 后清理临时文件）
  - `POST /api/dsh-av-transcribe/probe-subtitles`：零 `ffprobe` 检测本地媒体内嵌字幕轨（区分文本/图形字幕）
  - `POST /api/dsh-av-transcribe/extract-subtitle`：将指定文本字幕轨提取为 SRT 供校对
  - `POST /api/dsh-av-transcribe/draft`：保存人工编辑草稿 `proofread/human.txt`（已定稿返回 `409`）
  - `POST /api/dsh-av-transcribe/reproofread`：复用缓存 `asr/primary.txt` 重跑 AI 校对（零 ASR 费用；重跑前自动归档旧稿至 `history/*-proofread-draft.txt` + `*-proofread.json`；不覆盖 `human.txt`）
  - `POST /api/dsh-av-transcribe/confirm`：人工确认定稿（支持 `human` / `draft` / `raw`、`editedText` 与可选 `formatOverride` 含 `{ mode: 'skip' }`）
  - `POST /api/dsh-av-transcribe/reopen`：已定稿任务重新解锁校对（自动备份当前 `transcript.txt` / `transcript.md` 与确认记录到 `history/`，写入 `proofread/human.txt` 并切回 `needs_review`）
  - `POST /api/dsh-av-transcribe/retry-format`：已定稿任务重试/换模型重跑异步排版规整（支持 `llmOverride` 与 `force: true`）
  - `POST /api/dsh-av-transcribe/resume`：失败/取消任务断点续跑
  - `POST /api/dsh-av-transcribe/rename`：仅更新 `displayTitle`（不移动/修改原音视频文件；单任务锁）
  - `POST /api/dsh-av-transcribe/delete`：安全删除任务输出目录（`lstat` + `realpath` 校验，保留原音视频与共享词库）
  - `GET /api/dsh-av-transcribe/lexicon` & `POST /lexicon/{upsert,status,delete,import}`：校准词库与术语表管理

## 5. 发布与独立分发提示

- 当前 `dsh-av-suite/package.json` 使用 `file:./packages/...` 以便本地/仓库整体安装。若后续把三个包分别发布到 npm，请先发布 `dsh-media-models` 和 `dsh-av-transcribe`，再将 `dsh-av-suite` 的依赖改为对应 semver 版本范围。
- `dsh-media-models/client.js` 采用 DSH `window.__ModuleLoader__.load` lazy-CJS 格式，无需构建步骤。
- 从 v0.5.0 起 `dsh-media-models` 不再提供独立侧栏/主区页面；单独安装它时只有 Host 能力（`ctx.mediaModels`、工具与测试路由），设置界面只在 `dsh-av-transcribe` 工作台内可用。正常使用请安装 `dsh-av-suite`。

## 6. 验证命令

```bash
# 运行全部单元与 mock 集成测试
npm test

# 语法检查所有入口与客户端脚本
node --check packages/dsh-media-models/client.js
node --check packages/dsh-media-models/index.js
node --check packages/dsh-av-transcribe/client.js
node --check packages/dsh-av-transcribe/index.js
```
