window.__ModuleLoader__.load({
  id: 'dsh-av-transcribe',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useRef, useMemo } = React

    const NS = 'dsh-av-transcribe'
    const PANEL_ID = 'dsh-av-transcribe'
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
      'action.loadDraft': '载入 AI 校对稿',
      'action.loadPrimary': '载入主 ASR 原稿',
      'action.loadHuman': '载入已存人工稿',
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
      'base.human': '当前编辑：人工草稿（已保存）',
      'base.draft': '初始载入：AI 校对稿',
      'base.primary': '初始载入：主 ASR 原稿',
      'mode.split': '对照校对',
      'mode.edit': '专注编辑',
      'mode.diff': '差异总览',
      'ref.proofreadDiff': 'AI 改动对比',
      'ref.compareDiff': '双 ASR 差异',
      'ref.humanDiff': '人工校对对比',
      'humanBase.draft': '对比 AI 校对稿',
      'humanBase.primary': '对比主 ASR 原稿',
      'action.saveAndCompare': '保存草稿并查看对比',
      'empty.noHumanDiff': '尚未保存人工编辑草稿。修改右侧文本并保存后，可在这里逐词对比你改了哪些地方。',
      'ref.primary': '主 ASR 原稿',
      'ref.compare': '对照 ASR 原稿',
      'ref.draft': 'AI 校对稿',
      'tab.transcriptMd': '规整版 Markdown',
      'tab.transcriptTxt': '正式纯文本',
      'tab.humanDiff': '人工校对对比',
      'tab.proofreadDiff': 'AI 改动对比',
      'tab.compareDiff': '双 ASR 差异',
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
      'notice.workflow': '流程：1. 听音频并校对编辑 → 2. 确认定稿 → 3. 异步排版规整',
      'label.chars': '字',
      'label.diffs': '处差异',
      'label.guardOk': '实词守卫通过',
      'label.guardFail': '实词守卫未通过',
      'label.noAudio': '未找到归档音频 audio.wav',
      'label.taskId': '任务 ID',
      'label.outputDir': '目录',
      'label.confirmedAt': '定稿时间',
      'label.sourceKind': '定稿来源',
      'label.noHistory': '暂无历史记录',
      'label.noCompare': '未配置或未生成对照稿',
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
      'tab.follow': '逐句跟随',
      'timing.asr_primary': '真实时间轴 · 主稿',
      'timing.asr_compare_projected': '真实时间轴 · 对照映射',
      'timing.estimated': '估算时间轴 · 静音对齐',
      'timing.estimatedHint': '当前任务无 ASR 句级时间戳，已自动按音频静音停顿与语速比例对齐；使用支持 verbose_json 的模型后自动升级为真实时间轴。',
      'follow.autoOn': '自动跟随：开',
      'follow.autoOff': '自动跟随：关',
      'follow.backToCurrent': '回到当前播放句',
      'follow.offset': '时间微调',
      'follow.replay': '重听',
      'follow.edited': '已改',
      'follow.editHint': '点击时间跳转播放；点击句子文字可直接就地修改（Enter 完成，Esc 取消）',
      'follow.overlayClean': '纯净',
      'follow.overlayAi': '标出 AI 改动',
      'follow.empty': '暂无可同步的句子时间轴',
    }

    const en = {
      'panel.title': 'Transcripts',
      'panel.subtitle': 'Listen, compare diffs, edit, confirm final transcript, and inspect formatted Markdown',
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
      'action.loadDraft': 'Load AI Draft',
      'action.loadPrimary': 'Load Raw ASR',
      'action.loadHuman': 'Load Saved Edit',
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
      'base.human': 'Editing: Saved Human Draft',
      'base.draft': 'Loaded: AI Proofread Draft',
      'base.primary': 'Loaded: Raw Primary ASR',
      'mode.split': 'Split Review',
      'mode.edit': 'Focus Edit',
      'mode.diff': 'Diff Overview',
      'ref.proofreadDiff': 'AI Changes',
      'ref.compareDiff': 'Dual ASR Diff',
      'ref.humanDiff': 'Human Edit Diff',
      'humanBase.draft': 'vs AI Draft',
      'humanBase.primary': 'vs Raw ASR',
      'action.saveAndCompare': 'Save & Compare',
      'empty.noHumanDiff': 'No saved human draft yet. Edit the transcript and save to see your token-level changes here.',
      'ref.primary': 'Primary ASR',
      'ref.compare': 'Compare ASR',
      'ref.draft': 'AI Draft',
      'tab.transcriptMd': 'Formatted Markdown',
      'tab.transcriptTxt': 'Final Plain Text',
      'tab.humanDiff': 'Human Edit Diff',
      'tab.proofreadDiff': 'AI Changes',
      'tab.compareDiff': 'Dual ASR Diff',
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
      'label.taskId': 'Task ID',
      'label.outputDir': 'Dir',
      'label.confirmedAt': 'Confirmed',
      'label.sourceKind': 'Source',
      'label.noHistory': 'No history backups yet',
      'label.noCompare': 'No compare ASR output available',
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
      'timing.asr_primary': 'Exact Timeline · Primary',
      'timing.asr_compare_projected': 'Exact Timeline · Projected',
      'timing.estimated': 'Estimated · Silence Snap',
      'timing.estimatedHint': 'No ASR segment timestamps were stored for this task; aligned locally using detected audio pauses. Tasks using verbose_json-capable ASR models automatically upgrade to exact timestamps.',
      'follow.autoOn': 'Auto-Follow: On',
      'follow.autoOff': 'Auto-Follow: Off',
      'follow.backToCurrent': 'Jump to Playing',
      'follow.offset': 'Offset',
      'follow.replay': 'Replay',
      'follow.edited': 'edited',
      'follow.editHint': 'Click timestamp to seek & play; click any sentence to edit inline (Enter saves, Esc cancels)',
      'follow.overlayClean': 'Clean',
      'follow.overlayAi': 'Show AI Changes',
      'follow.empty': 'No sentence timeline available yet',
    }

    const CSS = `
.avw-root {
  height: 100%;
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
  min-height: 0;
  display: grid;
  grid-template-columns: 276px minmax(0, 1fr);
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
  min-height: 0;
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03));
}
.avw-side-head {
  padding: 16px 14px 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.16));
}
.avw-side-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.avw-side-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.avw-filters {
  display: flex;
  gap: 4px;
}
.avw-filter-btn {
  flex: 1;
  height: 26px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #4b5563);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.avw-filter-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.1));
}
.avw-filter-btn.is-active {
  background: var(--dsw-alias-bg-module-platform, rgba(37,99,235,0.12));
  color: var(--dsw-alias-state-business-primary, #2563eb);
  border-color: var(--dsw-alias-state-business-primary, rgba(37,99,235,0.3));
  font-weight: 600;
}
.avw-task-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.avw-task-item {
  width: 100%;
  text-align: left;
  padding: 10px 10px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font: inherit;
}
.avw-task-item:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.08));
}
.avw-task-item.is-selected {
  background: var(--dsw-alias-settings-card-fill, rgba(37,99,235,0.09));
  border-color: var(--dsw-alias-state-business-primary, rgba(37,99,235,0.4));
}
.avw-task-name {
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
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
}
.avw-task-id {
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 10px;
  color: var(--dsw-alias-label-tertiary, #9ca3af);
}
.avw-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.avw-main-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.avw-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.avw-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.avw-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  word-break: break-word;
}
.avw-meta-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
}
.avw-mono {
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  word-break: break-all;
}
.avw-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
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
.avw-audio-bar {
  position: sticky;
  top: 0;
  z-index: 4;
  border: 1px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3, rgba(128,128,128,0.25)));
  background: var(--dsw-alias-bg-base, #ffffff);
  border-radius: 12px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
}
.avw-audio-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.avw-audio-el {
  flex: 1;
  min-width: 220px;
  height: 34px;
}
.avw-speed-group {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.avw-speed-btn {
  height: 24px;
  padding: 0 6px;
  border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.24));
  background: transparent;
  color: var(--dsw-alias-label-secondary, #4b5563);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.avw-speed-btn.is-active {
  background: var(--dsw-alias-state-business-primary, #2563eb);
  border-color: transparent;
  color: #ffffff;
  font-weight: 600;
}
.avw-banner {
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 12px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.25));
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.07));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.avw-tabs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.avw-tab {
  height: 28px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.25));
  background: transparent;
  color: var(--dsw-alias-label-secondary, #4b5563);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.avw-tab:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.08));
}
.avw-tab.is-active {
  background: var(--dsw-alias-bg-module-platform, rgba(37,99,235,0.12));
  border-color: var(--dsw-alias-state-business-primary, rgba(37,99,235,0.4));
  color: var(--dsw-alias-state-business-primary, #2563eb);
  font-weight: 600;
}
.avw-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  min-height: 360px;
}
@media (max-width: 1120px) {
  .avw-split {
    grid-template-columns: 1fr;
  }
}
.avw-pane {
  border: 1px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3, rgba(128,128,128,0.25)));
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03)));
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  min-height: 340px;
  overflow: hidden;
}
.avw-pane-head {
  padding: 9px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.18));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.avw-pane-body {
  flex: 1;
  padding: 12px 14px;
  overflow-y: auto;
  max-height: 520px;
  font-size: 14px;
  line-height: 1.85;
  white-space: pre-wrap;
  word-break: break-word;
}
.avw-textarea {
  flex: 1;
  width: 100%;
  min-height: 360px;
  max-height: 540px;
  padding: 12px 14px;
  border: 0;
  outline: none;
  resize: vertical;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 14px;
  line-height: 1.85;
  box-sizing: border-box;
}
.avw-textarea:focus {
  box-shadow: inset 0 0 0 2px rgba(37,99,235,0.35);
}
.avw-diff-del {
  background: rgba(220,38,38,0.15);
  color: var(--dsw-alias-state-error-primary, #b91c1c);
  text-decoration: line-through;
  border-radius: 3px;
  padding: 0 2px;
}
.avw-diff-ins {
  background: rgba(22,163,74,0.18);
  color: var(--dsw-alias-state-success-primary, #15803d);
  border-radius: 3px;
  padding: 0 2px;
  font-weight: 500;
}
.avw-diff-mark {
  display: inline;
  border-radius: 4px;
  transition: box-shadow 0.15s ease;
}
.avw-diff-mark.is-focus {
  outline: 2px solid var(--dsw-alias-state-warn-label, #d97706);
  outline-offset: 2px;
  background: rgba(217,119,6,0.12);
}
.avw-footer {
  border-top: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.2));
  background: var(--dsw-alias-bg-base, #ffffff);
  padding: 10px 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.avw-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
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
}
.avw-card {
  border: 1px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3, rgba(128,128,128,0.25)));
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03)));
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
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
.avw-follow-list {
  max-height: 520px;
  overflow-y: auto;
  padding: 6px;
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

    function createPanel(t) {
      return function AvWorkbenchPanel() {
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
        const [pendingSwitchId, setPendingSwitchId] = useState(null)
        const [pendingReplaceSource, setPendingReplaceSource] = useState(null)

        // View tabs
        const [viewMode, setViewMode] = useState('follow') // 'follow' | 'split' | 'edit' | 'diff'
        const [refTab, setRefTab] = useState('proofreadDiff') // 'proofreadDiff' | 'compareDiff' | 'humanDiff' | 'primary' | 'compare' | 'draft'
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
        const [timeOffset, setTimeOffset] = useState(0)
        const [autoFollow, setAutoFollow] = useState(true)
        const [followPausedByScroll, setFollowPausedByScroll] = useState(false)
        const [followOverlay, setFollowOverlay] = useState('ai') // 'clean' | 'ai'
        const [followRows, setFollowRows] = useState([])
        const [editedSentIndices, setEditedSentIndices] = useState(() => new Set())
        const [editingSentIdx, setEditingSentIdx] = useState(null)
        const [editingSentDraft, setEditingSentDraft] = useState('')

        const dirty = editorText !== savedText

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
          async (taskId, { silent = false, preserveEditor = false } = {}) => {
            if (!taskId) return
            if (!silent) setLoadingDetail(true)
            try {
              const res = await apiJson(`${API}/task?taskId=${encodeURIComponent(taskId)}`)
              setDetail(res)
              setErrorMsg(null)
              if (!preserveEditor) {
                hydrateEditorFromDetail(res)
                setPendingConfirm(null)
                setPendingReplaceSource(null)
                setActiveDiffIdx(0)
                if (res.diffs?.proofread) setRefTab('proofreadDiff')
                else if (res.diffs?.compare) setRefTab('compareDiff')
                else if (res.diffs?.humanVsDraft || res.diffs?.humanVsPrimary) setRefTab('humanDiff')
                else setRefTab('primary')
                if (res.diffs?.humanVsDraft) setHumanDiffBase('draft')
                else if (res.diffs?.humanVsPrimary) setHumanDiffBase('primary')
                if (res.texts?.transcriptMd) setDoneTab('transcriptMd')
                else setDoneTab('transcriptTxt')
                setCurrentTime(0)
                setTimeOffset(0)
                setFollowPausedByScroll(false)
                setFollowOverlay(res.diffs?.proofread ? 'ai' : 'clean')
              } else if (Array.isArray(res.timeline?.sentences)) {
                setFollowRows(res.timeline.sentences.map((s) => ({ ...s })))
              }
            } catch (err) {
              setErrorMsg(String(err?.message ?? err))
            } finally {
              if (!silent) setLoadingDetail(false)
            }
          },
          [hydrateEditorFromDetail],
        )

        // Initial load + smart auto-select
        useEffect(() => {
          let cancelled = false
          ;(async () => {
            const list = await loadList()
            if (cancelled || !list || list.length === 0) return
            const firstPending = list.find((item) => item.needs_review)
            const pick = (firstPending ?? list[0]).task_id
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
            if (selectedId) {
              const keepEd = dirty || detail?.task?.needs_review
              void loadDetail(selectedId, { silent: true, preserveEditor: Boolean(keepEd) })
            }
          }, 2500)
          return () => clearInterval(timer)
        }, [hasActiveTask, loadList, loadDetail, selectedId, dirty, detail])

        // Keep audio playbackRate synced
        useEffect(() => {
          if (audioRef.current) audioRef.current.playbackRate = playbackRate
        }, [playbackRate, selectedId])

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
          if (taskId === selectedId) return
          if (!force && dirty && detail?.task?.needs_review) {
            setPendingSwitchId(taskId)
            return
          }
          setPendingSwitchId(null)
          setNotice(null)
          setSelectedId(taskId)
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
          } else if (editorBase !== 'human') {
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
            setNotice({ kind: 'ok', text: t('notice.draftSaved') })
            await loadDetail(selectedId, { silent: true, preserveEditor: true })
            await loadList({ silent: true })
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
            await apiJson(`${API}/confirm`, {
              method: 'POST',
              body: JSON.stringify(body),
            })
            setPendingConfirm(null)
            setNotice({ kind: 'ok', text: t('notice.confirmed') })
            await loadList({ silent: true })
            await loadDetail(selectedId, { silent: false, preserveEditor: false })
          } catch (err) {
            setNotice({ kind: 'err', text: String(err?.message ?? err) })
          } finally {
            setConfirming(false)
          }
        }

        const handleRetryFormat = async () => {
          if (!selectedId) return
          setNotice(null)
          try {
            await apiJson(`${API}/retry-format`, {
              method: 'POST',
              body: JSON.stringify({ taskId: selectedId }),
            })
            setNotice({ kind: 'ok', text: t('notice.formatStarted') })
            await loadList({ silent: true })
            await loadDetail(selectedId, { silent: true, preserveEditor: false })
          } catch (err) {
            setNotice({ kind: 'err', text: String(err?.message ?? err) })
          }
        }

        const handleResume = async () => {
          if (!selectedId) return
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

        const togglePlay = () => {
          const el = audioRef.current
          if (!el) return
          if (el.paused) void el.play().catch(() => {})
          else el.pause()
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
          for (let i = 0; i < followRows.length; i += 1) {
            const row = followRows[i]
            if (adj >= row.startSec && adj < row.endSec) return i
          }
          if (adj < followRows[0].startSec) return 0
          return followRows.length - 1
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
          if (!isPlaying && editingSentIdx !== null) return
          scrollToActiveSentence(activeSentIdx, 'smooth')
        }, [activeSentIdx, autoFollow, followPausedByScroll, isPlaying, viewMode, doneTab, detail, editingSentIdx, scrollToActiveSentence])

        const commitSentenceEdit = (idx, nextText) => {
          setEditingSentIdx(null)
          if (idx < 0 || idx >= followRows.length) return
          const oldRaw = followRows[idx].raw
          const trailingWs = /(\s*)$/.exec(oldRaw)?.[1] ?? ''
          const cleaned = String(nextText ?? '').trimEnd()
          const nextRaw = `${cleaned}${trailingWs}`
          if (nextRaw === oldRaw) return
          const nextRows = followRows.map((r, i) => (i === idx ? { ...r, raw: nextRaw, text: cleaned.trim() } : r))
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
          const timingBadgeClass = timingSource === 'estimated' ? 'avw-badge avw-badge-warn' : 'avw-badge avw-badge-ok'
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
            { className: embedded ? undefined : 'avw-pane' },
            h(
              'div',
              { className: 'avw-pane-head' },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } },
                h('span', { className: timingBadgeClass, title: timingSource === 'estimated' ? t('timing.estimatedHint') : undefined }, timingLabel),
                h(
                  'button',
                  {
                    type: 'button',
                    className: `avw-btn avw-btn-sm${autoFollow ? ' avw-btn-primary' : ''}`,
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
                      { style: { display: 'inline-flex', gap: '3px', marginLeft: '4px' } },
                      h('button', { type: 'button', className: `avw-speed-btn${followOverlay === 'clean' ? ' is-active' : ''}`, onClick: () => setFollowOverlay('clean') }, t('follow.overlayClean')),
                      h('button', { type: 'button', className: `avw-speed-btn${followOverlay === 'ai' ? ' is-active' : ''}`, onClick: () => setFollowOverlay('ai') }, t('follow.overlayAi')),
                    )
                  : null,
              ),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' } },
                h('span', { className: 'avw-hint' }, t('follow.offset')),
                h('button', { type: 'button', className: 'avw-speed-btn', onClick: () => setTimeOffset((v) => Number((v - 0.5).toFixed(1))) }, '-0.5s'),
                h(
                  'button',
                  { type: 'button', className: `avw-speed-btn${timeOffset !== 0 ? ' is-active' : ''}`, onClick: () => setTimeOffset(0) },
                  `${timeOffset > 0 ? '+' : ''}${timeOffset.toFixed(1)}s`,
                ),
                h('button', { type: 'button', className: 'avw-speed-btn', onClick: () => setTimeOffset((v) => Number((v + 0.5).toFixed(1))) }, '+0.5s'),
              ),
            ),
            timingSource === 'estimated'
              ? h('div', { className: 'avw-hint', style: { padding: '6px 12px 0' } }, t('timing.estimatedHint'))
              : null,
            editable
              ? h('div', { className: 'avw-hint', style: { padding: '4px 12px 0' } }, t('follow.editHint'))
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
                                setEditingSentIdx(null)
                              } else if (ev.key === 'Enter' && !ev.shiftKey) {
                                ev.preventDefault()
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
            if (doneTab === 'compareDiff') return detail.diffs?.compare ?? null
            if (doneTab === 'proofreadDiff') return detail.diffs?.proofread ?? null
            return null
          }
          if (refTab === 'humanDiff') return resolveHumanDiffObj()
          if (refTab === 'compareDiff') return detail.diffs?.compare ?? null
          if (refTab === 'proofreadDiff') return detail.diffs?.proofread ?? null
          return null
        }, [detail, refTab, doneTab, resolveHumanDiffObj])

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
          if (!diffObj) return h('div', { className: 'avw-empty' }, t('label.noDiff'))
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

        const renderRefPaneBody = (currentRefTab) => {
          if (!detail) return null
          if (currentRefTab === 'humanDiff') {
            return renderHumanDiffPane({ allowSaveAction: true })
          }
          if (currentRefTab === 'proofreadDiff') {
            return detail.diffs?.proofread
              ? renderDiffContent(detail.diffs.proofread)
              : h('div', { className: 'avw-empty' }, t('label.noDraft'))
          }
          if (currentRefTab === 'compareDiff') {
            return detail.diffs?.compare
              ? renderDiffContent(detail.diffs.compare)
              : h('div', { className: 'avw-empty' }, t('label.noCompare'))
          }
          if (currentRefTab === 'compare') {
            return detail.texts?.compare
              ? h('div', null, detail.texts.compare)
              : h('div', { className: 'avw-empty' }, t('label.noCompare'))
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
            return h('div', { className: 'avw-banner avw-banner-warn' }, t('label.noAudio'))
          }
          return h(
            'div',
            { className: 'avw-audio-bar' },
            h(
              'div',
              { className: 'avw-audio-row' },
              h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => seekBy(-5) }, t('action.back5')),
              h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: togglePlay }, isPlaying ? t('action.pause') : t('action.play')),
              h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => seekBy(5) }, t('action.forward5')),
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
                onLoadedMetadata: (ev) => setCurrentTime(ev.currentTarget.currentTime || 0),
              }),
              h(
                'div',
                { className: 'avw-speed-group' },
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
            ),
            h('div', { className: 'avw-hint' }, t('notice.audioHint')),
          )
        }

        const renderDiffNavBar = (diffObj) => {
          if (!diffObj || diffObj.diffCount <= 0) return null
          return h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
            h('span', { className: 'avw-badge avw-badge-warn' }, `${activeDiffIdx + 1} / ${diffObj.diffCount} ${t('label.diffs')}`),
            h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => stepDiff(-1) }, t('action.prevDiff')),
            h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => stepDiff(1) }, t('action.nextDiff')),
          )
        }

        const renderRefTabs = () =>
          h(
            'div',
            { className: 'avw-tabs' },
            [
              { id: 'proofreadDiff', label: t('ref.proofreadDiff'), show: Boolean(detail?.diffs?.proofread) },
              { id: 'compareDiff', label: t('ref.compareDiff'), show: Boolean(detail?.diffs?.compare) },
              { id: 'humanDiff', label: t('ref.humanDiff'), show: true },
              { id: 'primary', label: t('ref.primary'), show: true },
              { id: 'compare', label: t('ref.compare'), show: Boolean(detail?.texts?.compare) },
              { id: 'draft', label: t('ref.draft'), show: Boolean(detail?.texts?.draft) },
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

        const renderReviewBody = () => {
          const risks = []
          const units = detail?.reports?.proofread?.units ?? []
          for (const u of units) {
            if (Array.isArray(u.risks)) {
              for (const r of u.risks) risks.push(r)
            }
          }
          const isFallback = detail.task.proofread?.status === 'failed'
          const editorChars = countNormChars(editorText)
          const baseLabel = editorBase === 'human' ? t('base.human') : editorBase === 'primary' ? t('base.primary') : t('base.draft')

          return h(
            React.Fragment,
            null,
            h('div', { className: 'avw-hint' }, t('notice.workflow')),
            isFallback ? h('div', { className: 'avw-banner avw-banner-warn' }, t('notice.ruleFallback')) : null,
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
                { className: 'avw-tabs' },
                [
                  { id: 'follow', label: t('mode.follow') },
                  { id: 'split', label: t('mode.split') },
                  { id: 'edit', label: t('mode.edit') },
                  { id: 'diff', label: t('mode.diff') },
                ].map((m) =>
                  h(
                    'button',
                    {
                      key: m.id,
                      type: 'button',
                      className: `avw-tab${viewMode === m.id ? ' is-active' : ''}`,
                      onClick: () => handleSwitchViewMode(m.id),
                    },
                    m.label,
                  ),
                ),
              ),
              viewMode !== 'edit' && viewMode !== 'follow' && activeDiffObj?.diffCount > 0 ? renderDiffNavBar(activeDiffObj) : null,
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
                    { className: 'avw-pane-head' },
                    renderRefTabs(),
                    h('span', { className: 'avw-hint' }, t('label.diffCountHint')),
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
                        { className: 'avw-pane' },
                        h('div', { className: 'avw-pane-head' }, renderRefTabs()),
                        h('div', { className: 'avw-pane-body' }, renderRefPaneBody(refTab)),
                      )
                    : null,
                  h(
                    'div',
                    { className: 'avw-pane' },
                    h(
                      'div',
                      { className: 'avw-pane-head' },
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } },
                        h('span', { style: { fontWeight: 600, fontSize: '12px' } }, baseLabel),
                        h('span', { className: 'avw-badge' }, `${editorChars} ${t('label.chars')}`),
                        dirty ? h('span', { className: 'avw-badge avw-badge-warn' }, t('notice.unsaved')) : null,
                      ),
                      h(
                        'div',
                        { style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } },
                        detail.texts?.draft
                          ? h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => handleLoadSource('draft') }, t('action.loadDraft'))
                          : null,
                        h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => handleLoadSource('primary') }, t('action.loadPrimary')),
                        detail.texts?.human && editorBase !== 'human'
                          ? h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => handleLoadSource('human') }, t('action.loadHuman'))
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

        const renderConfirmedBody = () => {
          const conf = detail.task.confirmation
          const fmt = detail.task.format ?? {}
          const fmtReport = detail.reports?.format
          const guard = fmtReport?.contentGuard
          const sourceKindLabel = conf?.sourceKind ? t(`source.${conf.sourceKind}`) || conf.sourceKind : '-'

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
                fmt.status === 'failed' || fmt.status === 'skipped' || fmt.status === 'pending'
                  ? h(
                      'button',
                      {
                        className: 'avw-btn avw-btn-sm avw-btn-primary',
                        type: 'button',
                        onClick: () => void handleRetryFormat(),
                      },
                      t('action.retryFormat'),
                    )
                  : null,
              ),
              fmt.status === 'pending' || detail.task.phase === 'formatting'
                ? h('div', { className: 'avw-banner' }, t('label.formatPending'))
                : fmt.status === 'ok'
                  ? h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '12px' } },
                      guard?.ok
                        ? h('span', { className: 'avw-badge avw-badge-ok' }, `${t('label.guardOk')} (${guard.srcLen}/${guard.outLen} ${t('label.chars')})`)
                        : null,
                      fmt.stickyModel ? h('span', { className: 'avw-hint avw-mono' }, fmt.stickyModel) : null,
                    )
                  : fmt.status === 'failed'
                    ? h(
                        'div',
                        { className: 'avw-banner avw-banner-err' },
                        h('div', null, `${t('status.formatFailed')}: ${fmt.reason || ''} — ${t('label.formatFailedHint')}`),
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
                { className: 'avw-pane-head' },
                h(
                  'div',
                  { className: 'avw-tabs' },
                  [
                    { id: 'transcriptMd', label: t('tab.transcriptMd'), show: true },
                    { id: 'transcriptTxt', label: t('tab.transcriptTxt'), show: true },
                    { id: 'follow', label: t('tab.follow'), show: Boolean(detail.timeline?.sentences?.length) },
                    { id: 'humanDiff', label: t('tab.humanDiff'), show: Boolean(detail.diffs?.humanVsDraft || detail.diffs?.humanVsPrimary) },
                    { id: 'proofreadDiff', label: t('tab.proofreadDiff'), show: Boolean(detail.diffs?.proofread) },
                    { id: 'compareDiff', label: t('tab.compareDiff'), show: Boolean(detail.diffs?.compare) },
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
                (doneTab === 'humanDiff' || doneTab === 'proofreadDiff' || doneTab === 'compareDiff') && activeDiffObj?.diffCount > 0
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
                    : doneTab === 'proofreadDiff'
                      ? renderDiffContent(detail.diffs?.proofread)
                      : doneTab === 'compareDiff'
                        ? renderDiffContent(detail.diffs?.compare)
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

        const renderMainContent = () => {
          if (!outputRootConfigured) {
            return h('div', { className: 'avw-empty' }, t('empty.noRoot'))
          }
          if (errorMsg) {
            return h('div', { className: 'avw-main-scroll' }, h('div', { className: 'avw-banner avw-banner-err' }, errorMsg))
          }
          if (!selectedId) {
            return h('div', { className: 'avw-empty' }, tasks.length === 0 ? t('empty.noTasks') : t('empty.selectTask'))
          }
          if (loadingDetail && !detail) {
            return h('div', { className: 'avw-empty' }, t('label.loading'))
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
              { className: 'avw-main-scroll' },
              h(
                'div',
                { className: 'avw-header' },
                h(
                  'div',
                  { className: 'avw-title-wrap' },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
                    h('h2', { className: 'avw-title' }, task.source_name || task.task_id),
                    renderStatusBadge(task),
                    task.duration_seconds ? h('span', { className: 'avw-badge' }, formatDuration(task.duration_seconds)) : null,
                  ),
                  h(
                    'div',
                    { className: 'avw-meta-line' },
                    h('span', null, `${t('label.taskId')}:`),
                    h('span', { className: 'avw-mono' }, task.task_id),
                    h(
                      'button',
                      { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => void handleCopy('tid', task.task_id) },
                      copiedKey === 'tid' ? t('action.copied') : t('action.copy'),
                    ),
                    task.output_dir ? h('span', { className: 'avw-mono' }, `${t('label.outputDir')}: ${task.output_dir}`) : null,
                  ),
                ),
                h(
                  'div',
                  { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
                  !task.confirmed && (task.phase === 'failed' || task.phase === 'cancelled')
                    ? h('button', { className: 'avw-btn avw-btn-primary', type: 'button', onClick: () => void handleResume() }, t('action.resume'))
                    : null,
                  h('button', { className: 'avw-btn', type: 'button', onClick: () => void handleRefresh() }, t('action.refresh')),
                ),
              ),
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
              notice
                ? h('div', { className: `avw-banner avw-banner-${notice.kind}` }, notice.text)
                : null,
              !task.source_exists
                ? h('div', { className: 'avw-banner avw-banner-warn' }, t('notice.sourceMissing'))
                : null,
              task.is_active && !task.confirmed
                ? h('div', { className: 'avw-card' }, h('strong', null, t(`phase.${task.phase}`) || task.phase), h('div', { className: 'avw-hint' }, task.last_job_id || ''))
                : null,
              (task.phase === 'failed' || task.phase === 'cancelled') && task.last_error
                ? h('div', { className: 'avw-banner avw-banner-err' }, task.last_error)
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
                          null,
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
                          { style: { display: 'flex', gap: '8px' } },
                          h(
                            'button',
                            { className: 'avw-btn avw-btn-sm', type: 'button', disabled: confirming, onClick: () => setPendingConfirm(null) },
                            t('action.cancel'),
                          ),
                          h(
                            'button',
                            { className: 'avw-btn avw-btn-ok', type: 'button', disabled: confirming, onClick: () => void handleConfirm(pendingConfirm) },
                            confirming ? t('action.confirming') : t('action.confirmExecute'),
                          ),
                        ),
                      )
                    : null,
                  h(
                    'div',
                    { className: 'avw-footer-row' },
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
                )
              : null,
          )
        }

        return h(
          'div',
          { className: 'avw-root' },
          h(
            'div',
            { className: 'avw-shell' },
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
                  h('button', { className: 'avw-btn avw-btn-sm', type: 'button', onClick: () => void handleRefresh() }, t('action.refresh')),
                ),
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
                          'button',
                          {
                            key: item.task_id,
                            type: 'button',
                            className: `avw-task-item${selectedId === item.task_id ? ' is-selected' : ''}`,
                            onClick: () => handleSelectTask(item.task_id),
                          },
                          h(
                            'div',
                            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' } },
                            h('span', { className: 'avw-task-name' }, item.source_name || item.task_id),
                            renderStatusBadge(item),
                          ),
                          h(
                            'div',
                            { className: 'avw-task-meta' },
                            h('span', null, formatShortTime(item.created_at)),
                            item.duration_seconds ? h('span', null, formatDuration(item.duration_seconds)) : null,
                          ),
                          h('div', { className: 'avw-task-id' }, item.task_id),
                        ),
                      ),
              ),
            ),
            h('main', { className: 'avw-main' }, renderMainContent()),
          ),
        )
      }
    }

    return {
      inject: ['slots', 'locale'],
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

        const AvWorkbenchPanel = createPanel(t)
        ctx.slots.inject('main', () =>
          ctx.slots.register(
            {
              name: 'main',
              key: PANEL_ID,
              locale: NS,
            },
            AvWorkbenchPanel,
          ),
        )
      },
    }
  },
})
