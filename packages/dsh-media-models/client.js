window.__ModuleLoader__.load({
  id: 'dsh-media-models',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useRef } = React

    const NS = 'dsh-media-models'
    const SETTINGS_SLOT = 'av-transcribe.settings.asr'
    const TEST_API = '/api/dsh-media-models/test-connection'
    const PROFILE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
    const CREDENTIAL_REF_RE = /^[A-Za-z_][A-Za-z0-9_]*$/
    const MAX_DESCRIBE_REFS = 64

    // Convenience form templates only — zero models are hardcoded into Host runtime logic.
    const PRESETS = [
      {
        id: 'custom',
        zh: '自定义 OpenAI 兼容端点',
        en: 'Custom OpenAI-compatible',
        values: {
          id: '',
          label: '',
          adapter: 'openai-compatible-asr',
          baseURL: '',
          model: '',
          credentialRef: '',
          maxSeconds: '',
          maxBytes: '52428800',
        },
      },
      {
        id: 'siliconflow-com',
        zh: 'SiliconFlow Global (.com)',
        en: 'SiliconFlow Global (.com)',
        values: {
          id: 'sf-asr',
          label: 'SiliconFlow ASR (Global)',
          adapter: 'openai-compatible-asr',
          baseURL: 'https://api.siliconflow.com/v1',
          model: 'Qwen/Qwen3-ASR-1.7B',
          credentialRef: 'SILICONFLOW_COM_API_KEY',
          maxSeconds: '1200',
          maxBytes: '52428800',
        },
      },
      {
        id: 'siliconflow-cn',
        zh: 'SiliconFlow CN (.cn)',
        en: 'SiliconFlow CN (.cn)',
        values: {
          id: 'sf-cn-asr',
          label: 'SiliconFlow ASR (CN)',
          adapter: 'openai-compatible-asr',
          baseURL: 'https://api.siliconflow.cn/v1',
          model: 'FunAudioLLM/SenseVoiceSmall',
          credentialRef: 'SILICONFLOW_CN_API_KEY',
          maxSeconds: '3600',
          maxBytes: '52428800',
        },
      },
      {
        id: 'local-openai',
        zh: '本机/内网无鉴权 ASR',
        en: 'Local / LAN Unauthenticated ASR',
        values: {
          id: 'local-asr',
          label: 'Local ASR',
          adapter: 'openai-compatible-asr',
          baseURL: 'http://127.0.0.1:8000/v1',
          model: 'whisper-1',
          credentialRef: '',
          maxSeconds: '1800',
          maxBytes: '52428800',
        },
      },
    ]

    const zh = {
      'panel.title': '语音识别模型',
      'panel.subtitle': '管理 ASR 服务端点、模型与只写凭据引用，并在这里做连接测试',
      'section.asr': 'ASR 语音转写模型',
      'action.add': '添加模型',
      'action.addToProvider': '添加模型',
      'action.addProvider': '添加厂商',
      'action.editProvider': '编辑厂商',
      'action.saveProvider': '保存厂商',
      'action.deleteProvider': '删除厂商',
      'action.confirmDeleteProvider': '确认删除厂商',
      'action.back': '返回厂商列表',
      'action.addModelRow': '+ 添加模型',
      'action.removeModelRow': '移除',
      'action.refresh': '刷新',
      'action.edit': '编辑',
      'action.delete': '删除',
      'action.confirmDelete': '确认删除',
      'action.cancel': '取消',
      'action.save': '保存',
      'action.saving': '保存中…',
      'action.enable': '启用',
      'action.disable': '停用',
      'action.setDefault': '设为默认',
      'action.testModels': '测试连接',
      'action.testAudio': '音频探针',
      'action.testing': '测试中…',
      'action.manageKey': '设置密钥',
      'action.replaceKey': '替换密钥',
      'action.clearKey': '清除密钥',
      'action.confirmClearKey': '确认清除',
      'action.saveKey': '保存密钥',
      'action.close': '关闭',
      'label.loading': '加载中…',
      'badge.default': '默认',
      'badge.enabled': '已启用',
      'badge.disabled': '已停用',
      'badge.keyOk': '密钥已配置',
      'badge.keyMissing': '未配置密钥',
      'badge.keyNone': '无需鉴权',
      'empty.title': '尚未配置语音识别厂商',
      'empty.desc': '点击右上角“添加厂商”接入任意 OpenAI 兼容的 /audio/transcriptions 端点（支持 SiliconFlow、OpenAI 或自建本机/内网服务）。',
      'notice.readOnly': '当前部署的设置文档为只读，无法保存修改。',
      'notice.nsMissing': '未找到 media-models 设置命名空间，请确认 Host 插件已启用。',
      'notice.conflict': '配置已被其他页面修改，已为你刷新，请重新保存。',
      'notice.saved': '配置已保存并立即生效。',
      'notice.keySaved': '密钥已安全写入 DSH 凭据存储（只写，不回显）。',
      'notice.keyCleared': '已从可写凭据层移除该引用。',
      'notice.probeHint': '“测试连接”调用免费 GET /models；“音频探针”会发送 0.5 秒静音 WAV 到 POST /audio/transcriptions（可能产生极少量 API 费用）。',
      'form.addProviderTitle': '添加语音识别厂商',
      'form.editProviderTitle': '编辑语音识别厂商',
      'form.providerName': '厂商名称',
      'form.providerNamePlaceholder': '例如 SiliconFlow',
      'form.providerNameHint': '留空则显示 Base URL 的主机名。',
      'form.endpointPreview': '实际请求地址（按当前 Base URL 拼接）',
      'form.endpointTranscribe': '转写 POST',
      'form.endpointModels': '模型列表 GET',
      'form.keyCurrent': '当前密钥',
      'form.keyNotConfigured': '未配置密钥',
      'form.keyUnknown': '尚未检测该凭据引用（保存后可确认）',
      'form.keyNoRef': '未填写凭据引用名，按免鉴权端点处理',
      'form.preset': '快速填充模板',
      'form.providerSection': '厂商连接与凭据',
      'form.modelsSection': '模型列表（可配置多个模型）',
      'form.idAutoHint': '留空自动生成',
      'form.labelAutoHint': '留空使用模型名',
      'form.id': '配置 ID（唯一标识）',
      'form.idHint': '仅限字母、数字、点、下划线、短横线；编排插件引用此 ID。',
      'form.label': '显示名称',
      'form.adapter': '协议适配器',
      'form.baseURL': '服务地址（Base URL）',
      'form.baseURLHint': '填 OpenAI 兼容 API 根地址并包含版本前缀（如 https://api.example.com/v1 或 http://127.0.0.1:8000/v1），不要在 URL 中嵌入密钥；系统会在其后拼接 /audio/transcriptions 与 /models，不要填完整接口地址。',
      'form.model': '厂商模型 ID',
      'form.credentialRef': '凭据引用名（环境变量名）',
      'form.credentialRefHint': '留空表示端点不需要鉴权；例如 MY_ASR_API_KEY。',
      'form.apiKeyOptional': '同时写入/替换密钥（可选，只写不回显）',
      'form.apiKeyPlaceholder': '留空则保持现有密钥不变',
      'form.apiKeyNoRefHint': '未填写凭据引用名，测试和保存时均按免鉴权端点处理。',
      'form.apiKeyDraftProbeHint': '点击“测试连接”/“音频探针”时会使用上方临时密钥（不落盘），测试通过后请点击“保存”。',
      'form.maxSeconds': '单次时长上限（秒，可选）',
      'form.maxBytes': '单文件字节上限（Bytes，可选）',
      'form.enabled': '启用此模型',
      'form.isDefault': '设为默认 ASR 模型',
      'key.title': '管理密钥',
      'key.source': '来源',
      'key.preview': '脱敏预览',
      'key.readOnly': '当前凭据提供方不允许从页面写入。',
      'key.input': '新 API 密钥（只写）',
      'key.placeholder': '粘贴新密钥并保存，不会读回显示明文',
      'err.idInvalid': '配置 ID 格式无效（字母/数字开头，仅限字母、数字、._-，最长 64 字符）。',
      'err.idDuplicate': '配置 ID 已存在。',
      'err.providerName': '厂商名称最长 80 个字符，不能包含换行或制表符。',
      'err.baseURL': 'Base URL 必须为合法的 http:// 或 https:// 地址，且不能包含用户名、密码或 # 片段。',
      'err.model': '请输入厂商模型 ID。',
      'err.modelsEmpty': '请至少填写一个厂商模型 ID。',
      'err.refInvalid': '凭据引用名必须是合法的 POSIX 环境变量名（如 MY_ASR_API_KEY）。',
      'err.limitNumber': '上限必须是正整数，或留空。',
      'err.defaultDisabled': '默认 ASR 模型必须处于启用状态。',
      'err.keyEmpty': '请输入非空密钥。',
      'test.ok': '连接正常',
      'test.fail': '连接失败',
      'test.latency': '耗时',
      'test.http': 'HTTP',
      'test.requestId': '请求 ID',
      'test.draftKeyNote': '（使用表单临时密钥，尚未保存）',
      'provider.modelCount': '个模型',
      'provider.enabledCount': '已启用',
    }

    const en = {
      'panel.title': 'Speech Recognition Models',
      'panel.subtitle': 'Manage ASR endpoints, models, write-only credential references, and connection tests',
      'section.asr': 'ASR Transcription Models',
      'action.add': 'Add Model',
      'action.addToProvider': 'Add Model',
      'action.addProvider': 'Add Provider',
      'action.editProvider': 'Edit Provider',
      'action.saveProvider': 'Save Provider',
      'action.deleteProvider': 'Delete Provider',
      'action.confirmDeleteProvider': 'Confirm Delete Provider',
      'action.back': 'Back to Providers',
      'action.addModelRow': '+ Add Model',
      'action.removeModelRow': 'Remove',
      'action.refresh': 'Refresh',
      'action.edit': 'Edit',
      'action.delete': 'Delete',
      'action.confirmDelete': 'Confirm Delete',
      'action.cancel': 'Cancel',
      'action.save': 'Save',
      'action.saving': 'Saving…',
      'action.enable': 'Enable',
      'action.disable': 'Disable',
      'action.setDefault': 'Set Default',
      'action.testModels': 'Test Connection',
      'action.testAudio': 'Audio Probe',
      'action.testing': 'Testing…',
      'action.manageKey': 'Set Key',
      'action.replaceKey': 'Replace Key',
      'action.clearKey': 'Clear Key',
      'action.confirmClearKey': 'Confirm Clear',
      'action.saveKey': 'Save Key',
      'action.close': 'Close',
      'label.loading': 'Loading…',
      'badge.default': 'Default',
      'badge.enabled': 'Enabled',
      'badge.disabled': 'Disabled',
      'badge.keyOk': 'Key Configured',
      'badge.keyMissing': 'Key Missing',
      'badge.keyNone': 'No Auth',
      'empty.title': 'No speech-recognition providers configured yet',
      'empty.desc': 'Click "Add Provider" to connect any OpenAI-compatible /audio/transcriptions endpoint (SiliconFlow, OpenAI, or self-hosted local/LAN services).',
      'notice.readOnly': 'Settings document is read-only in this deployment.',
      'notice.nsMissing': 'Could not find the media-models settings namespace. Verify the Host plugin is active.',
      'notice.conflict': 'Settings changed elsewhere; reloaded latest revision. Please save again.',
      'notice.saved': 'Settings saved and applied immediately.',
      'notice.keySaved': 'Credential written securely to DSH credential storage (write-only).',
      'notice.keyCleared': 'Removed reference from writable credential storage.',
      'notice.probeHint': '"Test Connection" sends a free GET /models request; "Audio Probe" posts a 0.5s silent WAV to /audio/transcriptions (may incur a tiny API charge).',
      'form.addProviderTitle': 'Add Speech Provider',
      'form.editProviderTitle': 'Edit Speech Provider',
      'form.providerName': 'Provider Name',
      'form.providerNamePlaceholder': 'e.g. SiliconFlow',
      'form.providerNameHint': 'Leave blank to use the Base URL host.',
      'form.endpointPreview': 'Resolved endpoints (Base URL + path)',
      'form.endpointTranscribe': 'Transcribe POST',
      'form.endpointModels': 'Models GET',
      'form.keyCurrent': 'Current key',
      'form.keyNotConfigured': 'No key configured',
      'form.keyUnknown': 'Credential ref not checked yet (save to confirm)',
      'form.keyNoRef': 'No credential ref set; requests run without Authorization',
      'form.preset': 'Quick Preset',
      'form.providerSection': 'Provider connection & credential',
      'form.modelsSection': 'Models (one or more)',
      'form.idAutoHint': 'Auto-generated if blank',
      'form.labelAutoHint': 'Defaults to model name',
      'form.id': 'Profile ID (unique)',
      'form.idHint': 'Letters, digits, dot, underscore, hyphen; orchestrators reference this ID.',
      'form.label': 'Display Name',
      'form.adapter': 'Protocol Adapter',
      'form.baseURL': 'Base URL',
      'form.baseURLHint': 'Enter the OpenAI-compatible API root including its version prefix (e.g. https://api.example.com/v1 or http://127.0.0.1:8000/v1). Never embed secrets in the URL. The plugin appends /audio/transcriptions and /models — do not paste the full endpoint.',
      'form.model': 'Vendor Model ID',
      'form.credentialRef': 'Credential Reference (env var name)',
      'form.credentialRefHint': 'Leave blank for unauthenticated endpoints; e.g. MY_ASR_API_KEY.',
      'form.apiKeyOptional': 'Write / Replace API Key (optional, write-only)',
      'form.apiKeyPlaceholder': 'Leave blank to keep existing stored key',
      'form.apiKeyNoRefHint': 'No credential ref set; tests and requests run without Authorization.',
      'form.apiKeyDraftProbeHint': 'Test Connection / Audio Probe will use this unsaved key in-memory; click Save to persist.',
      'form.maxSeconds': 'Max Duration (seconds, optional)',
      'form.maxBytes': 'Max File Size (bytes, optional)',
      'form.enabled': 'Enable this profile',
      'form.isDefault': 'Set as default ASR profile',
      'key.title': 'Manage Credential',
      'key.source': 'Source',
      'key.preview': 'Masked Preview',
      'key.readOnly': 'The active credential provider is read-only from the UI.',
      'key.input': 'New API Key (write-only)',
      'key.placeholder': 'Paste key to save; full values are never read back',
      'err.idInvalid': 'Invalid profile ID (start with letter/digit; use letters, digits, ._-; max 64 chars).',
      'err.idDuplicate': 'Profile ID already exists.',
      'err.providerName': 'Provider name must be at most 80 characters without line breaks or tabs.',
      'err.baseURL': 'Base URL must be a valid http:// or https:// URL without username, password, or # fragment.',
      'err.model': 'Vendor model ID is required.',
      'err.modelsEmpty': 'Enter at least one vendor model ID.',
      'err.refInvalid': 'Credential ref must be a valid POSIX env var name (e.g. MY_ASR_API_KEY).',
      'err.limitNumber': 'Limit must be a positive integer or empty.',
      'err.defaultDisabled': 'The default ASR profile must be enabled.',
      'err.keyEmpty': 'Enter a non-empty API key.',
      'test.ok': 'Connected',
      'test.fail': 'Failed',
      'test.latency': 'Latency',
      'test.http': 'HTTP',
      'test.requestId': 'Request ID',
      'test.draftKeyNote': '(used unsaved draft key)',
      'provider.modelCount': 'models',
      'provider.enabledCount': 'enabled',
    }

    const CSS = `
.mm-root {
  height: 100%;
  overflow-y: auto;
  padding: 28px 32px 48px;
  color: var(--dsw-alias-label-primary, #1f2937);
  background: var(--dsw-alias-bg-base, transparent);
  box-sizing: border-box;
  font-size: 14px;
  line-height: 1.5;
}
.mm-inner {
  max-width: 860px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.mm-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.mm-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #111827);
}
.mm-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
}
.mm-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.mm-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: var(--dsw-radius-md, 8px);
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.32));
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.mm-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.1));
}
.mm-btn:disabled {
  opacity: 0.45;
  cursor: default;
}
.mm-btn-primary {
  background: var(--dsw-alias-button-primary-fill, #2563eb);
  border-color: transparent;
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
}
.mm-btn-primary:hover:not(:disabled) {
  background: var(--dsw-alias-button-primary-hover, #1d4ed8);
}
.mm-btn-danger {
  color: var(--dsw-alias-state-error-primary, #dc2626);
  border-color: var(--dsw-alias-border-l3, rgba(220,38,38,0.35));
}
.mm-btn-sm {
  height: 28px;
  padding: 0 10px;
  font-size: 12px;
}
.mm-banner {
  padding: 10px 14px;
  border-radius: var(--dsw-radius-md, 8px);
  font-size: 13px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.25));
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.08));
}
.mm-banner-ok {
  border-color: var(--dsw-alias-state-success-primary, #16a34a);
  color: var(--dsw-alias-state-success-primary, #16a34a);
}
.mm-banner-err {
  border-color: var(--dsw-alias-state-error-primary, #dc2626);
  color: var(--dsw-alias-state-error-primary, #dc2626);
}
.mm-hint {
  margin: 0;
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
}
.mm-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.mm-card {
  border: 1px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3, rgba(128,128,128,0.25)));
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.04)));
  border-radius: var(--dsw-radius-xl, 12px);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mm-card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}
.mm-card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.mm-card-name {
  font-size: 15px;
  font-weight: 600;
}
.mm-badge {
  font-size: 11px;
  line-height: 16px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.3));
  color: var(--dsw-alias-label-secondary, #4b5563);
}
.mm-badge-accent {
  border-color: var(--dsw-alias-state-business-primary, #2563eb);
  color: var(--dsw-alias-state-business-primary, #2563eb);
}
.mm-badge-ok {
  border-color: var(--dsw-alias-state-success-primary, #16a34a);
  color: var(--dsw-alias-state-success-primary, #16a34a);
}
.mm-badge-warn {
  border-color: var(--dsw-alias-state-warn-label, #d97706);
  color: var(--dsw-alias-state-warn-label, #d97706);
}
.mm-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 6px 16px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary, #4b5563);
}
.mm-mono {
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  word-break: break-all;
}
.mm-test-result {
  padding: 8px 10px;
  border-radius: var(--dsw-radius-md, 8px);
  font-size: 12px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.25));
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.06));
}
.mm-test-ok {
  border-color: var(--dsw-alias-state-success-primary, #16a34a);
}
.mm-test-fail {
  border-color: var(--dsw-alias-state-error-primary, #dc2626);
}
.mm-empty {
  border: 1px dashed var(--dsw-alias-border-l3, rgba(128,128,128,0.35));
  border-radius: var(--dsw-radius-xl, 12px);
  padding: 28px 20px;
  text-align: center;
}
.mm-provider-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mm-view {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.mm-provider-card .mm-card-name {
  font-size: 14px;
}
.mm-detail-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.mm-detail-title {
  font-size: 14px;
  font-weight: 600;
}
.mm-provider-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.mm-endpoint-preview {
  border: 1px dashed var(--dsw-alias-border-l3, rgba(128,128,128,0.3));
  border-radius: var(--dsw-radius-md, 8px);
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary, #4b5563);
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03));
}
.mm-key-status {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.mm-model-draft-card .mm-grid {
  gap: 8px;
}
.mm-form-card {
  border: 1px solid var(--dsw-alias-state-business-primary, #2563eb);
  border-radius: var(--dsw-radius-xl, 12px);
  padding: 16px 18px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.06));
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.mm-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
@media (max-width: 620px) {
  .mm-grid { grid-template-columns: minmax(0, 1fr); }
  .mm-root { padding: 20px 16px 36px; }
}
.mm-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.mm-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary, #374151);
}
.mm-input {
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border-radius: var(--dsw-radius-md, 8px);
  border: 1px solid var(--dsw-alias-border-l4, rgba(128,128,128,0.35));
  background: var(--dsw-alias-bg-layer-1, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 13px;
}
.mm-checks {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
  font-size: 13px;
}
.mm-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.mm-form-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 6px;
  border-top: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
}
.mm-section-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-secondary, #374151);
}
.mm-model-list {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  margin-top: 2px;
}
.mm-model-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
}
.mm-model-row:last-child {
  padding-bottom: 2px;
  border-bottom: none;
}
.mm-model-draft-card {
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.28));
  border-radius: var(--dsw-radius-md, 8px);
  padding: 10px 12px;
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03));
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.mm-model-draft-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}
@media (max-width: 620px) {
  .mm-model-draft-grid { grid-template-columns: minmax(0, 1fr); }
}
.mm-root.is-embedded {
  height: auto;
  overflow: visible;
  padding: 0;
  background: transparent;
  font-size: 13px;
}
.mm-root.is-embedded .mm-inner {
  max-width: none;
  gap: 12px;
}
.mm-root.is-embedded .mm-header {
  align-items: center;
  justify-content: flex-end;
}
.mm-root.is-embedded .mm-header > div:first-child {
  display: none;
}
@media (max-width: 768px) {
  .mm-input {
    font-size: 16px;
    height: 36px;
  }
  .mm-root.is-embedded .mm-card {
    padding: 12px;
  }
  .mm-root.is-embedded .mm-model-draft-card {
    padding: 10px;
  }
}
`

    function findMediaNamespace(describeResult) {
      const list = Array.isArray(describeResult?.namespaces) ? describeResult.namespaces : []
      return (
        list.find((n) => n.ns === 'media-models') ||
        list.find((n) => n.ns === 'dsh-media-models') ||
        list.find((n) => typeof n.ns === 'string' && n.ns.includes('media-models')) ||
        null
      )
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

    function normalizeBaseURL(raw) {
      return String(raw || '').trim().replace(/\/+$/, '')
    }

    function providerLabelFromURL(baseURL) {
      try {
        return new URL(baseURL).host
      } catch {
        return baseURL || 'Provider'
      }
    }

    function groupProfilesByProvider(profiles) {
      const groups = []
      const byKey = new Map()
      for (const p of profiles) {
        const adapter = p.adapter || 'openai-compatible-asr'
        const baseURL = normalizeBaseURL(p.baseURL)
        const credentialRef = typeof p.credentialRef === 'string' ? p.credentialRef.trim() : ''
        const providerName = typeof p.providerName === 'string' ? p.providerName.trim() : ''
        const key = `${adapter}|${baseURL}|${credentialRef}`
        let group = byKey.get(key)
        if (!group) {
          group = {
            key,
            adapter,
            baseURL,
            credentialRef,
            providerName: '',
            title: providerLabelFromURL(baseURL),
            profiles: [],
          }
          byKey.set(key, group)
          groups.push(group)
        }
        if (providerName && !group.providerName) {
          group.providerName = providerName
          group.title = providerName
        }
        group.profiles.push(p)
      }
      return groups
    }

    function deriveModelLabel(model) {
      const trimmed = String(model || '').trim()
      if (!trimmed) return ''
      const parts = trimmed.split('/').filter(Boolean)
      return parts[parts.length - 1] || trimmed
    }

    function deriveProfileId(model, usedIds) {
      const baseRaw = deriveModelLabel(model)
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, '-')
        .replace(/^[^a-z0-9]+/, '')
        .replace(/-+$/, '')
      const base = (baseRaw || 'asr-model').slice(0, 56)
      let candidate = base
      let n = 2
      while (usedIds.has(candidate)) {
        const suffix = `-${n}`
        candidate = `${base.slice(0, 64 - suffix.length)}${suffix}`
        n += 1
      }
      return candidate
    }

    function makeBlankModelRow(isDefault = false) {
      return {
        key: `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        id: '',
        label: '',
        model: '',
        enabled: true,
        isDefault,
        maxSeconds: '',
        maxBytes: '52428800',
      }
    }

    function validateUrlClient(raw) {
      if (!raw || !raw.trim()) return false
      try {
        const u = new URL(raw.trim())
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return false
        if (u.username || u.password || u.hash) return false
        return true
      } catch {
        return false
      }
    }

    function parsePositiveIntOrUndef(raw) {
      if (raw === undefined || raw === null || String(raw).trim() === '') return { ok: true, value: undefined }
      const n = Number(String(raw).trim())
      if (!Number.isInteger(n) || n <= 0) return { ok: false }
      return { ok: true, value: n }
    }

    async function callTestConnection(payload) {
      const res = await fetch(TEST_API, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      let body
      try {
        body = await res.json()
      } catch {
        body = { ok: false, message: `HTTP ${res.status}` }
      }
      if (!res.ok && body?.ok !== false) {
        return { ok: false, httpStatus: res.status, message: body?.message || `HTTP ${res.status}` }
      }
      return body
    }

    function createPanel(ctx, t) {
      return function MediaModelsPanel(props) {
        const embedded = Boolean(props?.embedded)
        const [loading, setLoading] = useState(true)
        const [loadError, setLoadError] = useState(null)
        const [writable, setWritable] = useState(true)
        const [ns, setNs] = useState(null)
        const [revision, setRevision] = useState(undefined)
        const [profiles, setProfiles] = useState([])
        const [defaultAsr, setDefaultAsr] = useState('')
        const [credMap, setCredMap] = useState({})
        const [notice, setNotice] = useState(null)
        const [saving, setSaving] = useState(false)
        const [testingKey, setTestingKey] = useState(null)

        // Provider editor state (null = provider list view)
        const [providerDraft, setProviderDraft] = useState(null)
        const [providerError, setProviderError] = useState(null)
        const [draftTestResult, setDraftTestResult] = useState(null)
        const [keyConfirmClear, setKeyConfirmClear] = useState(false)
        const [deleteConfirm, setDeleteConfirm] = useState(false)

        const mountedRef = useRef(true)
        const loadSeqRef = useRef(0)
        const testSeqRef = useRef(0)
        const testAbortRef = useRef(null)
        useEffect(() => {
          mountedRef.current = true
          return () => {
            mountedRef.current = false
            testAbortRef.current?.abort()
            testAbortRef.current = null
          }
        }, [])

        const loadAll = useCallback(async () => {
          const seq = ++loadSeqRef.current
          try {
            const descRes = unwrapRemote(await ctx.remote.settings.describe(), 'Failed to load settings')
            if (!mountedRef.current || seq !== loadSeqRef.current) return
            if (!descRes.ok) {
              setLoadError(descRes.message)
              return
            }
            setLoadError(null)
            const desc = descRes.value && typeof descRes.value === 'object' ? descRes.value : {}
            setWritable(Boolean(desc?.writable))
            const entry = findMediaNamespace(desc)
            if (!entry) {
              setNs(null)
              setProfiles([])
              setDefaultAsr('')
              setLoading(false)
              return
            }
            setNs(entry.ns)
            setRevision(entry.revision)
            const val = entry.value && typeof entry.value === 'object' ? entry.value : {}
            const nextProfiles = Array.isArray(val.profiles) ? val.profiles : []
            const nextDefault = typeof val.defaults?.asr === 'string' ? val.defaults.asr : ''
            setProfiles(nextProfiles)
            setDefaultAsr(nextDefault)

            const refs = Array.from(
              new Set(
                nextProfiles
                  .map((p) => (typeof p.credentialRef === 'string' ? p.credentialRef.trim() : ''))
                  .filter((r) => r && CREDENTIAL_REF_RE.test(r)),
              ),
            )
            if (refs.length > 0 && ctx.remote.credentials?.describe) {
              try {
                const merged = {}
                let hadOk = false
                for (let i = 0; i < refs.length; i += MAX_DESCRIBE_REFS) {
                  const chunkRes = unwrapRemote(
                    await ctx.remote.credentials.describe(refs.slice(i, i + MAX_DESCRIBE_REFS)),
                    'Failed to describe credentials',
                  )
                  if (chunkRes.ok && chunkRes.value && typeof chunkRes.value === 'object') {
                    Object.assign(merged, chunkRes.value)
                    hadOk = true
                  }
                }
                if (mountedRef.current && seq === loadSeqRef.current && hadOk) {
                  setCredMap((prev) => ({ ...prev, ...merged }))
                }
              } catch {
                // Keep previous credMap on transient error
              }
            } else {
              setCredMap({})
            }
          } catch (err) {
            if (mountedRef.current && seq === loadSeqRef.current) {
              setLoadError(String(err?.message || err))
            }
          } finally {
            if (mountedRef.current && seq === loadSeqRef.current) setLoading(false)
          }
        }, [])

        useEffect(() => {
          void loadAll()
          const disposers = []
          if (ctx.remote?.$on) {
            disposers.push(ctx.remote.$on('settings/document-updated', () => { void loadAll() }))
            disposers.push(ctx.remote.$on('credentials/reference-updated', () => { void loadAll() }))
          }
          if (ctx.on) {
            disposers.push(ctx.on('connection/reset', () => { void loadAll() }))
          }
          return () => {
            for (const d of disposers) {
              try { d?.() } catch {}
            }
          }
        }, [loadAll])

        const persistConfig = useCallback(
          async (nextProfiles, nextDefault) => {
            if (!ns) {
              setNotice({ kind: 'err', text: t('notice.nsMissing') })
              return false
            }
            setSaving(true)
            setNotice(null)
            try {
              const payload = {
                profiles: nextProfiles,
                defaults: nextDefault ? { asr: nextDefault } : {},
              }
              const replaceRes = unwrapRemote(
                await ctx.remote.settings.replace(ns, payload, revision),
                'Failed to save settings',
              )
              if (!mountedRef.current) return false
              if (!replaceRes.ok) {
                const msg = replaceRes.message
                if (replaceRes.code === 'settings/conflict' || /conflict|revision/i.test(msg)) {
                  await loadAll()
                  setNotice({ kind: 'err', text: t('notice.conflict') })
                } else {
                  setNotice({ kind: 'err', text: msg })
                }
                return false
              }
              setRevision(replaceRes.value?.revision)
              await loadAll()
              setNotice({ kind: 'ok', text: t('notice.saved') })
              return true
            } catch (err) {
              const msg = String(err?.message || err)
              if (/conflict|revision/i.test(msg)) {
                await loadAll()
                setNotice({ kind: 'err', text: t('notice.conflict') })
              } else {
                setNotice({ kind: 'err', text: msg })
              }
              return false
            } finally {
              if (mountedRef.current) setSaving(false)
            }
          },
          [ns, revision, loadAll],
        )

        const closeProviderEditor = () => {
          setProviderDraft(null)
          setProviderError(null)
          setDraftTestResult(null)
          setDeleteConfirm(false)
          setKeyConfirmClear(false)
        }

        const openAddProvider = () => {
          setProviderError(null)
          setDraftTestResult(null)
          setDeleteConfirm(false)
          setKeyConfirmClear(false)
          setProviderDraft({
            mode: 'add',
            originalKey: null,
            originalIds: [],
            providerName: '',
            baseURL: '',
            credentialRef: '',
            apiKeyWrite: '',
            models: [makeBlankModelRow(true)],
          })
        }

        const openEditProvider = (group) => {
          setProviderError(null)
          setDraftTestResult(null)
          setDeleteConfirm(false)
          setKeyConfirmClear(false)
          setProviderDraft({
            mode: 'edit',
            originalKey: group.key,
            originalIds: group.profiles.map((p) => p.id),
            providerName: group.providerName || providerLabelFromURL(group.baseURL),
            baseURL: group.baseURL || '',
            origBaseURL: group.baseURL || '',
            credentialRef: group.credentialRef || '',
            origCredentialRef: group.credentialRef || '',
            apiKeyWrite: '',
            models: (group.profiles.length > 0 ? group.profiles : [null]).map((p, index) => ({
              key: `edit-${p?.id ?? index}`,
              isExisting: Boolean(p?.id),
              id: p?.id || '',
              label: p?.label || p?.id || '',
              model: p?.model || '',
              enabled: p ? p.enabled !== false : true,
              isDefault: p ? p.id === defaultAsr : false,
              maxSeconds: p?.limits?.maxSeconds ? String(p.limits.maxSeconds) : '',
              maxBytes: p?.limits?.maxBytes ? String(p.limits.maxBytes) : '',
            })),
          })
        }

        const updateDraftModelRow = (rowKey, patch) => {
          setProviderDraft((prev) => {
            if (!prev) return prev
            const nextModels = prev.models.map((row) => {
              if (row.key === rowKey) return { ...row, ...patch }
              if (patch.isDefault) return { ...row, isDefault: false }
              return row
            })
            return { ...prev, models: nextModels }
          })
        }

        const addDraftModelRow = () => {
          setProviderDraft((prev) => (prev ? { ...prev, models: [...prev.models, makeBlankModelRow(false)] } : prev))
        }

        const removeDraftModelRow = (rowKey) => {
          setProviderDraft((prev) => {
            if (!prev || prev.models.length <= 1) return prev
            return { ...prev, models: prev.models.filter((r) => r.key !== rowKey) }
          })
        }

        const applyPreset = (preset) => {
          if (!preset) return
          const displayName = /[\u4e00-\u9fff]/.test(t('panel.title')) ? preset.zh : preset.en
          setProviderDraft((prev) => {
            if (!prev) return prev
            const pv = preset.values
            return {
              ...prev,
              providerName: preset.id === 'custom' ? prev.providerName : displayName,
              baseURL: pv.baseURL,
              credentialRef: pv.credentialRef,
              models: [
                {
                  ...makeBlankModelRow(prev.models[0]?.isDefault ?? false),
                  id: pv.id,
                  label: pv.label,
                  model: pv.model,
                  maxSeconds: pv.maxSeconds || '',
                  maxBytes: pv.maxBytes || '52428800',
                },
              ],
            }
          })
        }

        const handleSaveProvider = async (e) => {
          e.preventDefault()
          if (!providerDraft) return
          setProviderError(null)
          const baseURL = normalizeBaseURL(providerDraft.baseURL)
          const credentialRef = providerDraft.credentialRef.trim()
          const providerName = providerDraft.providerName.trim()
          if (providerName && (providerName.length > 80 || /[\r\n\t]/.test(providerName))) {
            return setProviderError(t('err.providerName'))
          }
          if (!validateUrlClient(baseURL)) return setProviderError(t('err.baseURL'))
          if (credentialRef && !CREDENTIAL_REF_RE.test(credentialRef)) return setProviderError(t('err.refInvalid'))

          const originalIds = new Set(providerDraft.originalIds || [])
          const usedIds = new Set(profiles.filter((p) => !originalIds.has(p.id)).map((p) => p.id))
          const nextItems = []
          let chosenDefault = null

          for (const row of providerDraft.models) {
            const model = row.model.trim()
            if (!model) return setProviderError(t('err.model'))
            const explicitId = row.id.trim()
            const id = explicitId || deriveProfileId(model, usedIds)
            if (!PROFILE_ID_RE.test(id)) return setProviderError(t('err.idInvalid'))
            if (usedIds.has(id)) return setProviderError(`${t('err.idDuplicate')} (${id})`)
            usedIds.add(id)
            if (row.isDefault && !row.enabled) return setProviderError(t('err.defaultDisabled'))
            if (row.isDefault) chosenDefault = id

            const maxSec = parsePositiveIntOrUndef(row.maxSeconds)
            const maxBytes = parsePositiveIntOrUndef(row.maxBytes)
            if (!maxSec.ok || !maxBytes.ok) return setProviderError(t('err.limitNumber'))
            const limits = {}
            if (maxSec.value !== undefined) limits.maxSeconds = maxSec.value
            if (maxBytes.value !== undefined) limits.maxBytes = maxBytes.value

            const item = {
              id,
              kind: 'asr',
              label: row.label.trim() || deriveModelLabel(model) || id,
              adapter: 'openai-compatible-asr',
              baseURL,
              model,
              credentialRef,
              enabled: Boolean(row.enabled),
            }
            if (providerName) item.providerName = providerName
            if (Object.keys(limits).length > 0) item.limits = limits
            nextItems.push(item)
          }

          if (nextItems.length === 0) return setProviderError(t('err.modelsEmpty'))

          let nextProfiles
          if (providerDraft.mode === 'add') {
            nextProfiles = [...profiles, ...nextItems]
          } else {
            const firstIndex = profiles.findIndex((p) => originalIds.has(p.id))
            const remaining = profiles.filter((p) => !originalIds.has(p.id))
            const insertAt = firstIndex < 0 ? remaining.length : Math.min(firstIndex, remaining.length)
            nextProfiles = [...remaining.slice(0, insertAt), ...nextItems, ...remaining.slice(insertAt)]
          }

          let nextDefault = defaultAsr
          if (chosenDefault) nextDefault = chosenDefault
          else if (defaultAsr && originalIds.has(defaultAsr)) nextDefault = ''
          if (nextDefault && !nextProfiles.some((p) => p.id === nextDefault)) nextDefault = ''

          // Write optional API key first (write-only) if provided with a credentialRef
          const secretToWrite = providerDraft.apiKeyWrite
          if (credentialRef && secretToWrite && secretToWrite.trim()) {
            try {
              const keyRes = unwrapRemote(
                await ctx.remote.credentials.set(credentialRef, secretToWrite.trim()),
                'Failed to save API key',
              )
              if (!keyRes.ok) return setProviderError(keyRes.message)
            } catch (err) {
              return setProviderError(String(err?.message || err))
            }
          }

          const ok = await persistConfig(nextProfiles, nextDefault)
          if (ok) {
            setProviderDraft(null)
            setDraftTestResult(null)
            setDeleteConfirm(false)
            setKeyConfirmClear(false)
          }
        }

        const handleDeleteProvider = async () => {
          if (!providerDraft || providerDraft.mode !== 'edit') return
          const originalIds = new Set(providerDraft.originalIds || [])
          const nextProfiles = profiles.filter((p) => !originalIds.has(p.id))
          const nextDefault = defaultAsr && originalIds.has(defaultAsr) ? '' : defaultAsr
          const ok = await persistConfig(nextProfiles, nextDefault)
          if (ok) {
            setProviderDraft(null)
            setDeleteConfirm(false)
            setDraftTestResult(null)
          }
        }

        const handleTestDraft = async (mode) => {
          if (!providerDraft) return
          testAbortRef.current?.abort()
          const controller = typeof AbortController === 'function' ? new AbortController() : null
          testAbortRef.current = controller
          const seq = ++testSeqRef.current
          setProviderError(null)
          setTestingKey(`draft:${mode}`)
          setDraftTestResult(null)
          try {
            const ref = providerDraft.credentialRef.trim()
            const draftKey = ref && providerDraft.apiKeyWrite ? providerDraft.apiKeyWrite.trim() : ''
            const primaryModel = providerDraft.models.find((r) => r.model.trim())?.model.trim() || ''
            if (!primaryModel) {
              setProviderError(t('err.model'))
              return
            }
            const canTestSavedProfile =
              providerDraft.mode === 'edit' &&
              !draftKey &&
              Array.isArray(providerDraft.originalIds) &&
              providerDraft.originalIds.length > 0 &&
              providerDraft.baseURL.trim().replace(/\/+$/, '') === (providerDraft.origBaseURL || '').replace(/\/+$/, '') &&
              ref === (providerDraft.origCredentialRef || '')
            const result = await callTestConnection(
              canTestSavedProfile
                ? { profileId: providerDraft.originalIds[0], mode }
                : {
                    baseURL: providerDraft.baseURL.trim(),
                    model: primaryModel,
                    adapter: 'openai-compatible-asr',
                    credentialRef: ref || undefined,
                    ...(draftKey ? { apiKey: draftKey } : {}),
                    mode,
                  },
            )
            if (mountedRef.current && seq === testSeqRef.current) setDraftTestResult(result)
          } catch (err) {
            if (mountedRef.current && seq === testSeqRef.current) {
              setDraftTestResult({ ok: false, mode, message: String(err?.message || err) })
            }
          } finally {
            if (mountedRef.current && seq === testSeqRef.current) setTestingKey(null)
          }
        }

        const handleClearDraftKey = async () => {
          if (!providerDraft) return
          const ref = providerDraft.credentialRef.trim()
          if (!ref) return
          setSaving(true)
          setProviderError(null)
          try {
            const res = unwrapRemote(
              await ctx.remote.credentials.unset(ref),
              'Failed to clear API key',
            )
            if (!res.ok) {
              setProviderError(res.message)
              return
            }
            setKeyConfirmClear(false)
            setNotice({ kind: 'ok', text: t('notice.keyCleared') })
            await loadAll()
          } catch (err) {
            setProviderError(String(err?.message || err))
          } finally {
            if (mountedRef.current) setSaving(false)
          }
        }

        const renderTestBox = (result) => {
          if (!result) return null
          const cls = `mm-test-result ${result.ok ? 'mm-test-ok' : 'mm-test-fail'}`
          const meta = []
          meta.push(result.ok ? t('test.ok') : t('test.fail'))
          if (result.httpStatus) meta.push(`${t('test.http')} ${result.httpStatus}`)
          if (typeof result.latencyMs === 'number') meta.push(`${t('test.latency')} ${result.latencyMs}ms`)
          if (result.category) meta.push(result.category)
          if (result.requestId) meta.push(`${t('test.requestId')}: ${result.requestId}`)
          if (result.usedDraftKey) meta.push(t('test.draftKeyNote'))
          return h(
            'div',
            { className: cls },
            h('strong', null, meta.join(' · ')),
            result.message ? h('div', { style: { marginTop: 4 } }, result.message) : null,
          )
        }

        const renderBanners = () => [
          loadError ? h('div', { className: 'mm-banner mm-banner-err' }, loadError) : null,
          !loading && !loadError && !writable ? h('div', { className: 'mm-banner mm-banner-err' }, t('notice.readOnly')) : null,
          !loading && !loadError && !ns ? h('div', { className: 'mm-banner mm-banner-err' }, t('notice.nsMissing')) : null,
          notice
            ? h(
                'div',
                { className: `mm-banner ${notice.kind === 'ok' ? 'mm-banner-ok' : 'mm-banner-err'}` },
                notice.text,
              )
            : null,
          h('p', { className: 'mm-hint' }, t('notice.probeHint')),
        ]

        const renderKeyBadge = (credentialRef, cred) => {
          if (!credentialRef) return h('span', { className: 'mm-badge' }, t('badge.keyNone'))
          return cred?.configured
            ? h(
                'span',
                { className: 'mm-badge mm-badge-ok' },
                cred.masked ? `${t('badge.keyOk')} (${cred.masked})` : t('badge.keyOk'),
              )
            : h('span', { className: 'mm-badge mm-badge-warn' }, t('badge.keyMissing'))
        }

        const renderProviderList = () => {
          const groups = groupProfilesByProvider(profiles)
          return h(
            'div',
            { className: 'mm-view' },
            h(
              'div',
              { className: 'mm-header' },
              h(
                'div',
                null,
                h('h1', { className: 'mm-title' }, t('panel.title')),
                h('p', { className: 'mm-subtitle' }, t('panel.subtitle')),
              ),
              h(
                'div',
                { className: 'mm-actions' },
                h(
                  'button',
                  { className: 'mm-btn', type: 'button', onClick: () => void loadAll(), disabled: loading },
                  t('action.refresh'),
                ),
                h(
                  'button',
                  {
                    className: 'mm-btn mm-btn-primary',
                    type: 'button',
                    onClick: openAddProvider,
                    disabled: loading || !writable || !ns || saving,
                  },
                  t('action.addProvider'),
                ),
              ),
            ),
            ...renderBanners(),
            loading
              ? h('div', { className: 'mm-empty' }, t('label.loading'))
              : groups.length === 0
                ? h(
                    'div',
                    { className: 'mm-empty' },
                    h('strong', null, t('empty.title')),
                    h('p', { className: 'mm-hint', style: { marginTop: 6 } }, t('empty.desc')),
                    h(
                      'button',
                      {
                        className: 'mm-btn mm-btn-primary',
                        type: 'button',
                        onClick: openAddProvider,
                        disabled: !writable || !ns || saving,
                        style: { marginTop: 12 },
                      },
                      t('action.addProvider'),
                    ),
                  )
                : h(
                    'div',
                    { className: 'mm-provider-list' },
                    groups.map((group) => {
                      const cred = group.credentialRef ? credMap[group.credentialRef] : null
                      const enabledCount = group.profiles.filter((p) => p.enabled !== false).length
                      const defaultProfile = group.profiles.find((p) => p.id === defaultAsr)
                      return h(
                        'div',
                        { key: group.key, className: 'mm-card mm-provider-card' },
                        h(
                          'div',
                          { className: 'mm-card-top' },
                          h(
                            'div',
                            { className: 'mm-card-title' },
                            h('span', { className: 'mm-card-name' }, group.title),
                            h('span', { className: 'mm-badge' }, `${group.profiles.length} ${t('provider.modelCount')}`),
                            h(
                              'span',
                              { className: 'mm-badge' },
                              `${enabledCount}/${group.profiles.length} ${t('provider.enabledCount')}`,
                            ),
                            renderKeyBadge(group.credentialRef, cred),
                            defaultProfile
                              ? h(
                                  'span',
                                  { className: 'mm-badge mm-badge-accent' },
                                  `${t('badge.default')}: ${defaultProfile.label || defaultProfile.id}`,
                                )
                              : null,
                          ),
                          h(
                            'div',
                            { className: 'mm-actions' },
                            h(
                              'button',
                              {
                                className: 'mm-btn mm-btn-sm mm-btn-primary',
                                type: 'button',
                                disabled: loading || !writable || !ns || saving,
                                onClick: () => openEditProvider(group),
                              },
                              t('action.editProvider'),
                            ),
                          ),
                        ),
                        h(
                          'div',
                          { className: 'mm-meta' },
                          h('div', null, 'Base URL: ', h('span', { className: 'mm-mono' }, group.baseURL)),
                          group.credentialRef
                            ? h('div', null, 'Credential Ref: ', h('span', { className: 'mm-mono' }, group.credentialRef))
                            : null,
                        ),
                      )
                    }),
                  ),
          )
        }

        const renderDraftModelRow = (row) => {
          const existingId = Boolean(row.isExisting)
          return h(
            'div',
            { key: row.key, className: 'mm-model-draft-card' },
            h(
              'div',
              { className: 'mm-model-draft-grid' },
              h(
                'div',
                { className: 'mm-field' },
                h('label', { className: 'mm-label' }, t('form.model')),
                h('input', {
                  className: 'mm-input mm-mono',
                  value: row.model,
                  placeholder: 'vendor/model-name',
                  onChange: (e) => updateDraftModelRow(row.key, { model: e.target.value }),
                }),
              ),
              h(
                'div',
                { className: 'mm-field' },
                h('label', { className: 'mm-label' }, t('form.label')),
                h('input', {
                  className: 'mm-input',
                  value: row.label,
                  placeholder: t('form.labelAutoHint'),
                  onChange: (e) => updateDraftModelRow(row.key, { label: e.target.value }),
                }),
              ),
              h(
                'div',
                { className: 'mm-field' },
                h('label', { className: 'mm-label' }, t('form.id')),
                h('input', {
                  className: 'mm-input mm-mono',
                  value: row.id,
                  disabled: existingId,
                  placeholder: t('form.idAutoHint'),
                  onChange: (e) => updateDraftModelRow(row.key, { id: e.target.value }),
                }),
              ),
            ),
            h(
              'div',
              { className: 'mm-card-top' },
              h(
                'div',
                { className: 'mm-checks' },
                h(
                  'label',
                  { className: 'mm-check' },
                  h('input', {
                    type: 'checkbox',
                    checked: row.enabled,
                    onChange: (e) =>
                      updateDraftModelRow(row.key, {
                        enabled: e.target.checked,
                        ...(e.target.checked ? {} : { isDefault: false }),
                      }),
                  }),
                  t('form.enabled'),
                ),
                h(
                  'label',
                  { className: 'mm-check' },
                  h('input', {
                    type: 'checkbox',
                    checked: row.isDefault,
                    disabled: !row.enabled,
                    onChange: (e) => updateDraftModelRow(row.key, { isDefault: e.target.checked }),
                  }),
                  t('form.isDefault'),
                ),
              ),
              (providerDraft?.models?.length || 0) > 1
                ? h(
                    'button',
                    {
                      className: 'mm-btn mm-btn-sm mm-btn-danger',
                      type: 'button',
                      onClick: () => removeDraftModelRow(row.key),
                    },
                    t('action.removeModelRow'),
                  )
                : null,
            ),
            h(
              'div',
              { className: 'mm-grid' },
              h(
                'div',
                { className: 'mm-field' },
                h('label', { className: 'mm-label' }, t('form.maxSeconds')),
                h('input', {
                  className: 'mm-input mm-mono',
                  value: row.maxSeconds,
                  placeholder: '1200',
                  onChange: (e) => updateDraftModelRow(row.key, { maxSeconds: e.target.value }),
                }),
              ),
              h(
                'div',
                { className: 'mm-field' },
                h('label', { className: 'mm-label' }, t('form.maxBytes')),
                h('input', {
                  className: 'mm-input mm-mono',
                  value: row.maxBytes,
                  placeholder: '52428800',
                  onChange: (e) => updateDraftModelRow(row.key, { maxBytes: e.target.value }),
                }),
              ),
            ),
          )
        }

        const renderProviderDetail = () => {
          const draft = providerDraft
          const basePreview = normalizeBaseURL(draft.baseURL)
          const endpointBase = validateUrlClient(basePreview) ? basePreview : ''
          const credentialRef = draft.credentialRef.trim()
          const cred = credentialRef ? credMap[credentialRef] : null
          const providerLabel = draft.providerName.trim() || (endpointBase ? providerLabelFromURL(endpointBase) : '')
          const isBusy = saving || testingKey !== null
          return h(
            'div',
            { className: 'mm-view' },
            h(
              'div',
              { className: 'mm-detail-head' },
              h(
                'button',
                { className: 'mm-btn mm-btn-sm', type: 'button', onClick: closeProviderEditor, disabled: saving },
                `← ${t('action.back')}`,
              ),
              h(
                'strong',
                { className: 'mm-detail-title' },
                draft.mode === 'add' ? t('form.addProviderTitle') : t('form.editProviderTitle'),
              ),
              providerLabel ? h('span', { className: 'mm-badge mm-mono' }, providerLabel) : null,
            ),
            ...renderBanners(),
            providerError ? h('div', { className: 'mm-banner mm-banner-err' }, providerError) : null,
            h(
              'form',
              { className: 'mm-provider-form', onSubmit: handleSaveProvider },
              h('div', { className: 'mm-section-label' }, t('form.providerSection')),
              h(
                'div',
                { className: 'mm-field' },
                h('label', { className: 'mm-label' }, t('form.providerName')),
                h('input', {
                  className: 'mm-input',
                  value: draft.providerName,
                  placeholder: t('form.providerNamePlaceholder'),
                  onChange: (e) => setProviderDraft((prev) => (prev ? { ...prev, providerName: e.target.value } : prev)),
                }),
                h('span', { className: 'mm-hint' }, t('form.providerNameHint')),
              ),
              draft.mode === 'add'
                ? h(
                    'div',
                    { className: 'mm-field' },
                    h('label', { className: 'mm-label' }, t('form.preset')),
                    h(
                      'select',
                      {
                        className: 'mm-input',
                        defaultValue: 'custom',
                        onChange: (e) => applyPreset(PRESETS.find((pr) => pr.id === e.target.value)),
                      },
                      PRESETS.map((pr) =>
                        h('option', { key: pr.id, value: pr.id }, /[\u4e00-\u9fff]/.test(t('panel.title')) ? pr.zh : pr.en),
                      ),
                    ),
                  )
                : null,
              h(
                'div',
                { className: 'mm-field' },
                h('label', { className: 'mm-label' }, t('form.baseURL')),
                h('input', {
                  className: 'mm-input mm-mono',
                  value: draft.baseURL,
                  placeholder: 'https://api.example.com/v1',
                  onChange: (e) => setProviderDraft((prev) => (prev ? { ...prev, baseURL: e.target.value } : prev)),
                }),
                h('span', { className: 'mm-hint' }, t('form.baseURLHint')),
              ),
              endpointBase
                ? h(
                    'div',
                    { className: 'mm-endpoint-preview' },
                    h('div', { className: 'mm-hint' }, t('form.endpointPreview')),
                    h(
                      'div',
                      null,
                      `${t('form.endpointTranscribe')}: `,
                      h('span', { className: 'mm-mono' }, `${endpointBase}/audio/transcriptions`),
                    ),
                    h(
                      'div',
                      null,
                      `${t('form.endpointModels')}: `,
                      h('span', { className: 'mm-mono' }, `${endpointBase}/models`),
                    ),
                  )
                : null,
              h(
                'div',
                { className: 'mm-grid' },
                h(
                  'div',
                  { className: 'mm-field' },
                  h('label', { className: 'mm-label' }, t('form.credentialRef')),
                  h('input', {
                    className: 'mm-input mm-mono',
                    value: draft.credentialRef,
                    placeholder: 'ASR_API_KEY',
                    onChange: (e) => setProviderDraft((prev) => (prev ? { ...prev, credentialRef: e.target.value } : prev)),
                  }),
                  h('span', { className: 'mm-hint' }, t('form.credentialRefHint')),
                ),
                h(
                  'div',
                  { className: 'mm-field' },
                  h('label', { className: 'mm-label' }, t('form.apiKeyOptional')),
                  h('input', {
                    className: 'mm-input mm-mono',
                    type: 'password',
                    autoComplete: 'new-password',
                    disabled: !credentialRef,
                    value: credentialRef ? draft.apiKeyWrite : '',
                    placeholder: t('form.apiKeyPlaceholder'),
                    onChange: (e) => setProviderDraft((prev) => (prev ? { ...prev, apiKeyWrite: e.target.value } : prev)),
                  }),
                  h(
                    'span',
                    { className: 'mm-hint' },
                    credentialRef ? t('form.apiKeyDraftProbeHint') : t('form.apiKeyNoRefHint'),
                  ),
                  h(
                    'div',
                    { className: 'mm-key-status' },
                    h(
                      'span',
                      { className: 'mm-hint' },
                      credentialRef
                        ? cred
                          ? cred.configured
                            ? `${t('form.keyCurrent')}: ${
                                cred.masked ? `${t('badge.keyOk')} (${cred.masked})` : t('badge.keyOk')
                              }`
                            : t('form.keyNotConfigured')
                          : t('form.keyUnknown')
                        : t('form.keyNoRef'),
                    ),
                    credentialRef && cred?.configured && cred.writable !== false
                      ? keyConfirmClear
                        ? h(
                            'button',
                            {
                              className: 'mm-btn mm-btn-sm mm-btn-danger',
                              type: 'button',
                              disabled: saving,
                              onClick: () => void handleClearDraftKey(),
                            },
                            t('action.confirmClearKey'),
                          )
                        : h(
                            'button',
                            {
                              className: 'mm-btn mm-btn-sm',
                              type: 'button',
                              disabled: saving,
                              onClick: () => setKeyConfirmClear(true),
                            },
                            t('action.clearKey'),
                          )
                      : null,
                  ),
                ),
              ),
              h(
                'div',
                { className: 'mm-card-top' },
                h('div', { className: 'mm-section-label' }, t('form.modelsSection')),
                h(
                  'button',
                  { className: 'mm-btn mm-btn-sm', type: 'button', onClick: addDraftModelRow },
                  t('action.addModelRow'),
                ),
              ),
              ...draft.models.map((row) => renderDraftModelRow(row)),
              renderTestBox(draftTestResult),
              h(
                'div',
                { className: 'mm-form-footer' },
                h(
                  'div',
                  { className: 'mm-actions' },
                  h(
                    'button',
                    {
                      className: 'mm-btn mm-btn-sm',
                      type: 'button',
                      disabled: isBusy || !writable,
                      onClick: () => void handleTestDraft('models'),
                    },
                    testingKey === 'draft:models' ? t('action.testing') : t('action.testModels'),
                  ),
                  h(
                    'button',
                    {
                      className: 'mm-btn mm-btn-sm',
                      type: 'button',
                      disabled: isBusy || !writable,
                      onClick: () => void handleTestDraft('transcribe'),
                    },
                    testingKey === 'draft:transcribe' ? t('action.testing') : t('action.testAudio'),
                  ),
                  draft.mode === 'edit'
                    ? deleteConfirm
                      ? h(
                          'div',
                          { className: 'mm-actions' },
                          h(
                            'button',
                            {
                              className: 'mm-btn mm-btn-sm mm-btn-danger',
                              type: 'button',
                              disabled: saving,
                              onClick: () => void handleDeleteProvider(),
                            },
                            t('action.confirmDeleteProvider'),
                          ),
                          h(
                            'button',
                            {
                              className: 'mm-btn mm-btn-sm',
                              type: 'button',
                              disabled: saving,
                              onClick: () => setDeleteConfirm(false),
                            },
                            t('action.cancel'),
                          ),
                        )
                      : h(
                          'button',
                          {
                            className: 'mm-btn mm-btn-sm mm-btn-danger',
                            type: 'button',
                            disabled: saving,
                            onClick: () => setDeleteConfirm(true),
                          },
                          t('action.deleteProvider'),
                        )
                    : null,
                ),
                h(
                  'div',
                  { className: 'mm-actions' },
                  h(
                    'button',
                    { className: 'mm-btn', type: 'button', onClick: closeProviderEditor, disabled: saving },
                    t('action.cancel'),
                  ),
                  h(
                    'button',
                    {
                      className: 'mm-btn mm-btn-primary',
                      type: 'submit',
                      disabled: saving || !writable || !ns,
                    },
                    saving ? t('action.saving') : t('action.saveProvider'),
                  ),
                ),
              ),
            ),
          )
        }

        return h(
          'div',
          { className: `mm-root${embedded ? ' is-embedded' : ''}` },
          h('div', { className: 'mm-inner' }, providerDraft ? renderProviderDetail() : renderProviderList()),
        )
      }
    }


    return {
      inject: ['slots', 'locale', 'remote', 'remote.credentials', 'remote.settings'],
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

        const MediaModelsPanel = createPanel(ctx, t)
        ctx.slots.inject(SETTINGS_SLOT, () =>
          ctx.slots.register(
            {
              name: SETTINGS_SLOT,
              locale: NS,
            },
            MediaModelsPanel,
          ),
        )
      },
    }
  },
})
