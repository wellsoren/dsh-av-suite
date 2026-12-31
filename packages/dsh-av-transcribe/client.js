window.__ModuleLoader__.load({
  id: 'dsh-av-transcribe',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useRef, useMemo } = React

    const NS = 'dsh-av-transcribe'
    const PANEL_ID = 'dsh-av-transcribe'
    const SETTINGS_ASR_SLOT = 'av-transcribe.settings.asr'
    const API = '/api/dsh-av-transcribe'
    const SPEEDS = [0.75, 1, 1.25, 1.5, 2]

    const zh = {
      'panel.title': '转写工作台',
      'panel.subtitle': '边听音频边对比差异、人工校对编辑、一键确认定稿并查看排版结果',
      'filter.all': '全部',
      'filter.review': '待校对',
      'filter.done': '已定稿',
      'action.refresh': '刷新',
      'action.copy': '复制',
      'action.copied': '已复制',
      'action.saveDraft': '保存草稿',
      'action.saving': '保存中…',
      'action.confirmFinalize': '确认定稿并开始规整',
      'action.confirmExecute': '确认执行定稿',
      'action.confirmRaw': '直接用原始主稿定稿',
      'action.confirming': '定稿中…',
      'action.cancel': '取消',
      'action.edit': '编辑',
      'action.delete': '删除',
      'action.loadDraft': '载入AI校对稿',
      'action.loadPrimary': '载入ASR原稿',
      'action.loadHuman': '载入已存人工稿',
      'action.loadDraftShort': 'AI 稿',
      'action.loadPrimaryShort': 'ASR原稿',
      'action.loadHumanShort': '已存稿',
      'action.retryFormat': '重新规整',
      'action.resume': '断点续跑',
      'action.prevDiff': '上一处',
      'action.nextDiff': '下一处',
      'action.back5': '后退 5 秒',
      'action.forward5': '前进 5 秒',
      'action.play': '播放',
      'action.pause': '暂停',
      'action.confirmDiscard': '放弃未保存修改',
      'status.needsReview': '待校对',
      'status.confirmed': '已定稿',
      'status.formatting': '规整中',
      'status.formatFailed': '规整失败',
      'status.formatSkipped': '未启用规整',
      'status.running': '处理中',
      'status.failed': '任务失败',
      'status.cancelled': '已取消',
      'phase.created': '初始化中',
      'phase.extracting': '正在提取音频…',
      'phase.chunking': '正在切分音频块…',
      'phase.asr': '正在语音转写…',
      'phase.merging': '正在合并分段…',
      'phase.proofreading': '正在 AI 校对…',
      'phase.formatting': '正在异步排版规整…',
      'source.human_edited': '人工校对定稿',
      'source.llm_draft': 'AI 校对稿',
      'source.rule_fallback_draft': '规则回退稿',
      'source.raw_asr': '主 ASR 原稿',
      'base.human': '人工校对',
      'base.draft': 'AI校对稿',
      'base.primary': '主 ASR 原稿',
      'mode.split': '对照校对',
      'mode.edit': '专注编辑',
      'mode.diff': '差异总览',
      'ref.proofreadDiff': 'AI改动',
      'ref.suspects': '疑点',
      'ref.humanDiff': '人工对比',
      'humanBase.draft': '对比 AI 校对稿',
      'humanBase.primary': '对比 ASR 原稿',
      'action.saveAndCompare': '保存草稿并对比',
      'empty.noHumanDiff': '尚未保存人工编辑草稿。修改右侧文本并保存后，可在这里逐词对比你改了哪些地方。',
      'ref.primary': 'ASR原稿',
      'ref.draft': 'AI校对稿',
      'tab.suspects': '疑点',
      'label.noSuspects': '本次校对未发现待人工回听疑点。',
      'label.suspectJump': '定位回听',
      'label.suspectSuggestion': '参考建议',
      'label.suspectSourceGuard': '守卫提醒',
      'label.suspectSourceLlm': 'AI标注',
      'action.lexicon': '校准词库',
      'lexicon.title': '校准字词库与术语表',
      'lexicon.subtitle': '收录人工与 AI 校对过的字词及专有术语。已启用词条会自动注入 ASR 提示与文本校对；自动提取的候选词须人工采纳后才会生效，避免误改自我污染。',
      'lexicon.tabActive': '已启用词库',
      'lexicon.tabCandidate': '待确认候选',
      'lexicon.searchPlaceholder': '搜索正写、误写或备注…',
      'lexicon.addTitle': '新增 / 编辑词条',
      'lexicon.correct': '正确写法 / 术语',
      'lexicon.correctPlaceholder': '例如：Qwen3-ASR-1.7B',
      'lexicon.wrong': '常见误写（逗号分隔，可选）',
      'lexicon.wrongPlaceholder': '例如：千问三ASR, 圈三ASR',
      'lexicon.note': '备注（可选）',
      'lexicon.notePlaceholder': '如：模型名 / 人名 / 缩写',
      'lexicon.save': '保存词条',
      'lexicon.cancelEdit': '取消编辑',
      'lexicon.importToggle': '批量导入术语表',
      'lexicon.importPlaceholder': '每行一条，支持：\nQwen3-ASR-1.7B\n圈三ASR => Qwen3-ASR-1.7B\nSiliconFlow | 硅基流东, 矽基流动',
      'lexicon.importBtn': '导入到已启用词库',
      'lexicon.approve': '采纳',
      'lexicon.ignore': '忽略',
      'lexicon.approveAll': '全部采纳',
      'lexicon.clearCandidates': '清空候选',
      'lexicon.clearCandidatesConfirm': '确定清空全部待确认候选词条吗？（不会影响已启用词库）',
      'lexicon.emptyActive': '暂无已启用词条。可手动新增或批量导入术语表。',
      'lexicon.emptyCandidate': '暂无待确认候选。运行 AI 校对或保存人工编辑后会自动提取短词替换供你审核。',
      'lexicon.source.manual': '手动',
      'lexicon.source.terms_import': '导入',
      'lexicon.source.human_diff': '人工校对',
      'lexicon.source.llm': 'AI校对',
      'lexicon.noRoot': '请先在插件设置中配置 outputRoot 输出目录。',
      'lexicon.saved': '词条已保存。',
      'lexicon.imported': '导入完成',
      'lexicon.countSuffix': '次',
      'action.reopenForEdit': '重新校对修改',
      'action.reopening': '解锁中…',
      'action.backToList': '返回',
      'action.more': '更多',
      'action.confirmShort': '确认定稿',
      'notice.reopenConfirm': '将把当前正式稿备份到 history/，并重新解锁载入编辑区供修改；再次确认定稿后会更新 transcript.txt 并重新规整。',
      'notice.reopened': '已重新解锁并载入当前正式稿，修改后点击底部“确认定稿并开始规整”即可更新。',
      'history.reopen': '重新校对',
      'tab.transcriptMd': '规整版 Markdown',
      'tab.transcriptTxt': '正式纯文本',
      'tab.humanDiff': '人工对比',
      'tab.proofreadDiff': 'AI改动',
      'tab.failedDraft': '失败排版草稿',
      'tab.history': '历史备份',
      'empty.noRoot': '尚未配置 outputRoot 输出目录，请先在插件设置中为 dsh-av-transcribe 指定绝对路径。',
      'empty.noTasks': '暂无转写任务。在对话中发起音视频转写后，任务会自动出现在这里等待你校对定稿。',
      'empty.selectTask': '请从左侧选择一个转写任务开始校对或查看结果。',
      'empty.noDiff': '两份文本在去除标点与空白后完全一致，无差异。',
      'notice.draftSaved': '人工草稿已保存到 proofread/human.txt（尚未定稿）。',
      'notice.confirmed': '已确认定稿并写入正式 transcript.txt，异步 Markdown 规整已启动。',
      'notice.formatStarted': '已重新启动异步排版规整任务，请稍候自动刷新。',
      'notice.resumed': '已启动断点续跑，请稍候自动刷新进度。',
      'notice.unsaved': '当前有未保存的编辑内容',
      'notice.switchConfirm': '当前任务有未保存的修改，切换将丢失这些更改。是否继续切换？',
      'notice.replaceConfirm': '编辑器中有未保存的修改，载入新来源将覆盖当前内容。是否继续？',
      'notice.confirmDesc': '将备份现有 transcript.txt 到 history/，原子写入下方选定内容为正式稿，并异步启动 Markdown 排版规整（排版严格校验实词一字不差）。',
      'notice.sourceMissing': '原始音视频文件已移动或删除，仍可基于归档的 audio.wav 与转写稿正常校对定稿。',
      'notice.audioHint': '快捷键：Alt+Space 播放/暂停，Alt+←/→ 快退/快进 5 秒（不影响打字编辑）',
      'notice.ruleFallback': '提醒：本任务 AI 校对未完全成功，当前草稿含未校对原稿片段，请重点听音频复核。',
      'notice.workflow': '流程：1.听音频并校对编辑 → 2.确认定稿 → 3.异步排版规整',
      'label.chars': '字',
      'label.diffs': '处差异',
      'label.guardOk': '实词守卫通过',
      'label.guardFail': '实词守卫未通过',
      'label.noAudio': '未找到归档音频 audio.wav',
      'label.noAudioDraft': '未关联音频（纯文本校对模式）',
      'label.taskId': '任务 ID',
      'label.outputDir': '目录',
      'label.confirmedAt': '定稿时间',
      'label.sourceKind': '定稿来源',
      'label.noHistory': '暂无历史记录',
      'label.noDraft': '未生成 AI 校对稿（例如仅跑了 ASR）',
      'label.noMd': '尚未生成规整版 transcript.md',
      'label.formatPending': '异步排版规整正在后台运行，完成后会自动显示在此处…',
      'label.formatFailedHint': '已保留正式纯文本 transcript.txt 未被改动。可检查下方原因或切换 LLM 模型后点击“重新规整”。',
      'label.risks': '风险提示',
      'risk.number_change': '数字变动',
      'risk.negation_change': '否定词变动',
      'label.diffCountHint': '红底划线为旧文本，绿底为新文本；点击“上一处 / 下一处”快速定位。',
      'label.confirmTargetHuman': '人工编辑稿',
      'label.confirmTargetDraft': 'AI 校对稿',
      'label.confirmTargetRaw': '主 ASR 原稿',
      'label.loading': '加载中…',
      'mode.follow': '逐句跟随',
      'mode.followShort': '跟随',
      'mode.splitShort': '对照',
      'mode.editShort': '编辑',
      'mode.diffShort': '差异',
      'tab.follow': '逐句跟随',
      'timing.asr_primary': '真实时间轴 · ASR',
      'timing.imported_subtitle': '真实时间轴 · 字幕',
      'timing.estimated': '估算时间轴 · 静音对齐',
      'timing.none': '无时间轴',
      'timing.estimatedHint': '当前任务无 ASR 句级时间戳，已自动按音频静音停顿与语速比例对齐；使用支持 verbose_json 的模型后自动升级为真实时间轴。',
      'follow.autoOn': '自动跟随：开',
      'follow.autoOff': '自动跟随：关',
      'follow.autoShort': '跟随',
      'follow.backToCurrent': '回到当前播放句',
      'follow.backShort': '回当前句',
      'follow.offset': '时间微调',
      'follow.replay': '重听',
      'follow.edited': '已改',
      'follow.editHint': '点击时间跳转播放；点击句子文字可直接就地修改（Enter 完成，Esc 取消）',
      'follow.overlayClean': '纯净',
      'follow.overlayAi': '标出 AI 改动',
      'follow.empty': '暂无可同步的句子时间轴',
      'action.llmSettings': '模型设置',
      'action.refreshModels': '刷新模型列表',
      'action.reproofread': '重跑校对',
      'action.reproofreading': '提交中…',
      'action.retryWithModel': '换模型重跑',
      'action.reformatWithModel': '重新规整',
      'action.saveSettings': '保存设置',
      'action.addCandidate': '添加候选模型',
      'action.manualInput': '手动输入',
      'action.useList': '选择列表',
      'action.moveUp': '上移',
      'action.moveDown': '下移',
      'action.remove': '删除',
      'action.close': '关闭',
      'llm.defaultOption': '按默认设置',
      'llm.followDefault': '跟随当前默认模型',
      'llm.skipOption': '跳过此步骤',
      'llm.proofreadLabel': '校对模型',
      'llm.formatLabel': '规整模型',
      'llm.settingsTitle': '模型设置',
      'llm.settingsSubtitle': '在同一个入口管理语音识别模型与文本模型（AI 校对 / Markdown 规整）；保存后立即生效，不发起计费探测。',
      'settings.tab.llm': '文本模型',
      'settings.tab.asr': '语音识别模型',
      'settings.asrHint': '语音识别配置在修改后会即时保存；密钥只写入 DSH 凭据存储，不会回显。',
      'settings.asrMissing': '语音识别设置面板未加载，请确认 dsh-media-models 已启用。',
      'llm.stageProofread': 'AI 校对（proofread）',
      'llm.stageFormat': 'Markdown 规整（format）',
      'llm.enableStage': '启用此阶段',
      'llm.followDefaultToggle': '优先跟随 DSH 当前默认对话模型',
      'llm.candidatesTitle': '有序候选模型链（前一项失败/402/429 时自动回退到下一项）',
      'llm.noCandidates': '尚未添加候选模型。',
      'llm.provider': '提供商',
      'llm.model': '模型',
      'llm.unitMaxChars': '单单元字数上限',
      'llm.maxAttempts': '每模型重试次数',
      'llm.settingsSaved': '模型设置已保存并立即生效。',
      'llm.settingsConflict': '设置已被其他地方修改，已重新加载最新版本，请再保存一次。',
      'llm.settingsReadOnly': '当前环境不支持直接写入配置（remote.settings 不可用），请改为手动编辑 cordis.patch.yml。',
      'llm.settingsNsMissing': '未找到 av-transcribe 的设置命名空间，请确认 Host 插件已启用。',
      'llm.reproofreadStarted': '已启动重新 AI 校对（复用缓存 ASR 文本，零 ASR 费用），请稍候自动刷新。',
      'llm.reproofreadSkipped': '已跳过 AI 校对。',
      'llm.formatSkipped': '已跳过 Markdown 规整。',
      'llm.catalogError': '拉取模型列表失败',
      'llm.noDefaultSelected': '当前未检测到 DSH 默认对话模型',
      'llm.failedTarget': '失败模型',
      'llm.actualModel': '实际模型',
      'llm.dormantProviders': '未激活的提供商',
      'llm.draftUpdatedHint': 'AI 校对稿已更新，不会覆盖你已编辑的人工内容。如需采用新稿，请点击编辑器右上角“载入AI校对稿”。',
      'llm.manualPlaceholder': '输入模型 ID',
      'action.newTask': '新建',
      'action.startTask': '启动转写',
      'action.startingTask': '启动中…',
      'ref.versionsDiff': '版本A/B',
      'tab.versionsDiff': '版本A/B',
      'versions.base': '基准版本',
      'versions.target': '对比版本',
      'versions.primary': '主 ASR 原稿',
      'versions.current': '当前 AI 校对稿',
      'versions.human': '人工编辑草稿',
      'versions.archived': '归档校对稿',
      'versions.empty': '暂无可对比的历史校对版本。使用“重新 AI 校对”后，旧稿会自动归档到这里方便 A/B 对比。',
      'versions.loading': '正在计算差异…',
      'history.proofreadArchive': 'AI 校对归档',
      'newTask.title': '新建音视频转写任务',
      'newTask.subtitle': '从本机绝对路径发起后台转写任务（不上传原始文件到浏览器，无需回会话调用工具）',
      'newTask.source': '音视频绝对路径',
      'newTask.sourcePlaceholder': '/绝对路径/to/audio.mp3 或 video.mp4',
      'newTask.primaryAsr': 'ASR 模型',
      'newTask.language': '语言提示（可选）',
      'newTask.languagePlaceholder': '如 zh、en（留空自动）',
      'newTask.termsPath': '术语表文件绝对路径（可选）',
      'newTask.termsPlaceholder': '/绝对路径/to/terms.txt',
      'newTask.until': '执行阶段',
      'newTask.untilProofread': 'ASR + AI 校对',
      'newTask.untilAsr': '仅 ASR（跳过校对）',
      'newTask.forceNew': '强制新建任务（即使同源文件已有未定稿任务）',
      'newTask.created': '任务已启动，正在后台执行。',
      'newTask.reused': '已找到同一源文件的未定稿任务，已为你打开。',
      'newTask.disabled': '已禁用',
      'newTask.noKey': '缺密钥',
      'newTask.noAsr': '未检测到已配置的 ASR 模型，请先到“模型设置 → 语音识别模型”中添加。',
      'newTask.configureAsr': '配置语音识别模型',
      'newTask.tabTranscribe': '音视频转写',
      'newTask.tabImport': '导入已有草稿',
      'importDraft.title': '标题（可选）',
      'importDraft.titlePlaceholder': '留空时自动使用文件名或默认标题',
      'importDraft.pickFile': '选择字幕 / 草稿文件',
      'importDraft.pickHint': '支持 .srt / .vtt / .lrc / .txt / .md（可直接粘贴到下方）',
      'importDraft.text': '草稿或字幕内容',
      'importDraft.textPlaceholder': '粘贴纯文本草稿，或带时间戳的 SRT / VTT / LRC / [00:01:23] 字幕文本…',
      'importDraft.format.srt': 'SRT 字幕',
      'importDraft.format.vtt': 'VTT 字幕',
      'importDraft.format.lrc': 'LRC 歌词',
      'importDraft.format.timestamped_text': '时间戳文本',
      'importDraft.format.plain': '纯文本',
      'importDraft.detectedPrefix': '已识别：',
      'importDraft.cueUnit': '条时间戳',
      'importDraft.audioSection': '关联音频（可选，用于回听与时间轴同步）',
      'importDraft.uploadAudio': '上传音频 / 视频文件',
      'importDraft.clearAudio': '移除',
      'importDraft.audioPathPlaceholder': '或填写服务器本地音频绝对路径：/abs/path/audio.mp3',
      'importDraft.runProofread': '导入后立即执行 AI 校对（零 ASR 费用）',
      'importDraft.submit': '导入草稿',
      'importDraft.submitAndProofread': '导入并 AI 校对',
      'importDraft.uploadingAudio': '正在上传并转码音频…',
      'importDraft.startingProofread': '正在启动 AI 校对…',
      'importDraft.done': '草稿已导入。',
      'importDraft.doneProofreading': '草稿已导入，正在后台 AI 校对。',
      'importDraft.audioFailed': '草稿已导入，但音频处理失败：',
      'importDraft.textRequired': '请先选择字幕/草稿文件或粘贴内容。',
      'sub.probe': '检测内嵌字幕',
      'sub.probing': '检测中…',
      'sub.none': '未检测到内嵌字幕轨。',
      'sub.useForImport': '提取并导入校对（免 ASR）',
      'sub.fillDraft': '提取填入草稿',
      'sub.extracting': '提取中…',
      'sub.bitmapHint': '图形字幕需 OCR',
      'sub.unsupportedHint': '暂不支持此字幕编码',
      'sub.defaultTag': '默认',
      'sub.forcedTag': '强制',
      'sub.extractedOk': '已提取字幕轨',
      'action.rename': '重命名',
      'action.renameSave': '保存名称',
      'action.renameReset': '恢复原文件名',
      'action.deleteTask': '删除任务',
      'action.deleting': '删除中…',
      'rename.title': '修改任务名称',
      'rename.label': '显示名称',
      'rename.placeholder': '输入能体现音视频主题的名称…',
      'rename.hint': '仅修改工作台中的显示名称，不会改动硬盘上的原始音视频文件。',
      'rename.origFile': '原文件：',
      'rename.emptyErr': '名称不能为空（如需还原原文件名请点击“恢复原文件名”）',
      'notice.renamed': '任务名称已更新。',
      'notice.deleted': '任务及其转写产物已删除（原始音视频文件已保留）。',
      'delete.title': '删除转写任务',
      'delete.desc': '将永久删除该任务目录（包含归档音频 audio.wav、转写稿、校对记录与历史备份），无法撤销。',
      'delete.keepSource': '硬盘上的原始音视频文件不会被删除：',
      'delete.noSourceHint': '这是导入的纯草稿任务，删除后仅移除本工作台中的任务记录与产物。',
      'delete.activeBlocked': '任务正在后台运行中，请等待完成后再删除。',
      'delete.confirmBtn': '确认删除',
    }

    const en = {
      'panel.title': 'Transcripts',
      'panel.subtitle': 'Listen, review AI edits & suspects, edit, confirm final transcript, and inspect formatted Markdown',
      'filter.all': 'All',
      'filter.review': 'Needs Review',
      'filter.done': 'Confirmed',
      'action.refresh': 'Refresh',
      'action.copy': 'Copy',
      'action.copied': 'Copied',
      'action.saveDraft': 'Save Draft',
      'action.saving': 'Saving…',
      'action.confirmFinalize': 'Confirm & Format',
      'action.confirmExecute': 'Confirm Finalize',
      'action.confirmRaw': 'Confirm Raw ASR',
      'action.confirming': 'Confirming…',
      'action.cancel': 'Cancel',
      'action.edit': 'Edit',
      'action.delete': 'Delete',
      'action.loadDraft': 'Load AI Draft',
      'action.loadPrimary': 'Load Raw ASR',
      'action.loadHuman': 'Load Saved Edit',
      'action.loadDraftShort': 'AI Draft',
      'action.loadPrimaryShort': 'Raw ASR',
      'action.loadHumanShort': 'Saved',
      'action.retryFormat': 'Retry Format',
      'action.resume': 'Resume Task',
      'action.prevDiff': 'Prev',
      'action.nextDiff': 'Next',
      'action.back5': '-5s',
      'action.forward5': '+5s',
      'action.play': 'Play',
      'action.pause': 'Pause',
      'action.confirmDiscard': 'Discard Changes',
      'status.needsReview': 'Needs Review',
      'status.confirmed': 'Confirmed',
      'status.formatting': 'Formatting',
      'status.formatFailed': 'Format Failed',
      'status.formatSkipped': 'Format Skipped',
      'status.running': 'Running',
      'status.failed': 'Failed',
      'status.cancelled': 'Cancelled',
      'phase.created': 'Initializing…',
      'phase.extracting': 'Extracting audio…',
      'phase.chunking': 'Chunking audio…',
      'phase.asr': 'Transcribing…',
      'phase.merging': 'Merging chunks…',
      'phase.proofreading': 'AI proofreading…',
      'phase.formatting': 'Formatting Markdown…',
      'source.human_edited': 'Human Edited',
      'source.llm_draft': 'AI Proofread Draft',
      'source.rule_fallback_draft': 'Rule Fallback Draft',
      'source.raw_asr': 'Raw Primary ASR',
      'base.human': 'Human Proofread',
      'base.draft': 'AI Draft',
      'base.primary': 'Raw ASR',
      'mode.split': 'Split Review',
      'mode.edit': 'Focus Edit',
      'mode.diff': 'Diff Overview',
      'mode.followShort': 'Sync',
      'mode.splitShort': 'Split',
      'mode.editShort': 'Edit',
      'mode.diffShort': 'Diff',
      'ref.proofreadDiff': 'AI Changes',
      'ref.suspects': 'Suspects',
      'ref.humanDiff': 'Human Diff',
      'humanBase.draft': 'vs AI Draft',
      'humanBase.primary': 'vs Raw ASR',
      'action.saveAndCompare': 'Save & Diff',
      'empty.noHumanDiff': 'No saved human draft yet. Edit the transcript and save to see your token-level changes here.',
      'ref.primary': 'Raw ASR',
      'ref.draft': 'AI Draft',
      'tab.suspects': 'Suspects',
      'label.noSuspects': 'No review suspects flagged by AI proofreading.',
      'label.suspectJump': 'Jump & Listen',
      'label.suspectSuggestion': 'Suggestion',
      'label.suspectSourceGuard': 'Guard Alert',
      'label.suspectSourceLlm': 'AI Flag',
      'action.lexicon': 'Lexicon',
      'lexicon.title': 'Calibration Lexicon & Glossary',
      'lexicon.subtitle': 'Collects human- and AI-verified corrections and terminology. Active entries guide ASR prompts and conservative proofreading; auto-extracted candidates stay pending until approved.',
      'lexicon.tabActive': 'Active Lexicon',
      'lexicon.tabCandidate': 'Pending Candidates',
      'lexicon.searchPlaceholder': 'Search correct form, misrecognitions, or notes…',
      'lexicon.addTitle': 'Add / Edit Entry',
      'lexicon.correct': 'Correct term',
      'lexicon.correctPlaceholder': 'e.g. Qwen3-ASR-1.7B',
      'lexicon.wrong': 'Common misrecognitions (comma-separated, optional)',
      'lexicon.wrongPlaceholder': 'e.g. Qwen 3 ASR, Qwen3 A S R',
      'lexicon.note': 'Note (optional)',
      'lexicon.notePlaceholder': 'e.g. model name / person / acronym',
      'lexicon.save': 'Save Entry',
      'lexicon.cancelEdit': 'Cancel Edit',
      'lexicon.importToggle': 'Bulk Import Glossary',
      'lexicon.importPlaceholder': 'One entry per line:\nQwen3-ASR-1.7B\nQwen 3 ASR => Qwen3-ASR-1.7B\nSiliconFlow | Silicon Flow, SliconFlow',
      'lexicon.importBtn': 'Import to Active Lexicon',
      'lexicon.approve': 'Approve',
      'lexicon.ignore': 'Dismiss',
      'lexicon.approveAll': 'Approve All',
      'lexicon.clearCandidates': 'Clear Pending',
      'lexicon.clearCandidatesConfirm': 'Clear all pending candidate entries? Active lexicon entries will not be affected.',
      'lexicon.emptyActive': 'No active entries yet. Add one manually or bulk import a glossary.',
      'lexicon.emptyCandidate': 'No pending candidates. Short replacements from AI proofreading and human edits will appear here for review.',
      'lexicon.source.manual': 'Manual',
      'lexicon.source.terms_import': 'Imported',
      'lexicon.source.human_diff': 'Human Edit',
      'lexicon.source.llm': 'AI Proofread',
      'lexicon.noRoot': 'Configure outputRoot in plugin settings first.',
      'lexicon.saved': 'Lexicon entry saved.',
      'lexicon.imported': 'Import complete',
      'lexicon.countSuffix': 'x',
      'action.reopenForEdit': 'Re-open to Edit',
      'action.reopening': 'Re-opening…',
      'action.backToList': 'Back',
      'action.more': 'More',
      'action.confirmShort': 'Confirm',
      'notice.reopenConfirm': 'Backs up the current final transcript to history/ and unlocks it in the editor. Re-confirming updates transcript.txt and re-runs formatting.',
      'notice.reopened': 'Task unlocked and loaded with the current final transcript. Click Confirm & Format when done.',
      'history.reopen': 'Re-opened',
      'tab.transcriptMd': 'Formatted Markdown',
      'tab.transcriptTxt': 'Final Plain Text',
      'tab.humanDiff': 'Human Diff',
      'tab.proofreadDiff': 'AI Changes',
      'tab.failedDraft': 'Failed Format Draft',
      'tab.history': 'History',
      'empty.noRoot': 'outputRoot is not configured yet. Please set an absolute path for dsh-av-transcribe in plugin settings.',
      'empty.noTasks': 'No transcription tasks yet. Start a transcription in chat and it will appear here for review.',
      'empty.selectTask': 'Select a task from the left to proofread or inspect results.',
      'empty.noDiff': 'The two texts are identical after ignoring punctuation and whitespace.',
      'notice.draftSaved': 'Human draft saved to proofread/human.txt (not yet confirmed).',
      'notice.confirmed': 'Confirmed and written to transcript.txt. Async Markdown formatting started.',
      'notice.formatStarted': 'Async formatting retry started. Results will refresh automatically.',
      'notice.resumed': 'Task resumed. Progress will refresh automatically.',
      'notice.unsaved': 'Unsaved edits',
      'notice.switchConfirm': 'You have unsaved edits. Switching tasks will discard them. Continue?',
      'notice.replaceConfirm': 'You have unsaved edits. Loading another source will overwrite the editor. Continue?',
      'notice.confirmDesc': 'Backs up existing transcript.txt to history/, writes the selected text atomically, and launches strict async Markdown formatting.',
      'notice.sourceMissing': 'Original media file was moved or deleted; you can still review using archived audio.wav and transcripts.',
      'notice.audioHint': 'Shortcuts: Alt+Space play/pause, Alt+←/→ seek ±5s (safe while typing)',
      'notice.ruleFallback': 'Warning: AI proofreading partially or fully failed; review carefully with audio.',
      'notice.workflow': 'Workflow: 1. Listen & edit → 2. Confirm → 3. Async format',
      'label.chars': 'chars',
      'label.diffs': 'diffs',
      'label.guardOk': 'Content guard passed',
      'label.guardFail': 'Content guard failed',
      'label.noAudio': 'Archived audio.wav not found',
      'label.noAudioDraft': 'No audio attached (text-only proofreading)',
      'label.taskId': 'Task ID',
      'label.outputDir': 'Dir',
      'label.confirmedAt': 'Confirmed',
      'label.sourceKind': 'Source',
      'label.noHistory': 'No history backups yet',
      'label.noDraft': 'No AI proofread draft available',
      'label.noMd': 'No formatted transcript.md yet',
      'label.formatPending': 'Formatting Markdown in background… this view refreshes automatically.',
      'label.formatFailedHint': 'Confirmed transcript.txt is untouched. Inspect the reason below or click Retry Format.',
      'label.risks': 'Risks',
      'risk.number_change': 'Number changed',
      'risk.negation_change': 'Negation changed',
      'label.diffCountHint': 'Red strikethrough = before, green = after. Use Prev / Next to step through changes.',
      'label.confirmTargetHuman': 'Human Edited Draft',
      'label.confirmTargetDraft': 'AI Proofread Draft',
      'label.confirmTargetRaw': 'Raw Primary ASR',
      'label.loading': 'Loading…',
      'mode.follow': 'Lyric Sync',
      'tab.follow': 'Lyric Sync',
      'timing.asr_primary': 'Exact Timeline · ASR',
      'timing.imported_subtitle': 'Exact Timeline · Subtitle',
      'timing.estimated': 'Estimated · Silence Snap',
      'timing.none': 'No Timeline',
      'timing.estimatedHint': 'No ASR segment timestamps were stored for this task; aligned locally using detected audio pauses. Tasks using verbose_json-capable ASR models automatically upgrade to exact timestamps.',
      'follow.autoOn': 'Auto-Follow: On',
      'follow.autoOff': 'Auto-Follow: Off',
      'follow.autoShort': 'Sync',
      'follow.backToCurrent': 'Jump to Playing',
      'follow.backShort': 'Current',
      'follow.offset': 'Offset',
      'follow.replay': 'Replay',
      'follow.edited': 'edited',
      'follow.editHint': 'Click timestamp to seek & play; click any sentence to edit inline (Enter saves, Esc cancels)',
      'follow.overlayClean': 'Clean',
      'follow.overlayAi': 'Show AI Changes',
      'follow.empty': 'No sentence timeline available yet',
      'action.llmSettings': 'LLM Settings',
      'action.refreshModels': 'Refresh Models',
      'action.reproofread': 'Re-proofread',
      'action.reproofreading': 'Starting…',
      'action.retryWithModel': 'Retry with Model',
      'action.reformatWithModel': 'Re-format',
      'action.saveSettings': 'Save Settings',
      'action.addCandidate': 'Add Candidate',
      'action.manualInput': 'Manual ID',
      'action.useList': 'Pick List',
      'action.moveUp': 'Up',
      'action.moveDown': 'Down',
      'action.remove': 'Remove',
      'action.close': 'Close',
      'llm.defaultOption': 'Use Default Setting',
      'llm.followDefault': 'Follow Current Default',
      'llm.skipOption': 'Skip This Stage',
      'llm.proofreadLabel': 'Proofread LLM',
      'llm.formatLabel': 'Format LLM',
      'llm.settingsTitle': 'Model Settings',
      'llm.settingsSubtitle': 'Manage speech-recognition models and text models (AI proofreading / Markdown formatting) in one place; changes apply immediately with no billable probes.',
      'settings.tab.llm': 'Text Models',
      'settings.tab.asr': 'Speech Recognition',
      'settings.asrHint': 'Speech-recognition changes are saved immediately; keys are write-only in DSH credential storage.',
      'settings.asrMissing': 'The speech-recognition settings panel is not loaded. Verify dsh-media-models is enabled.',
      'llm.stageProofread': 'AI Proofreading (proofread)',
      'llm.stageFormat': 'Markdown Formatting (format)',
      'llm.enableStage': 'Enable stage',
      'llm.followDefaultToggle': 'Prefer DSH current default chat model first',
      'llm.candidatesTitle': 'Ordered candidate chain (falls back on failure / HTTP 402 / 429)',
      'llm.noCandidates': 'No candidate models configured yet.',
      'llm.provider': 'Provider',
      'llm.model': 'Model',
      'llm.unitMaxChars': 'Unit max chars',
      'llm.maxAttempts': 'Attempts / model',
      'llm.settingsSaved': 'LLM settings saved and applied immediately.',
      'llm.settingsConflict': 'Settings changed elsewhere; reloaded latest revision. Please save again.',
      'llm.settingsReadOnly': 'Direct settings write is unavailable (remote.settings missing). Edit cordis.patch.yml instead.',
      'llm.settingsNsMissing': 'Could not find the av-transcribe settings namespace. Verify the Host plugin is active.',
      'llm.reproofreadStarted': 'AI re-proofreading started (reusing cached ASR text; zero ASR cost). Refreshing automatically.',
      'llm.reproofreadSkipped': 'AI proofreading skipped.',
      'llm.formatSkipped': 'Markdown formatting skipped.',
      'llm.catalogError': 'Failed to list models',
      'llm.noDefaultSelected': 'No DSH default chat model detected',
      'llm.failedTarget': 'Failed model',
      'llm.actualModel': 'Model',
      'llm.dormantProviders': 'Inactive providers',
      'llm.draftUpdatedHint': 'New AI draft ready without overwriting your edits. Click "Load AI Draft" to switch.',
      'llm.manualPlaceholder': 'Enter model ID',
      'action.newTask': 'New',
      'action.startTask': 'Start Transcription',
      'action.startingTask': 'Starting…',
      'ref.versionsDiff': 'Version A/B',
      'tab.versionsDiff': 'Version A/B',
      'versions.base': 'Base',
      'versions.target': 'Compare',
      'versions.primary': 'Primary ASR',
      'versions.current': 'Current AI Draft',
      'versions.human': 'Human Draft',
      'versions.archived': 'Archived Draft',
      'versions.empty': 'No archived proofread versions yet. Re-running AI proofread automatically archives the previous draft for A/B comparison.',
      'versions.loading': 'Computing diff…',
      'history.proofreadArchive': 'AI Draft Archive',
      'newTask.title': 'New Transcription Task',
      'newTask.subtitle': 'Launch a background transcription from a local absolute path right inside the workbench.',
      'newTask.source': 'Media absolute path',
      'newTask.sourcePlaceholder': '/abs/path/to/audio.mp3 or video.mp4',
      'newTask.primaryAsr': 'ASR profile',
      'newTask.language': 'Language hint (optional)',
      'newTask.languagePlaceholder': 'e.g. zh, en (auto if empty)',
      'newTask.termsPath': 'Terminology glossary path (optional)',
      'newTask.termsPlaceholder': '/abs/path/to/terms.txt',
      'newTask.until': 'Run until',
      'newTask.untilProofread': 'ASR + AI Proofread',
      'newTask.untilAsr': 'ASR only',
      'newTask.forceNew': 'Force new task even if an unconfirmed task exists for the same source',
      'newTask.created': 'Task started in the background.',
      'newTask.reused': 'Found an existing unconfirmed task for this file and selected it.',
      'newTask.disabled': 'disabled',
      'newTask.noKey': 'no key',
      'newTask.noAsr': 'No ASR profiles configured yet. Add one under "Model Settings → Speech Recognition".',
      'newTask.configureAsr': 'Configure Speech Recognition',
      'newTask.tabTranscribe': 'Transcribe Media',
      'newTask.tabImport': 'Import Draft',
      'importDraft.title': 'Title (optional)',
      'importDraft.titlePlaceholder': 'Defaults to filename if blank',
      'importDraft.pickFile': 'Choose subtitle / draft file',
      'importDraft.pickHint': 'Supports .srt / .vtt / .lrc / .txt / .md (or paste below)',
      'importDraft.text': 'Draft or subtitle text',
      'importDraft.textPlaceholder': 'Paste plain text or timestamped SRT / VTT / LRC / [00:01:23] lines…',
      'importDraft.format.srt': 'SRT Subtitles',
      'importDraft.format.vtt': 'VTT Subtitles',
      'importDraft.format.lrc': 'LRC Lyrics',
      'importDraft.format.timestamped_text': 'Timestamped Text',
      'importDraft.format.plain': 'Plain Text',
      'importDraft.detectedPrefix': 'Detected: ',
      'importDraft.cueUnit': 'cues',
      'importDraft.audioSection': 'Attach audio (optional, for playback & sync)',
      'importDraft.uploadAudio': 'Upload audio / video file',
      'importDraft.clearAudio': 'Remove',
      'importDraft.audioPathPlaceholder': 'Or enter host absolute audio path: /abs/path/audio.mp3',
      'importDraft.runProofread': 'Run AI proofreading right after import (zero ASR cost)',
      'importDraft.submit': 'Import Draft',
      'importDraft.submitAndProofread': 'Import & Proofread',
      'importDraft.uploadingAudio': 'Uploading and converting audio…',
      'importDraft.startingProofread': 'Starting AI proofreading…',
      'importDraft.done': 'Draft imported.',
      'importDraft.doneProofreading': 'Draft imported; AI proofreading running in background.',
      'importDraft.audioFailed': 'Draft imported, but audio upload failed: ',
      'importDraft.textRequired': 'Please choose a file or paste draft/subtitle text first.',
      'sub.probe': 'Detect Subtitles',
      'sub.probing': 'Probing…',
      'sub.none': 'No embedded subtitle tracks detected.',
      'sub.useForImport': 'Use for Proofread (No ASR)',
      'sub.fillDraft': 'Fill into Draft',
      'sub.extracting': 'Extracting…',
      'sub.bitmapHint': 'Bitmap (OCR required)',
      'sub.unsupportedHint': 'Unsupported codec',
      'sub.defaultTag': 'default',
      'sub.forcedTag': 'forced',
      'sub.extractedOk': 'Extracted subtitle track',
      'action.rename': 'Rename',
      'action.renameSave': 'Save Name',
      'action.renameReset': 'Reset to Original',
      'action.deleteTask': 'Delete Task',
      'action.deleting': 'Deleting…',
      'rename.title': 'Rename Task',
      'rename.label': 'Display name',
      'rename.placeholder': 'Enter a descriptive title…',
      'rename.hint': 'Changes only the display name in the workbench; the original media file on disk is untouched.',
      'rename.origFile': 'Original file: ',
      'rename.emptyErr': 'Name cannot be empty (use Reset to Original to restore the filename)',
      'notice.renamed': 'Task renamed.',
      'notice.deleted': 'Task and its transcription files deleted (original media file kept).',
      'delete.title': 'Delete Transcription Task',
      'delete.desc': 'Permanently deletes this task folder (archived audio.wav, transcripts, proofread drafts, and history backups). This cannot be undone.',
      'delete.keepSource': 'The original media file on disk will NOT be deleted: ',
      'delete.noSourceHint': 'This is an imported draft task; deleting removes its workbench folder and artifacts.',
      'delete.activeBlocked': 'Task is currently running. Wait for it to finish before deleting.',
      'delete.confirmBtn': 'Delete Permanently',
    }

    const CSS = `
.avw-root,
.avw-root *,
.avw-root *::before,
.avw-root *::after {
  box-sizing: border-box;
}
.avw-root {
  height: 100%;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  color: var(--dsw-alias-label-primary, #1f2937);
  background: var(--dsw-alias-bg-base, transparent);
  box-sizing: border-box;
  font-size: 13px;
  line-height: 1.5;
  overflow: hidden;
}
.avw-shell {
  flex: 1;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 256px minmax(0, 1fr);
}
@media (max-width: 900px) {
  .avw-shell {
    grid-template-columns: 1fr;
    grid-template-rows: 220px minmax(0, 1fr);
  }
}
.avw-sidebar {
  border-right: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.2));
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.025));
}
.avw-side-head {
  padding: 12px 12px 10px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  border-bottom: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.14));
}
.avw-side-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.avw-side-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  letter-spacing: -0.01em;
}
.avw-side-actions-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.avw-icon-btn {
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #4b5563);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.avw-icon-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.1));
  color: var(--dsw-alias-label-primary, #111827);
}
.avw-icon-btn:disabled {
  opacity: 0.4;
  cursor: default;
}
.avw-filters {
  display: flex;
  flex: 1;
  min-width: 0;
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.08));
}
.avw-filter-btn {
  flex: 1;
  height: 24px;
  padding: 0 4px;
  border-radius: 6px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #4b5563);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
}
.avw-filter-btn:hover {
  color: var(--dsw-alias-label-primary, #111827);
}
.avw-filter-btn.is-active {
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, #111827);
  box-shadow: 0 1px 2px rgba(0,0,0,0.08);
  font-weight: 600;
}
.avw-task-list {
  flex: 1;
  min-width: 0;
  max-width: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.avw-task-item {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  text-align: left;
  padding: 8px 10px 8px 12px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font: inherit;
  overflow: hidden;
  transition: background 0.12s ease;
}
.avw-task-item:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.06));
}
.avw-task-item.is-selected {
  background: rgba(37,99,235,0.08);
}
.avw-task-item.is-selected::before {
  content: '';
  position: absolute;
  left: 0;
  top: 7px;
  bottom: 7px;
  width: 3px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary, #2563eb);
}
.avw-task-name {
  flex: 1 1 auto;
  min-width: 0;
  font-weight: 600;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.avw-task-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
}
.avw-task-id {
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 10px;
  color: var(--dsw-alias-label-tertiary, #9ca3af);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.avw-task-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 20px;
}
.avw-task-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.12s ease;
}
.avw-task-item:hover .avw-task-actions,
.avw-task-item:focus-within .avw-task-actions,
.avw-task-item.is-selected .avw-task-actions {
  opacity: 1;
}
.avw-task-action-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.avw-task-action-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.14));
  color: var(--dsw-alias-label-primary, #111827);
}
.avw-task-action-btn.is-danger:hover:not(:disabled) {
  background: rgba(220,38,38,0.12);
  color: var(--dsw-alias-state-error-primary, #dc2626);
}
.avw-task-action-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.avw-title-action-btn {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.avw-title-action-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.12));
  color: var(--dsw-alias-label-primary, #111827);
}
.avw-title-action-btn.is-danger:hover:not(:disabled) {
  background: rgba(220,38,38,0.12);
  color: var(--dsw-alias-state-error-primary, #dc2626);
}
.avw-title-action-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.avw-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.avw-main-scroll {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding: 10px 18px 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.avw-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  flex-shrink: 0;
  padding-bottom: 2px;
}
.avw-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}
.avw-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
  word-break: break-word;
}
.avw-id-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 7px;
  border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.2));
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.04));
  color: var(--dsw-alias-label-tertiary, #6b7280);
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}
.avw-id-chip:hover {
  color: var(--dsw-alias-label-primary, #111827);
  border-color: var(--dsw-alias-border-l3, rgba(128,128,128,0.35));
}
.avw-workflow-hint {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  white-space: nowrap;
}
.avw-mono {
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  word-break: break-all;
}
.avw-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  font-size: 11px;
  line-height: 16px;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.3));
  color: var(--dsw-alias-label-secondary, #4b5563);
  white-space: nowrap;
}
.avw-badge-warn {
  border-color: rgba(217,119,6,0.45);
  background: rgba(217,119,6,0.1);
  color: var(--dsw-alias-state-warn-label, #d97706);
}
.avw-badge-ok {
  border-color: rgba(22,163,74,0.45);
  background: rgba(22,163,74,0.1);
  color: var(--dsw-alias-state-success-primary, #16a34a);
}
.avw-badge-accent {
  border-color: rgba(37,99,235,0.45);
  background: rgba(37,99,235,0.1);
  color: var(--dsw-alias-state-business-primary, #2563eb);
}
.avw-badge-err {
  border-color: rgba(220,38,38,0.45);
  background: rgba(220,38,38,0.1);
  color: var(--dsw-alias-state-error-primary, #dc2626);
}
.avw-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border-radius: var(--dsw-radius-md, 8px);
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.32));
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.avw-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.1));
}
.avw-btn:disabled {
  opacity: 0.45;
  cursor: default;
}
.avw-btn-sm {
  height: 25px;
  padding: 0 8px;
  font-size: 11px;
}
.avw-btn-primary {
  background: var(--dsw-alias-button-primary-fill, #2563eb);
  border-color: transparent;
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
  font-weight: 500;
}
.avw-btn-primary:hover:not(:disabled) {
  background: var(--dsw-alias-button-primary-hover, #1d4ed8);
}
.avw-btn-ok {
  background: #16a34a;
  border-color: transparent;
  color: #ffffff;
  font-weight: 500;
}
.avw-btn-ok:hover:not(:disabled) {
  background: #15803d;
}
.avw-btn-danger {
  color: var(--dsw-alias-state-error-primary, #dc2626);
  border-color: rgba(220,38,38,0.35);
}
.avw-btn-danger-solid {
  background: #dc2626;
  border-color: transparent;
  color: #ffffff;
  font-weight: 500;
}
.avw-btn-danger-solid:hover:not(:disabled) {
  background: #b91c1c;
}
.avw-btn-danger-solid:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.avw-audio-bar {
  flex-shrink: 0;
  border: 1px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3, rgba(128,128,128,0.2)));
  background: var(--dsw-alias-bg-base, #ffffff);
  border-radius: 10px;
  padding: 5px 10px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.04);
}
.avw-audio-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
}
@media (max-width: 780px) {
  .avw-audio-row { flex-wrap: wrap; }
}
.avw-audio-el {
  flex: 1;
  min-width: 180px;
  height: 34px;
}
.avw-seek-btn {
  height: 26px;
  padding: 0 7px;
  border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.22));
  background: transparent;
  color: var(--dsw-alias-label-secondary, #4b5563);
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.avw-seek-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.08));
  color: var(--dsw-alias-label-primary, #111827);
}
.avw-speed-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 7px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.07));
  flex-shrink: 0;
}
.avw-speed-btn {
  height: 22px;
  padding: 0 6px;
  border-radius: 5px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #4b5563);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}
.avw-speed-btn.is-active {
  background: var(--dsw-alias-state-business-primary, #2563eb);
  color: #ffffff;
  font-weight: 600;
}
.avw-banner {
  flex-shrink: 0;
  padding: 7px 11px;
  border-radius: 8px;
  font-size: 12px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.25));
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.07));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.avw-banner > * {
  min-width: 0;
  max-width: 100%;
}
.avw-banner-ok {
  border-color: rgba(22,163,74,0.45);
  color: var(--dsw-alias-state-success-primary, #16a34a);
  background: rgba(22,163,74,0.08);
}
.avw-banner-err {
  border-color: rgba(220,38,38,0.45);
  color: var(--dsw-alias-state-error-primary, #dc2626);
  background: rgba(220,38,38,0.08);
}
.avw-banner-warn {
  border-color: rgba(217,119,6,0.45);
  color: var(--dsw-alias-state-warn-label, #d97706);
  background: rgba(217,119,6,0.08);
}
.avw-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  min-height: 32px;
}
.avw-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.08));
  flex-shrink: 0;
}
.avw-seg-btn {
  height: 26px;
  padding: 0 11px;
  border-radius: 6px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #4b5563);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
}
.avw-seg-btn:hover {
  color: var(--dsw-alias-label-primary, #111827);
}
.avw-seg-btn.is-active {
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-state-business-primary, #2563eb);
  box-shadow: 0 1px 2px rgba(0,0,0,0.08);
  font-weight: 600;
}
.avw-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-wrap: nowrap;
  flex: 1 1 auto;
  overflow-x: auto;
  max-width: 100%;
  scrollbar-width: none;
  min-width: 0;
}
.avw-tabs::-webkit-scrollbar {
  display: none;
}
.avw-tab {
  position: relative;
  height: 34px;
  padding: 0 9px;
  border: 0;
  border-bottom: 2px solid transparent;
  border-radius: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #4b5563);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: color 0.14s ease, border-color 0.14s ease;
}
.avw-tab:hover {
  color: var(--dsw-alias-label-primary, #111827);
}
.avw-tab.is-active {
  color: var(--dsw-alias-state-business-primary, #2563eb);
  border-bottom-color: var(--dsw-alias-state-business-primary, #2563eb);
  font-weight: 600;
}
.avw-split {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}
.avw-pane {
  flex: 1;
  min-height: 0;
  border: 1px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3, rgba(128,128,128,0.2)));
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03)));
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
@media (max-width: 1120px) {
  .avw-split {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .avw-split > .avw-pane {
    min-height: 0;
  }
  .avw-split > .avw-ref-pane {
    flex: 0 0 auto;
  }
  .avw-split > .avw-ref-pane .avw-pane-body {
    box-sizing: border-box;
    flex: 0 0 auto;
    height: calc(1.6em * 3 + 8px);
    max-height: calc(1.6em * 3 + 8px);
    line-height: 1.6;
    padding: 4px 12px;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }
  .avw-split > .avw-editor-pane {
    flex: 1;
    min-height: 0;
  }
}
.avw-pane-head {
  flex-shrink: 0;
  min-height: 36px;
  padding: 4px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.16));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  background: var(--dsw-alias-bg-base, rgba(255,255,255,0.65));
}
.avw-pane-head.is-tabs {
  padding: 0 8px 0 4px;
  flex-wrap: nowrap;
}
.avw-pane-body {
  flex: 1;
  min-height: 0;
  padding: 14px 18px;
  overflow-y: auto;
  font-size: 14.5px;
  line-height: 1.9;
  white-space: pre-wrap;
  word-break: break-word;
}
.avw-textarea {
  flex: 1;
  min-height: 0;
  width: 100%;
  padding: 14px 18px;
  border: 0;
  outline: none;
  resize: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 14.5px;
  line-height: 1.9;
  box-sizing: border-box;
}
.avw-textarea:focus {
  box-shadow: inset 0 0 0 1.5px rgba(37,99,235,0.28);
}
.avw-diff-del {
  background: rgba(239,68,68,0.12);
  color: var(--dsw-alias-state-error-primary, #b91c1c);
  text-decoration: line-through;
  text-decoration-color: rgba(185,28,28,0.55);
  border-radius: 3px;
  padding: 0 2px;
}
.avw-diff-ins {
  background: rgba(16,185,129,0.14);
  color: var(--dsw-alias-state-success-primary, #15803d);
  border-radius: 3px;
  padding: 0 2px;
  font-weight: 500;
}
.avw-diff-mark {
  display: inline;
  border-radius: 4px;
  transition: background 0.14s ease, box-shadow 0.14s ease;
}
.avw-diff-mark.is-focus {
  background: rgba(245,158,11,0.18);
  box-shadow: 0 0 0 1.5px rgba(217,119,6,0.65);
}
.avw-footer {
  flex-shrink: 0;
  border-top: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.2));
  background: var(--dsw-alias-bg-base, #ffffff);
  padding: 8px 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}
.avw-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}
.avw-confirm-box {
  border: 1px solid rgba(22,163,74,0.4);
  background: rgba(22,163,74,0.08);
  border-radius: 10px;
  padding: 10px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 12px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}
.avw-confirm-info {
  flex: 1 1 220px;
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}
.avw-confirm-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}
.avw-confirm-btns {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.avw-card {
  flex-shrink: 0;
  border: 1px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3, rgba(128,128,128,0.25)));
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03)));
  border-radius: 10px;
  padding: 9px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
}
.avw-card > * {
  min-width: 0;
  max-width: 100%;
}
.avw-empty {
  padding: 40px 24px;
  text-align: center;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  font-size: 13px;
}
.avw-hint {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
}
.avw-history-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.18));
  font-size: 12px;
}
.avw-follow-embedded {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.avw-follow-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  scroll-behavior: smooth;
}
.avw-follow-row {
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr);
  gap: 10px;
  align-items: flex-start;
  padding: 9px 12px;
  border-left: 3px solid transparent;
  border-radius: 8px;
  transition: background 0.15s ease, opacity 0.15s ease, border-color 0.15s ease;
}
.avw-follow-row.is-past {
  opacity: 0.8;
}
.avw-follow-row.is-future {
  opacity: 0.72;
}
.avw-follow-row:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.08));
  opacity: 1;
}
.avw-follow-row.is-active {
  border-left-color: var(--dsw-alias-state-business-primary, #2563eb);
  background: rgba(37,99,235,0.11);
  opacity: 1;
}
.avw-follow-time-col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding-top: 2px;
}
.avw-follow-time {
  border: 1px solid transparent;
  background: rgba(128,128,128,0.1);
  color: var(--dsw-alias-label-secondary, #4b5563);
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 18px;
  padding: 1px 6px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
}
.avw-follow-row.is-active .avw-follow-time {
  background: var(--dsw-alias-state-business-primary, #2563eb);
  color: #ffffff;
  font-weight: 600;
}
.avw-follow-edited-dot {
  font-size: 10px;
  color: var(--dsw-alias-state-success-primary, #16a34a);
  font-weight: 600;
}
.avw-follow-text {
  font-size: 15px;
  line-height: 1.75;
  white-space: pre-wrap;
  word-break: break-word;
  border-radius: 6px;
  padding: 1px 4px;
}
.avw-follow-row.is-active .avw-follow-text {
  font-weight: 500;
}
.avw-follow-text.is-editable {
  cursor: text;
}
.avw-follow-text.is-editable:hover {
  background: rgba(128,128,128,0.06);
}
.avw-follow-textarea {
  width: 100%;
  min-height: 52px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-state-business-primary, #2563eb);
  background: var(--dsw-alias-bg-base, #ffffff);
  color: inherit;
  font: inherit;
  font-size: 15px;
  line-height: 1.7;
  resize: vertical;
  outline: none;
  box-sizing: border-box;
}
.avw-select {
  height: 26px;
  max-width: 190px;
  min-width: 0;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.28));
  background: var(--dsw-alias-bg-base, #ffffff);
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-overflow: ellipsis;
}
.avw-diff-nav {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 3px 2px 8px;
  border-radius: 7px;
  border: 1px solid rgba(217,119,6,0.32);
  background: rgba(245,158,11,0.08);
  flex-shrink: 0;
}
.avw-diff-nav-count {
  font-size: 11px;
  font-weight: 600;
  color: var(--dsw-alias-state-warn-label, #b45309);
  margin-right: 3px;
  white-space: nowrap;
}
.avw-diff-nav-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-state-warn-label, #b45309);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.avw-diff-nav-btn:hover {
  background: rgba(217,119,6,0.16);
}
.avw-input {
  height: 28px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.28));
  background: var(--dsw-alias-bg-base, #ffffff);
  color: inherit;
  font: inherit;
  font-size: 12px;
  box-sizing: border-box;
}
.avw-inline-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}
.avw-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(15, 23, 42, 0.42);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.avw-modal {
  width: min(760px, 96vw);
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.25));
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, #1f2937);
  box-shadow: 0 18px 48px rgba(0,0,0,0.22);
  overflow: hidden;
}
.avw-modal.is-wide {
  width: min(900px, 96vw);
}
.avw-modal.is-compact {
  width: min(580px, 96vw);
}
.avw-modal-head {
  flex-shrink: 0;
  padding: 14px 18px;
  border-bottom: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.18));
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.avw-modal-head-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-width: 0;
}
.avw-modal-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.avw-modal-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  min-width: 0;
}
.avw-modal-sub {
  line-height: 1.45;
}
.avw-modal-tabs {
  flex: 0 0 auto;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 18px;
  border-bottom: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.18));
  background: var(--dsw-alias-bg-base, #ffffff);
  overflow-x: auto;
  scrollbar-width: none;
}
.avw-modal-tabs::-webkit-scrollbar {
  display: none;
}
.avw-modal-tabs .avw-tab {
  height: 38px;
  padding: 0 12px;
  font-size: 13px;
  flex-shrink: 0;
}
.avw-modal-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 14px 18px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.avw-modal-foot {
  flex-shrink: 0;
  padding: 12px 18px;
  border-top: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.18));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.avw-modal-foot-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.avw-settings-pane {
  flex-shrink: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.avw-stage-card {
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.22));
  border-radius: 10px;
  padding: 12px;
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03));
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.avw-stage-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.avw-stage-head > strong {
  min-width: 0;
}
.avw-stage-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  font-size: 12px;
  flex-shrink: 0;
  white-space: nowrap;
}
.avw-follow-default-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-width: 0;
}
.avw-check-label {
  display: inline-flex;
  align-items: flex-start;
  gap: 7px;
  cursor: pointer;
  font-size: 12.5px;
  line-height: 1.45;
  min-width: 0;
}
.avw-check-label input[type="checkbox"] {
  flex-shrink: 0;
  width: 15px;
  height: 15px;
  margin: 2px 0 0;
}
.avw-model-chip {
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
  max-width: 100%;
  line-height: 1.4;
  padding: 2px 8px;
}
.avw-cand-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: nowrap;
}
.avw-cand-head .avw-hint {
  flex: 1 1 auto;
  min-width: 0;
  line-height: 1.45;
}
.avw-cand-head .avw-btn {
  flex-shrink: 0;
  white-space: nowrap;
}
.avw-cand-row {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) auto;
  gap: 6px;
  align-items: center;
  min-width: 0;
}
.avw-cand-row .avw-select,
.avw-cand-row .avw-input {
  width: 100%;
  min-width: 0;
  max-width: 100%;
}
.avw-cand-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.avw-stage-params {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
  font-size: 12px;
}
.avw-stage-param {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
@media (max-width: 640px) {
  .avw-cand-row {
    grid-template-columns: 1fr;
  }
}
.avw-mplayer {
  display: none;
}
.avw-more-dot {
  position: relative;
}
.avw-more-dot::after {
  content: '';
  position: absolute;
  top: 5px;
  right: 5px;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary, #2563eb);
}
.avw-more-panel {
  flex-shrink: 0;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.22));
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.04));
  border-radius: 10px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.avw-footer-mobile-btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  width: 100%;
}
.avw-back-btn {
  height: 32px;
  padding: 0 8px 0 4px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.25));
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, #111827);
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
}
@media (max-width: 768px) {
  .avw-shell.is-mobile-list {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
  }
  .avw-shell.is-mobile-list .avw-main {
    display: none;
  }
  .avw-shell.is-mobile-detail {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
  }
  .avw-shell.is-mobile-detail .avw-sidebar {
    display: none;
  }
  .avw-sidebar {
    border-right: 0;
  }
  .avw-side-head {
    padding: 10px 12px;
    gap: 8px;
  }
  .avw-task-list {
    padding: 8px 10px calc(14px + env(safe-area-inset-bottom, 0px));
    gap: 6px;
  }
  .avw-task-item {
    padding: 11px 12px;
    min-height: 58px;
    border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.14));
    background: var(--dsw-alias-bg-base, #ffffff);
  }
  .avw-task-actions {
    opacity: 1;
    gap: 4px;
  }
  .avw-task-action-btn {
    width: 28px;
    height: 28px;
  }
  .avw-icon-btn {
    width: 34px;
    height: 34px;
  }
  .avw-filter-btn {
    height: 32px;
    font-size: 12px;
  }
  .avw-btn {
    min-height: 36px;
    font-size: 13px;
    padding: 0 12px;
  }
  .avw-btn-sm {
    min-height: 30px;
    font-size: 12px;
    padding: 0 9px;
  }
  .avw-main-scroll {
    padding: 8px 10px;
    gap: 6px;
    overflow: hidden;
  }
  .avw-main-scroll.is-mobile-scroll {
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }
  .avw-main-scroll:not(.is-mobile-scroll) > .avw-pane {
    min-height: 0;
    flex: 1;
  }
  .avw-main-scroll:not(.is-mobile-scroll) > .avw-split {
    flex: 1;
    min-height: 0;
  }
  .avw-main-scroll:not(.is-mobile-scroll) > .avw-split > .avw-pane:not(.avw-ref-pane) {
    min-height: 0;
    flex: 1;
  }
  .avw-main-scroll.is-mobile-scroll .avw-pane {
    min-height: 260px;
  }
  .avw-header {
    flex-wrap: nowrap;
    gap: 6px;
  }
  .avw-title-wrap {
    flex: 1;
    flex-wrap: nowrap;
    min-width: 0;
    gap: 6px;
  }
  .avw-title {
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }
  .avw-workflow-hint {
    display: none;
  }
  .avw-audio-bar {
    padding: 4px 10px 6px;
  }
  .avw-audio-row {
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
  }
  .avw-audio-el {
    display: none;
  }
  .avw-audio-desktop-ctrl {
    display: none !important;
  }
  .avw-mplayer {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 100%;
  }
  .avw-mplayer-range {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 18px;
    margin: 0;
    padding: 0;
    background: transparent;
    cursor: pointer;
    touch-action: none;
  }
  .avw-mplayer-range:focus {
    outline: none;
  }
  .avw-mplayer-range::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 999px;
    background: linear-gradient(
      to right,
      var(--dsw-alias-state-business-primary, #2563eb) var(--avw-pct, 0%),
      rgba(128,128,128,0.22) var(--avw-pct, 0%)
    );
  }
  .avw-mplayer-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 13px;
    height: 13px;
    margin-top: -4.5px;
    border-radius: 999px;
    background: var(--dsw-alias-state-business-primary, #2563eb);
    border: 2px solid var(--dsw-alias-bg-base, #ffffff);
    box-shadow: 0 1px 3px rgba(0,0,0,0.24);
  }
  .avw-mplayer-range::-moz-range-track {
    height: 4px;
    border-radius: 999px;
    background: rgba(128,128,128,0.22);
  }
  .avw-mplayer-range::-moz-range-progress {
    height: 4px;
    border-radius: 999px;
    background: var(--dsw-alias-state-business-primary, #2563eb);
  }
  .avw-mplayer-range::-moz-range-thumb {
    width: 13px;
    height: 13px;
    border-radius: 999px;
    background: var(--dsw-alias-state-business-primary, #2563eb);
    border: 2px solid var(--dsw-alias-bg-base, #ffffff);
    box-shadow: 0 1px 3px rgba(0,0,0,0.24);
  }
  .avw-mplayer-row {
    display: flex;
    align-items: center;
    gap: 5px;
    min-height: 30px;
  }
  .avw-mplayer-play {
    width: 30px;
    height: 30px;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: var(--dsw-alias-button-primary-fill, #111827);
    color: var(--dsw-alias-label-primary-foreground, #ffffff);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }
  .avw-mplayer-seek {
    height: 26px;
    padding: 0 6px;
    border-radius: 6px;
    border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.24));
    background: transparent;
    color: var(--dsw-alias-label-secondary, #4b5563);
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    flex-shrink: 0;
    white-space: nowrap;
  }
  .avw-mplayer-time {
    font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 10.5px;
    color: var(--dsw-alias-label-tertiary, #6b7280);
    white-space: nowrap;
    margin-left: 2px;
    font-variant-numeric: tabular-nums;
  }
  .avw-mplayer-right {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .avw-mplayer-pill {
    height: 26px;
    padding: 0 8px;
    border-radius: 6px;
    border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.24));
    background: transparent;
    color: var(--dsw-alias-label-secondary, #4b5563);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .avw-mplayer-pill.is-accent {
    background: var(--dsw-alias-state-business-primary, #2563eb);
    border-color: transparent;
    color: #ffffff;
  }
  .avw-mplayer-pill.is-dark {
    background: var(--dsw-alias-button-primary-fill, #111827);
    border-color: transparent;
    color: var(--dsw-alias-label-primary-foreground, #ffffff);
  }
  .avw-seek-btn {
    height: 28px;
    padding: 0 10px;
    font-size: 12px;
  }
  .avw-speed-btn {
    height: 26px;
    padding: 0 8px;
    font-size: 11.5px;
  }
  .avw-toolbar {
    gap: 4px;
    min-height: 0;
  }
  .avw-seg {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    width: 100%;
  }
  .avw-seg-btn {
    height: 30px;
    padding: 0 6px;
    font-size: 12px;
  }
  .avw-pane-head {
    min-height: 34px;
    padding: 4px 8px;
    gap: 6px;
  }
  .avw-follow-head {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .avw-follow-head::-webkit-scrollbar {
    display: none;
  }
  .avw-estimated-hint {
    display: none;
  }
  .avw-tab {
    height: 38px;
    padding: 0 10px;
    font-size: 12.5px;
  }
  .avw-pane-body {
    padding: 12px;
    font-size: 15px;
    line-height: 1.8;
  }
  .avw-textarea,
  .avw-follow-textarea,
  .avw-input,
  .avw-select {
    font-size: 16px;
  }
  .avw-textarea {
    padding: 12px;
    line-height: 1.75;
  }
  .avw-select {
    height: 36px;
    max-width: 100%;
    min-width: 0;
  }
  .avw-card .avw-inline-ctrl,
  .avw-banner .avw-inline-ctrl {
    display: flex;
    width: 100%;
    min-width: 0;
    max-width: 100%;
  }
  .avw-card .avw-select,
  .avw-banner .avw-select {
    width: 100%;
    max-width: 100%;
    min-width: 0;
  }
  .avw-card,
  .avw-banner {
    overflow: hidden;
  }
  .avw-banner .avw-hint,
  .avw-card .avw-hint {
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .avw-input {
    height: 38px;
  }
  .avw-follow-list {
    padding: 4px 6px 10px;
    -webkit-overflow-scrolling: touch;
  }
  .avw-follow-row {
    grid-template-columns: 58px minmax(0, 1fr);
    gap: 8px;
    padding: 8px 8px;
  }
  .avw-follow-time {
    padding: 3px 6px;
    font-size: 11px;
  }
  .avw-follow-text {
    font-size: 15.5px;
    line-height: 1.7;
  }
  .avw-footer {
    padding: 8px 10px calc(8px + env(safe-area-inset-bottom, 0px));
    gap: 6px;
  }
  .avw-footer-mobile-btns .avw-btn {
    height: 40px;
    font-size: 14px;
    font-weight: 500;
  }
  .avw-confirm-box {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    overflow: hidden;
  }
  .avw-confirm-info {
    flex: 0 0 auto;
  }
  .avw-confirm-actions {
    flex-direction: column;
    align-items: stretch;
    width: 100%;
  }
  .avw-confirm-actions .avw-inline-ctrl {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    width: 100%;
    min-width: 0;
    gap: 4px;
  }
  .avw-confirm-actions .avw-select {
    width: 100%;
    max-width: 100%;
    min-width: 0;
  }
  .avw-confirm-btns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    width: 100%;
  }
  .avw-confirm-btns .avw-btn {
    width: 100%;
    height: 38px;
    justify-content: center;
    font-size: 13.5px;
  }
  .avw-modal-backdrop {
    align-items: flex-end;
    padding: 0;
  }
  .avw-modal {
    width: 100%;
    max-width: 100%;
    max-height: 88vh;
    max-height: 88dvh;
    border-radius: 16px 16px 0 0;
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
  .avw-modal.is-wide,
  .avw-modal.is-compact {
    width: 100%;
  }
  .avw-modal-head,
  .avw-modal-body,
  .avw-modal-foot {
    padding-left: 14px;
    padding-right: 14px;
  }
  .avw-modal-head {
    padding-top: 12px;
    padding-bottom: 10px;
  }
  .avw-modal-head-actions .avw-btn-sm {
    min-height: 30px;
    padding: 0 9px;
    font-size: 12px;
    white-space: nowrap;
  }
  .avw-modal-tabs {
    padding: 0 14px;
  }
  .avw-modal-tabs .avw-tab {
    height: 40px;
    padding: 0 12px;
    font-size: 13px;
  }
  .avw-modal-foot .avw-hint {
    flex: 1 1 120px;
    min-width: 0;
    overflow-wrap: break-word;
  }
  .avw-modal-foot-asr .avw-hint {
    flex-basis: 100%;
  }
  .avw-modal-foot-asr .avw-btn {
    margin-left: auto;
  }
  .avw-follow-default-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .avw-follow-default-row .avw-model-chip,
  .avw-follow-default-row .avw-hint {
    margin-left: 22px;
    max-width: calc(100% - 22px);
  }
  .avw-cand-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    padding: 10px;
    border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.18));
    border-radius: 8px;
    background: var(--dsw-alias-bg-base, #ffffff);
  }
  .avw-cand-actions {
    justify-content: flex-end;
    gap: 6px;
  }
  .avw-stage-params {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 10px;
  }
  .avw-stage-param {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  .avw-stage-param .avw-input {
    width: 100% !important;
  }
}

.avw-icon-btn.has-badge {
  position: relative;
}
.avw-icon-badge {
  position: absolute;
  top: 1px;
  right: 1px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 999px;
  background: var(--dsw-alias-state-warn-label, #d97706);
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  line-height: 14px;
  text-align: center;
  pointer-events: none;
}
.avw-suspect-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.avw-suspect-card {
  border: 1px solid var(--dsw-alias-border-l2);
  border-left: 3px solid var(--dsw-alias-state-warn-label, #d97706);
  border-radius: 8px;
  padding: 9px 11px;
  background: var(--dsw-alias-bg-layer-2);
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  line-height: 1.5;
}
.avw-suspect-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.avw-suspect-tag {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(217, 119, 6, 0.14);
  color: var(--dsw-alias-state-warn-label, #d97706);
}
.avw-suspect-tag.is-guard {
  background: rgba(220, 38, 38, 0.12);
  color: var(--dsw-alias-state-error-primary, #dc2626);
}
.avw-suspect-snippet {
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  word-break: break-word;
}
.avw-suspect-reason {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.avw-lx-form {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  padding: 10px 12px;
  background: var(--dsw-alias-bg-layer-2);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.avw-lx-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.avw-lx-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.avw-lx-row {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  padding: 8px 10px;
  background: var(--dsw-alias-bg-layer-1);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.avw-lx-main {
  min-width: 0;
  flex: 1 1 200px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.avw-lx-term {
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  word-break: break-word;
}
.avw-lx-meta {
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.avw-lx-actions {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-shrink: 0;
}
@media (max-width: 768px) {
  .avw-lx-grid {
    grid-template-columns: 1fr;
  }
  .avw-lx-row {
    align-items: stretch;
    flex-direction: column;
  }
  .avw-lx-actions {
    justify-content: flex-end;
  }
}
`

    function countNormChars(str) {
      return String(str ?? '').replace(/[\s\p{P}\p{S}]+/gu, '').length
    }

    function formatDuration(sec) {
      if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return ''
      const s = Math.floor(sec)
      const hPart = Math.floor(s / 3600)
      const mPart = Math.floor((s % 3600) / 60)
      const sPart = s % 60
      if (hPart > 0) return `${hPart}:${String(mPart).padStart(2, '0')}:${String(sPart).padStart(2, '0')}`
      return `${mPart}:${String(sPart).padStart(2, '0')}`
    }

    function formatShortTime(iso) {
      if (!iso) return ''
      const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso))
      if (m) return `${m[2]}-${m[3]} ${m[4]}:${m[5]}`
      return String(iso).slice(0, 16).replace('T', ' ')
    }

    function formatTimecode(sec) {
      const s = Math.max(0, Math.floor(Number(sec) || 0))
      const hPart = Math.floor(s / 3600)
      const mPart = Math.floor((s % 3600) / 60)
      const sPart = s % 60
      if (hPart > 0) return `${hPart}:${String(mPart).padStart(2, '0')}:${String(sPart).padStart(2, '0')}`
      return `${String(mPart).padStart(2, '0')}:${String(sPart).padStart(2, '0')}`
    }

    /**
     * Slice token-diff segments aligned to `textB` (e.g. proofread draft) onto a sentence's
     * character range `[startChar, endChar]` so inline changes render inside each glowing row.
     */
    function sliceDiffSegmentsForRange(diffObj, startChar, endChar) {
      if (!diffObj || !Array.isArray(diffObj.segments)) return null
      const out = []
      let cursor = 0
      let hasDiff = false
      for (const seg of diffObj.segments) {
        const bStr = seg.op === 'eq' ? String(seg.text ?? '') : String(seg.b ?? '')
        const segStart = cursor
        const segEnd = cursor + bStr.length
        if (seg.op === 'del') {
          if (segStart >= startChar && segStart < endChar) {
            out.push({ op: 'del', a: seg.a, b: '' })
            hasDiff = true
          }
          continue
        }
        const ovStart = Math.max(segStart, startChar)
        const ovEnd = Math.min(segEnd, endChar)
        if (ovEnd > ovStart) {
          const slice = bStr.slice(ovStart - segStart, ovEnd - segStart)
          if (seg.op === 'eq') {
            out.push({ op: 'eq', text: slice })
          } else {
            out.push({ op: seg.op, a: ovStart === segStart ? seg.a : '', b: slice })
            hasDiff = true
          }
        }
        cursor = segEnd
      }
      return { hasDiff, segments: out }
    }

    function splitTextClientFallback(rawText, durationSec) {
      const input = String(rawText ?? '')
      if (!input.trim()) return []
      const parts = input.split(/(?<=[。！？!?；;\n])/).filter(Boolean)
      const total = parts.reduce((acc, p) => acc + Math.max(1, countNormChars(p)), 0)
      const dur = Math.max(1, Number(durationSec) || 60)
      let cur = 0
      return parts.map((raw, index) => {
        const w = Math.max(1, countNormChars(raw))
        const startSec = Number(((cur / total) * dur).toFixed(3))
        cur += w
        const endSec = Number(((cur / total) * dur).toFixed(3))
        return { index, startSec, endSec, raw, text: raw.trim() }
      })
    }

    async function apiJson(url, opts) {
      const res = await fetch(url, {
        credentials: 'same-origin',
        headers: opts?.body ? { 'Content-Type': 'application/json' } : undefined,
        ...opts,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data?.ok === false) {
        throw new Error(data?.message || `HTTP ${res.status}`)
      }
      return data
    }

    function unwrapRemote(res, fallbackMessage) {
      if (res && typeof res === 'object' && typeof res.ok === 'boolean') {
        if (res.ok) return { ok: true, value: res.value }
        return {
          ok: false,
          code: res.error?.code,
          message: res.error?.message || fallbackMessage || 'Remote request failed',
        }
      }
      return { ok: true, value: res }
    }

    function findAvNamespace(describeResult) {
      const list = Array.isArray(describeResult?.namespaces) ? describeResult.namespaces : []
      return (
        list.find((n) => n.ns === 'av-transcribe') ||
        list.find((n) => n.ns === 'dsh-av-transcribe') ||
        list.find((n) => typeof n.ns === 'string' && n.ns.includes('av-transcribe')) ||
        null
      )
    }

    function encodeModelValue(provider, model) {
      return `model:${provider}::${model}`
    }

    function decodeLlmChoice(val) {
      if (!val) return null
      if (val === '__follow__') return { mode: 'follow_default' }
      if (val === '__skip__') return { mode: 'skip' }
      if (String(val).startsWith('model:')) {
        const rest = String(val).slice(6)
        const sep = rest.indexOf('::')
        if (sep > 0) {
          const provider = rest.slice(0, sep)
          const model = rest.slice(sep + 2)
          if (provider && model) return { provider, model }
        }
      }
      return null
    }

    function stageToEditable(stage) {
      const s = stage && typeof stage === 'object' ? stage : {}
      const cands = []
      const seen = new Set()
      const push = (provider, model, manual = false) => {
        const p = String(provider ?? '').trim()
        const m = String(model ?? '').trim()
        const key = `${p}/${m}`
        if (p && m && seen.has(key)) return
        if (p && m) seen.add(key)
        cands.push({
          key: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          provider: p,
          model: m,
          manual,
        })
      }
      if (Array.isArray(s.candidates)) {
        for (const c of s.candidates) push(c?.provider, c?.model, false)
      }
      if (s.provider && Array.isArray(s.models)) {
        for (const m of s.models) push(s.provider, m, false)
      }
      return {
        enabled: Boolean(s.enabled),
        followDefault: Boolean(s.followDefault),
        candidates: cands,
        unitMaxChars: Number.isFinite(Number(s.unitMaxChars)) && Number(s.unitMaxChars) >= 200 ? Number(s.unitMaxChars) : 4000,
        maxAttemptsPerModel: Number.isFinite(Number(s.maxAttemptsPerModel)) && Number(s.maxAttemptsPerModel) >= 1 ? Number(s.maxAttemptsPerModel) : 2,
      }
    }

    function formatModelLabel(obj) {
      if (!obj) return ''
      if (obj.stickyKey) return obj.stickyKey
      if (obj.provider && obj.stickyModel) return `${obj.provider}/${obj.stickyModel}`
      if (obj.provider && obj.model) return `${obj.provider}/${obj.model}`
      return obj.stickyModel || obj.model || ''
    }

    function TranscriptIcon() {
      return h(
        'svg',
        {
          width: 16,
          height: 16,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.9,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        h('path', { d: 'M4 6h12' }),
        h('path', { d: 'M4 11h10' }),
        h('path', { d: 'M4 16h6' }),
        h('path', { d: 'M15 16l2.2 2.2L21 14' }),
      )
    }

    function SvgIcon({ size = 14, children }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        ...children,
      )
    }

    const BookIcon = () => h(SvgIcon, { size: 14, children: [
      h('path', { d: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20' }),
      h('path', { d: 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z' }),
    ] })
    const GearIcon = () => h(SvgIcon, { size: 14, children: [
      h('circle', { cx: 12, cy: 12, r: 3 }),
      h('path', { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z' }),
    ] })
    const RefreshIcon = () => h(SvgIcon, { size: 14, children: [
      h('path', { d: 'M21 12a9 9 0 1 1-2.64-6.36' }),
      h('polyline', { points: '21 3 21 9 15 9' }),
    ] })
    const PlusIcon = () => h(SvgIcon, { size: 13, children: [
      h('path', { d: 'M12 5v14' }),
      h('path', { d: 'M5 12h14' }),
    ] })
    const SeekBackIcon = () => h(SvgIcon, { size: 12, children: [
      h('path', { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' }),
      h('path', { d: 'M3 3v5h5' }),
    ] })
    const SeekFwdIcon = () => h(SvgIcon, { size: 12, children: [
      h('path', { d: 'M21 12a9 9 0 1 1-3-6.7L21 8' }),
      h('path', { d: 'M21 3v5h-5' }),
    ] })
    const PlayIcon = () => h('svg', {
      width: 13, height: 13, viewBox: '0 0 24 24', fill: 'currentColor', style: { flexShrink: 0, marginLeft: '1px' },
    }, h('polygon', { points: '6 4 20 12 6 20 6 4' }))
    const PauseIcon = () => h('svg', {
      width: 13, height: 13, viewBox: '0 0 24 24', fill: 'currentColor', style: { flexShrink: 0 },
    }, h('rect', { x: 6, y: 4, width: 4.5, height: 16, rx: 1 }), h('rect', { x: 13.5, y: 4, width: 4.5, height: 16, rx: 1 }))
    const CopyIcon = () => h(SvgIcon, { size: 11, children: [
      h('rect', { x: 9, y: 9, width: 12, height: 12, rx: 2 }),
      h('path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }),
    ] })
    const CheckIcon = () => h(SvgIcon, { size: 11, children: [
      h('polyline', { points: '20 6 9 17 4 12' }),
    ] })
    const KeyboardIcon = () => h(SvgIcon, { size: 13, children: [
      h('rect', { x: 2, y: 5, width: 20, height: 14, rx: 2 }),
      h('path', { d: 'M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 13h10' }),
    ] })
    const ChevronLeftIcon = () => h(SvgIcon, { size: 13, children: [
      h('polyline', { points: '15 18 9 12 15 6' }),
    ] })
    const ChevronRightIcon = () => h(SvgIcon, { size: 13, children: [
      h('polyline', { points: '9 18 15 12 9 6' }),
    ] })
    const MoreIcon = () => h(SvgIcon, { size: 15, children: [
      h('circle', { cx: 5, cy: 12, r: 1.4 }),
      h('circle', { cx: 12, cy: 12, r: 1.4 }),
      h('circle', { cx: 19, cy: 12, r: 1.4 }),
    ] })
    const PencilIcon = () => h(SvgIcon, { size: 12, children: [
      h('path', { d: 'M12 20h9' }),
      h('path', { d: 'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z' }),
    ] })
    const TrashIcon = () => h(SvgIcon, { size: 12, children: [
      h('polyline', { points: '3 6 5 6 21 6' }),
      h('path', { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' }),
      h('path', { d: 'M10 11v6M14 11v6' }),
      h('path', { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' }),
    ] })

    function createPanel(ctx, t) {
      return function AvWorkbenchPanel(props) {
        const [isMobile, setIsMobile] = useState(() =>
          typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            ? window.matchMedia('(max-width: 768px)').matches
            : false,
        )
        const [mobileShowDetail, setMobileShowDetail] = useState(false)
        const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
        const [loadingList, setLoadingList] = useState(true)
        const [outputRootConfigured, setOutputRootConfigured] = useState(true)
        const [tasks, setTasks] = useState([])
        const [filter, setFilter] = useState('all')
        const [selectedId, setSelectedId] = useState(null)
        const [detail, setDetail] = useState(null)
        const [loadingDetail, setLoadingDetail] = useState(false)
        const [errorMsg, setErrorMsg] = useState(null)
        const [notice, setNotice] = useState(null) // { kind: 'ok'|'err'|'warn', text }

        // Editor state
        const [editorText, setEditorText] = useState('')
        const [savedText, setSavedText] = useState('')
        const [editorBase, setEditorBase] = useState('draft') // 'human' | 'draft' | 'primary'
        const [savingDraft, setSavingDraft] = useState(false)
        const [confirming, setConfirming] = useState(false)
        const [pendingConfirm, setPendingConfirm] = useState(null) // null | 'editor' | 'raw'
        const [pendingReopen, setPendingReopen] = useState(false)
        const [reopening, setReopening] = useState(false)
        const [pendingSwitchId, setPendingSwitchId] = useState(null)
        const [pendingReplaceSource, setPendingReplaceSource] = useState(null)

        // View tabs
        const [viewMode, setViewMode] = useState('follow') // 'follow' | 'split' | 'edit' | 'diff'
        const [refTab, setRefTab] = useState('proofreadDiff') // 'proofreadDiff' | 'suspects' | 'humanDiff' | 'primary' | 'draft' | 'versionsDiff'
        const [doneTab, setDoneTab] = useState('transcriptMd')
        const [humanDiffBase, setHumanDiffBase] = useState('draft') // 'draft' | 'primary'
        const [activeDiffIdx, setActiveDiffIdx] = useState(0)
        const [copiedKey, setCopiedKey] = useState(null)

        // Audio state
        const audioRef = useRef(null)
        const diffContainerRef = useRef(null)
        const followListRef = useRef(null)
        const programmaticScrollRef = useRef(0)
        const [playbackRate, setPlaybackRate] = useState(1)
        const [isPlaying, setIsPlaying] = useState(false)
        const [currentTime, setCurrentTime] = useState(0)
        const [audioDuration, setAudioDuration] = useState(0)
        const [timeOffset, setTimeOffset] = useState(0)
        const [autoFollow, setAutoFollow] = useState(true)
        const [followPausedByScroll, setFollowPausedByScroll] = useState(false)
        const [followOverlay, setFollowOverlay] = useState('ai') // 'clean' | 'ai'
        const [followRows, setFollowRows] = useState([])
        const [editedSentIndices, setEditedSentIndices] = useState(() => new Set())
        const [editingSentIdx, setEditingSentIdx] = useState(null)
        const [editingSentDraft, setEditingSentDraft] = useState('')

        // LLM selection & settings modal state
        const [llmOptions, setLlmOptions] = useState(null)
        const [loadingLlmOptions, setLoadingLlmOptions] = useState(false)
        const [reproofreadChoice, setReproofreadChoice] = useState('')
        const [confirmFormatChoice, setConfirmFormatChoice] = useState('')
        const [reformatChoice, setReformatChoice] = useState('')
        const [reproofreading, setReproofreading] = useState(false)
        const [reformatting, setReformatting] = useState(false)
        const [settingsOpen, setSettingsOpen] = useState(false)
        const [settingsTab, setSettingsTab] = useState('llm')
        const [settingsLoading, setSettingsLoading] = useState(false)
        const [settingsSaving, setSettingsSaving] = useState(false)
        const [settingsWritable, setSettingsWritable] = useState(false)
        const [settingsNs, setSettingsNs] = useState(null)
        const [settingsRevision, setSettingsRevision] = useState(undefined)
        const [settingsFullVal, setSettingsFullVal] = useState(null)
        const [settingsError, setSettingsError] = useState(null)
        const [settingsDraft, setSettingsDraft] = useState(null) // { proofread, format }

        // Phase 2: Proofread version A/B diff & New Task modal state
        const [verBaseId, setVerBaseId] = useState('primary')
        const [verTargetId, setVerTargetId] = useState('current')
        const [verDiffData, setVerDiffData] = useState(null)
        const [verDiffLoading, setVerDiffLoading] = useState(false)
        const [verDiffError, setVerDiffError] = useState(null)
        const [newTaskOpen, setNewTaskOpen] = useState(false)
        const [newTaskTab, setNewTaskTab] = useState('transcribe') // 'transcribe' | 'import'
        const [asrOptions, setAsrOptions] = useState(null)
        const [newTaskForm, setNewTaskForm] = useState({
          source: '',
          primaryProfile: '',
          language: '',
          termsPath: '',
          until: 'proofread',
          proofreadChoice: '',
          forceNew: false,
        })
        const [importForm, setImportForm] = useState({
          title: '',
          filename: '',
          text: '',
          audioSource: '',
          termsPath: '',
          runProofread: true,
          proofreadChoice: '',
          audioFile: null,
        })
        const [importProgress, setImportProgress] = useState(null)
        const [newTaskSubmitting, setNewTaskSubmitting] = useState(false)
        const [newTaskError, setNewTaskError] = useState(null)
        const [subProbeState, setSubProbeState] = useState({ source: '', loading: false, tracks: null, extractingIdx: null, note: null })
        const importDraftFileRef = useRef(null)
        const importAudioFileRef = useRef(null)

        // Calibration lexicon modal state
        const [lexiconOpen, setLexiconOpen] = useState(false)
        const [lexiconTab, setLexiconTab] = useState('active') // 'active' | 'candidate'
        const [lexiconData, setLexiconData] = useState({ outputRootConfigured: true, entries: [], stats: { total: 0, activeCount: 0, candidateCount: 0, mappingCount: 0 } })
        const [lexiconLoading, setLexiconLoading] = useState(false)
        const [lexiconSaving, setLexiconSaving] = useState(false)
        const [lexiconError, setLexiconError] = useState(null)
        const [lexiconNotice, setLexiconNotice] = useState(null)
        const [lexiconQuery, setLexiconQuery] = useState('')
        const [lexiconForm, setLexiconForm] = useState({ id: '', correct: '', wrong: '', note: '' })
        const [lexiconImportOpen, setLexiconImportOpen] = useState(false)
        const [lexiconImportText, setLexiconImportText] = useState('')

        // Task rename & delete modal state
        const [renameTarget, setRenameTarget] = useState(null)
        const [renameValue, setRenameValue] = useState('')
        const [renameSubmitting, setRenameSubmitting] = useState(false)
        const [renameError, setRenameError] = useState(null)
        const [deleteTarget, setDeleteTarget] = useState(null)
        const [deleteSubmitting, setDeleteSubmitting] = useState(false)
        const [deleteError, setDeleteError] = useState(null)
        const [resuming, setResuming] = useState(false)

        const dirty = editorText !== savedText
        const detailReqIdRef = useRef(0)
        const selectedIdRef = useRef(selectedId)
        selectedIdRef.current = selectedId
        const dirtyRef = useRef(dirty)
        dirtyRef.current = dirty
        const detailRef = useRef(detail)
        detailRef.current = detail
        const editingSentIdxRef = useRef(editingSentIdx)
        editingSentIdxRef.current = editingSentIdx
        const editedSentCountRef = useRef(0)
        editedSentCountRef.current = editedSentIndices.size
        const sentEditCancelRef = useRef(false)
        const lexiconReqIdRef = useRef(0)

        const loadLlmOptions = useCallback(async ({ refresh = false } = {}) => {
          setLoadingLlmOptions(true)
          try {
            const res = await apiJson(`${API}/llm-options${refresh ? '?refresh=1' : ''}`)
            setLlmOptions(res)
            return res
          } catch {
            return null
          } finally {
            setLoadingLlmOptions(false)
          }
        }, [])

        const loadSettingsDoc = useCallback(async (opts = null) => {
          if (!ctx.remote?.settings?.describe) {
            setSettingsWritable(false)
            setSettingsNs(null)
            const fallbackCfg = opts?.config || llmOptions?.config || {}
            setSettingsDraft({
              proofread: stageToEditable(fallbackCfg.proofread),
              format: stageToEditable(fallbackCfg.format),
            })
            return
          }
          setSettingsLoading(true)
          setSettingsError(null)
          try {
            const descRes = unwrapRemote(await ctx.remote.settings.describe(), 'Failed to load settings')
            if (!descRes.ok) {
              setSettingsError(descRes.message)
              return
            }
            const desc = descRes.value && typeof descRes.value === 'object' ? descRes.value : {}
            setSettingsWritable(Boolean(desc?.writable))
            const entry = findAvNamespace(desc)
            if (!entry) {
              setSettingsNs(null)
              setSettingsError(t('llm.settingsNsMissing'))
              return
            }
            setSettingsNs(entry.ns)
            setSettingsRevision(entry.revision)
            const val = entry.value && typeof entry.value === 'object' ? entry.value : {}
            setSettingsFullVal(val)
            setSettingsDraft({
              proofread: stageToEditable(val.proofread),
              format: stageToEditable(val.format),
            })
          } catch (err) {
            setSettingsError(String(err?.message ?? err))
          } finally {
            setSettingsLoading(false)
          }
        }, [llmOptions, t])

        const openSettingsModal = async ({ tab = 'llm' } = {}) => {
          setSettingsTab(tab)
          setSettingsOpen(true)
          setSettingsError(null)
          const opts = await loadLlmOptions({ refresh: false })
          await loadSettingsDoc(opts)
        }

        const handleSaveSettings = async () => {
          if (!settingsDraft || !settingsNs || !ctx.remote?.settings?.replace) return
          setSettingsSaving(true)
          setSettingsError(null)
          try {
            const serializeStage = (st) => ({
              enabled: Boolean(st.enabled),
              followDefault: Boolean(st.followDefault),
              candidates: (st.candidates || [])
                .map((c) => ({ provider: String(c.provider || '').trim(), model: String(c.model || '').trim() }))
                .filter((c) => c.provider && c.model),
              provider: '',
              models: [],
              unitMaxChars: Math.max(200, Math.floor(Number(st.unitMaxChars) || 4000)),
              maxAttemptsPerModel: Math.min(5, Math.max(1, Math.floor(Number(st.maxAttemptsPerModel) || 2))),
            })
            const payload = {
              ...(settingsFullVal || {}),
              proofread: serializeStage(settingsDraft.proofread),
              format: serializeStage(settingsDraft.format),
            }
            const repRes = unwrapRemote(
              await ctx.remote.settings.replace(settingsNs, payload, settingsRevision),
              'Failed to save settings',
            )
            if (!repRes.ok) {
              if (repRes.code === 'settings/conflict' || /conflict|revision/i.test(repRes.message)) {
                await loadSettingsDoc()
                setSettingsError(t('llm.settingsConflict'))
              } else {
                setSettingsError(repRes.message)
              }
              return
            }
            setSettingsRevision(repRes.value?.revision)
            setSettingsFullVal(payload)
            await loadLlmOptions({ refresh: false })
            setSettingsOpen(false)
            setNotice({ kind: 'ok', text: t('llm.settingsSaved') })
          } catch (err) {
            setSettingsError(String(err?.message ?? err))
          } finally {
            setSettingsSaving(false)
          }
        }

        useEffect(() => {
          if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
          const mq = window.matchMedia('(max-width: 768px)')
          const onChange = (ev) => setIsMobile(Boolean(ev.matches))
          setIsMobile(mq.matches)
          if (typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', onChange)
            return () => mq.removeEventListener('change', onChange)
          }
          if (typeof mq.addListener === 'function') {
            mq.addListener(onChange)
            return () => mq.removeListener(onChange)
          }
          return undefined
        }, [])

        useEffect(() => {
          void loadLlmOptions({ refresh: false })
        }, [loadLlmOptions])

        const openNewTaskModal = async () => {
          setNewTaskError(null)
          setImportProgress(null)
          setSubProbeState({ source: '', loading: false, tracks: null, extractingIdx: null, note: null })
          setNewTaskOpen(true)
          const [asrRes] = await Promise.all([
            apiJson(`${API}/asr-options`).catch((err) => ({ ok: false, error: String(err?.message ?? err), profiles: [] })),
            loadLlmOptions({ refresh: false }),
          ])
          setAsrOptions(asrRes)
          if (asrRes && Array.isArray(asrRes.profiles)) {
            setNewTaskForm((prev) => ({
              ...prev,
              primaryProfile: prev.primaryProfile || asrRes.defaults?.primaryProfile || asrRes.profiles.find((p) => p.enabled)?.id || '',
            }))
          }
        }

        const handleStartNewTask = async () => {
          const source = newTaskForm.source.trim()
          if (!source) {
            setNewTaskError(t('newTask.source'))
            return
          }
          setNewTaskSubmitting(true)
          setNewTaskError(null)
          try {
            const proofreadOverride = newTaskForm.until === 'proofread' ? decodeLlmChoice(newTaskForm.proofreadChoice) : null
            const res = await apiJson(`${API}/start`, {
              method: 'POST',
              body: JSON.stringify({
                source,
                ...(newTaskForm.primaryProfile ? { primaryProfile: newTaskForm.primaryProfile } : {}),
                ...(newTaskForm.language.trim() ? { language: newTaskForm.language.trim() } : {}),
                ...(newTaskForm.termsPath.trim() ? { termsPath: newTaskForm.termsPath.trim() } : {}),
                until: newTaskForm.until,
                forceNew: Boolean(newTaskForm.forceNew),
                ...(proofreadOverride ? { proofreadOverride } : {}),
              }),
            })
            setNewTaskOpen(false)
            setNewTaskForm((prev) => ({ ...prev, source: '', termsPath: '', forceNew: false }))
            await loadList({ silent: true })
            if (res.task_id) {
              setSelectedId(res.task_id)
              setMobileMoreOpen(false)
              setMobileShowDetail(true)
              await loadDetail(res.task_id, { silent: false, preserveEditor: false })
            }
            setNotice({
              kind: 'ok',
              text: res.status === 'existing_unconfirmed' ? t('newTask.reused') : t('newTask.created'),
            })
          } catch (err) {
            setNewTaskError(String(err?.message ?? err))
          } finally {
            setNewTaskSubmitting(false)
          }
        }

        const detectImportPreview = (text, filename) => {
          const raw = String(text ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
          if (!raw.trim()) return null
          const ext = String(filename ?? '').trim().toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? ''
          if (ext === '.vtt' || /^WEBVTT(?:\s|$)/i.test(raw.trim())) {
            const count = (raw.match(/-->/g) || []).length
            return { format: 'vtt', count }
          }
          if (ext === '.srt' || /^\s*(?:\d+\s*\n)?\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}/m.test(raw)) {
            const count = (raw.match(/-->/g) || []).length
            return { format: 'srt', count }
          }
          if (ext === '.lrc' || /^\s*\[\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\]\S/m.test(raw)) {
            const count = (raw.match(/^\s*\[\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\]/gm) || []).length
            if (count >= 2 || ext === '.lrc') return { format: 'lrc', count }
          }
          const tsMatches = raw.match(/^\s*[\[(]?(?:\d{1,2}:)?\d{2}:\d{2}(?:[.,]\d{1,3})?[\])]?(?:\s*(?:-->|->|–|—|-|~|至)\s*[\[(]?(?:\d{1,2}:)?\d{2}:\d{2}(?:[.,]\d{1,3})?[\])]?)?\s+.+/gm) || []
          if (tsMatches.length >= 2) {
            return { format: 'timestamped_text', count: tsMatches.length }
          }
          return { format: 'plain', count: 0 }
        }

        const formatBytesCompact = (bytes) => {
          const n = Number(bytes || 0)
          if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`
          if (n >= 1024) return `${Math.round(n / 1024)} KB`
          return `${n} B`
        }

        const handlePickImportFile = async (ev) => {
          const file = ev.target.files?.[0]
          ev.target.value = ''
          if (!file) return
          try {
            const content = await file.text()
            const stem = String(file.name || '').replace(/\.[^.]+$/, '').trim()
            setImportForm((prev) => ({
              ...prev,
              filename: file.name || '',
              title: prev.title.trim() ? prev.title : stem,
              text: content,
            }))
            setNewTaskError(null)
          } catch (err) {
            setNewTaskError(String(err?.message ?? err))
          }
        }

        const handlePickImportAudio = (ev) => {
          const file = ev.target.files?.[0]
          ev.target.value = ''
          if (!file) return
          setImportForm((prev) => ({
            ...prev,
            audioFile: file,
            audioSource: '',
          }))
          setNewTaskError(null)
        }

        const handleImportDraft = async () => {
          const text = importForm.text
          if (!String(text ?? '').trim()) {
            setNewTaskError(t('importDraft.textRequired'))
            return
          }
          setNewTaskSubmitting(true)
          setNewTaskError(null)
          setImportProgress(null)
          try {
            const proofreadOverride = importForm.runProofread ? decodeLlmChoice(importForm.proofreadChoice) : null
            const hasUploadFile = Boolean(importForm.audioFile)
            const res = await apiJson(`${API}/import-draft`, {
              method: 'POST',
              body: JSON.stringify({
                title: importForm.title.trim(),
                filename: importForm.filename.trim(),
                text,
                format: 'auto',
                audioSource: hasUploadFile ? '' : importForm.audioSource.trim(),
                termsPath: importForm.termsPath.trim(),
                runProofread: hasUploadFile ? false : Boolean(importForm.runProofread),
                ...(!hasUploadFile && proofreadOverride ? { proofreadOverride } : {}),
              }),
            })
            const taskId = res.task_id
            let audioWarn = null
            let startedProofread = Boolean(res.status === 'running' && importForm.runProofread)

            if (taskId && hasUploadFile && importForm.audioFile) {
              try {
                setImportProgress(t('importDraft.uploadingAudio'))
                const upUrl = `${API}/upload-audio?taskId=${encodeURIComponent(taskId)}&filename=${encodeURIComponent(importForm.audioFile.name || 'audio.bin')}`
                const upResp = await fetch(upUrl, {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'Content-Type': importForm.audioFile.type || 'application/octet-stream' },
                  body: importForm.audioFile,
                })
                const upData = await upResp.json().catch(() => ({}))
                if (!upResp.ok || upData?.ok === false) {
                  throw new Error(upData?.message || `HTTP ${upResp.status}`)
                }
              } catch (upErr) {
                audioWarn = String(upErr?.message ?? upErr)
              }
              if (importForm.runProofread) {
                try {
                  setImportProgress(t('importDraft.startingProofread'))
                  await apiJson(`${API}/reproofread`, {
                    method: 'POST',
                    body: JSON.stringify({
                      taskId,
                      ...(proofreadOverride ? { llmOverride: proofreadOverride } : {}),
                    }),
                  })
                  startedProofread = true
                } catch (prErr) {
                  audioWarn = audioWarn ? `${audioWarn}; ${String(prErr?.message ?? prErr)}` : String(prErr?.message ?? prErr)
                }
              }
            }

            setNewTaskOpen(false)
            setImportProgress(null)
            setImportForm((prev) => ({
              ...prev,
              title: '',
              filename: '',
              text: '',
              audioSource: '',
              termsPath: '',
              audioFile: null,
            }))
            await loadList({ silent: true })
            if (taskId) {
              setSelectedId(taskId)
              setMobileMoreOpen(false)
              setMobileShowDetail(true)
              await loadDetail(taskId, { silent: false, preserveEditor: false })
            }
            if (audioWarn) {
              setNotice({ kind: 'warn', text: `${t('importDraft.audioFailed')}${audioWarn}` })
            } else {
              setNotice({
                kind: 'ok',
                text: startedProofread ? t('importDraft.doneProofreading') : t('importDraft.done'),
              })
            }
          } catch (err) {
            setNewTaskError(String(err?.message ?? err))
          } finally {
            setImportProgress(null)
            setNewTaskSubmitting(false)
          }
        }

        const handleProbeSubtitles = async (sourcePath) => {
          const src = String(sourcePath ?? '').trim()
          if (!src) return
          setNewTaskError(null)
          setSubProbeState({ source: src, loading: true, tracks: null, extractingIdx: null, note: null })
          try {
            const res = await apiJson(`${API}/probe-subtitles`, {
              method: 'POST',
              body: JSON.stringify({ source: src }),
            })
            const tracks = Array.isArray(res.tracks) ? res.tracks : []
            setSubProbeState({ source: src, loading: false, tracks, extractingIdx: null, note: null })
          } catch (err) {
            setSubProbeState({ source: src, loading: false, tracks: null, extractingIdx: null, note: null })
            setNewTaskError(String(err?.message ?? err))
          }
        }

        const handleExtractSubtitleToDraft = async (sourcePath, streamIndex, { switchTab = false } = {}) => {
          const src = String(sourcePath ?? '').trim()
          if (!src) return
          setNewTaskError(null)
          setSubProbeState((prev) => ({ ...prev, extractingIdx: streamIndex, note: null }))
          try {
            const res = await apiJson(`${API}/extract-subtitle`, {
              method: 'POST',
              body: JSON.stringify({ source: src, streamIndex }),
            })
            const cleanBase = src.split(/[\\/]/).pop() || 'video'
            const stem = cleanBase.replace(/\.[^.]+$/, '').trim()
            setImportForm((prev) => ({
              ...prev,
              filename: `${stem}.srt`,
              title: prev.title.trim() ? prev.title : stem,
              text: res.text || '',
              audioSource: src,
              audioFile: null,
            }))
            setSubProbeState((prev) => ({
              ...prev,
              extractingIdx: null,
              note: `${t('sub.extractedOk')} #0:${streamIndex} (${res.cueCount || 0} ${t('importDraft.cueUnit')})`,
            }))
            if (switchTab) {
              setNewTaskTab('import')
            }
          } catch (err) {
            setSubProbeState((prev) => ({ ...prev, extractingIdx: null }))
            setNewTaskError(String(err?.message ?? err))
          }
        }

        const renderSubtitleProbeResult = (sourcePath, { switchTab = false } = {}) => {
          const src = String(sourcePath ?? '').trim()
          if (!src || subProbeState.source !== src) return null
          if (subProbeState.note) {
            return h('div', { className: 'avw-banner avw-banner-ok', style: { marginTop: '4px', padding: '6px 10px', fontSize: '12px' } }, subProbeState.note)
          }
          if (!Array.isArray(subProbeState.tracks)) return null
          if (subProbeState.tracks.length === 0) {
            return h('div', { className: 'avw-hint', style: { marginTop: '4px' } }, t('sub.none'))
          }
          return h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px', padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.22))', background: 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.04))' } },
            subProbeState.tracks.map((tr) => {
              const tags = [
                `#0:${tr.streamIndex}`,
                tr.language || 'und',
                tr.codec,
                tr.isDefault ? t('sub.defaultTag') : '',
                tr.isForced ? t('sub.forcedTag') : '',
                tr.title || '',
              ].filter(Boolean).join(' · ')
              const busy = subProbeState.extractingIdx === tr.streamIndex
              return h(
                'div',
                { key: tr.streamIndex, style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                h('span', { className: 'avw-mono', style: { fontSize: '11.5px', minWidth: 0, overflowWrap: 'anywhere' } }, tags),
                tr.extractable
                  ? h(
                      'button',
                      {
                        className: 'avw-btn avw-btn-sm avw-btn-primary',
                        type: 'button',
                        disabled: newTaskSubmitting || subProbeState.extractingIdx !== null,
                        onClick: () => void handleExtractSubtitleToDraft(src, tr.streamIndex, { switchTab }),
                      },
                      busy ? t('sub.extracting') : switchTab ? t('sub.useForImport') : t('sub.fillDraft'),
                    )
                  : h(
                      'span',
                      { className: 'avw-badge' },
                      tr.reason === 'bitmap_ocr_required' ? t('sub.bitmapHint') : t('sub.unsupportedHint'),
                    ),
              )
            }),
          )
        }

        // Reset version diff selectors when task changes
        useEffect(() => {
          const versions = detail?.proofreadVersions || []
          if (versions.length > 0) {
            setVerBaseId(versions[0].archiveId)
            setVerTargetId(detail?.texts?.draft !== null && detail?.texts?.draft !== undefined ? 'current' : 'primary')
          } else {
            setVerBaseId('primary')
            setVerTargetId('current')
          }
          setVerDiffData(null)
          setVerDiffError(null)
        }, [detail?.task?.task_id, detail?.proofreadVersions?.length])

        // Fetch proofread A/B diff on demand when versionsDiff tab is open
        useEffect(() => {
          const inVerTab = detail?.task?.confirmed ? doneTab === 'versionsDiff' : refTab === 'versionsDiff'
          if (!inVerTab || !selectedId || !verBaseId || !verTargetId) return undefined
          let cancelled = false
          setVerDiffLoading(true)
          setVerDiffError(null)
          apiJson(
            `${API}/proofread-diff?taskId=${encodeURIComponent(selectedId)}&base=${encodeURIComponent(verBaseId)}&target=${encodeURIComponent(verTargetId)}`,
          )
            .then((res) => {
              if (!cancelled) setVerDiffData(res)
            })
            .catch((err) => {
              if (!cancelled) {
                setVerDiffData(null)
                setVerDiffError(String(err?.message ?? err))
              }
            })
            .finally(() => {
              if (!cancelled) setVerDiffLoading(false)
            })
          return () => { cancelled = true }
        }, [detail?.task?.confirmed, doneTab, refTab, selectedId, verBaseId, verTargetId])

        const loadList = useCallback(async ({ silent = false } = {}) => {
          if (!silent) setLoadingList(true)
          try {
            const res = await apiJson(`${API}/tasks?limit=50`)
            setOutputRootConfigured(res.outputRootConfigured !== false)
            const list = Array.isArray(res.tasks) ? res.tasks : []
            setTasks(list)
            setErrorMsg(null)
            return list
          } catch (err) {
            setErrorMsg(String(err?.message ?? err))
            return null
          } finally {
            if (!silent) setLoadingList(false)
          }
        }, [])

        const hydrateEditorFromDetail = useCallback((d) => {
          if (!d) {
            setEditorText('')
            setSavedText('')
            setEditorBase('draft')
            setFollowRows([])
            setEditedSentIndices(new Set())
            setEditingSentIdx(null)
            return
          }
          const tlRows = Array.isArray(d.timeline?.sentences) ? d.timeline.sentences : []
          setFollowRows(tlRows.map((s) => ({ ...s })))
          setEditedSentIndices(new Set())
          setEditingSentIdx(null)
          if (d.texts?.human !== null && d.texts?.human !== undefined) {
            setEditorText(d.texts.human)
            setSavedText(d.texts.human)
            setEditorBase('human')
          } else if (d.texts?.draft !== null && d.texts?.draft !== undefined) {
            setEditorText(d.texts.draft)
            setSavedText(d.texts.draft)
            setEditorBase('draft')
          } else {
            const raw = d.texts?.primary ?? ''
            setEditorText(raw)
            setSavedText(raw)
            setEditorBase('primary')
          }
        }, [])

        const loadDetail = useCallback(
          async (taskId, { silent = false, preserveEditor = false, isPoll = false } = {}) => {
            if (!taskId) return
            const reqId = ++detailReqIdRef.current
            if (!silent) setLoadingDetail(true)
            try {
              const res = await apiJson(`${API}/task?taskId=${encodeURIComponent(taskId)}`)
              // Drop stale responses if user switched/deleted tasks or issued a newer request.
              if (reqId !== detailReqIdRef.current || taskId !== selectedIdRef.current) return
              setDetail(res)
              setErrorMsg(null)
              if (!preserveEditor && !isPoll) {
                hydrateEditorFromDetail(res)
                setPendingConfirm(null)
                setPendingReplaceSource(null)
                setActiveDiffIdx(0)
                if (res.diffs?.proofread) setRefTab('proofreadDiff')
                else if (Array.isArray(res.suspects) && res.suspects.length > 0) setRefTab('suspects')
                else if (res.diffs?.humanVsDraft || res.diffs?.humanVsPrimary) setRefTab('humanDiff')
                else setRefTab('primary')
                if (res.diffs?.humanVsDraft) setHumanDiffBase('draft')
                else if (res.diffs?.humanVsPrimary) setHumanDiffBase('primary')
                if (res.texts?.transcriptMd) setDoneTab('transcriptMd')
                else setDoneTab('transcriptTxt')
                setCurrentTime(0)
                setAudioDuration(Number(res.audio?.durationSeconds || res.task?.duration_seconds || 0))
                setTimeOffset(0)
                setFollowPausedByScroll(false)
                setFollowOverlay(res.diffs?.proofread ? 'ai' : 'clean')
              } else {
                if (!preserveEditor && !dirtyRef.current && res.task?.needs_review) {
                  hydrateEditorFromDetail(res)
                }
                const hasLocalFollowEdit =
                  dirtyRef.current || editingSentIdxRef.current !== null || editedSentCountRef.current > 0
                if (!hasLocalFollowEdit && Array.isArray(res.timeline?.sentences)) {
                  setFollowRows(res.timeline.sentences.map((s) => ({ ...s })))
                }
              }
            } catch (err) {
              if (reqId !== detailReqIdRef.current || taskId !== selectedIdRef.current) return
              setErrorMsg(String(err?.message ?? err))
            } finally {
              if (!silent && reqId === detailReqIdRef.current) setLoadingDetail(false)
            }
          },
          [hydrateEditorFromDetail],
        )

        // Initial load + smart auto-select
        useEffect(() => {
          let cancelled = false
          ;(async () => {
            const list = await loadList()
            if (cancelled || !list || list.length === 0 || selectedIdRef.current) return
            const firstPending = list.find((item) => item.needs_review)
            const pick = (firstPending ?? list[0]).task_id
            selectedIdRef.current = pick
            setSelectedId(pick)
            await loadDetail(pick)
          })()
          return () => {
            cancelled = true
          }
        }, [loadList, loadDetail])

        // Auto-poll while any task is running or selected confirmed task is still formatting
        const hasActiveTask = useMemo(() => {
          if (tasks.some((item) => item.is_active)) return true
          if (detail?.task?.confirmed && detail?.task?.format?.status === 'pending') return true
          return false
        }, [tasks, detail])

        useEffect(() => {
          if (!hasActiveTask) return undefined
          const timer = setInterval(() => {
            void loadList({ silent: true })
            const curId = selectedIdRef.current
            if (curId) {
              const keepEd = dirtyRef.current || Boolean(detailRef.current?.task?.needs_review)
              void loadDetail(curId, { silent: true, preserveEditor: keepEd, isPoll: true })
            }
          }, 2500)
          return () => clearInterval(timer)
        }, [hasActiveTask, loadList, loadDetail])

        // Keep audio playbackRate synced
        useEffect(() => {
          if (audioRef.current) audioRef.current.playbackRate = playbackRate
        }, [playbackRate, selectedId, detail?.task?.task_id, detail?.audio?.available])

        // Keyboard shortcuts: Alt+Space play/pause, Alt+Left/Right seek ±5s
        useEffect(() => {
          const onKey = (ev) => {
            if (!ev.altKey || ev.ctrlKey || ev.metaKey) return
            const el = audioRef.current
            if (!el) return
            if (ev.code === 'Space') {
              ev.preventDefault()
              if (el.paused) void el.play().catch(() => {})
              else el.pause()
            } else if (ev.code === 'ArrowLeft') {
              ev.preventDefault()
              el.currentTime = Math.max(0, (el.currentTime || 0) - 5)
            } else if (ev.code === 'ArrowRight') {
              ev.preventDefault()
              const dur = Number.isFinite(el.duration) ? el.duration : Infinity
              el.currentTime = Math.min(dur, (el.currentTime || 0) + 5)
            }
          }
          window.addEventListener('keydown', onKey)
          return () => window.removeEventListener('keydown', onKey)
        }, [])

        const handleSelectTask = (taskId, force = false) => {
          if (taskId === selectedId) {
            if (isMobile) {
              setMobileMoreOpen(false)
              setMobileShowDetail(true)
            }
            return
          }
          if (!force && dirty && detail?.task?.needs_review) {
            setPendingSwitchId(taskId)
            return
          }
          setPendingSwitchId(null)
          setNotice(null)
          setMobileMoreOpen(false)
          setSelectedId(taskId)
          if (isMobile) setMobileShowDetail(true)
          void loadDetail(taskId)
        }

        const handleRefresh = async () => {
          const list = await loadList()
          if (selectedId) {
            await loadDetail(selectedId, { preserveEditor: Boolean(dirty) })
          } else if (list && list.length > 0) {
            const first = list.find((item) => item.needs_review) ?? list[0]
            setSelectedId(first.task_id)
            await loadDetail(first.task_id)
          }
        }

        const handleLoadSource = (kind, force = false) => {
          if (!detail) return
          if (!force && dirty) {
            setPendingReplaceSource(kind)
            return
          }
          setPendingReplaceSource(null)
          const src = kind === 'human' ? detail.texts?.human : kind === 'draft' ? detail.texts?.draft : detail.texts?.primary
          if (src === null || src === undefined) return
          setEditorText(src)
          setFollowRows(splitTextClientFallback(src, detail.audio?.durationSeconds || detail.task?.duration_seconds))
          setEditedSentIndices(new Set())
          setEditingSentIdx(null)
          if (kind === 'human') {
            setSavedText(src)
            setEditorBase('human')
          } else {
            setSavedText(src)
            setEditorBase(kind)
          }
          setNotice(null)
        }

        const handleSaveDraft = async ({ openDiff = false } = {}) => {
          if (!selectedId || !editorText.trim()) return
          setSavingDraft(true)
          setNotice(null)
          try {
            await apiJson(`${API}/draft`, {
              method: 'POST',
              body: JSON.stringify({ taskId: selectedId, text: editorText }),
            })
            setSavedText(editorText)
            setEditorBase('human')
            setEditedSentIndices(new Set())
            setPendingSwitchId(null)
            setPendingReplaceSource(null)
            setNotice({ kind: 'ok', text: t('notice.draftSaved') })
            await loadDetail(selectedId, { silent: true, preserveEditor: true })
            await loadList({ silent: true })
            void loadLexiconData({ silent: true })
            if (openDiff) {
              setViewMode('split')
              setRefTab('humanDiff')
              setActiveDiffIdx(0)
            }
          } catch (err) {
            setNotice({ kind: 'err', text: String(err?.message ?? err) })
          } finally {
            setSavingDraft(false)
          }
        }

        const handleConfirm = async (mode) => {
          if (!selectedId) return
          setConfirming(true)
          setNotice(null)
          try {
            let body
            if (mode === 'raw') {
              body = { taskId: selectedId, choice: 'raw' }
            } else {
              // If user modified text or already had a saved human draft, submit edited text as human_edited
              const useHuman = dirty || editorBase === 'human'
              body = useHuman
                ? { taskId: selectedId, choice: 'human', editedText: editorText }
                : { taskId: selectedId, choice: editorBase === 'primary' ? 'raw' : 'draft' }
            }
            const formatOverride = decodeLlmChoice(confirmFormatChoice)
            if (formatOverride) body.formatOverride = formatOverride
            await apiJson(`${API}/confirm`, {
              method: 'POST',
              body: JSON.stringify(body),
            })
            setPendingConfirm(null)
            setConfirmFormatChoice('')
            setNotice({
              kind: 'ok',
              text: formatOverride?.mode === 'skip' ? t('llm.formatSkipped') : t('notice.confirmed'),
            })
            await loadList({ silent: true })
            await loadDetail(selectedId, { silent: false, preserveEditor: false })
            void loadLexiconData({ silent: true })
          } catch (err) {
            setNotice({ kind: 'err', text: String(err?.message ?? err) })
          } finally {
            setConfirming(false)
          }
        }

        const handleReopenForEdit = async () => {
          if (!selectedId) return
          setReopening(true)
          setNotice(null)
          try {
            await apiJson(`${API}/reopen`, {
              method: 'POST',
              body: JSON.stringify({ taskId: selectedId }),
            })
            setPendingReopen(false)
            await loadList({ silent: true })
            await loadDetail(selectedId, { silent: false, preserveEditor: false })
            setNotice({ kind: 'ok', text: t('notice.reopened') })
          } catch (err) {
            setNotice({ kind: 'err', text: String(err?.message ?? err) })
          } finally {
            setReopening(false)
          }
        }

        const handleRetryFormat = async ({ overrideVal = reformatChoice, force = false } = {}) => {
          if (!selectedId) return
          setReformatting(true)
          setNotice(null)
          try {
            const llmOverride = decodeLlmChoice(overrideVal)
            await apiJson(`${API}/retry-format`, {
              method: 'POST',
              body: JSON.stringify({
                taskId: selectedId,
                ...(llmOverride ? { llmOverride } : {}),
                ...(force ? { force: true } : {}),
              }),
            })
            setNotice({
              kind: 'ok',
              text: llmOverride?.mode === 'skip' ? t('llm.formatSkipped') : t('notice.formatStarted'),
            })
            await loadList({ silent: true })
            await loadDetail(selectedId, { silent: true, preserveEditor: false })
          } catch (err) {
            setNotice({ kind: 'err', text: String(err?.message ?? err) })
          } finally {
            setReformatting(false)
          }
        }

        const handleReproofread = async ({ overrideVal = reproofreadChoice } = {}) => {
          if (!selectedId) return
          setReproofreading(true)
          setNotice(null)
          try {
            const llmOverride = decodeLlmChoice(overrideVal)
            const res = await apiJson(`${API}/reproofread`, {
              method: 'POST',
              body: JSON.stringify({
                taskId: selectedId,
                ...(llmOverride ? { llmOverride } : {}),
              }),
            })
            setNotice({
              kind: 'ok',
              text: res?.status === 'skipped' ? t('llm.reproofreadSkipped') : t('llm.reproofreadStarted'),
            })
            await loadList({ silent: true })
            await loadDetail(selectedId, { silent: true, preserveEditor: Boolean(dirty || editorBase === 'human') })
          } catch (err) {
            setNotice({ kind: 'err', text: String(err?.message ?? err) })
          } finally {
            setReproofreading(false)
          }
        }

        const handleResume = async () => {
          if (!selectedId || resuming) return
          setResuming(true)
          setNotice(null)
          try {
            await apiJson(`${API}/resume`, {
              method: 'POST',
              body: JSON.stringify({ taskId: selectedId }),
            })
            setNotice({ kind: 'ok', text: t('notice.resumed') })
            await loadList({ silent: true })
            await loadDetail(selectedId, { silent: true, preserveEditor: false })
          } catch (err) {
            setNotice({ kind: 'err', text: String(err?.message ?? err) })
          } finally {
            setResuming(false)
          }
        }

        const openRenameModal = (item) => {
          if (!item) return
          setRenameTarget(item)
          setRenameValue(String(item.display_title || item.source_name || item.task_id || ''))
          setRenameError(null)
        }

        const closeRenameModal = () => {
          if (renameSubmitting) return
          setRenameTarget(null)
          setRenameValue('')
          setRenameError(null)
        }

        const handleSubmitRename = async ({ reset = false } = {}) => {
          if (!renameTarget) return
          const trimmed = renameValue.replace(/[\r\n\t]+/g, ' ').trim()
          if (!reset && !trimmed) {
            setRenameError(t('rename.emptyErr'))
            return
          }
          setRenameSubmitting(true)
          setRenameError(null)
          try {
            const res = await apiJson(`${API}/rename`, {
              method: 'POST',
              body: JSON.stringify({
                taskId: renameTarget.task_id,
                displayTitle: reset ? '' : trimmed,
                reset,
              }),
            })
            setTasks((prev) =>
              prev.map((it) =>
                it.task_id === renameTarget.task_id
                  ? {
                      ...it,
                      display_title: res.display_title || undefined,
                      source_name: res.source_name || it.source_name,
                      orig_filename: res.orig_filename ?? it.orig_filename,
                    }
                  : it,
              ),
            )
            setDetail((prev) =>
              prev && prev.task?.task_id === renameTarget.task_id
                ? {
                    ...prev,
                    task: {
                      ...prev.task,
                      display_title: res.display_title || undefined,
                      source_name: res.source_name || prev.task.source_name,
                      orig_filename: res.orig_filename ?? prev.task.orig_filename,
                    },
                  }
                : prev,
            )
            setRenameTarget(null)
            setRenameValue('')
            setNotice({ kind: 'ok', text: t('notice.renamed') })
          } catch (err) {
            setRenameError(String(err?.message ?? err))
          } finally {
            setRenameSubmitting(false)
          }
        }

        const openDeleteModal = (item) => {
          if (!item) return
          setDeleteTarget(item)
          setDeleteError(null)
        }

        const closeDeleteModal = () => {
          if (deleteSubmitting) return
          setDeleteTarget(null)
          setDeleteError(null)
        }

        const handleConfirmDelete = async () => {
          if (!deleteTarget) return
          const deletingId = deleteTarget.task_id
          setDeleteSubmitting(true)
          setDeleteError(null)
          try {
            await apiJson(`${API}/delete`, {
              method: 'POST',
              body: JSON.stringify({ taskId: deletingId }),
            })
            let remaining = []
            setTasks((prev) => {
              remaining = prev.filter((it) => it.task_id !== deletingId)
              return remaining
            })
            setPendingSwitchId((cur) => (cur === deletingId ? null : cur))
            setDeleteTarget(null)
            setMobileMoreOpen(false)
            if (selectedId === deletingId) {
              setPendingConfirm(null)
              setPendingReopen(false)
              setPendingSwitchId(null)
              setPendingReplaceSource(null)
              setDetail(null)
              setEditorText('')
              setSavedText('')
              setFollowRows([])
              setEditedSentIndices(new Set())
              setEditingSentIdx(null)
              setErrorMsg(null)
              if (remaining.length > 0 && !isMobile) {
                const next = remaining.find((it) => it.needs_review) ?? remaining[0]
                setSelectedId(next.task_id)
                void loadDetail(next.task_id)
              } else {
                setSelectedId(null)
                if (isMobile) setMobileShowDetail(false)
              }
            }
            setNotice({ kind: 'ok', text: t('notice.deleted') })
          } catch (err) {
            setDeleteError(String(err?.message ?? err))
          } finally {
            setDeleteSubmitting(false)
          }
        }

        const handleCopy = async (key, text) => {
          try {
            await navigator.clipboard.writeText(String(text ?? ''))
            setCopiedKey(key)
            setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1500)
          } catch {}
        }

        const seekBy = (delta) => {
          const el = audioRef.current
          if (!el) return
          const dur = Number.isFinite(el.duration) ? el.duration : Infinity
          el.currentTime = Math.max(0, Math.min(dur, (el.currentTime || 0) + delta))
        }

        const seekToAndPlay = (sec) => {
          const el = audioRef.current
          if (!el) return
          const target = Math.max(0, Number(sec) + timeOffset)
          const dur = Number.isFinite(el.duration) ? el.duration : Infinity
          el.currentTime = Math.min(dur, target)
          setCurrentTime(el.currentTime)
          void el.play().catch(() => {})
        }

        const activeSentIdx = useMemo(() => {
          if (!followRows.length) return -1
          const adj = currentTime - timeOffset
          let lastStarted = -1
          for (let i = 0; i < followRows.length; i += 1) {
            const row = followRows[i]
            if (adj >= row.startSec && adj < row.endSec) return i
            if (row.startSec <= adj) lastStarted = i
          }
          if (adj < followRows[0].startSec) return 0
          return lastStarted >= 0 ? lastStarted : followRows.length - 1
        }, [followRows, currentTime, timeOffset])

        const scrollToActiveSentence = useCallback((idx, behavior = 'smooth') => {
          const box = followListRef.current
          if (!box || idx < 0) return
          const el = box.querySelector(`[data-sent-idx="${idx}"]`)
          if (!el) return
          programmaticScrollRef.current = Date.now()
          const boxRect = box.getBoundingClientRect()
          const elRect = el.getBoundingClientRect()
          const targetTop = box.scrollTop + (elRect.top - boxRect.top) - Math.max(24, box.clientHeight * 0.28)
          box.scrollTo({ top: Math.max(0, targetTop), behavior })
        }, [])

        useEffect(() => {
          const inFollowView = detail?.task?.confirmed ? doneTab === 'follow' : viewMode === 'follow'
          if (!inFollowView || !autoFollow || followPausedByScroll || activeSentIdx < 0) return
          if (editingSentIdx !== null) return
          scrollToActiveSentence(activeSentIdx, 'smooth')
        }, [activeSentIdx, autoFollow, followPausedByScroll, isPlaying, viewMode, doneTab, detail, editingSentIdx, scrollToActiveSentence])

        const commitSentenceEdit = (idx, nextText) => {
          setEditingSentIdx(null)
          if (sentEditCancelRef.current) {
            sentEditCancelRef.current = false
            return
          }
          if (idx < 0 || idx >= followRows.length) return
          const oldRaw = followRows[idx].raw
          const leadingWs = /^(\s*)/.exec(oldRaw)?.[1] ?? ''
          const trailingWs = /(\s*)$/.exec(oldRaw)?.[1] ?? ''
          const cleaned = String(nextText ?? '').trim()
          if (!cleaned) return
          const nextRaw = `${leadingWs}${cleaned}${trailingWs}`
          if (nextRaw === oldRaw) return
          const nextRows = followRows.map((r, i) => (i === idx ? { ...r, raw: nextRaw, text: cleaned } : r))
          setFollowRows(nextRows)
          setEditorText(nextRows.map((r) => r.raw).join(''))
          setEditedSentIndices((prev) => {
            const copy = new Set(prev)
            copy.add(idx)
            return copy
          })
        }

        const handleSwitchViewMode = (mode) => {
          if (mode === 'follow' && viewMode !== 'follow') {
            const joined = followRows.map((r) => r.raw).join('')
            if (editorText !== joined) {
              setFollowRows(splitTextClientFallback(editorText, detail?.audio?.durationSeconds || detail?.task?.duration_seconds))
              setEditedSentIndices(new Set())
            }
          }
          setViewMode(mode)
        }

        const renderFollowPane = ({ editable = true, embedded = false } = {}) => {
          const timingSource = detail?.timeline?.timingSource || 'estimated'
          const timingBadgeClass =
            timingSource === 'estimated'
              ? 'avw-badge avw-badge-warn'
              : timingSource === 'none'
                ? 'avw-badge'
                : 'avw-badge avw-badge-ok'
          const timingLabel = t(`timing.${timingSource}`) || timingSource
          const showAiOverlay = followOverlay === 'ai' && !dirty && editorBase === 'draft' && detail?.diffs?.proofread

          // Precompute character spans against the exact baseline text when overlay is active
          let charCursor = 0
          const spans = followRows.map((r) => {
            const startChar = charCursor
            charCursor += String(r.raw ?? '').length
            return { startChar, endChar: charCursor }
          })

          return h(
            'div',
            { className: embedded ? 'avw-follow-embedded' : 'avw-pane' },
            !isMobile
              ? h(
                  'div',
                  { className: 'avw-pane-head avw-follow-head' },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', flexShrink: 0 } },
                    h('span', { className: timingBadgeClass, title: timingSource === 'estimated' ? t('timing.estimatedHint') : undefined }, timingLabel),
                    h(
                      'button',
                      {
                        type: 'button',
                        className: `avw-btn avw-btn-sm${autoFollow ? ' avw-btn-primary' : ''}`,
                        title: editable ? t('follow.editHint') : undefined,
                        onClick: () => {
                          const next = !autoFollow
                          setAutoFollow(next)
                          if (next) {
                            setFollowPausedByScroll(false)
                            scrollToActiveSentence(activeSentIdx, 'smooth')
                          }
                        },
                      },
                      autoFollow ? t('follow.autoOn') : t('follow.autoOff'),
                    ),
                    followPausedByScroll
                      ? h(
                          'button',
                          {
                            type: 'button',
                            className: 'avw-btn avw-btn-sm avw-btn-primary',
                            onClick: () => {
                              setFollowPausedByScroll(false)
                              setAutoFollow(true)
                              scrollToActiveSentence(activeSentIdx, 'smooth')
                            },
                          },
                          t('follow.backToCurrent'),
                        )
                      : null,
                    editable && detail?.diffs?.proofread && editorBase === 'draft' && !dirty
                      ? h(
                          'div',
                          { style: { display: 'inline-flex', gap: '2px', marginLeft: '2px' } },
                          h('button', { type: 'button', className: `avw-speed-btn${followOverlay === 'clean' ? ' is-active' : ''}`, onClick: () => setFollowOverlay('clean') }, t('follow.overlayClean')),
                          h('button', { type: 'button', className: `avw-speed-btn${followOverlay === 'ai' ? ' is-active' : ''}`, onClick: () => setFollowOverlay('ai') }, t('follow.overlayAi')),
                        )
                      : null,
                  ),
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: '2px', flexWrap: 'nowrap', flexShrink: 0, marginLeft: 'auto' } },
                    h('span', { className: 'avw-hint' }, t('follow.offset')),
                    h('button', { type: 'button', className: 'avw-speed-btn', onClick: () => setTimeOffset((v) => Number((v - 0.5).toFixed(1))) }, '-0.5s'),
                    h(
                      'button',
                      { type: 'button', className: `avw-speed-btn${timeOffset !== 0 ? ' is-active' : ''}`, onClick: () => setTimeOffset(0) },
                      `${timeOffset > 0 ? '+' : ''}${timeOffset.toFixed(1)}s`,
                    ),
                    h('button', { type: 'button', className: 'avw-speed-btn', onClick: () => setTimeOffset((v) => Number((v + 0.5).toFixed(1))) }, '+0.5s'),
                  ),
                )
              : null,
            timingSource === 'estimated'
              ? h('div', { className: 'avw-hint avw-estimated-hint', style: { padding: '6px 12px 0' } }, t('timing.estimatedHint'))
              : null,
            followRows.length === 0
              ? h('div', { className: 'avw-empty' }, t('follow.empty'))
              : h(
                  'div',
                  {
                    ref: followListRef,
                    className: 'avw-follow-list',
                    onScroll: () => {
                      if (Date.now() - programmaticScrollRef.current < 500) return
                      if (isPlaying && autoFollow) setFollowPausedByScroll(true)
                    },
                  },
                  followRows.map((row, idx) => {
                    const isActive = idx === activeSentIdx
                    const cls = `avw-follow-row${isActive ? ' is-active' : activeSentIdx > idx ? ' is-past' : ' is-future'}`
                    const isEditing = editable && editingSentIdx === idx
                    const sliced = showAiOverlay
                      ? sliceDiffSegmentsForRange(detail.diffs.proofread, spans[idx].startChar, spans[idx].endChar)
                      : null

                    return h(
                      'div',
                      { key: `${idx}-${row.startSec}`, 'data-sent-idx': idx, className: cls },
                      h(
                        'div',
                        { className: 'avw-follow-time-col' },
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'avw-follow-time',
                            onClick: () => seekToAndPlay(row.startSec),
                          },
                          formatTimecode(row.startSec),
                        ),
                        isActive
                          ? h('button', { type: 'button', className: 'avw-btn avw-btn-sm', onClick: () => seekToAndPlay(row.startSec) }, `↻ ${t('follow.replay')}`)
                          : null,
                        editedSentIndices.has(idx)
                          ? h('span', { className: 'avw-follow-edited-dot' }, `● ${t('follow.edited')}`)
                          : null,
                      ),
                      isEditing
                        ? h('textarea', {
                            className: 'avw-follow-textarea',
                            autoFocus: true,
                            value: editingSentDraft,
                            onChange: (ev) => setEditingSentDraft(ev.target.value),
                            onBlur: () => commitSentenceEdit(idx, editingSentDraft),
                            onKeyDown: (ev) => {
                              if (ev.key === 'Escape') {
                                ev.preventDefault()
                                sentEditCancelRef.current = true
                                setEditingSentIdx(null)
                              } else if (ev.key === 'Enter' && !ev.shiftKey) {
                                ev.preventDefault()
                                sentEditCancelRef.current = false
                                commitSentenceEdit(idx, editingSentDraft)
                              }
                            },
                          })
                        : h(
                            'div',
                            {
                              className: `avw-follow-text${editable ? ' is-editable' : ''}`,
                              onClick: () => {
                                if (!editable) return
                                setEditingSentIdx(idx)
                                setEditingSentDraft(row.text || row.raw.trim())
                              },
                            },
                            sliced && sliced.hasDiff
                              ? sliced.segments.map((seg, si) => {
                                  if (seg.op === 'eq') return h('span', { key: si }, seg.text)
                                  return h(
                                    'span',
                                    { key: si, className: 'avw-diff-mark' },
                                    seg.a ? h('span', { className: 'avw-diff-del' }, seg.a) : null,
                                    seg.b ? h('span', { className: 'avw-diff-ins' }, seg.b) : null,
                                  )
                                })
                              : row.text || row.raw,
                          ),
                    )
                  }),
                ),
          )
        }

        const resolveHumanDiffObj = useCallback(() => {
          if (!detail) return null
          if (humanDiffBase === 'primary' && detail.diffs?.humanVsPrimary) return detail.diffs.humanVsPrimary
          if (detail.diffs?.humanVsDraft) return detail.diffs.humanVsDraft
          return detail.diffs?.humanVsPrimary ?? null
        }, [detail, humanDiffBase])

        const activeDiffObj = useMemo(() => {
          if (!detail) return null
          if (detail.task?.confirmed) {
            if (doneTab === 'humanDiff') return resolveHumanDiffObj()
            if (doneTab === 'proofreadDiff') return detail.diffs?.proofread ?? null
            if (doneTab === 'versionsDiff') return verDiffData?.diff ?? null
            return null
          }
          if (refTab === 'humanDiff') return resolveHumanDiffObj()
          if (refTab === 'proofreadDiff') return detail.diffs?.proofread ?? null
          if (refTab === 'versionsDiff') return verDiffData?.diff ?? null
          return null
        }, [detail, refTab, doneTab, resolveHumanDiffObj, verDiffData])

        const stepDiff = (delta) => {
          const total = activeDiffObj?.diffCount ?? 0
          if (total <= 0) return
          const next = (activeDiffIdx + delta + total) % total
          setActiveDiffIdx(next)
          setTimeout(() => {
            const container = diffContainerRef.current
            if (!container) return
            const el = container.querySelector(`[data-diff-idx="${next + 1}"]`)
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }, 0)
        }

        const filteredTasks = useMemo(() => {
          if (filter === 'review') return tasks.filter((item) => item.needs_review)
          if (filter === 'done') return tasks.filter((item) => item.confirmed)
          return tasks
        }, [tasks, filter])

        const renderStatusBadge = (item) => {
          if (item.is_active) {
            return h('span', { className: 'avw-badge avw-badge-accent' }, item.phase === 'formatting' ? t('status.formatting') : t('status.running'))
          }
          if (item.confirmed) {
            if (item.format?.status === 'pending') return h('span', { className: 'avw-badge avw-badge-accent' }, t('status.formatting'))
            if (item.format?.status === 'failed') return h('span', { className: 'avw-badge avw-badge-err' }, t('status.formatFailed'))
            return h('span', { className: 'avw-badge avw-badge-ok' }, t('status.confirmed'))
          }
          if (item.needs_review) return h('span', { className: 'avw-badge avw-badge-warn' }, t('status.needsReview'))
          if (item.phase === 'failed') return h('span', { className: 'avw-badge avw-badge-err' }, t('status.failed'))
          if (item.phase === 'cancelled') return h('span', { className: 'avw-badge' }, t('status.cancelled'))
          return h('span', { className: 'avw-badge' }, item.phase || '-')
        }

        const renderDiffContent = (diffObj) => {
          if (!diffObj) return h('div', { className: 'avw-empty' }, t('empty.noDiff'))
          if (diffObj.diffCount === 0) {
            return h(
              'div',
              null,
              h('div', { className: 'avw-banner avw-banner-ok', style: { marginBottom: '12px' } }, t('empty.noDiff')),
              diffObj.segments?.map((seg, i) => h('span', { key: i }, seg.text)),
            )
          }
          return h(
            'div',
            { ref: diffContainerRef },
            diffObj.segments.map((seg, i) => {
              if (seg.op === 'eq') return h('span', { key: i }, seg.text)
              const focused = seg.id === activeDiffIdx + 1
              return h(
                'span',
                {
                  key: i,
                  'data-diff-idx': seg.id,
                  className: `avw-diff-mark${focused ? ' is-focus' : ''}`,
                  onClick: () => setActiveDiffIdx(seg.id - 1),
                  style: { cursor: 'pointer' },
                },
                seg.a ? h('span', { className: 'avw-diff-del' }, seg.a) : null,
                seg.b ? h('span', { className: 'avw-diff-ins' }, seg.b) : null,
              )
            }),
          )
        }

        const renderHumanDiffPane = ({ allowSaveAction = false } = {}) => {
          const hasDraftDiff = Boolean(detail?.diffs?.humanVsDraft)
          const hasPrimaryDiff = Boolean(detail?.diffs?.humanVsPrimary)
          const hasAny = hasDraftDiff || hasPrimaryDiff
          if (!hasAny) {
            return h(
              'div',
              { className: 'avw-empty', style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' } },
              h('div', null, t('empty.noHumanDiff')),
              allowSaveAction && editorText.trim()
                ? h(
                    'button',
                    {
                      className: 'avw-btn avw-btn-primary',
                      type: 'button',
                      disabled: savingDraft,
                      onClick: () => void handleSaveDraft({ openDiff: true }),
                    },
                    savingDraft ? t('action.saving') : t('action.saveAndCompare'),
                  )
                : null,
            )
          }
          const activeHumanDiff = resolveHumanDiffObj()
          const effectiveBase = humanDiffBase === 'primary' && hasPrimaryDiff ? 'primary' : hasDraftDiff ? 'draft' : 'primary'
          return h(
            'div',
            null,
            hasDraftDiff && hasPrimaryDiff
              ? h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px', flexWrap: 'wrap' } },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: `avw-speed-btn${effectiveBase === 'draft' ? ' is-active' : ''}`,
                      onClick: () => {
                        setHumanDiffBase('draft')
                        setActiveDiffIdx(0)
                      },
                    },
                    t('humanBase.draft'),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: `avw-speed-btn${effectiveBase === 'primary' ? ' is-active' : ''}`,
                      onClick: () => {
                        setHumanDiffBase('primary')
                        setActiveDiffIdx(0)
                      },
                    },
                    t('humanBase.primary'),
                  ),
                  allowSaveAction && dirty
                    ? h(
                        'button',
                        {
                          type: 'button',
                          className: 'avw-btn avw-btn-sm',
                          disabled: savingDraft,
                          onClick: () => void handleSaveDraft({ openDiff: true }),
                        },
                        savingDraft ? t('action.saving') : t('action.saveAndCompare'),
                      )
                    : null,
                )
              : null,
            renderDiffContent(activeHumanDiff),
          )
        }

        const renderVersionsDiffPane = () => {
          const versions = detail?.proofreadVersions || []
          if (!versions.length) {
            return h('div', { className: 'avw-empty' }, t('versions.empty'))
          }
          const options = [
            { id: 'primary', label: t('versions.primary') },
            ...(detail?.texts?.draft !== null && detail?.texts?.draft !== undefined
              ? [{ id: 'current', label: `${t('versions.current')}${formatModelLabel(detail.reports?.proofread || detail.task?.proofread) ? ` (${formatModelLabel(detail.reports?.proofread || detail.task?.proofread)})` : ''}` }]
              : []),
            ...(detail?.texts?.human !== null && detail?.texts?.human !== undefined
              ? [{ id: 'human', label: t('versions.human') }]
              : []),
            ...versions.map((v) => ({
              id: v.archiveId,
              label: `${t('versions.archived')}: ${v.stickyKey || v.model || v.archiveId} · ${formatShortTime(v.timestamp)}`,
            })),
          ]
          return h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
            h(
              'div',
              { className: 'avw-inline-ctrl' },
              h('span', { className: 'avw-hint' }, `${t('versions.base')}:`),
              h(
                'select',
                { className: 'avw-select', value: verBaseId, onChange: (ev) => { setVerBaseId(ev.target.value); setActiveDiffIdx(0) } },
                options.map((o) => h('option', { key: o.id, value: o.id }, o.label)),
              ),
              h('span', { className: 'avw-hint' }, `→ ${t('versions.target')}:`),
              h(
                'select',
                { className: 'avw-select', value: verTargetId, onChange: (ev) => { setVerTargetId(ev.target.value); setActiveDiffIdx(0) } },
                options.map((o) => h('option', { key: o.id, value: o.id }, o.label)),
              ),
            ),
            verDiffError
              ? h('div', { className: 'avw-banner avw-banner-err' }, verDiffError)
              : verDiffLoading
                ? h('div', { className: 'avw-empty' }, t('versions.loading'))
                : verDiffData?.diff
                  ? renderDiffContent(verDiffData.diff)
                  : null,
          )
        }

        const loadLexiconData = useCallback(async ({ silent = false } = {}) => {
          const reqId = ++lexiconReqIdRef.current
          if (!silent) {
            setLexiconLoading(true)
            setLexiconError(null)
          }
          try {
            const res = await apiJson(`${API}/lexicon`)
            if (reqId !== lexiconReqIdRef.current) return
            setLexiconData(res)
          } catch (err) {
            if (reqId !== lexiconReqIdRef.current) return
            if (!silent) setLexiconError(String(err?.message ?? err))
          } finally {
            if (!silent && reqId === lexiconReqIdRef.current) setLexiconLoading(false)
          }
        }, [])

        useEffect(() => {
          void loadLexiconData({ silent: true })
        }, [loadLexiconData])

        const openLexiconModal = async ({ tab } = {}) => {
          setLexiconError(null)
          setLexiconNotice(null)
          if (tab) setLexiconTab(tab)
          setLexiconOpen(true)
          await loadLexiconData({ silent: false })
        }

        const handleSaveLexiconEntry = async () => {
          const correct = lexiconForm.correct.trim()
          if (!correct) {
            setLexiconError(t('lexicon.correct'))
            return
          }
          setLexiconSaving(true)
          setLexiconError(null)
          setLexiconNotice(null)
          try {
            const res = await apiJson(`${API}/lexicon/upsert`, {
              method: 'POST',
              body: JSON.stringify({
                ...(lexiconForm.id ? { id: lexiconForm.id } : {}),
                correct,
                wrong: lexiconForm.wrong,
                note: lexiconForm.note,
                status: 'active',
                source: 'manual',
              }),
            })
            setLexiconData({ outputRootConfigured: true, ...res })
            setLexiconForm({ id: '', correct: '', wrong: '', note: '' })
            setLexiconNotice(t('lexicon.saved'))
            setLexiconTab('active')
          } catch (err) {
            setLexiconError(String(err?.message ?? err))
          } finally {
            setLexiconSaving(false)
          }
        }

        const handleLexiconStatus = async ({ ids = [], action }) => {
          if (action === 'clear_candidates' && typeof window !== 'undefined' && !window.confirm(t('lexicon.clearCandidatesConfirm'))) {
            return
          }
          setLexiconSaving(true)
          setLexiconError(null)
          setLexiconNotice(null)
          try {
            const res = await apiJson(`${API}/lexicon/status`, {
              method: 'POST',
              body: JSON.stringify({ ids, action }),
            })
            setLexiconData({ outputRootConfigured: true, ...res })
          } catch (err) {
            setLexiconError(String(err?.message ?? err))
          } finally {
            setLexiconSaving(false)
          }
        }

        const handleDeleteLexicon = async (id) => {
          setLexiconSaving(true)
          setLexiconError(null)
          setLexiconNotice(null)
          try {
            const res = await apiJson(`${API}/lexicon/delete`, {
              method: 'POST',
              body: JSON.stringify({ id }),
            })
            setLexiconData({ outputRootConfigured: true, ...res })
          } catch (err) {
            setLexiconError(String(err?.message ?? err))
          } finally {
            setLexiconSaving(false)
          }
        }

        const handleImportLexicon = async () => {
          if (!lexiconImportText.trim()) return
          setLexiconSaving(true)
          setLexiconError(null)
          setLexiconNotice(null)
          try {
            const res = await apiJson(`${API}/lexicon/import`, {
              method: 'POST',
              body: JSON.stringify({ text: lexiconImportText, defaultStatus: 'active' }),
            })
            setLexiconData({ outputRootConfigured: true, ...res })
            setLexiconImportText('')
            setLexiconImportOpen(false)
            setLexiconNotice(`${t('lexicon.imported')} (+${res.added || 0} / ~${res.merged || 0})`)
            setLexiconTab('active')
          } catch (err) {
            setLexiconError(String(err?.message ?? err))
          } finally {
            setLexiconSaving(false)
          }
        }

        const renderSuspectsPane = () => {
          const list = Array.isArray(detail?.suspects) ? detail.suspects : []
          if (list.length === 0) {
            return h('div', { className: 'avw-empty' }, t('label.noSuspects'))
          }
          return h(
            'div',
            { className: 'avw-suspect-list' },
            list.map((item, idx) =>
              h(
                'div',
                { key: idx, className: 'avw-suspect-card' },
                h(
                  'div',
                  { className: 'avw-suspect-head' },
                  h(
                    'span',
                    { className: `avw-suspect-tag${item.source === 'guard' ? ' is-guard' : ''}` },
                    item.source === 'guard' ? t('label.suspectSourceGuard') : t('label.suspectSourceLlm'),
                  ),
                  typeof item.startSec === 'number'
                    ? h(
                        'button',
                        {
                          type: 'button',
                          className: 'avw-btn avw-btn-sm',
                          style: { height: '24px', padding: '0 8px', fontSize: '11.5px' },
                          onClick: () => seekToAndPlay(item.startSec),
                        },
                        `${formatTimecode(item.startSec)} · ${t('label.suspectJump')}`,
                      )
                    : null,
                ),
                h('div', { className: 'avw-suspect-snippet' }, item.snippet),
                h('div', { className: 'avw-suspect-reason' }, item.reason),
                item.suggestion
                  ? h('div', { className: 'avw-hint' }, `${t('label.suspectSuggestion')}：${item.suggestion}`)
                  : null,
              ),
            ),
          )
        }

        const renderLexiconModal = () => {
          if (!lexiconOpen) return null
          const entries = Array.isArray(lexiconData?.entries) ? lexiconData.entries : []
          const stats = lexiconData?.stats ?? { activeCount: 0, candidateCount: 0, mappingCount: 0 }
          const q = lexiconQuery.trim().toLowerCase()
          const filtered = entries
            .filter((e) => e.status === lexiconTab)
            .filter((e) => {
              if (!q) return true
              return (
                String(e.correct ?? '').toLowerCase().includes(q)
                || (e.wrong ?? []).some((w) => String(w).toLowerCase().includes(q))
                || String(e.note ?? '').toLowerCase().includes(q)
              )
            })
          return h(
            'div',
            { className: 'avw-modal-backdrop', onClick: (ev) => { if (ev.target === ev.currentTarget) setLexiconOpen(false) } },
            h(
              'div',
              { className: 'avw-modal', role: 'dialog', 'aria-modal': true, 'aria-label': t('lexicon.title') },
              h(
                'div',
                { className: 'avw-modal-head' },
                h(
                  'div',
                  { className: 'avw-modal-head-top' },
                  h('div', { className: 'avw-modal-title' }, t('lexicon.title')),
                  h(
                    'div',
                    { className: 'avw-modal-head-actions' },
                    h('button', { className: 'avw-btn avw-btn-sm', type: 'button', disabled: lexiconLoading, onClick: () => void loadLexiconData({ silent: false }) }, t('action.refresh')),
                    h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => setLexiconOpen(false) }, t('action.close')),
                  ),
                ),
                h('div', { className: 'avw-modal-sub' }, t('lexicon.subtitle')),
              ),
              h(
                'div',
                { className: 'avw-tabs avw-modal-tabs', role: 'tablist' },
                h(
                  'button',
                  {
                    type: 'button',
                    role: 'tab',
                    'aria-selected': lexiconTab === 'active',
                    className: `avw-tab${lexiconTab === 'active' ? ' is-active' : ''}`,
                    onClick: () => setLexiconTab('active'),
                  },
                  `${t('lexicon.tabActive')} (${stats.activeCount ?? 0})`,
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    role: 'tab',
                    'aria-selected': lexiconTab === 'candidate',
                    className: `avw-tab${lexiconTab === 'candidate' ? ' is-active' : ''}`,
                    onClick: () => setLexiconTab('candidate'),
                  },
                  `${t('lexicon.tabCandidate')} (${stats.candidateCount ?? 0})`,
                ),
              ),
              h(
                'div',
                { className: 'avw-modal-body' },
                lexiconData?.outputRootConfigured === false
                  ? h('div', { className: 'avw-banner avw-banner-warn' }, t('lexicon.noRoot'))
                  : null,
                lexiconError ? h('div', { className: 'avw-banner avw-banner-err' }, lexiconError) : null,
                lexiconNotice ? h('div', { className: 'avw-banner avw-banner-ok' }, lexiconNotice) : null,
                h('input', {
                  className: 'avw-input',
                  style: { width: '100%' },
                  placeholder: t('lexicon.searchPlaceholder'),
                  value: lexiconQuery,
                  onChange: (ev) => setLexiconQuery(ev.target.value),
                }),
                lexiconTab === 'active'
                  ? h(
                      React.Fragment,
                      null,
                      h(
                        'div',
                        { className: 'avw-lx-form' },
                        h(
                          'div',
                          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                          h('span', { style: { fontSize: '12.5px', fontWeight: 600 } }, t('lexicon.addTitle')),
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'avw-btn avw-btn-sm',
                              onClick: () => setLexiconImportOpen((prev) => !prev),
                            },
                            t('lexicon.importToggle'),
                          ),
                        ),
                        lexiconImportOpen
                          ? h(
                              'div',
                              { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
                              h('textarea', {
                                className: 'avw-textarea',
                                style: { minHeight: '92px', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '6px', padding: '8px', fontSize: '12.5px' },
                                placeholder: t('lexicon.importPlaceholder'),
                                value: lexiconImportText,
                                onChange: (ev) => setLexiconImportText(ev.target.value),
                              }),
                              h(
                                'div',
                                { style: { display: 'flex', justifyContent: 'flex-end', gap: '6px' } },
                                h(
                                  'button',
                                  {
                                    type: 'button',
                                    className: 'avw-btn avw-btn-sm avw-btn-primary',
                                    disabled: lexiconSaving || !lexiconImportText.trim(),
                                    onClick: () => void handleImportLexicon(),
                                  },
                                  t('lexicon.importBtn'),
                                ),
                              ),
                            )
                          : h(
                              React.Fragment,
                              null,
                              h(
                                'div',
                                { className: 'avw-lx-grid' },
                                h(
                                  'label',
                                  { style: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 } },
                                  h('span', { className: 'avw-hint' }, t('lexicon.correct')),
                                  h('input', {
                                    className: 'avw-input',
                                    style: { width: '100%' },
                                    placeholder: t('lexicon.correctPlaceholder'),
                                    value: lexiconForm.correct,
                                    onChange: (ev) => setLexiconForm((prev) => ({ ...prev, correct: ev.target.value })),
                                  }),
                                ),
                                h(
                                  'label',
                                  { style: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 } },
                                  h('span', { className: 'avw-hint' }, t('lexicon.wrong')),
                                  h('input', {
                                    className: 'avw-input',
                                    style: { width: '100%' },
                                    placeholder: t('lexicon.wrongPlaceholder'),
                                    value: lexiconForm.wrong,
                                    onChange: (ev) => setLexiconForm((prev) => ({ ...prev, wrong: ev.target.value })),
                                  }),
                                ),
                              ),
                              h(
                                'div',
                                { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'flex-end' } },
                                h(
                                  'label',
                                  { style: { display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 160px', minWidth: 0 } },
                                  h('span', { className: 'avw-hint' }, t('lexicon.note')),
                                  h('input', {
                                    className: 'avw-input',
                                    style: { width: '100%' },
                                    placeholder: t('lexicon.notePlaceholder'),
                                    value: lexiconForm.note,
                                    onChange: (ev) => setLexiconForm((prev) => ({ ...prev, note: ev.target.value })),
                                  }),
                                ),
                                lexiconForm.id
                                  ? h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'avw-btn avw-btn-sm',
                                        onClick: () => setLexiconForm({ id: '', correct: '', wrong: '', note: '' }),
                                      },
                                      t('lexicon.cancelEdit'),
                                    )
                                  : null,
                                h(
                                  'button',
                                  {
                                    type: 'button',
                                    className: 'avw-btn avw-btn-sm avw-btn-primary',
                                    disabled: lexiconSaving || !lexiconForm.correct.trim() || lexiconData?.outputRootConfigured === false,
                                    onClick: () => void handleSaveLexiconEntry(),
                                  },
                                  t('lexicon.save'),
                                ),
                              ),
                            ),
                      ),
                    )
                  : stats.candidateCount > 0
                    ? h(
                        'div',
                        { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' } },
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'avw-btn avw-btn-sm',
                            disabled: lexiconSaving,
                            onClick: () => void handleLexiconStatus({ action: 'clear_candidates' }),
                          },
                          t('lexicon.clearCandidates'),
                        ),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'avw-btn avw-btn-sm avw-btn-primary',
                            disabled: lexiconSaving,
                            onClick: () => void handleLexiconStatus({ action: 'activate_all_candidates' }),
                          },
                          t('lexicon.approveAll'),
                        ),
                      )
                    : null,
                lexiconLoading
                  ? h('div', { className: 'avw-empty' }, t('label.loading'))
                  : filtered.length === 0
                    ? h('div', { className: 'avw-empty' }, lexiconTab === 'active' ? t('lexicon.emptyActive') : t('lexicon.emptyCandidate'))
                    : h(
                        'div',
                        { className: 'avw-lx-list' },
                        filtered.map((entry) =>
                          h(
                            'div',
                            { key: entry.id, className: 'avw-lx-row' },
                            h(
                              'div',
                              { className: 'avw-lx-main' },
                              h(
                                'div',
                                { className: 'avw-lx-term' },
                                entry.wrong?.length ? `${entry.wrong.join(' / ')} → ${entry.correct}` : entry.correct,
                              ),
                              h(
                                'div',
                                { className: 'avw-lx-meta' },
                                h('span', null, t(`lexicon.source.${entry.source}`) || entry.source),
                                entry.count > 1 ? h('span', null, `${entry.count}${t('lexicon.countSuffix')}`) : null,
                                entry.note ? h('span', null, entry.note) : null,
                              ),
                            ),
                            h(
                              'div',
                              { className: 'avw-lx-actions' },
                              lexiconTab === 'candidate'
                                ? h(
                                    React.Fragment,
                                    null,
                                    h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'avw-btn avw-btn-sm avw-btn-primary',
                                        disabled: lexiconSaving,
                                        onClick: () => void handleLexiconStatus({ ids: [entry.id], action: 'activate' }),
                                      },
                                      t('lexicon.approve'),
                                    ),
                                    h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'avw-btn avw-btn-sm',
                                        disabled: lexiconSaving,
                                        onClick: () => void handleLexiconStatus({ ids: [entry.id], action: 'reject' }),
                                      },
                                      t('lexicon.ignore'),
                                    ),
                                  )
                                : h(
                                    React.Fragment,
                                    null,
                                    h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'avw-btn avw-btn-sm',
                                        disabled: lexiconSaving,
                                        onClick: () => {
                                          setLexiconImportOpen(false)
                                          setLexiconForm({
                                            id: entry.id,
                                            correct: entry.correct || '',
                                            wrong: (entry.wrong || []).join(', '),
                                            note: entry.note || '',
                                          })
                                        },
                                      },
                                      t('action.edit'),
                                    ),
                                    h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'avw-btn avw-btn-sm',
                                        disabled: lexiconSaving,
                                        onClick: () => void handleDeleteLexicon(entry.id),
                                      },
                                      t('action.delete'),
                                    ),
                                  ),
                            ),
                          ),
                        ),
                      ),
              ),
            ),
          )
        }

        const renderRefPaneBody = (currentRefTab) => {
          if (!detail) return null
          if (currentRefTab === 'suspects') {
            return renderSuspectsPane()
          }
          if (currentRefTab === 'humanDiff') {
            return renderHumanDiffPane({ allowSaveAction: true })
          }
          if (currentRefTab === 'versionsDiff') {
            return renderVersionsDiffPane()
          }
          if (currentRefTab === 'proofreadDiff') {
            return detail.diffs?.proofread
              ? renderDiffContent(detail.diffs.proofread)
              : h('div', { className: 'avw-empty' }, t('label.noDraft'))
          }
          if (currentRefTab === 'draft') {
            return detail.texts?.draft
              ? h('div', null, detail.texts.draft)
              : h('div', { className: 'avw-empty' }, t('label.noDraft'))
          }
          return h('div', null, detail.texts?.primary || '')
        }

        const renderAudioBar = () => {
          if (!detail) return null
          if (!detail.audio?.available) {
            if (detail.task?.imported?.kind === 'draft') {
              return h('div', { className: 'avw-banner', style: { background: 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.06))', borderColor: 'var(--dsw-alias-border-l3, rgba(128,128,128,0.2))', color: 'var(--dsw-alias-label-secondary, #666)' } }, t('label.noAudioDraft'))
            }
            return h('div', { className: 'avw-banner avw-banner-warn' }, t('label.noAudio'))
          }
          const cycleSpeed = () => {
            const idx = SPEEDS.indexOf(playbackRate)
            const next = SPEEDS[(idx + 1) % SPEEDS.length]
            setPlaybackRate(next)
          }
          const togglePlay = () => {
            const el = audioRef.current
            if (!el) return
            if (el.paused) void el.play().catch(() => {})
            else el.pause()
          }
          const totalDur = Math.max(
            0,
            Number(audioDuration || detail.audio?.durationSeconds || detail.task?.duration_seconds || 0),
          )
          const clampedTime = totalDur > 0 ? Math.min(totalDur, Math.max(0, currentTime)) : Math.max(0, currentTime)
          const pct = totalDur > 0 ? Math.min(100, (clampedTime / totalDur) * 100) : 0
          const showFollowToggle = detail.task?.confirmed ? doneTab === 'follow' : viewMode === 'follow'
          const handleFollowBtn = () => {
            if (followPausedByScroll) {
              setFollowPausedByScroll(false)
              setAutoFollow(true)
              scrollToActiveSentence(activeSentIdx, 'smooth')
              return
            }
            const next = !autoFollow
            setAutoFollow(next)
            if (next) {
              setFollowPausedByScroll(false)
              scrollToActiveSentence(activeSentIdx, 'smooth')
            }
          }
          return h(
            'div',
            { className: 'avw-audio-bar' },
            h(
              'div',
              { className: 'avw-audio-row' },
              h('button', { className: 'avw-seek-btn avw-audio-desktop-ctrl', type: 'button', title: t('action.back5'), onClick: () => seekBy(-5) }, h(SeekBackIcon), '5s'),
              h('audio', {
                key: detail.task.task_id,
                ref: audioRef,
                className: 'avw-audio-el',
                controls: true,
                preload: 'metadata',
                src: detail.audio.url,
                onPlay: () => setIsPlaying(true),
                onPause: () => setIsPlaying(false),
                onEnded: () => setIsPlaying(false),
                onTimeUpdate: (ev) => setCurrentTime(ev.currentTarget.currentTime || 0),
                onSeeked: (ev) => setCurrentTime(ev.currentTarget.currentTime || 0),
                onLoadedMetadata: (ev) => {
                  setCurrentTime(ev.currentTarget.currentTime || 0)
                  if (Number.isFinite(ev.currentTarget.duration) && ev.currentTarget.duration > 0) {
                    setAudioDuration(ev.currentTarget.duration)
                  }
                },
                onDurationChange: (ev) => {
                  ev.currentTarget.playbackRate = playbackRate
                  if (Number.isFinite(ev.currentTarget.duration) && ev.currentTarget.duration > 0) {
                    setAudioDuration(ev.currentTarget.duration)
                  }
                },
              }),
              h('button', { className: 'avw-seek-btn avw-audio-desktop-ctrl', type: 'button', title: t('action.forward5'), onClick: () => seekBy(5) }, '5s', h(SeekFwdIcon)),
              h(
                'div',
                { className: 'avw-speed-group avw-audio-desktop-ctrl' },
                SPEEDS.map((sp) =>
                  h(
                    'button',
                    {
                      key: sp,
                      type: 'button',
                      className: `avw-speed-btn${playbackRate === sp ? ' is-active' : ''}`,
                      onClick: () => setPlaybackRate(sp),
                    },
                    `${sp}x`,
                  ),
                ),
              ),
              h('span', { className: 'avw-icon-btn avw-audio-desktop-ctrl', title: t('notice.audioHint'), 'aria-label': t('notice.audioHint'), style: { cursor: 'help' } }, h(KeyboardIcon)),
              h(
                'div',
                { className: 'avw-mplayer' },
                h('input', {
                  type: 'range',
                  className: 'avw-mplayer-range',
                  min: 0,
                  max: totalDur > 0 ? totalDur : 100,
                  step: 0.1,
                  value: clampedTime,
                  disabled: totalDur <= 0,
                  'aria-label': 'Audio progress',
                  style: { '--avw-pct': `${pct.toFixed(2)}%` },
                  onChange: (ev) => {
                    const val = Number(ev.currentTarget.value)
                    const el = audioRef.current
                    if (el && Number.isFinite(val)) {
                      el.currentTime = val
                      setCurrentTime(val)
                    }
                  },
                }),
                h(
                  'div',
                  { className: 'avw-mplayer-row' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'avw-mplayer-play',
                      'aria-label': isPlaying ? t('action.pause') : t('action.play'),
                      onClick: togglePlay,
                    },
                    isPlaying ? h(PauseIcon) : h(PlayIcon),
                  ),
                  h('button', { type: 'button', className: 'avw-mplayer-seek', onClick: () => seekBy(-5) }, h(SeekBackIcon), '5'),
                  h('button', { type: 'button', className: 'avw-mplayer-seek', onClick: () => seekBy(5) }, '5', h(SeekFwdIcon)),
                  h('span', { className: 'avw-mplayer-time' }, `${formatTimecode(clampedTime)} / ${totalDur > 0 ? formatTimecode(totalDur) : '--:--'}`),
                  h(
                    'div',
                    { className: 'avw-mplayer-right' },
                    h('button', { type: 'button', className: 'avw-mplayer-pill is-accent', onClick: cycleSpeed }, `${playbackRate}x`),
                    showFollowToggle
                      ? h(
                          'button',
                          {
                            type: 'button',
                            className: `avw-mplayer-pill${autoFollow || followPausedByScroll ? ' is-dark' : ''}`,
                            onClick: handleFollowBtn,
                          },
                          followPausedByScroll ? t('follow.backShort') : t('follow.autoShort'),
                        )
                      : null,
                  ),
                ),
              ),
            ),
          )
        }

        const renderDiffNavBar = (diffObj) => {
          if (!diffObj || diffObj.diffCount <= 0) return null
          return h(
            'div',
            { className: 'avw-diff-nav' },
            h('span', { className: 'avw-diff-nav-count' }, `${activeDiffIdx + 1}/${diffObj.diffCount}`),
            h('button', { className: 'avw-diff-nav-btn', type: 'button', title: t('action.prevDiff'), 'aria-label': t('action.prevDiff'), onClick: () => stepDiff(-1) }, h(ChevronLeftIcon)),
            h('button', { className: 'avw-diff-nav-btn', type: 'button', title: t('action.nextDiff'), 'aria-label': t('action.nextDiff'), onClick: () => stepDiff(1) }, h(ChevronRightIcon)),
          )
        }

        const renderRefTabs = () =>
          h(
            'div',
            { className: 'avw-tabs' },
            [
              { id: 'primary', label: t('ref.primary'), show: true },
              { id: 'draft', label: t('ref.draft'), show: Boolean(detail?.texts?.draft) },
              { id: 'proofreadDiff', label: t('ref.proofreadDiff'), show: Boolean(detail?.diffs?.proofread) },
              {
                id: 'suspects',
                label: detail?.suspects?.length ? `${t('ref.suspects')} (${detail.suspects.length})` : t('ref.suspects'),
                show: Boolean(detail?.texts?.draft || detail?.suspects?.length),
              },
              { id: 'versionsDiff', label: t('ref.versionsDiff'), show: Boolean(detail?.proofreadVersions?.length) },
              { id: 'humanDiff', label: t('ref.humanDiff'), show: true },
            ]
              .filter((x) => x.show)
              .map((tab) =>
                h(
                  'button',
                  {
                    key: tab.id,
                    type: 'button',
                    className: `avw-tab${refTab === tab.id ? ' is-active' : ''}`,
                    onClick: () => {
                      setRefTab(tab.id)
                      setActiveDiffIdx(0)
                    },
                  },
                  tab.label,
                ),
              ),
          )

        const renderLlmSelect = ({ value, onChange, allowSkip = false, ariaLabel, disabled = false }) => {
          const providers = Array.isArray(llmOptions?.providers) ? llmOptions.providers : []
          const defSel = llmOptions?.defaultSelection
          const followLabel = defSel
            ? `${t('llm.followDefault')} (${defSel.provider}/${defSel.model})`
            : `${t('llm.followDefault')} (${t('llm.noDefaultSelected')})`
          return h(
            'select',
            {
              className: 'avw-select',
              value,
              disabled,
              'aria-label': ariaLabel,
              onChange: (ev) => onChange(ev.target.value),
            },
            h('option', { value: '' }, t('llm.defaultOption')),
            h('option', { value: '__follow__', disabled: !defSel }, followLabel),
            allowSkip ? h('option', { value: '__skip__' }, t('llm.skipOption')) : null,
            providers.map((p) =>
              p.models && p.models.length > 0
                ? h(
                    'optgroup',
                    { key: p.id, label: p.name || p.id },
                    p.models.map((m) =>
                      h(
                        'option',
                        { key: `${p.id}/${m.id}`, value: encodeModelValue(p.id, m.id) },
                        m.name && m.name !== m.id ? `${m.name} (${m.id})` : m.id,
                      ),
                    ),
                  )
                : null,
            ),
          )
        }

        const updateStageDraft = (stageKey, patch) => {
          setSettingsDraft((prev) => {
            if (!prev) return prev
            return { ...prev, [stageKey]: { ...prev[stageKey], ...patch } }
          })
        }

        const addCandidateRow = (stageKey) => {
          const providers = Array.isArray(llmOptions?.providers) ? llmOptions.providers : []
          const firstP = providers[0]
          const firstM = firstP?.models?.[0]?.id || ''
          const row = {
            key: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            provider: firstP?.id || '',
            model: firstM,
            manual: !firstM,
          }
          setSettingsDraft((prev) => {
            if (!prev) return prev
            return {
              ...prev,
              [stageKey]: {
                ...prev[stageKey],
                candidates: [...(prev[stageKey].candidates || []), row],
              },
            }
          })
        }

        const updateCandidateRow = (stageKey, rowKey, patch) => {
          setSettingsDraft((prev) => {
            if (!prev) return prev
            const next = (prev[stageKey].candidates || []).map((c) => (c.key === rowKey ? { ...c, ...patch } : c))
            return { ...prev, [stageKey]: { ...prev[stageKey], candidates: next } }
          })
        }

        const moveCandidateRow = (stageKey, idx, delta) => {
          setSettingsDraft((prev) => {
            if (!prev) return prev
            const list = [...(prev[stageKey].candidates || [])]
            const target = idx + delta
            if (target < 0 || target >= list.length) return prev
            const [item] = list.splice(idx, 1)
            list.splice(target, 0, item)
            return { ...prev, [stageKey]: { ...prev[stageKey], candidates: list } }
          })
        }

        const removeCandidateRow = (stageKey, rowKey) => {
          setSettingsDraft((prev) => {
            if (!prev) return prev
            return {
              ...prev,
              [stageKey]: {
                ...prev[stageKey],
                candidates: (prev[stageKey].candidates || []).filter((c) => c.key !== rowKey),
              },
            }
          })
        }

        const renderStageSettingsCard = (stageKey, title) => {
          const st = settingsDraft?.[stageKey]
          if (!st) return null
          const providers = Array.isArray(llmOptions?.providers) ? llmOptions.providers : []
          const defSel = llmOptions?.defaultSelection
          return h(
            'div',
            { className: 'avw-stage-card' },
            h(
              'div',
              { className: 'avw-stage-head' },
              h('strong', { style: { fontSize: '13px' } }, title),
              h(
                'label',
                { className: 'avw-stage-toggle' },
                h('input', {
                  type: 'checkbox',
                  checked: st.enabled,
                  onChange: (ev) => updateStageDraft(stageKey, { enabled: ev.target.checked }),
                }),
                t('llm.enableStage'),
              ),
            ),
            h(
              'div',
              { className: 'avw-follow-default-row' },
              h(
                'label',
                { className: 'avw-check-label' },
                h('input', {
                  type: 'checkbox',
                  checked: st.followDefault,
                  onChange: (ev) => updateStageDraft(stageKey, { followDefault: ev.target.checked }),
                }),
                h('span', null, t('llm.followDefaultToggle')),
              ),
              defSel
                ? h('span', { className: 'avw-badge avw-badge-accent avw-mono avw-model-chip' }, `${defSel.provider}/${defSel.model}`)
                : h('span', { className: 'avw-hint' }, `(${t('llm.noDefaultSelected')})`),
            ),
            h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
              h(
                'div',
                { className: 'avw-cand-head' },
                h('span', { className: 'avw-hint' }, t('llm.candidatesTitle')),
                h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => addCandidateRow(stageKey) }, `+ ${t('action.addCandidate')}`),
              ),
              st.candidates.length === 0
                ? h('div', { className: 'avw-hint' }, t('llm.noCandidates'))
                : st.candidates.map((row, idx) => {
                    const provObj = providers.find((p) => p.id === row.provider)
                    const models = provObj?.models || []
                    const useManual = row.manual || models.length === 0
                    return h(
                      'div',
                      { key: row.key, className: 'avw-cand-row' },
                      providers.length > 0
                        ? h(
                            'select',
                            {
                              className: 'avw-select',
                              style: { maxWidth: '100%' },
                              value: row.provider,
                              onChange: (ev) => {
                                const nextP = ev.target.value
                                const nextObj = providers.find((p) => p.id === nextP)
                                const firstM = nextObj?.models?.[0]?.id || ''
                                updateCandidateRow(stageKey, row.key, { provider: nextP, model: firstM, manual: !firstM })
                              },
                            },
                            !providers.some((p) => p.id === row.provider) && row.provider
                              ? h('option', { value: row.provider }, row.provider)
                              : null,
                            providers.map((p) => h('option', { key: p.id, value: p.id }, p.name || p.id)),
                          )
                        : h('input', {
                            className: 'avw-input',
                            placeholder: t('llm.provider'),
                            value: row.provider,
                            onChange: (ev) => updateCandidateRow(stageKey, row.key, { provider: ev.target.value }),
                          }),
                      useManual
                        ? h('input', {
                            className: 'avw-input',
                            placeholder: t('llm.manualPlaceholder'),
                            value: row.model,
                            onChange: (ev) => updateCandidateRow(stageKey, row.key, { model: ev.target.value }),
                          })
                        : h(
                            'select',
                            {
                              className: 'avw-select',
                              style: { maxWidth: '100%' },
                              value: row.model,
                              onChange: (ev) => updateCandidateRow(stageKey, row.key, { model: ev.target.value }),
                            },
                            !models.some((m) => m.id === row.model) && row.model
                              ? h('option', { value: row.model }, row.model)
                              : null,
                            models.map((m) =>
                              h('option', { key: m.id, value: m.id }, m.name && m.name !== m.id ? `${m.name} (${m.id})` : m.id),
                            ),
                          ),
                      h(
                        'div',
                        { className: 'avw-cand-actions' },
                        models.length > 0
                          ? h(
                              'button',
                              {
                                className: 'avw-btn avw-btn-sm',
                                type: 'button',
                                onClick: () => updateCandidateRow(stageKey, row.key, { manual: !row.manual }),
                              },
                              row.manual ? t('action.useList') : t('action.manualInput'),
                            )
                          : null,
                        h('button', { className: 'avw-btn avw-btn-sm', type: 'button', disabled: idx === 0, onClick: () => moveCandidateRow(stageKey, idx, -1) }, '↑'),
                        h('button', { className: 'avw-btn avw-btn-sm', type: 'button', disabled: idx === st.candidates.length - 1, onClick: () => moveCandidateRow(stageKey, idx, 1) }, '↓'),
                        h('button', { className: 'avw-btn avw-btn-sm avw-btn-danger', type: 'button', onClick: () => removeCandidateRow(stageKey, row.key) }, '×'),
                      ),
                    )
                  }),
            ),
            h(
              'div',
              { className: 'avw-stage-params' },
              h(
                'label',
                { className: 'avw-stage-param' },
                h('span', { className: 'avw-hint' }, t('llm.unitMaxChars')),
                h('input', {
                  className: 'avw-input',
                  type: 'number',
                  min: 200,
                  step: 200,
                  style: { width: '90px' },
                  value: st.unitMaxChars,
                  onChange: (ev) => updateStageDraft(stageKey, { unitMaxChars: Number(ev.target.value) }),
                }),
              ),
              h(
                'label',
                { className: 'avw-stage-param' },
                h('span', { className: 'avw-hint' }, t('llm.maxAttempts')),
                h('input', {
                  className: 'avw-input',
                  type: 'number',
                  min: 1,
                  max: 5,
                  style: { width: '64px' },
                  value: st.maxAttemptsPerModel,
                  onChange: (ev) => updateStageDraft(stageKey, { maxAttemptsPerModel: Number(ev.target.value) }),
                }),
              ),
            ),
          )
        }

        const renderAsrSettings = () => {
          if (typeof props?.renderSlot !== 'function') {
            return h('div', { className: 'avw-hint' }, t('settings.asrMissing'))
          }
          let node = null
          try {
            node = props.renderSlot(SETTINGS_ASR_SLOT, { embedded: true })
          } catch {
            node = null
          }
          const empty =
            node === null ||
            node === undefined ||
            node === false ||
            (Array.isArray(node) && node.every((item) => item === null || item === undefined || item === false))
          if (empty) {
            return h('div', { className: 'avw-hint' }, t('settings.asrMissing'))
          }
          return node
        }

        const renderSettingsModal = () => {
          if (!settingsOpen) return null
          const failedProviders = (llmOptions?.providers || []).filter((p) => p.ok === false)
          return h(
            'div',
            { className: 'avw-modal-backdrop', onClick: (ev) => { if (ev.target === ev.currentTarget && !settingsSaving) setSettingsOpen(false) } },
            h(
              'div',
              {
                className: `avw-modal${settingsTab === 'asr' ? ' is-wide' : ''}`,
                role: 'dialog',
                'aria-modal': true,
                'aria-label': t('llm.settingsTitle'),
              },
              h(
                'div',
                { className: 'avw-modal-head' },
                h(
                  'div',
                  { className: 'avw-modal-head-top' },
                  h('h3', { className: 'avw-modal-title' }, t('llm.settingsTitle')),
                  h(
                    'div',
                    { className: 'avw-modal-head-actions' },
                    settingsTab === 'llm'
                      ? h(
                          'button',
                          { className: 'avw-btn avw-btn-sm', type: 'button', disabled: loadingLlmOptions, onClick: () => void loadLlmOptions({ refresh: true }) },
                          loadingLlmOptions ? t('label.loading') : t('action.refreshModels'),
                        )
                      : null,
                    h('button', { className: 'avw-btn avw-btn-sm', type: 'button', disabled: settingsSaving, onClick: () => setSettingsOpen(false) }, t('action.close')),
                  ),
                ),
                h('div', { className: 'avw-hint avw-modal-sub' }, t('llm.settingsSubtitle')),
              ),
              h(
                'div',
                { className: 'avw-modal-tabs', role: 'tablist' },
                h(
                  'button',
                  {
                    type: 'button',
                    role: 'tab',
                    'aria-selected': settingsTab === 'llm',
                    className: `avw-tab${settingsTab === 'llm' ? ' is-active' : ''}`,
                    onClick: () => setSettingsTab('llm'),
                  },
                  t('settings.tab.llm'),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    role: 'tab',
                    'aria-selected': settingsTab === 'asr',
                    className: `avw-tab${settingsTab === 'asr' ? ' is-active' : ''}`,
                    onClick: () => setSettingsTab('asr'),
                  },
                  t('settings.tab.asr'),
                ),
              ),
              h(
                'div',
                { className: 'avw-modal-body' },
                h(
                  'div',
                  { className: 'avw-settings-pane', style: { display: settingsTab === 'llm' ? 'flex' : 'none' } },
                  !settingsWritable && !settingsLoading
                    ? h('div', { className: 'avw-banner avw-banner-warn' }, t('llm.settingsReadOnly'))
                    : null,
                  settingsError
                    ? h('div', { className: 'avw-banner avw-banner-err' }, settingsError)
                    : null,
                  failedProviders.length > 0
                    ? h(
                        'div',
                        { className: 'avw-banner avw-banner-warn' },
                        failedProviders.map((p) => `${p.id}: ${t('llm.catalogError')} (${p.error || 'error'})`).join(' · '),
                      )
                    : null,
                  settingsLoading
                    ? h('div', { className: 'avw-empty' }, t('label.loading'))
                    : !settingsDraft
                      ? null
                    : h(
                        React.Fragment,
                        null,
                        renderStageSettingsCard('proofread', t('llm.stageProofread')),
                        renderStageSettingsCard('format', t('llm.stageFormat')),
                      ),
                ),
                h(
                  'div',
                  { className: 'avw-settings-pane', style: { display: settingsTab === 'asr' ? 'flex' : 'none' } },
                  renderAsrSettings(),
                ),
              ),
              settingsTab === 'llm'
                ? h(
                    'div',
                    { className: 'avw-modal-foot' },
                    h('span', { className: 'avw-hint' }, settingsNs ? `namespace: ${settingsNs}` : ''),
                    h(
                      'div',
                      { className: 'avw-modal-foot-actions' },
                      h('button', { className: 'avw-btn', type: 'button', onClick: () => setSettingsOpen(false) }, t('action.cancel')),
                      h(
                        'button',
                        {
                          className: 'avw-btn avw-btn-primary',
                          type: 'button',
                          disabled: settingsSaving || settingsLoading || !settingsWritable || !settingsNs || !settingsDraft,
                          onClick: () => void handleSaveSettings(),
                        },
                        settingsSaving ? t('action.saving') : t('action.saveSettings'),
                      ),
                    ),
                  )
                : h(
                    'div',
                    { className: 'avw-modal-foot avw-modal-foot-asr' },
                    h('span', { className: 'avw-hint' }, t('settings.asrHint')),
                    h('button', { className: 'avw-btn', type: 'button', onClick: () => setSettingsOpen(false) }, t('action.close')),
                  ),
            ),
          )
        }

        const renderReviewBody = () => {
          const risks = []
          const units = detail?.reports?.proofread?.units ?? []
          for (const u of units) {
            if (Array.isArray(u.risks)) {
              for (const r of u.risks) risks.push(r)
            }
          }
          const isFallback = detail.task.proofread?.status === 'failed'
          const prModelLabel = formatModelLabel(detail.reports?.proofread || detail.task.proofread)
          const prFailed = detail.task.proofread?.lastFailedTarget
          const prErrorText = detail.task.proofread?.lastError || detail.reports?.proofread?.lastError || ''
          const editorChars = countNormChars(editorText)
          const baseLabel = editorBase === 'human' ? t('base.human') : editorBase === 'primary' ? t('base.primary') : t('base.draft')

          return h(
            React.Fragment,
            null,
            isFallback
              ? h(
                  'div',
                  { className: 'avw-banner avw-banner-warn', style: { flexDirection: 'column', alignItems: 'stretch', gap: '8px' } },
                  h(
                    'div',
                    null,
                    h('div', null, t('notice.ruleFallback')),
                    prFailed || prErrorText
                      ? h(
                          'div',
                          { className: 'avw-hint avw-mono', style: { marginTop: '4px' } },
                          `${prFailed ? `${t('llm.failedTarget')}: ${prFailed.provider}/${prFailed.model}${prFailed.httpStatus ? ` (HTTP ${prFailed.httpStatus})` : ''} · ` : ''}${prErrorText}`,
                        )
                      : null,
                  ),
                  h(
                    'div',
                    { className: 'avw-inline-ctrl' },
                    renderLlmSelect({ value: reproofreadChoice, onChange: setReproofreadChoice, ariaLabel: t('llm.proofreadLabel'), disabled: reproofreading }),
                    h(
                      'button',
                      { className: 'avw-btn avw-btn-sm avw-btn-primary', type: 'button', disabled: reproofreading, onClick: () => void handleReproofread() },
                      reproofreading ? t('action.reproofreading') : t('action.retryWithModel'),
                    ),
                  ),
                )
              : null,
            risks.length > 0
              ? h(
                  'div',
                  { className: 'avw-banner avw-banner-warn' },
                  h(
                    'div',
                    { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' } },
                    h('strong', null, `${t('label.risks')}:`),
                    risks.map((r, i) =>
                      h('span', { key: i, className: 'avw-badge avw-badge-warn' }, t(`risk.${r.type}`) || r.type),
                    ),
                  ),
                )
              : null,
            h(
              'div',
              { className: 'avw-toolbar' },
              h(
                'div',
                { className: 'avw-seg' },
                [
                  { id: 'follow', label: isMobile ? t('mode.followShort') : t('mode.follow') },
                  { id: 'split', label: isMobile ? t('mode.splitShort') : t('mode.split') },
                  { id: 'edit', label: isMobile ? t('mode.editShort') : t('mode.edit') },
                  { id: 'diff', label: isMobile ? t('mode.diffShort') : t('mode.diff') },
                ].map((m) =>
                  h(
                    'button',
                    {
                      key: m.id,
                      type: 'button',
                      className: `avw-seg-btn${viewMode === m.id ? ' is-active' : ''}`,
                      onClick: () => handleSwitchViewMode(m.id),
                    },
                    m.label,
                  ),
                ),
              ),
              !isMobile
                ? h(
                    'div',
                    { className: 'avw-inline-ctrl' },
                    prModelLabel ? h('span', { className: 'avw-badge avw-mono', title: `${t('llm.actualModel')}: ${prModelLabel}` }, prModelLabel) : null,
                    renderLlmSelect({ value: reproofreadChoice, onChange: setReproofreadChoice, ariaLabel: t('llm.proofreadLabel'), disabled: reproofreading }),
                    h(
                      'button',
                      { className: 'avw-btn avw-btn-sm', type: 'button', disabled: reproofreading, onClick: () => void handleReproofread() },
                      reproofreading ? t('action.reproofreading') : t('action.reproofread'),
                    ),
                    viewMode === 'split' && activeDiffObj?.diffCount > 0 ? renderDiffNavBar(activeDiffObj) : null,
                  )
                : viewMode === 'split' && activeDiffObj?.diffCount > 0
                  ? renderDiffNavBar(activeDiffObj)
                  : null,
            ),
            pendingReplaceSource
              ? h(
                  'div',
                  { className: 'avw-banner avw-banner-warn' },
                  h('span', null, t('notice.replaceConfirm')),
                  h(
                    'div',
                    { style: { display: 'flex', gap: '6px' } },
                    h('button', { className: 'avw-btn avw-btn-sm avw-btn-danger', type: 'button', onClick: () => handleLoadSource(pendingReplaceSource, true) }, t('action.confirmDiscard')),
                    h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => setPendingReplaceSource(null) }, t('action.cancel')),
                  ),
                )
              : null,
            viewMode === 'follow'
              ? renderFollowPane({ editable: true })
              : viewMode === 'diff'
              ? h(
                  'div',
                  { className: 'avw-pane' },
                  h(
                    'div',
                    { className: 'avw-pane-head is-tabs' },
                    renderRefTabs(),
                    activeDiffObj?.diffCount > 0 ? renderDiffNavBar(activeDiffObj) : null,
                  ),
                  h('div', { className: 'avw-pane-body' }, renderRefPaneBody(refTab)),
                )
              : h(
                  'div',
                  {
                    className: 'avw-split',
                    style: viewMode === 'edit' ? { gridTemplateColumns: '1fr' } : undefined,
                  },
                  viewMode === 'split'
                    ? h(
                        'div',
                        { className: 'avw-pane avw-ref-pane' },
                        h(
                          'div',
                          { className: 'avw-pane-head is-tabs' },
                          renderRefTabs(),
                        ),
                        h('div', { className: 'avw-pane-body' }, renderRefPaneBody(refTab)),
                      )
                    : null,
                  h(
                    'div',
                    { className: 'avw-pane avw-editor-pane' },
                    h(
                      'div',
                      { className: 'avw-pane-head' },
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, overflow: 'hidden' } },
                        h('span', { style: { fontWeight: 600, fontSize: '12px', whiteSpace: 'nowrap' } }, baseLabel),
                        h('span', { className: 'avw-hint', style: { whiteSpace: 'nowrap' } }, `${editorChars} ${t('label.chars')}`),
                        dirty ? h('span', { className: 'avw-badge avw-badge-warn' }, t('notice.unsaved')) : null,
                      ),
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px', marginLeft: 'auto', flexWrap: 'wrap' } },
                        detail.texts?.human && (editorBase !== 'human' || editorText !== detail.texts.human)
                          ? h('button', { className: 'avw-btn avw-btn-sm', type: 'button', title: t('action.loadHuman'), onClick: () => handleLoadSource('human') }, t('action.loadHumanShort'))
                          : null,
                        detail.texts?.primary
                          ? h(
                              'button',
                              {
                                className: 'avw-btn avw-btn-sm',
                                type: 'button',
                                disabled: editorText === detail.texts.primary,
                                title: t('action.loadPrimary'),
                                onClick: () => handleLoadSource('primary'),
                              },
                              t('action.loadPrimary'),
                            )
                          : null,
                        detail.texts?.draft
                          ? h(
                              'button',
                              {
                                className: 'avw-btn avw-btn-sm',
                                type: 'button',
                                disabled: editorText === detail.texts.draft,
                                title: t('action.loadDraft'),
                                onClick: () => handleLoadSource('draft'),
                              },
                              t('action.loadDraft'),
                            )
                          : null,
                      ),
                    ),
                    h('textarea', {
                      className: 'avw-textarea',
                      value: editorText,
                      onChange: (ev) => setEditorText(ev.target.value),
                      spellCheck: false,
                    }),
                  ),
                ),
          )
        }

        const renderNewTaskModal = () => {
          if (!newTaskOpen) return null
          const profiles = Array.isArray(asrOptions?.profiles) ? asrOptions.profiles : []
          const importPreview = detectImportPreview(importForm.text, importForm.filename)
          return h(
            'div',
            { className: 'avw-modal-backdrop', onClick: (ev) => { if (ev.target === ev.currentTarget && !newTaskSubmitting) setNewTaskOpen(false) } },
            h(
              'div',
              { className: 'avw-modal is-compact', role: 'dialog', 'aria-modal': true, 'aria-label': t('newTask.title') },
              h(
                'div',
                { className: 'avw-modal-head' },
                h(
                  'div',
                  { className: 'avw-modal-head-top' },
                  h('h3', { className: 'avw-modal-title' }, t('newTask.title')),
                  h('button', { className: 'avw-btn avw-btn-sm', type: 'button', disabled: newTaskSubmitting, onClick: () => setNewTaskOpen(false) }, t('action.close')),
                ),
                h('div', { className: 'avw-hint avw-modal-sub' }, t('newTask.subtitle')),
              ),
              h(
                'div',
                { className: 'avw-modal-tabs', role: 'tablist' },
                h(
                  'button',
                  {
                    type: 'button',
                    role: 'tab',
                    className: `avw-tab${newTaskTab === 'transcribe' ? ' is-active' : ''}`,
                    'aria-selected': newTaskTab === 'transcribe',
                    disabled: newTaskSubmitting,
                    onClick: () => {
                      setNewTaskTab('transcribe')
                      setNewTaskError(null)
                    },
                  },
                  t('newTask.tabTranscribe'),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    role: 'tab',
                    className: `avw-tab${newTaskTab === 'import' ? ' is-active' : ''}`,
                    'aria-selected': newTaskTab === 'import',
                    disabled: newTaskSubmitting,
                    onClick: () => {
                      setNewTaskTab('import')
                      setNewTaskError(null)
                    },
                  },
                  t('newTask.tabImport'),
                ),
              ),
              h(
                'div',
                { className: 'avw-modal-body' },
                newTaskError ? h('div', { className: 'avw-banner avw-banner-err' }, newTaskError) : null,
                importProgress ? h('div', { className: 'avw-banner' }, importProgress) : null,
                newTaskTab === 'import'
                  ? h(
                      React.Fragment,
                      null,
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
                        h('input', {
                          ref: importDraftFileRef,
                          type: 'file',
                          accept: '.txt,.md,.srt,.vtt,.lrc,text/plain,text/markdown',
                          style: { display: 'none' },
                          onChange: (ev) => void handlePickImportFile(ev),
                        }),
                        h(
                          'button',
                          {
                            className: 'avw-btn avw-btn-sm',
                            type: 'button',
                            disabled: newTaskSubmitting,
                            onClick: () => importDraftFileRef.current?.click(),
                          },
                          t('importDraft.pickFile'),
                        ),
                        importForm.filename
                          ? h('span', { className: 'avw-badge avw-mono' }, importForm.filename)
                          : h('span', { className: 'avw-hint' }, t('importDraft.pickHint')),
                      ),
                      h(
                        'label',
                        { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                        h('span', { className: 'avw-hint' }, t('importDraft.title')),
                        h('input', {
                          className: 'avw-input',
                          style: { width: '100%' },
                          placeholder: t('importDraft.titlePlaceholder'),
                          value: importForm.title,
                          disabled: newTaskSubmitting,
                          onChange: (ev) => setImportForm((prev) => ({ ...prev, title: ev.target.value })),
                        }),
                      ),
                      h(
                        'div',
                        { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                        h(
                          'div',
                          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                          h('span', { className: 'avw-hint' }, t('importDraft.text')),
                          importPreview
                            ? h(
                                'span',
                                { className: `avw-badge${importPreview.format !== 'plain' ? ' avw-badge-ok' : ''}` },
                                `${t('importDraft.detectedPrefix')}${t(`importDraft.format.${importPreview.format}`)}${importPreview.count > 0 ? ` (${importPreview.count} ${t('importDraft.cueUnit')})` : ''}`,
                              )
                            : null,
                        ),
                        h('textarea', {
                          className: 'avw-textarea',
                          style: { minHeight: '140px', maxHeight: '260px', border: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.28))', borderRadius: '8px', padding: '8px 10px', resize: 'vertical' },
                          placeholder: t('importDraft.textPlaceholder'),
                          value: importForm.text,
                          disabled: newTaskSubmitting,
                          spellCheck: false,
                          onChange: (ev) => setImportForm((prev) => ({ ...prev, text: ev.target.value })),
                        }),
                      ),
                      h(
                        'div',
                        { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
                        h('span', { className: 'avw-hint' }, t('importDraft.audioSection')),
                        h(
                          'div',
                          { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
                          h('input', {
                            ref: importAudioFileRef,
                            type: 'file',
                            accept: 'audio/*,video/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.webm,.mp4,.mov,.mkv',
                            style: { display: 'none' },
                            onChange: handlePickImportAudio,
                          }),
                          h(
                            'button',
                            {
                              className: 'avw-btn avw-btn-sm',
                              type: 'button',
                              disabled: newTaskSubmitting,
                              onClick: () => importAudioFileRef.current?.click(),
                            },
                            t('importDraft.uploadAudio'),
                          ),
                          importForm.audioFile
                            ? h(
                                React.Fragment,
                                null,
                                h('span', { className: 'avw-badge avw-mono' }, `${importForm.audioFile.name} (${formatBytesCompact(importForm.audioFile.size)})`),
                                h(
                                  'button',
                                  {
                                    className: 'avw-btn avw-btn-sm',
                                    type: 'button',
                                    disabled: newTaskSubmitting,
                                    onClick: () => setImportForm((prev) => ({ ...prev, audioFile: null })),
                                  },
                                  t('importDraft.clearAudio'),
                                ),
                              )
                            : null,
                        ),
                        !importForm.audioFile
                          ? h(
                              React.Fragment,
                              null,
                              h(
                                'div',
                                { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' } },
                                h('input', {
                                  className: 'avw-input',
                                  style: { flex: '1 1 200px', minWidth: 0 },
                                  placeholder: t('importDraft.audioPathPlaceholder'),
                                  value: importForm.audioSource,
                                  disabled: newTaskSubmitting,
                                  onChange: (ev) => setImportForm((prev) => ({ ...prev, audioSource: ev.target.value })),
                                }),
                                importForm.audioSource.trim()
                                  ? h(
                                      'button',
                                      {
                                        className: 'avw-btn avw-btn-sm',
                                        type: 'button',
                                        disabled: newTaskSubmitting || subProbeState.loading,
                                        onClick: () => void handleProbeSubtitles(importForm.audioSource),
                                      },
                                      subProbeState.loading && subProbeState.source === importForm.audioSource.trim() ? t('sub.probing') : t('sub.probe'),
                                    )
                                  : null,
                              ),
                              renderSubtitleProbeResult(importForm.audioSource, { switchTab: false }),
                            )
                          : null,
                      ),
                      h(
                        'label',
                        { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                        h('span', { className: 'avw-hint' }, t('newTask.termsPath')),
                        h('input', {
                          className: 'avw-input',
                          style: { width: '100%' },
                          placeholder: t('newTask.termsPlaceholder'),
                          value: importForm.termsPath,
                          disabled: newTaskSubmitting,
                          onChange: (ev) => setImportForm((prev) => ({ ...prev, termsPath: ev.target.value })),
                        }),
                      ),
                      h(
                        'label',
                        { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '12px' } },
                        h('input', {
                          type: 'checkbox',
                          checked: importForm.runProofread,
                          disabled: newTaskSubmitting,
                          onChange: (ev) => setImportForm((prev) => ({ ...prev, runProofread: ev.target.checked })),
                        }),
                        t('importDraft.runProofread'),
                      ),
                      importForm.runProofread
                        ? h(
                            'label',
                            { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                            h('span', { className: 'avw-hint' }, t('llm.proofreadLabel')),
                            renderLlmSelect({
                              value: importForm.proofreadChoice,
                              onChange: (v) => setImportForm((prev) => ({ ...prev, proofreadChoice: v })),
                              ariaLabel: t('llm.proofreadLabel'),
                              disabled: newTaskSubmitting,
                            }),
                          )
                        : null,
                    )
                  : h(
                      React.Fragment,
                      null,
                      asrOptions && profiles.length === 0
                  ? h(
                      'div',
                      { className: 'avw-banner avw-banner-warn', style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } },
                      h('span', null, t('newTask.noAsr')),
                      h(
                        'button',
                        {
                          className: 'avw-btn avw-btn-sm',
                          type: 'button',
                          onClick: () => {
                            setNewTaskOpen(false)
                            void openSettingsModal({ tab: 'asr' })
                          },
                        },
                        t('newTask.configureAsr'),
                      ),
                    )
                  : null,
                h(
                  'div',
                  { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                  h('span', { className: 'avw-hint' }, t('newTask.source')),
                  h(
                    'div',
                    { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' } },
                    h('input', {
                      className: 'avw-input',
                      style: { flex: '1 1 200px', minWidth: 0 },
                      placeholder: t('newTask.sourcePlaceholder'),
                      value: newTaskForm.source,
                      onChange: (ev) => setNewTaskForm((prev) => ({ ...prev, source: ev.target.value })),
                    }),
                    newTaskForm.source.trim()
                      ? h(
                          'button',
                          {
                            className: 'avw-btn avw-btn-sm',
                            type: 'button',
                            disabled: newTaskSubmitting || subProbeState.loading,
                            onClick: () => void handleProbeSubtitles(newTaskForm.source),
                          },
                          subProbeState.loading && subProbeState.source === newTaskForm.source.trim() ? t('sub.probing') : t('sub.probe'),
                        )
                      : null,
                  ),
                  renderSubtitleProbeResult(newTaskForm.source, { switchTab: true }),
                ),
                h(
                  'label',
                  { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                  h('span', { className: 'avw-hint' }, t('newTask.primaryAsr')),
                  h(
                    'select',
                    {
                      className: 'avw-select',
                      style: { maxWidth: '100%' },
                      value: newTaskForm.primaryProfile,
                      onChange: (ev) => setNewTaskForm((prev) => ({ ...prev, primaryProfile: ev.target.value })),
                    },
                    profiles.map((p) =>
                      h(
                        'option',
                        { key: p.id, value: p.id, disabled: !p.enabled || !p.credentialConfigured },
                        `${p.label || p.id}${!p.enabled ? ` (${t('newTask.disabled')})` : !p.credentialConfigured ? ` (${t('newTask.noKey')})` : ''}`,
                      ),
                    ),
                  ),
                ),
                h(
                  'div',
                  { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
                  h(
                    'label',
                    { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                    h('span', { className: 'avw-hint' }, t('newTask.until')),
                    h(
                      'select',
                      {
                        className: 'avw-select',
                        style: { maxWidth: '100%' },
                        value: newTaskForm.until,
                        onChange: (ev) => setNewTaskForm((prev) => ({ ...prev, until: ev.target.value })),
                      },
                      h('option', { value: 'proofread' }, t('newTask.untilProofread')),
                      h('option', { value: 'asr' }, t('newTask.untilAsr')),
                    ),
                  ),
                  h(
                    'label',
                    { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                    h('span', { className: 'avw-hint' }, t('newTask.language')),
                    h('input', {
                      className: 'avw-input',
                      style: { width: '100%' },
                      placeholder: t('newTask.languagePlaceholder'),
                      value: newTaskForm.language,
                      onChange: (ev) => setNewTaskForm((prev) => ({ ...prev, language: ev.target.value })),
                    }),
                  ),
                ),
                newTaskForm.until === 'proofread'
                  ? h(
                      'label',
                      { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                      h('span', { className: 'avw-hint' }, t('llm.proofreadLabel')),
                      renderLlmSelect({
                        value: newTaskForm.proofreadChoice,
                        onChange: (v) => setNewTaskForm((prev) => ({ ...prev, proofreadChoice: v })),
                        ariaLabel: t('llm.proofreadLabel'),
                      }),
                    )
                  : null,
                h(
                  'label',
                  { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                  h('span', { className: 'avw-hint' }, t('newTask.termsPath')),
                  h('input', {
                    className: 'avw-input',
                    style: { width: '100%' },
                    placeholder: t('newTask.termsPlaceholder'),
                    value: newTaskForm.termsPath,
                    onChange: (ev) => setNewTaskForm((prev) => ({ ...prev, termsPath: ev.target.value })),
                  }),
                ),
                h(
                  'label',
                  { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '12px' } },
                  h('input', {
                    type: 'checkbox',
                    checked: newTaskForm.forceNew,
                    onChange: (ev) => setNewTaskForm((prev) => ({ ...prev, forceNew: ev.target.checked })),
                  }),
                  t('newTask.forceNew'),
                ),
                    ),
              ),
              h(
                'div',
                { className: 'avw-modal-foot' },
                h('span', { className: 'avw-hint' }, ''),
                h(
                  'div',
                  { style: { display: 'flex', gap: '8px' } },
                  h('button', { className: 'avw-btn', type: 'button', disabled: newTaskSubmitting, onClick: () => setNewTaskOpen(false) }, t('action.cancel')),
                  newTaskTab === 'import'
                    ? h(
                        'button',
                        {
                          className: 'avw-btn avw-btn-primary',
                          type: 'button',
                          disabled: newTaskSubmitting || !importForm.text.trim(),
                          onClick: () => void handleImportDraft(),
                        },
                        importProgress || (newTaskSubmitting ? t('action.startingTask') : importForm.runProofread ? t('importDraft.submitAndProofread') : t('importDraft.submit')),
                      )
                    : h(
                        'button',
                        {
                          className: 'avw-btn avw-btn-primary',
                          type: 'button',
                          disabled: newTaskSubmitting || !newTaskForm.source.trim(),
                          onClick: () => void handleStartNewTask(),
                        },
                        newTaskSubmitting ? t('action.startingTask') : t('action.startTask'),
                      ),
                ),
              ),
            ),
          )
        }

        const renderConfirmedBody = () => {
          const conf = detail.task.confirmation
          const fmt = detail.task.format ?? {}
          const fmtReport = detail.reports?.format
          const guard = fmtReport?.contentGuard
          const sourceKindLabel = conf?.sourceKind ? t(`source.${conf.sourceKind}`) || conf.sourceKind : '-'
          const fmtModelLabel = formatModelLabel(fmtReport || fmt)
          const fmtFailed = fmt.lastFailedTarget || fmtReport?.lastFailedTarget

          return h(
            React.Fragment,
            null,
            h(
              'div',
              { className: 'avw-card' },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
                  h('span', { className: 'avw-badge avw-badge-ok' }, t('status.confirmed')),
                  h('span', { className: 'avw-badge avw-badge-accent' }, `${t('label.sourceKind')}: ${sourceKindLabel}`),
                  conf?.confirmedAt ? h('span', { className: 'avw-hint' }, `${t('label.confirmedAt')}: ${conf.confirmedAt}`) : null,
                ),
                h(
                  'div',
                  { className: 'avw-inline-ctrl' },
                  h(
                    'button',
                    {
                      className: 'avw-btn avw-btn-sm',
                      type: 'button',
                      disabled: reopening,
                      onClick: () => setPendingReopen(true),
                    },
                    t('action.reopenForEdit'),
                  ),
                  renderLlmSelect({ value: reformatChoice, onChange: setReformatChoice, allowSkip: true, ariaLabel: t('llm.formatLabel'), disabled: reformatting }),
                  h(
                    'button',
                    {
                      className: `avw-btn avw-btn-sm${fmt.status === 'failed' || fmt.status === 'skipped' ? ' avw-btn-primary' : ''}`,
                      type: 'button',
                      disabled: reformatting,
                      onClick: () => void handleRetryFormat({ force: fmt.status === 'ok' }),
                    },
                    t('action.reformatWithModel'),
                  ),
                ),
              ),
              pendingReopen
                ? h(
                    'div',
                    { className: 'avw-banner avw-banner-warn' },
                    h('span', null, t('notice.reopenConfirm')),
                    h(
                      'div',
                      { style: { display: 'flex', gap: '6px', flexShrink: 0 } },
                      h('button', { className: 'avw-btn avw-btn-sm', type: 'button', disabled: reopening, onClick: () => setPendingReopen(false) }, t('action.cancel')),
                      h('button', { className: 'avw-btn avw-btn-sm avw-btn-primary', type: 'button', disabled: reopening, onClick: () => void handleReopenForEdit() }, reopening ? t('action.reopening') : t('action.reopenForEdit')),
                    ),
                  )
                : null,
              fmt.status === 'pending' || detail.task.phase === 'formatting'
                ? h('div', { className: 'avw-banner' }, t('label.formatPending'))
                : fmt.status === 'ok'
                  ? h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '12px' } },
                      guard?.ok
                        ? h('span', { className: 'avw-badge avw-badge-ok' }, `${t('label.guardOk')} (${guard.srcLen}/${guard.outLen} ${t('label.chars')})`)
                        : null,
                      fmtModelLabel ? h('span', { className: 'avw-hint avw-mono' }, `${t('llm.actualModel')}: ${fmtModelLabel}`) : null,
                    )
                  : fmt.status === 'failed'
                    ? h(
                        'div',
                        { className: 'avw-banner avw-banner-err', style: { flexDirection: 'column', alignItems: 'stretch', gap: '8px' } },
                        h(
                          'div',
                          { style: { minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere', wordBreak: 'break-word' } },
                          h('div', null, `${t('status.formatFailed')}: ${fmt.reason || ''} — ${t('label.formatFailedHint')}`),
                          fmtFailed
                            ? h('div', { className: 'avw-hint avw-mono', style: { marginTop: '4px' } }, `${t('llm.failedTarget')}: ${fmtFailed.provider}/${fmtFailed.model}${fmtFailed.httpStatus ? ` (HTTP ${fmtFailed.httpStatus})` : ''}`)
                            : null,
                        ),
                        h(
                          'div',
                          { className: 'avw-inline-ctrl' },
                          renderLlmSelect({ value: reformatChoice, onChange: setReformatChoice, ariaLabel: t('llm.formatLabel'), disabled: reformatting }),
                          h(
                            'button',
                            { className: 'avw-btn avw-btn-sm avw-btn-primary', type: 'button', disabled: reformatting, onClick: () => void handleRetryFormat({ force: true }) },
                            t('action.retryWithModel'),
                          ),
                        ),
                      )
                    : fmt.status === 'skipped'
                      ? h('div', { className: 'avw-hint' }, t('status.formatSkipped'))
                      : null,
            ),
            h(
              'div',
              { className: 'avw-pane' },
              h(
                'div',
                { className: 'avw-pane-head is-tabs' },
                h(
                  'div',
                  { className: 'avw-tabs' },
                  [
                    { id: 'transcriptMd', label: t('tab.transcriptMd'), show: true },
                    { id: 'transcriptTxt', label: t('tab.transcriptTxt'), show: true },
                    { id: 'follow', label: t('tab.follow'), show: Boolean(detail.timeline?.sentences?.length) },
                    { id: 'humanDiff', label: t('tab.humanDiff'), show: Boolean(detail.diffs?.humanVsDraft || detail.diffs?.humanVsPrimary) },
                    { id: 'versionsDiff', label: t('tab.versionsDiff'), show: Boolean(detail.proofreadVersions?.length) },
                    { id: 'proofreadDiff', label: t('tab.proofreadDiff'), show: Boolean(detail.diffs?.proofread) },
                    {
                      id: 'suspects',
                      label: detail.suspects?.length ? `${t('tab.suspects')} (${detail.suspects.length})` : t('tab.suspects'),
                      show: Boolean(detail.suspects?.length),
                    },
                    { id: 'failedDraft', label: t('tab.failedDraft'), show: Boolean(detail.texts?.formatFailedDraft) },
                    { id: 'history', label: t('tab.history'), show: true },
                  ]
                    .filter((x) => x.show)
                    .map((tab) =>
                      h(
                        'button',
                        {
                          key: tab.id,
                          type: 'button',
                          className: `avw-tab${doneTab === tab.id ? ' is-active' : ''}`,
                          onClick: () => {
                            setDoneTab(tab.id)
                            setActiveDiffIdx(0)
                          },
                        },
                        tab.label,
                      ),
                    ),
                ),
                (doneTab === 'humanDiff' || doneTab === 'versionsDiff' || doneTab === 'proofreadDiff') && activeDiffObj?.diffCount > 0
                  ? renderDiffNavBar(activeDiffObj)
                  : doneTab === 'transcriptMd' && detail.texts?.transcriptMd
                  ? h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => void handleCopy('md', detail.texts.transcriptMd) }, copiedKey === 'md' ? t('action.copied') : t('action.copy'))
                  : doneTab === 'transcriptTxt' && detail.texts?.transcript
                    ? h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => void handleCopy('txt', detail.texts.transcript) }, copiedKey === 'txt' ? t('action.copied') : t('action.copy'))
                    : null,
              ),
              doneTab === 'follow'
                ? renderFollowPane({ editable: false, embedded: true })
                : h(
                    'div',
                    { className: 'avw-pane-body' },
                    doneTab === 'transcriptMd'
                  ? detail.texts?.transcriptMd || h('div', { className: 'avw-empty' }, t('label.noMd'))
                  : doneTab === 'transcriptTxt'
                    ? detail.texts?.transcript || ''
                    : doneTab === 'humanDiff'
                      ? renderHumanDiffPane({ allowSaveAction: false })
                    : doneTab === 'versionsDiff'
                      ? renderVersionsDiffPane()
                    : doneTab === 'proofreadDiff'
                      ? renderDiffContent(detail.diffs?.proofread)
                      : doneTab === 'suspects'
                        ? renderSuspectsPane()
                        : doneTab === 'failedDraft'
                          ? detail.texts?.formatFailedDraft || ''
                          : detail.history?.length
                            ? h(
                                'div',
                                { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
                                detail.history.map((entry, idx) =>
                                  h(
                                    'div',
                                    { key: idx, className: 'avw-history-item' },
                                    h('span', { className: 'avw-mono' }, entry.file),
                                    h(
                                      'span',
                                      { className: 'avw-hint' },
                                      entry.kind === 'confirm'
                                        ? `${entry.sourceKind ? t(`source.${entry.sourceKind}`) || entry.sourceKind : ''} · ${entry.timestamp}`
                                        : entry.kind === 'proofread'
                                          ? `${t('history.proofreadArchive')} · ${entry.stickyKey || entry.model || '-'} · ${entry.status || ''} · ${entry.timestamp}`
                                          : entry.kind === 'reopen'
                                            ? `${t('history.reopen')} · ${entry.timestamp}`
                                            : entry.timestamp,
                                    ),
                                  ),
                                ),
                              )
                            : h('div', { className: 'avw-empty' }, t('label.noHistory')),
              ),
            ),
          )
        }

        const renderRenameModal = () => {
          if (!renameTarget) return null
          const hasOrig = Boolean(renameTarget.orig_filename)
          const canReset = Boolean(renameTarget.display_title)
          return h(
            'div',
            {
              className: 'avw-modal-backdrop',
              onClick: (e) => { if (e.target === e.currentTarget) closeRenameModal() },
            },
            h(
              'div',
              { className: 'avw-modal', role: 'dialog', 'aria-modal': true, 'aria-label': t('rename.title'), style: { maxWidth: '460px' } },
              h(
                'div',
                { className: 'avw-modal-head' },
                h(
                  'div',
                  { className: 'avw-modal-head-top' },
                  h(
                    'div',
                    { style: { minWidth: 0, flex: '1 1 auto' } },
                    h('h3', { className: 'avw-modal-title' }, t('rename.title')),
                    h('div', { className: 'avw-hint avw-mono', style: { marginTop: '2px' } }, renameTarget.task_id),
                  ),
                  h('button', { className: 'avw-btn avw-btn-sm', type: 'button', disabled: renameSubmitting, onClick: closeRenameModal }, t('action.close')),
                ),
              ),
              h(
                'div',
                { className: 'avw-modal-body' },
                renameError ? h('div', { className: 'avw-banner avw-banner-err' }, renameError) : null,
                h(
                  'div',
                  { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' } },
                    h('label', { className: 'avw-hint', htmlFor: 'avw-rename-input', style: { fontWeight: 500 } }, t('rename.label')),
                    h('span', { className: 'avw-hint avw-mono' }, `${renameValue.length}/120`),
                  ),
                  h('input', {
                    id: 'avw-rename-input',
                    type: 'text',
                    className: 'avw-input',
                    maxLength: 120,
                    autoFocus: true,
                    value: renameValue,
                    placeholder: t('rename.placeholder'),
                    disabled: renameSubmitting,
                    onChange: (e) => {
                      setRenameValue(e.target.value)
                      if (renameError) setRenameError(null)
                    },
                    onKeyDown: (e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void handleSubmitRename()
                      } else if (e.key === 'Escape') {
                        e.preventDefault()
                        closeRenameModal()
                      }
                    },
                  }),
                  hasOrig
                    ? h('div', { className: 'avw-hint', style: { wordBreak: 'break-all' } }, `${t('rename.origFile')}${renameTarget.orig_filename}`)
                    : null,
                  h('div', { className: 'avw-hint' }, t('rename.hint')),
                ),
              ),
              h(
                'div',
                { className: 'avw-modal-foot', style: { justifyContent: 'space-between' } },
                canReset
                  ? h(
                      'button',
                      {
                        className: 'avw-btn avw-btn-sm',
                        type: 'button',
                        disabled: renameSubmitting,
                        onClick: () => void handleSubmitRename({ reset: true }),
                      },
                      t('action.renameReset'),
                    )
                  : h('span', null),
                h(
                  'div',
                  { style: { display: 'flex', gap: '8px' } },
                  h('button', { className: 'avw-btn', type: 'button', disabled: renameSubmitting, onClick: closeRenameModal }, t('action.cancel')),
                  h(
                    'button',
                    {
                      className: 'avw-btn avw-btn-primary',
                      type: 'button',
                      disabled: renameSubmitting,
                      onClick: () => void handleSubmitRename(),
                    },
                    renameSubmitting ? t('action.saving') : t('action.renameSave'),
                  ),
                ),
              ),
            ),
          )
        }

        const renderDeleteModal = () => {
          if (!deleteTarget) return null
          const hasSource = Boolean(deleteTarget.source)
          return h(
            'div',
            {
              className: 'avw-modal-backdrop',
              onClick: (e) => { if (e.target === e.currentTarget) closeDeleteModal() },
            },
            h(
              'div',
              { className: 'avw-modal', role: 'dialog', 'aria-modal': true, 'aria-label': t('delete.title'), style: { maxWidth: '460px' } },
              h(
                'div',
                { className: 'avw-modal-head' },
                h(
                  'div',
                  { className: 'avw-modal-head-top' },
                  h(
                    'div',
                    { style: { minWidth: 0, flex: '1 1 auto' } },
                    h('h3', { className: 'avw-modal-title' }, t('delete.title')),
                    h('div', { className: 'avw-hint avw-mono', style: { marginTop: '2px' } }, deleteTarget.task_id),
                  ),
                  h('button', { className: 'avw-btn avw-btn-sm', type: 'button', disabled: deleteSubmitting, onClick: closeDeleteModal }, t('action.close')),
                ),
              ),
              h(
                'div',
                { className: 'avw-modal-body' },
                deleteError ? h('div', { className: 'avw-banner avw-banner-err' }, deleteError) : null,
                h('div', { style: { fontWeight: 600, wordBreak: 'break-word' } }, deleteTarget.source_name || deleteTarget.task_id),
                h('div', { className: 'avw-hint', style: { marginTop: '6px' } }, t('delete.desc')),
                h(
                  'div',
                  { className: 'avw-banner avw-banner-ok', style: { marginTop: '8px', wordBreak: 'break-all' } },
                  hasSource ? `${t('delete.keepSource')}${deleteTarget.source}` : t('delete.noSourceHint'),
                ),
              ),
              h(
                'div',
                { className: 'avw-modal-foot' },
                h('button', { className: 'avw-btn', type: 'button', disabled: deleteSubmitting, onClick: closeDeleteModal }, t('action.cancel')),
                h(
                  'button',
                  {
                    className: 'avw-btn avw-btn-danger-solid',
                    type: 'button',
                    disabled: deleteSubmitting,
                    onClick: () => void handleConfirmDelete(),
                  },
                  deleteSubmitting ? t('action.deleting') : t('delete.confirmBtn'),
                ),
              ),
            ),
          )
        }

        const renderMainContent = () => {
          const renderMobileBack = () =>
            isMobile
              ? h(
                  'button',
                  {
                    className: 'avw-btn avw-btn-sm avw-mobile-back',
                    type: 'button',
                    onClick: () => {
                      setMobileMoreOpen(false)
                      setMobileShowDetail(false)
                    },
                  },
                  `← ${t('action.backToList')}`,
                )
              : null

          if (!outputRootConfigured) {
            return h('div', { className: 'avw-main-scroll' }, renderMobileBack(), h('div', { className: 'avw-empty' }, t('empty.noRoot')))
          }
          if (errorMsg && !detail) {
            return h(
              'div',
              { className: 'avw-main-scroll' },
              h(
                'div',
                { className: 'avw-banner avw-banner-err', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                h('span', null, errorMsg),
                h(
                  'div',
                  { style: { display: 'flex', gap: '6px' } },
                  renderMobileBack(),
                  selectedId
                    ? h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => void loadDetail(selectedId) }, t('action.refresh'))
                    : null,
                  h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => setErrorMsg(null) }, t('action.close')),
                ),
              ),
            )
          }
          if (!selectedId) {
            return h(
              'div',
              { className: 'avw-main-scroll' },
              renderMobileBack(),
              notice ? h('div', { className: `avw-banner avw-banner-${notice.kind}` }, notice.text) : null,
              h('div', { className: 'avw-empty' }, tasks.length === 0 ? t('empty.noTasks') : t('empty.selectTask')),
            )
          }
          if (loadingDetail && !detail) {
            return h('div', { className: 'avw-main-scroll' }, renderMobileBack(), h('div', { className: 'avw-empty' }, t('label.loading')))
          }
          if (!detail) return null

          const task = detail.task
          const targetLabel = dirty || editorBase === 'human'
            ? t('label.confirmTargetHuman')
            : editorBase === 'primary'
              ? t('label.confirmTargetRaw')
              : t('label.confirmTargetDraft')

          return h(
            React.Fragment,
            null,
            h(
              'div',
              { className: `avw-main-scroll${isMobile && task.confirmed ? ' is-mobile-scroll' : ''}` },
              h(
                'div',
                { className: 'avw-header' },
                h(
                  'div',
                  { className: 'avw-title-wrap' },
                  isMobile
                    ? h(
                        'button',
                        {
                          className: 'avw-back-btn',
                          type: 'button',
                          onClick: () => {
                            setMobileMoreOpen(false)
                            setMobileShowDetail(false)
                          },
                        },
                        h(ChevronLeftIcon),
                        t('action.backToList'),
                      )
                    : null,
                  h(
                    'h2',
                    {
                      className: 'avw-title',
                      title: task.orig_filename && task.orig_filename !== task.source_name
                        ? `${task.source_name}\n${t('rename.origFile')}${task.orig_filename}`
                        : (task.source_name || task.task_id),
                    },
                    task.source_name || task.task_id,
                  ),
                  !isMobile
                    ? h(
                        'button',
                        {
                          className: 'avw-title-action-btn',
                          type: 'button',
                          title: t('action.rename'),
                          'aria-label': t('action.rename'),
                          disabled: Boolean(task.is_active),
                          onClick: () => openRenameModal(task),
                        },
                        h(PencilIcon),
                      )
                    : null,
                  renderStatusBadge(task),
                  !isMobile && task.duration_seconds ? h('span', { className: 'avw-badge' }, formatDuration(task.duration_seconds)) : null,
                  !isMobile
                    ? h(
                        'button',
                        {
                          className: 'avw-id-chip',
                          type: 'button',
                          title: `${t('label.taskId')}: ${task.task_id}${task.output_dir ? `\n${t('label.outputDir')}: ${task.output_dir}` : ''}`,
                          onClick: () => void handleCopy('tid', task.task_id),
                        },
                        task.task_id,
                        copiedKey === 'tid' ? h(CheckIcon) : h(CopyIcon),
                      )
                    : null,
                  !isMobile ? h('span', { className: 'avw-workflow-hint' }, t('notice.workflow')) : null,
                ),
                isMobile
                  ? h(
                      'button',
                      {
                        className: `avw-icon-btn${timeOffset !== 0 ? ' avw-more-dot' : ''}`,
                        type: 'button',
                        title: t('action.more'),
                        'aria-label': t('action.more'),
                        onClick: () => setMobileMoreOpen((v) => !v),
                      },
                      h(MoreIcon),
                    )
                  : !task.confirmed && (task.phase === 'failed' || task.phase === 'cancelled')
                  ? h(
                      'div',
                      { style: { display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 } },
                      h('button', { className: 'avw-btn avw-btn-sm avw-btn-primary', type: 'button', disabled: resuming, onClick: () => void handleResume() }, resuming ? t('label.loading') : t('action.resume')),
                      h(
                        'button',
                        {
                          className: 'avw-title-action-btn is-danger',
                          type: 'button',
                          title: t('action.deleteTask'),
                          'aria-label': t('action.deleteTask'),
                          onClick: () => openDeleteModal(task),
                        },
                        h(TrashIcon),
                      ),
                    )
                  : h(
                      'button',
                      {
                        className: 'avw-title-action-btn is-danger',
                        type: 'button',
                        title: task.is_active ? t('delete.activeBlocked') : t('action.deleteTask'),
                        'aria-label': t('action.deleteTask'),
                        disabled: Boolean(task.is_active),
                        onClick: () => openDeleteModal(task),
                      },
                      h(TrashIcon),
                    ),
              ),
              isMobile && mobileMoreOpen
                ? h(
                    'div',
                    { className: 'avw-more-panel' },
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                      h(
                        'button',
                        {
                          className: 'avw-id-chip',
                          type: 'button',
                          onClick: () => void handleCopy('tid', task.task_id),
                        },
                        task.task_id,
                        copiedKey === 'tid' ? h(CheckIcon) : h(CopyIcon),
                      ),
                      task.duration_seconds ? h('span', { className: 'avw-badge' }, formatDuration(task.duration_seconds)) : null,
                    ),
                    h('div', { className: 'avw-hint' }, t('notice.workflow')),
                    (() => {
                      const ts = detail?.timeline?.timingSource || 'estimated'
                      return h(
                        'div',
                        { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                        h('span', { className: `avw-badge ${ts === 'estimated' ? 'avw-badge-warn' : 'avw-badge-ok'}`, style: { alignSelf: 'flex-start' } }, t(`timing.${ts}`) || ts),
                        ts === 'estimated' ? h('div', { className: 'avw-hint' }, t('timing.estimatedHint')) : null,
                      )
                    })(),
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                      h('span', { className: 'avw-hint' }, t('follow.offset')),
                      h(
                        'div',
                        { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } },
                        h('button', { type: 'button', className: 'avw-speed-btn', onClick: () => setTimeOffset((v) => Number((v - 0.5).toFixed(1))) }, '-0.5s'),
                        h(
                          'button',
                          { type: 'button', className: `avw-speed-btn${timeOffset !== 0 ? ' is-active' : ''}`, onClick: () => setTimeOffset(0) },
                          `${timeOffset > 0 ? '+' : ''}${timeOffset.toFixed(1)}s`,
                        ),
                        h('button', { type: 'button', className: 'avw-speed-btn', onClick: () => setTimeOffset((v) => Number((v + 0.5).toFixed(1))) }, '+0.5s'),
                      ),
                    ),
                    task.needs_review && detail?.diffs?.proofread && editorBase === 'draft' && !dirty
                      ? h(
                          'div',
                          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' } },
                          h('span', { className: 'avw-hint' }, t('ref.proofreadDiff')),
                          h(
                            'div',
                            { style: { display: 'inline-flex', gap: '4px' } },
                            h('button', { type: 'button', className: `avw-speed-btn${followOverlay === 'clean' ? ' is-active' : ''}`, onClick: () => setFollowOverlay('clean') }, t('follow.overlayClean')),
                            h('button', { type: 'button', className: `avw-speed-btn${followOverlay === 'ai' ? ' is-active' : ''}`, onClick: () => setFollowOverlay('ai') }, t('follow.overlayAi')),
                          ),
                        )
                      : null,
                    task.needs_review
                      ? h(
                          'div',
                          { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
                          h('span', { className: 'avw-hint' }, t('llm.proofreadLabel')),
                          renderLlmSelect({ value: reproofreadChoice, onChange: setReproofreadChoice, ariaLabel: t('llm.proofreadLabel'), disabled: reproofreading }),
                          h(
                            'div',
                            { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
                            h(
                              'button',
                              { className: 'avw-btn avw-btn-sm', type: 'button', disabled: reproofreading, onClick: () => { setMobileMoreOpen(false); void handleReproofread() } },
                              reproofreading ? t('action.reproofreading') : t('action.reproofread'),
                            ),
                            h(
                              'button',
                              { className: 'avw-btn avw-btn-sm', type: 'button', disabled: confirming, onClick: () => { setMobileMoreOpen(false); setPendingConfirm('raw') } },
                              t('action.confirmRaw'),
                            ),
                          ),
                        )
                      : null,
                    !task.confirmed && (task.phase === 'failed' || task.phase === 'cancelled')
                      ? h('button', { className: 'avw-btn avw-btn-primary', type: 'button', disabled: resuming, onClick: () => { setMobileMoreOpen(false); void handleResume() } }, resuming ? t('label.loading') : t('action.resume'))
                      : null,
                    h(
                      'div',
                      { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', paddingTop: '4px', borderTop: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.16))' } },
                      h(
                        'button',
                        {
                          className: 'avw-btn avw-btn-sm',
                          type: 'button',
                          disabled: Boolean(task.is_active),
                          onClick: () => { setMobileMoreOpen(false); openRenameModal(task) },
                        },
                        h(PencilIcon),
                        t('action.rename'),
                      ),
                      h(
                        'button',
                        {
                          className: 'avw-btn avw-btn-sm avw-btn-danger',
                          type: 'button',
                          disabled: Boolean(task.is_active),
                          onClick: () => { setMobileMoreOpen(false); openDeleteModal(task) },
                        },
                        h(TrashIcon),
                        t('action.deleteTask'),
                      ),
                    ),
                  )
                : null,
              pendingSwitchId
                ? h(
                    'div',
                    { className: 'avw-banner avw-banner-warn' },
                    h('span', null, t('notice.switchConfirm')),
                    h(
                      'div',
                      { style: { display: 'flex', gap: '6px' } },
                      h('button', { className: 'avw-btn avw-btn-sm avw-btn-danger', type: 'button', onClick: () => handleSelectTask(pendingSwitchId, true) }, t('action.confirmDiscard')),
                      h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => setPendingSwitchId(null) }, t('action.cancel')),
                    ),
                  )
                : null,
              errorMsg
                ? h(
                    'div',
                    { className: 'avw-banner avw-banner-err', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
                    h('span', null, errorMsg),
                    h(
                      'div',
                      { style: { display: 'flex', gap: '6px' } },
                      h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => void loadDetail(selectedId, { silent: true, preserveEditor: dirty, isPoll: true }) }, t('action.refresh')),
                      h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => setErrorMsg(null) }, t('action.close')),
                    ),
                  )
                : null,
              notice
                ? h('div', { className: `avw-banner avw-banner-${notice.kind}` }, notice.text)
                : null,
              task.source && !task.source_exists
                ? h('div', { className: 'avw-banner avw-banner-warn' }, t('notice.sourceMissing'))
                : null,
              task.is_active && !task.confirmed
                ? h('div', { className: 'avw-card' }, h('strong', null, t(`phase.${task.phase}`) || task.phase), h('div', { className: 'avw-hint' }, task.last_job_id || ''))
                : null,
              (task.phase === 'failed' || task.phase === 'cancelled') && task.last_error
                ? h(
                    'div',
                    { className: 'avw-banner avw-banner-err' },
                    typeof task.last_error === 'string'
                      ? task.last_error
                      : task.last_error?.message || JSON.stringify(task.last_error),
                  )
                : null,
              renderAudioBar(),
              task.confirmed ? renderConfirmedBody() : task.needs_review ? renderReviewBody() : null,
            ),
            task.needs_review
              ? h(
                  'div',
                  { className: 'avw-footer' },
                  pendingConfirm
                    ? h(
                        'div',
                        { className: 'avw-confirm-box' },
                        h(
                          'div',
                          { className: 'avw-confirm-info' },
                          h(
                            'strong',
                            null,
                            pendingConfirm === 'raw'
                              ? t('label.confirmTargetRaw')
                              : `${targetLabel}（${countNormChars(editorText)} ${t('label.chars')}）`,
                          ),
                          h('div', { className: 'avw-hint' }, t('notice.confirmDesc')),
                        ),
                        h(
                          'div',
                          { className: 'avw-confirm-actions' },
                          h(
                            'div',
                            { className: 'avw-inline-ctrl' },
                            h('span', { className: 'avw-hint' }, `${t('llm.formatLabel')}:`),
                            renderLlmSelect({ value: confirmFormatChoice, onChange: setConfirmFormatChoice, allowSkip: true, ariaLabel: t('llm.formatLabel'), disabled: confirming }),
                          ),
                          h(
                            'div',
                            { className: 'avw-confirm-btns' },
                            h(
                              'button',
                              { className: 'avw-btn avw-btn-sm', type: 'button', disabled: confirming, onClick: () => setPendingConfirm(null) },
                              t('action.cancel'),
                            ),
                            h(
                              'button',
                              { className: 'avw-btn avw-btn-ok', type: 'button', disabled: confirming || (pendingConfirm === 'editor' && !editorText.trim()), onClick: () => void handleConfirm(pendingConfirm) },
                              confirming ? t('action.confirming') : t('action.confirmExecute'),
                            ),
                          ),
                        ),
                      )
                    : null,
                  h(
                    'div',
                    { className: 'avw-footer-row' },
                    isMobile
                      ? h(
                          React.Fragment,
                          null,
                          dirty
                            ? h('span', { className: 'avw-hint', style: { color: 'var(--dsw-alias-state-warn-label, #d97706)' } }, `${countNormChars(editorText)} ${t('label.chars')} · ${t('notice.unsaved')}`)
                            : null,
                          h(
                            'div',
                            { className: 'avw-footer-mobile-btns' },
                            h(
                              'button',
                              {
                                className: 'avw-btn',
                                type: 'button',
                                disabled: savingDraft || confirming || !editorText.trim(),
                                onClick: () => void handleSaveDraft(),
                              },
                              savingDraft ? t('action.saving') : t('action.saveDraft'),
                            ),
                            h(
                              'button',
                              {
                                className: 'avw-btn avw-btn-ok',
                                type: 'button',
                                disabled: confirming || !editorText.trim(),
                                onClick: () => setPendingConfirm((prev) => (prev === 'editor' ? null : 'editor')),
                              },
                              t('action.confirmShort'),
                            ),
                          ),
                        )
                      : h(
                          React.Fragment,
                          null,
                          h(
                            'span',
                            { className: 'avw-hint' },
                            `${t('label.sourceKind')}: ${targetLabel}（${countNormChars(editorText)} ${t('label.chars')}）${dirty ? ` · ${t('notice.unsaved')}` : ''}`,
                          ),
                          h(
                            'div',
                            { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
                            h(
                              'button',
                              {
                                className: 'avw-btn',
                                type: 'button',
                                disabled: savingDraft || confirming || !editorText.trim(),
                                onClick: () => void handleSaveDraft(),
                              },
                              savingDraft ? t('action.saving') : t('action.saveDraft'),
                            ),
                            h(
                              'button',
                              {
                                className: 'avw-btn',
                                type: 'button',
                                disabled: confirming,
                                onClick: () => setPendingConfirm('raw'),
                              },
                              t('action.confirmRaw'),
                            ),
                            h(
                              'button',
                              {
                                className: 'avw-btn avw-btn-ok',
                                type: 'button',
                                disabled: confirming || !editorText.trim(),
                                onClick: () => setPendingConfirm('editor'),
                              },
                              t('action.confirmFinalize'),
                            ),
                          ),
                        ),
                  ),
                )
              : null,
          )
        }

        return h(
          'div',
          { className: 'avw-root' },
          h(
            'div',
            { className: `avw-shell${isMobile ? (mobileShowDetail ? ' is-mobile-detail' : ' is-mobile-list') : ''}` },
            h(
              'aside',
              { className: 'avw-sidebar' },
              h(
                'div',
                { className: 'avw-side-head' },
                h(
                  'div',
                  { className: 'avw-side-title-row' },
                  h('h1', { className: 'avw-side-title' }, t('panel.title')),
                  h(
                    'div',
                    { style: { display: 'flex', gap: '2px', alignItems: 'center' } },
                    h(
                      'button',
                      {
                        className: `avw-icon-btn${lexiconData?.stats?.candidateCount > 0 ? ' has-badge' : ''}`,
                        type: 'button',
                        title: t('action.lexicon'),
                        'aria-label': t('action.lexicon'),
                        onClick: () => void openLexiconModal(),
                      },
                      h(BookIcon),
                      lexiconData?.stats?.candidateCount > 0
                        ? h('span', { className: 'avw-icon-badge' }, lexiconData.stats.candidateCount > 99 ? '99+' : String(lexiconData.stats.candidateCount))
                        : null,
                    ),
                    h('button', { className: 'avw-icon-btn', type: 'button', title: t('action.llmSettings'), 'aria-label': t('action.llmSettings'), onClick: () => void openSettingsModal() }, h(GearIcon)),
                    h('button', { className: 'avw-icon-btn', type: 'button', title: t('action.refresh'), 'aria-label': t('action.refresh'), onClick: () => void handleRefresh() }, h(RefreshIcon)),
                  ),
                ),
                h(
                  'div',
                  { className: 'avw-side-actions-row' },
                  h(
                    'div',
                    { className: 'avw-filters' },
                    [
                      { id: 'all', label: t('filter.all') },
                      { id: 'review', label: t('filter.review') },
                      { id: 'done', label: t('filter.done') },
                    ].map((f) =>
                      h(
                        'button',
                        {
                          key: f.id,
                          type: 'button',
                          className: `avw-filter-btn${filter === f.id ? ' is-active' : ''}`,
                          onClick: () => setFilter(f.id),
                        },
                        f.label,
                      ),
                    ),
                  ),
                  h(
                    'button',
                    {
                      className: 'avw-btn avw-btn-sm avw-btn-primary',
                      type: 'button',
                      style: { height: '28px', padding: '0 9px', flexShrink: 0 },
                      onClick: () => void openNewTaskModal(),
                    },
                    h(PlusIcon),
                    t('action.newTask'),
                  ),
                ),
              ),
              h(
                'div',
                { className: 'avw-task-list' },
                loadingList && tasks.length === 0
                  ? h('div', { className: 'avw-empty' }, t('label.loading'))
                  : filteredTasks.length === 0
                    ? h('div', { className: 'avw-empty' }, t('empty.noTasks'))
                    : filteredTasks.map((item) =>
                        h(
                          'div',
                          {
                            key: item.task_id,
                            role: 'button',
                            tabIndex: 0,
                            className: `avw-task-item${selectedId === item.task_id ? ' is-selected' : ''}`,
                            onClick: () => handleSelectTask(item.task_id),
                            onKeyDown: (e) => {
                              if (e.target !== e.currentTarget) return
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                handleSelectTask(item.task_id)
                              }
                            },
                          },
                          h(
                            'div',
                            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', minWidth: 0 } },
                            h('span', { className: 'avw-task-name', title: item.source_name || item.task_id }, item.source_name || item.task_id),
                            renderStatusBadge(item),
                          ),
                          h(
                            'div',
                            { className: 'avw-task-meta' },
                            h('span', null, formatShortTime(item.created_at)),
                            item.duration_seconds ? h('span', null, formatDuration(item.duration_seconds)) : null,
                          ),
                          h(
                            'div',
                            { className: 'avw-task-foot' },
                            h('div', { className: 'avw-task-id' }, item.task_id),
                            h(
                              'div',
                              { className: 'avw-task-actions' },
                              h(
                                'button',
                                {
                                  type: 'button',
                                  className: 'avw-task-action-btn',
                                  title: item.is_active ? t('delete.activeBlocked') : t('action.rename'),
                                  'aria-label': `${t('action.rename')} ${item.source_name || item.task_id}`,
                                  disabled: Boolean(item.is_active),
                                  onClick: (e) => {
                                    e.stopPropagation()
                                    openRenameModal(item)
                                  },
                                },
                                h(PencilIcon),
                              ),
                              h(
                                'button',
                                {
                                  type: 'button',
                                  className: 'avw-task-action-btn is-danger',
                                  title: item.is_active ? t('delete.activeBlocked') : t('action.deleteTask'),
                                  'aria-label': `${t('action.deleteTask')} ${item.source_name || item.task_id}`,
                                  disabled: Boolean(item.is_active),
                                  onClick: (e) => {
                                    e.stopPropagation()
                                    openDeleteModal(item)
                                  },
                                },
                                h(TrashIcon),
                              ),
                            ),
                          ),
                        ),
                      ),
              ),
            ),
            h('main', { className: 'avw-main' }, renderMainContent()),
          ),
          renderSettingsModal(),
          renderLexiconModal(),
          renderNewTaskModal(),
          renderRenameModal(),
          renderDeleteModal(),
        )
      }
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.settings'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), `${NS}: locale dictionaries`)
        const t = ctx.locale.bind(NS)

        ctx.effect(() => {
          const tagId = `${NS}/panel.css`
          if (typeof document === 'undefined') return () => {}
          if (document.querySelector(`style[data-plugin-css=${JSON.stringify(tagId)}]`) !== null) return () => {}
          const tag = document.createElement('style')
          tag.dataset.plugin = NS
          tag.dataset.pluginCss = tagId
          tag.textContent = CSS
          document.head.appendChild(tag)
          return () => tag.remove()
        }, `${NS}: panel styles`)

        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 46,
              locale: NS,
              label: () => t('panel.title'),
            },
            TranscriptIcon,
          ),
        )

        const AvWorkbenchPanel = createPanel(ctx, t)
        ctx.slots.inject('main', () =>
          ctx.slots.register(
            {
              name: 'main',
              key: PANEL_ID,
              locale: NS,
              children: {
                [SETTINGS_ASR_SLOT]: { kind: 'single', scope: 'root' },
              },
            },
            AvWorkbenchPanel,
          ),
        )
      },
    }
  },
})
