# dsh-av-suite

为 DeepSeek Harness（DSH）提供**单一侧栏入口的音视频转写工作台**，以及其内置的语音识别模型配置与确定性本地转写编排能力。

- 版本：`0.8.5`（`dsh-av-transcribe` `0.7.5` / `dsh-media-models` `0.4.3`，变更记录见 [CHANGELOG.md](CHANGELOG.md)）
- 已验证环境：Linux（Node `v24.22.3`、DSH `0.3.0-rc.4`、`ffmpeg 9.1` 静态版；已完成单元/集成测试与短音频全链路实测，1 小时以上长音频与跨平台尚未实测）

## 简介与作用

把“接入什么语音模型”与“如何稳定跑完长音频转写流程”分开：换模型或换服务地址只需在工作台的模型设置里改配置，不用改代码，也不用在两个侧栏入口之间来回找。

- **改造前**：模型 ID 与端点写死在脚本里，长音频中断后需重跑，Agent 校对容易直接覆盖原稿；ASR 模型配置和转写工作台还是两个侧栏入口。
- **改造后**：左侧栏只有一个 **转写工作台**；点 **⚙ 模型设置** 后在「文本模型 / 语音识别模型」两个标签里分别管理 LLM 与 ASR 配置，编排插件通过确定性后台流水线完成抽音、静音切块、断点续跑、校对与人工定稿。

核心能力：

1. **自由配置 ASR 模型**：支持任意 OpenAI 兼容 `/audio/transcriptions` 端点（含无鉴权本机/内网服务），不写死厂商模型 ID。
2. **单一入口的统一模型设置**：左侧栏只保留「转写工作台」一个入口；弹窗内分「文本模型」和「语音识别模型」两个标签。语音识别页采用「厂商列表 → 编辑厂商」两级结构：先看厂商列表，点击编辑后进入二级页填写**可编辑的厂商名称**、Base URL、凭据、密钥与多个模型，并通过 DSH 标准凭据服务只写录入/替换密钥。
3. **内置连接测试**：提供免费 `GET /models` 测试与可选 0.5 秒静音 WAV `/audio/transcriptions` 音频探针，结果含延迟、HTTP 状态与请求 ID。
4. **长音频确定性流水线**：ffmpeg 抽音（零 `ffprobe`）、静音切块与重叠去重、动态重切、双层独占锁 + stale lock 回收、断点续跑与 unowned 后台任务。
5. **人工校对定稿、导入与任务管理**：左侧栏「转写工作台」采用**单模型 ASR → 保守 AI 校对（附待回听疑点）→ 人工定稿**流程，支持新建任务弹窗（**音视频转写** / **导入已有草稿**双标签，支持 SRT/WebVTT/LRC/带时间戳文本与可选 512 MB 流式音频上传）、**零 `ffprobe` 内嵌字幕检测/自动备份与提取**、**LLM 默认模型与跨提供商回退链设置**、HTTP Range 流式音频播放（倍速/快捷键）、**逐句歌词同步跟随**（真实 ASR/字幕时间戳 + 本地静音对齐兜底，点句即跳、就地编辑）、**疑点定位回听**、**校准字词库与术语表**、**任务重命名（不改原文件）与安全删除（保留原音视频）**，以及一键确认定稿并异步启动 Markdown 排版规整。

## 适用场景

1. 将长录音、访谈、播客、本地视频转写为可追溯的文字稿。
2. 通过保守 AI 校对 + 疑点标注 + 可复用校准字词库持续提升专有名词与领域术语准确率。
3. 接入自建本机或内网 Faster-Whisper / vLLM / FunASR 等 OpenAI 兼容语音服务。
4. 希望 DSH 里只有一个音视频转写工作台入口，而不是“媒体模型配置”和“转写工作台”两个并列页面。

## 如何安装和使用

### 安装

```bash
# 从本地目录安装到指定 profile（本地 link 安装需先在组合包目录生成内部 node_modules）
cd /path/to/dsh-av-suite && pnpm install --ignore-scripts
dsh plugin --profile web add /path/to/dsh-av-suite

# 安装后做配置回归验证
dsh --profile web --dump-config
```

也可在 DSH 插件面板添加本地路径或包名。组合包包含 `dsh-av-transcribe`（工作台与转写编排）和 `dsh-media-models`（语音识别模型能力层，供工作台内嵌的模型设置使用，不再单独提供侧栏入口）；正常使用只需安装 `dsh-av-suite`。

### 配置与验证（假数据示例）

1. 打开 DSH Web 左侧栏 **转写工作台**，点 **⚙ 模型设置 → 语音识别模型**，添加一条 ASR 配置（例如 `id: local-asr`、`baseURL: http://127.0.0.1:8000/v1`、`model: whisper-1`、无鉴权留空 `credentialRef`）。
2. 如需鉴权，填写 `credentialRef`（例如 `EXAMPLE_ASR_API_KEY`），在侧栏密码框中写入假密钥或你的真实密钥（仅写入 DSH 凭据存储，不会回显）。
3. 点击 **测试连接**（免费 `GET /models`）或 **音频探针**（0.5s 静音 WAV）。
4. 在 `av-transcribe` 设置中配置 `outputRoot`（绝对路径，如 `/home/user/av-transcribe-output`）与 `asr.primaryProfile`（例如 `local-asr`）。
5. 常用交互：
   - Agent 工具：`media_model_list`、`media_asr_transcribe`、`av_transcribe`、`av_status`
   - 人工校对定稿与模型选择：在 **转写工作台** 点击 **+ 新建** 发起转写；点击 **⚙ 模型设置** 的「文本模型」标签配置默认 LLM 与跨提供商回退链（含“跟随当前默认模型”），在「语音识别模型」标签管理 ASR 配置与密钥；在待校对与已定稿视图中均可就地切换模型重跑 AI 校对（旧稿自动归档支持 A/B 对比）或重新排版规整，编辑后点击 **确认定稿并开始规整**（不提供斜杠命令或 AI 定稿工具）

运行本地单元测试（无需真实密钥或联网）：

```bash
npm test
```

### 卸载

```bash
dsh plugin --profile web remove dsh-av-suite
```

## 依赖和环境

- **DSH**：`>=0.3.0-rc.4 <0.4.0`（macOS / Windows 尚未验证）。
- **Node.js**：`>=22.19.0 || >=24.0.0`。
- **外部工具**：需要可执行 `ffmpeg`（默认按 `PATH` 解析，可通过 `ffmpegPath` 覆盖），且包含对应 `uploadFormat` 编码器（`flac`/`libmp3lame`/`libopus`/`pcm_s16le`）；**不使用 `ffprobe`**。
- **可选服务**：校对/规整阶段需要 DSH 中已注册的文本 LLM Provider；`until=asr` 模式不依赖 LLM。
- **凭据**：由 DSH `ctx.credentials` 管理，插件不直接读取 `.credentials.yaml` 或任何凭据文件。

## 边界和限制

- **界面聚焦音视频转写**：模型设置只提供 ASR 模型与文本 LLM 配置；`dsh-media-models` 作为内部 ASR 能力层保留，不再作为独立的中枢配置页面，也不规划 TTS、图像、视频模型配置界面。
- **v1 仅支持 ASR 协议**：协议适配器仅实现 OpenAI 风格 `POST <baseURL>/audio/transcriptions`；TTS、图像、视频暂未实现。
- **Base URL 按 OpenAI 兼容规则拼接**：去掉末尾斜杠后固定拼接 `/audio/transcriptions`（转写）与 `/models`（连接测试）；Base URL 需填到版本前缀（如 `https://api.example.com/v1`）。因此只适用于 OpenAI 兼容端点的厂商；Azure OpenAI、Deepgram 等使用非标准路径或私有协议的厂商需要先经兼容网关转换。
- **仅处理本地绝对路径**：拒绝 URL、目录、特殊文件与不存在路径。
- **不做媒体下载与云端字幕抓取**：仅支持检测/提取**本地媒体文件内嵌文本字幕**（图形字幕会提示需 OCR），不包含视频下载、平台元数据、说话人分离、翻译或摘要。
- **单任务并发**：`maxConcurrentTasks` 固定为 `1`。
- **尚未实测范围**：1 小时以上长音频端到端、多块边界重叠合并实战、以及「转写工作台」侧栏新页面的真实浏览器点测待验收。

完整架构、配置表、错误码映射与测试边界见 [Instructions.md](Instructions.md)。

## 性能与安全

- 本地单元测试：`55/55` 通过（含本地 `ffmpeg` 抽音、FLAC 编码、工作台路由、HTTP Range 206/416、字幕导入与 ReDoS 防护、内嵌字幕探测/提取/备份、任务重命名与安全删除、排他锁与目录防复活、凭据防异源外发、脱敏顺序与认证头回归、`verbose_json` 回退、静音停顿检测、跨提供商 LLM 回退/402 降级、校对版本归档 A/B 对比、定稿重开修改，以及前端竞态/轮询/i18n/无障碍/响应式回归）。
- 密钥不落配置、不入日志、不回传浏览器；错误信息与路由响应均经过脱敏与字段白名单过滤。
- 侧栏 API（`POST /api/dsh-media-models/test-connection` 及 `/api/dsh-av-transcribe/*`）通过 DSH `ctx.connection.fetch.register()` 注册，复用宿主同源/可信主机鉴权，不依赖回环地址白名单。
- 音频流路由严格校验 `taskId` 与符号链接，防止目录穿越；`audio.wav` 按 HTTP `Range` 分片流式读取，不将整段长音频读入内存。
- 校对/规整调用 `ctx.llm.stream` 时显式不传 `tools`，防止转写文本触发提示注入调用工具。
- 编排插件默认 `asr.uploadFormat: flac`（临时上传块与本地 16kHz PCM16 WAV 母带解耦），并在任务结束后按 `keepUploadChunks` 清理临时块。

## 注意事项

- **不要把真实 API Key 发到聊天或写入仓库**；请通过 **⚙ 模型设置 → 语音识别模型** 的密钥框或 DSH 凭据界面录入。
- **重载注意**：`dsh-av-transcribe` 强依赖 `ctx.mediaModels`，重载 `dsh-media-models` 会取消在途任务，但磁盘检查点会保留，恢复后可用 `av_transcribe({ task_id })` 续跑。
- **音频探针说明**：**测试连接** 调用免费 `GET /models`；**音频探针** 会发送 0.5 秒静音 WAV 到 `/audio/transcriptions`，部分计费接口可能产生极少量费用。
- **已确认任务重试规整或重新校对**：定稿后若规整失败或想换模型重排，可在「转写工作台」点击 **重新规整**（或调用 `av_transcribe({ task_id })`）；若发现正文有误需要修改，可点击 **重新校对修改**，系统会自动将旧正式稿备份到 `history/` 后解锁载入编辑区，再次定稿时更新 `transcript.txt` 并重新规整。

## 感谢

感谢 DeepSeek Harness 生态及 Cordis 插件框架提供的模块化服务、凭据、设置与后台任务原语。

## 开源许可

[MIT](LICENSE)
