window.__ModuleLoader__.load({
  id: 'dsh-media-models',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useRef } = React

    const NS = 'dsh-media-models'
    const PANEL_ID = 'dsh-media-models'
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
      'panel.title': '媒体模型',
      'panel.subtitle': '统一管理 ASR 语音转写模型配置、只写凭据引用与连接测试',
      'section.asr': 'ASR 语音转写模型',
      'action.add': '添加模型',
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
      'badge.default': '默认',
      'badge.enabled': '已启用',
      'badge.disabled': '已停用',
      'badge.keyOk': '密钥已配置',
      'badge.keyMissing': '未配置密钥',
      'badge.keyNone': '无需鉴权',
      'empty.title': '尚未配置 ASR 模型',
      'empty.desc': '点击右上角“添加模型”接入任意 OpenAI 兼容的 /audio/transcriptions 端点（支持 SiliconFlow、OpenAI 或自建本机/内网服务）。',
      'notice.readOnly': '当前部署的设置文档为只读，无法保存修改。',
      'notice.nsMissing': '未找到 media-models 设置命名空间，请确认 Host 插件已启用。',
      'notice.conflict': '配置已被其他页面修改，已为你刷新，请重新保存。',
      'notice.saved': '配置已保存并立即生效。',
      'notice.keySaved': '密钥已安全写入 DSH 凭据存储（只写，不回显）。',
      'notice.keyCleared': '已从可写凭据层移除该引用。',
      'notice.probeHint': '“测试连接”调用免费 GET /models；“音频探针”会发送 0.5 秒静音 WAV 到 POST /audio/transcriptions（可能产生极少量 API 费用）。',
      'form.addTitle': '添加 ASR 模型配置',
      'form.editTitle': '编辑 ASR 模型配置',
      'form.preset': '快速填充模板',
      'form.id': '配置 ID（唯一标识）',
      'form.idHint': '仅限字母、数字、点、下划线、短横线；编排插件引用此 ID。',
      'form.label': '显示名称',
      'form.adapter': '协议适配器',
      'form.baseURL': '服务地址（Base URL）',
      'form.baseURLHint': '允许 https:// 或本机/内网 http://（如 http://127.0.0.1:8000/v1），不要在 URL 中嵌入密钥。',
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
      'err.baseURL': 'Base URL 必须为合法的 http:// 或 https:// 地址，且不能包含用户名、密码或 # 片段。',
      'err.model': '请输入厂商模型 ID。',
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
    }

    const en = {
      'panel.title': 'Media Models',
      'panel.subtitle': 'Manage configurable ASR model profiles, write-only credential references, and connection tests',
      'section.asr': 'ASR Transcription Models',
      'action.add': 'Add Model',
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
      'badge.default': 'Default',
      'badge.enabled': 'Enabled',
      'badge.disabled': 'Disabled',
      'badge.keyOk': 'Key Configured',
      'badge.keyMissing': 'Key Missing',
      'badge.keyNone': 'No Auth',
      'empty.title': 'No ASR models configured yet',
      'empty.desc': 'Click "Add Model" to connect any OpenAI-compatible /audio/transcriptions endpoint (SiliconFlow, OpenAI, or self-hosted local/LAN services).',
      'notice.readOnly': 'Settings document is read-only in this deployment.',
      'notice.nsMissing': 'Could not find the media-models settings namespace. Verify the Host plugin is active.',
      'notice.conflict': 'Settings changed elsewhere; reloaded latest revision. Please save again.',
      'notice.saved': 'Settings saved and applied immediately.',
      'notice.keySaved': 'Credential written securely to DSH credential storage (write-only).',
      'notice.keyCleared': 'Removed reference from writable credential storage.',
      'notice.probeHint': '"Test Connection" sends a free GET /models request; "Audio Probe" posts a 0.5s silent WAV to /audio/transcriptions (may incur a tiny API charge).',
      'form.addTitle': 'Add ASR Profile',
      'form.editTitle': 'Edit ASR Profile',
      'form.preset': 'Quick Preset',
      'form.id': 'Profile ID (unique)',
      'form.idHint': 'Letters, digits, dot, underscore, hyphen; orchestrators reference this ID.',
      'form.label': 'Display Name',
      'form.adapter': 'Protocol Adapter',
      'form.baseURL': 'Base URL',
      'form.baseURLHint': 'Allows https:// or local/LAN http:// (e.g. http://127.0.0.1:8000/v1). Never embed secrets in the URL.',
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
      'err.baseURL': 'Base URL must be a valid http:// or https:// URL without username, password, or # fragment.',
      'err.model': 'Vendor model ID is required.',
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

    function MediaIcon() {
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
        h('path', { d: 'M4 12v0' }),
        h('path', { d: 'M8 8v8' }),
        h('path', { d: 'M12 4v16' }),
        h('path', { d: 'M16 8v8' }),
        h('path', { d: 'M20 11v2' }),
      )
    }

    function createPanel(ctx, t) {
      return function MediaModelsPanel() {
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
        const [deleteConfirmId, setDeleteConfirmId] = useState(null)
        const [testResults, setTestResults] = useState({})
        const [testingKey, setTestingKey] = useState(null)

        // Form state (null when closed)
        const [form, setForm] = useState(null)
        const [formError, setFormError] = useState(null)
        const [draftTestResult, setDraftTestResult] = useState(null)

        // Key editor state
        const [keyModalRef, setKeyModalRef] = useState(null)
        const [keyInput, setKeyInput] = useState('')
        const [keyConfirmClear, setKeyConfirmClear] = useState(false)
        const [keyError, setKeyError] = useState(null)
        const [keySaving, setKeySaving] = useState(false)

        const mountedRef = useRef(true)
        useEffect(() => {
          mountedRef.current = true
          return () => { mountedRef.current = false }
        }, [])

        const loadAll = useCallback(async () => {
          try {
            const descRes = unwrapRemote(await ctx.remote.settings.describe(), 'Failed to load settings')
            if (!mountedRef.current) return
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
                if (mountedRef.current && hadOk) setCredMap(merged)
              } catch {
                // Keep previous credMap on transient error
              }
            } else {
              setCredMap({})
            }
          } catch (err) {
            if (mountedRef.current) {
              setLoadError(String(err?.message || err))
            }
          } finally {
            if (mountedRef.current) setLoading(false)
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

        const openAddForm = () => {
          setFormError(null)
          setDraftTestResult(null)
          setForm({
            mode: 'add',
            originalId: null,
            id: '',
            label: '',
            adapter: 'openai-compatible-asr',
            baseURL: '',
            model: '',
            credentialRef: '',
            apiKeyWrite: '',
            maxSeconds: '',
            maxBytes: '52428800',
            enabled: true,
            isDefault: profiles.length === 0,
          })
        }

        const openEditForm = (p) => {
          setFormError(null)
          setDraftTestResult(null)
          setForm({
            mode: 'edit',
            originalId: p.id,
            id: p.id,
            label: p.label || p.id,
            adapter: p.adapter || 'openai-compatible-asr',
            baseURL: p.baseURL || '',
            model: p.model || '',
            credentialRef: p.credentialRef || '',
            apiKeyWrite: '',
            maxSeconds: p.limits?.maxSeconds ? String(p.limits.maxSeconds) : '',
            maxBytes: p.limits?.maxBytes ? String(p.limits.maxBytes) : '',
            enabled: p.enabled !== false,
            isDefault: p.id === defaultAsr,
          })
        }

        const handleSaveForm = async (e) => {
          e.preventDefault()
          if (!form) return
          const id = form.id.trim()
          const model = form.model.trim()
          const baseURL = form.baseURL.trim().replace(/\/+$/, '')
          const credentialRef = form.credentialRef.trim()
          const label = form.label.trim() || id

          if (!PROFILE_ID_RE.test(id)) return setFormError(t('err.idInvalid'))
          const conflict = profiles.some((p) => p.id === id && p.id !== form.originalId)
          if (conflict) return setFormError(t('err.idDuplicate'))
          if (!validateUrlClient(baseURL)) return setFormError(t('err.baseURL'))
          if (!model) return setFormError(t('err.model'))
          if (credentialRef && !CREDENTIAL_REF_RE.test(credentialRef)) return setFormError(t('err.refInvalid'))
          if (form.isDefault && !form.enabled) return setFormError(t('err.defaultDisabled'))

          const maxSec = parsePositiveIntOrUndef(form.maxSeconds)
          const maxBytes = parsePositiveIntOrUndef(form.maxBytes)
          if (!maxSec.ok || !maxBytes.ok) return setFormError(t('err.limitNumber'))

          setFormError(null)
          const limits = {}
          if (maxSec.value !== undefined) limits.maxSeconds = maxSec.value
          if (maxBytes.value !== undefined) limits.maxBytes = maxBytes.value

          const nextItem = {
            id,
            kind: 'asr',
            label,
            adapter: form.adapter || 'openai-compatible-asr',
            baseURL,
            model,
            credentialRef,
            enabled: Boolean(form.enabled),
            ...(Object.keys(limits).length > 0 ? { limits } : {}),
          }

          let nextProfiles
          if (form.mode === 'add') {
            nextProfiles = [...profiles, nextItem]
          } else {
            nextProfiles = profiles.map((p) => (p.id === form.originalId ? nextItem : p))
          }

          let nextDefault = defaultAsr
          if (form.isDefault) nextDefault = id
          else if (form.originalId && defaultAsr === form.originalId) nextDefault = ''

          // Write optional API key first (write-only) if provided with a credentialRef
          const secretToWrite = form.apiKeyWrite
          if (credentialRef && secretToWrite && secretToWrite.trim()) {
            try {
              const keyRes = unwrapRemote(
                await ctx.remote.credentials.set(credentialRef, secretToWrite.trim()),
                'Failed to save API key',
              )
              if (!keyRes.ok) return setFormError(keyRes.message)
            } catch (err) {
              return setFormError(String(err?.message || err))
            }
          }

          const ok = await persistConfig(nextProfiles, nextDefault)
          if (ok) {
            setForm(null)
            setDraftTestResult(null)
          }
        }

        const handleToggleEnabled = async (p) => {
          const nextEnabled = p.enabled === false
          const nextProfiles = profiles.map((item) =>
            item.id === p.id ? { ...item, enabled: nextEnabled } : item,
          )
          let nextDefault = defaultAsr
          if (!nextEnabled && defaultAsr === p.id) nextDefault = ''
          await persistConfig(nextProfiles, nextDefault)
        }

        const handleSetDefault = async (p) => {
          const nextProfiles = profiles.map((item) =>
            item.id === p.id ? { ...item, enabled: true } : item,
          )
          await persistConfig(nextProfiles, p.id)
        }

        const handleDelete = async (p) => {
          const nextProfiles = profiles.filter((item) => item.id !== p.id)
          const nextDefault = defaultAsr === p.id ? '' : defaultAsr
          const ok = await persistConfig(nextProfiles, nextDefault)
          if (ok) setDeleteConfirmId(null)
        }

        const handleTestProfile = async (profileId, mode) => {
          const k = `${profileId}:${mode}`
          setTestingKey(k)
          try {
            const result = await callTestConnection({ profileId, mode })
            if (mountedRef.current) {
              setTestResults((prev) => ({ ...prev, [profileId]: result }))
            }
          } catch (err) {
            if (mountedRef.current) {
              setTestResults((prev) => ({
                ...prev,
                [profileId]: { ok: false, mode, message: String(err?.message || err) },
              }))
            }
          } finally {
            if (mountedRef.current) setTestingKey(null)
          }
        }

        const handleTestDraft = async (mode) => {
          if (!form) return
          setTestingKey(`draft:${mode}`)
          setDraftTestResult(null)
          try {
            const ref = form.credentialRef.trim()
            const draftKey = ref && form.apiKeyWrite ? form.apiKeyWrite.trim() : ''
            const result = await callTestConnection({
              baseURL: form.baseURL.trim(),
              model: form.model.trim(),
              adapter: form.adapter,
              credentialRef: ref || undefined,
              ...(draftKey ? { apiKey: draftKey } : {}),
              mode,
            })
            if (mountedRef.current) setDraftTestResult(result)
          } catch (err) {
            if (mountedRef.current) {
              setDraftTestResult({ ok: false, mode, message: String(err?.message || err) })
            }
          } finally {
            if (mountedRef.current) setTestingKey(null)
          }
        }

        const handleSaveKey = async (e) => {
          e.preventDefault()
          if (!keyModalRef) return
          if (!keyInput.trim()) return setKeyError(t('err.keyEmpty'))
          setKeySaving(true)
          setKeyError(null)
          try {
            const res = unwrapRemote(
              await ctx.remote.credentials.set(keyModalRef, keyInput.trim()),
              'Failed to save API key',
            )
            if (!res.ok) {
              setKeyError(res.message)
              return
            }
            setKeyInput('')
            setKeyModalRef(null)
            setNotice({ kind: 'ok', text: t('notice.keySaved') })
            await loadAll()
          } catch (err) {
            setKeyError(String(err?.message || err))
          } finally {
            setKeySaving(false)
          }
        }

        const handleClearKey = async () => {
          if (!keyModalRef) return
          setKeySaving(true)
          setKeyError(null)
          try {
            const res = unwrapRemote(
              await ctx.remote.credentials.unset(keyModalRef),
              'Failed to clear API key',
            )
            if (!res.ok) {
              setKeyError(res.message)
              return
            }
            setKeyConfirmClear(false)
            setKeyInput('')
            setKeyModalRef(null)
            setNotice({ kind: 'ok', text: t('notice.keyCleared') })
            await loadAll()
          } catch (err) {
            setKeyError(String(err?.message || err))
          } finally {
            setKeySaving(false)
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

        const activeKeyInfo = keyModalRef ? credMap[keyModalRef] : null

        return h(
          'div',
          { className: 'mm-root' },
          h(
            'div',
            { className: 'mm-inner' },
            // Header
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
                    onClick: openAddForm,
                    disabled: loading || !writable || !ns || saving,
                  },
                  t('action.add'),
                ),
              ),
            ),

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

            // Key management inline card
            keyModalRef
              ? h(
                  'form',
                  { className: 'mm-form-card', onSubmit: handleSaveKey },
                  h(
                    'div',
                    { className: 'mm-card-top' },
                    h('strong', null, `${t('key.title')}: `, h('span', { className: 'mm-mono' }, keyModalRef)),
                    h(
                      'button',
                      {
                        className: 'mm-btn mm-btn-sm',
                        type: 'button',
                        onClick: () => {
                          setKeyModalRef(null)
                          setKeyInput('')
                          setKeyConfirmClear(false)
                          setKeyError(null)
                        },
                      },
                      t('action.close'),
                    ),
                  ),
                  activeKeyInfo?.configured
                    ? h(
                        'div',
                        { className: 'mm-hint' },
                        `${t('key.source')}: ${activeKeyInfo.source || '-'}`,
                        activeKeyInfo.masked ? ` · ${t('key.preview')}: ${activeKeyInfo.masked}` : '',
                      )
                    : null,
                  activeKeyInfo && activeKeyInfo.writable === false
                    ? h('div', { className: 'mm-banner mm-banner-err' }, t('key.readOnly'))
                    : h(
                        'div',
                        { className: 'mm-field' },
                        h('label', { className: 'mm-label' }, t('key.input')),
                        h('input', {
                          className: 'mm-input mm-mono',
                          type: 'password',
                          autoComplete: 'new-password',
                          value: keyInput,
                          placeholder: t('key.placeholder'),
                          onChange: (e) => setKeyInput(e.target.value),
                        }),
                      ),
                  keyError ? h('div', { className: 'mm-banner mm-banner-err' }, keyError) : null,
                  h(
                    'div',
                    { className: 'mm-form-footer' },
                    h(
                      'div',
                      { className: 'mm-actions' },
                      activeKeyInfo?.configured && activeKeyInfo?.writable !== false
                        ? keyConfirmClear
                          ? h(
                              'button',
                              {
                                className: 'mm-btn mm-btn-sm mm-btn-danger',
                                type: 'button',
                                disabled: keySaving,
                                onClick: () => void handleClearKey(),
                              },
                              t('action.confirmClearKey'),
                            )
                          : h(
                              'button',
                              {
                                className: 'mm-btn mm-btn-sm mm-btn-danger',
                                type: 'button',
                                disabled: keySaving,
                                onClick: () => setKeyConfirmClear(true),
                              },
                              t('action.clearKey'),
                            )
                        : null,
                    ),
                    h(
                      'button',
                      {
                        className: 'mm-btn mm-btn-primary mm-btn-sm',
                        type: 'submit',
                        disabled: keySaving || activeKeyInfo?.writable === false,
                      },
                      t('action.saveKey'),
                    ),
                  ),
                )
              : null,

            // Add / Edit Profile Form
            form
              ? h(
                  'form',
                  { className: 'mm-form-card', onSubmit: handleSaveForm },
                  h(
                    'div',
                    { className: 'mm-card-top' },
                    h('strong', null, form.mode === 'add' ? t('form.addTitle') : t('form.editTitle')),
                    form.mode === 'add'
                      ? h(
                          'select',
                          {
                            className: 'mm-input',
                            style: { width: 'auto', minWidth: 220 },
                            defaultValue: 'custom',
                            onChange: (e) => {
                              const preset = PRESETS.find((pr) => pr.id === e.target.value)
                              if (!preset) return
                              setDraftTestResult(null)
                              setForm((prev) => ({ ...prev, ...preset.values }))
                            },
                          },
                          PRESETS.map((pr) =>
                            h('option', { key: pr.id, value: pr.id }, t('panel.title') === '媒体模型' ? pr.zh : pr.en),
                          ),
                        )
                      : null,
                  ),
                  h(
                    'div',
                    { className: 'mm-grid' },
                    h(
                      'div',
                      { className: 'mm-field' },
                      h('label', { className: 'mm-label' }, t('form.id')),
                      h('input', {
                        className: 'mm-input mm-mono',
                        value: form.id,
                        disabled: form.mode === 'edit',
                        placeholder: 'my-asr',
                        onChange: (e) => setForm({ ...form, id: e.target.value }),
                      }),
                      h('span', { className: 'mm-hint' }, t('form.idHint')),
                    ),
                    h(
                      'div',
                      { className: 'mm-field' },
                      h('label', { className: 'mm-label' }, t('form.label')),
                      h('input', {
                        className: 'mm-input',
                        value: form.label,
                        placeholder: 'My ASR Model',
                        onChange: (e) => setForm({ ...form, label: e.target.value }),
                      }),
                    ),
                    h(
                      'div',
                      { className: 'mm-field' },
                      h('label', { className: 'mm-label' }, t('form.baseURL')),
                      h('input', {
                        className: 'mm-input mm-mono',
                        value: form.baseURL,
                        placeholder: 'https://api.example.com/v1',
                        onChange: (e) => setForm({ ...form, baseURL: e.target.value }),
                      }),
                      h('span', { className: 'mm-hint' }, t('form.baseURLHint')),
                    ),
                    h(
                      'div',
                      { className: 'mm-field' },
                      h('label', { className: 'mm-label' }, t('form.model')),
                      h('input', {
                        className: 'mm-input mm-mono',
                        value: form.model,
                        placeholder: 'vendor/model-name',
                        onChange: (e) => setForm({ ...form, model: e.target.value }),
                      }),
                    ),
                    h(
                      'div',
                      { className: 'mm-field' },
                      h('label', { className: 'mm-label' }, t('form.credentialRef')),
                      h('input', {
                        className: 'mm-input mm-mono',
                        value: form.credentialRef,
                        placeholder: 'ASR_API_KEY',
                        onChange: (e) => setForm({ ...form, credentialRef: e.target.value }),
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
                        disabled: !form.credentialRef.trim(),
                        value: form.credentialRef.trim() ? form.apiKeyWrite : '',
                        placeholder: t('form.apiKeyPlaceholder'),
                        onChange: (e) => setForm({ ...form, apiKeyWrite: e.target.value }),
                      }),
                      h(
                        'span',
                        { className: 'mm-hint' },
                        form.credentialRef.trim() ? t('form.apiKeyDraftProbeHint') : t('form.apiKeyNoRefHint'),
                      ),
                    ),
                    h(
                      'div',
                      { className: 'mm-field' },
                      h('label', { className: 'mm-label' }, t('form.maxSeconds')),
                      h('input', {
                        className: 'mm-input mm-mono',
                        value: form.maxSeconds,
                        placeholder: '1200',
                        onChange: (e) => setForm({ ...form, maxSeconds: e.target.value }),
                      }),
                    ),
                    h(
                      'div',
                      { className: 'mm-field' },
                      h('label', { className: 'mm-label' }, t('form.maxBytes')),
                      h('input', {
                        className: 'mm-input mm-mono',
                        value: form.maxBytes,
                        placeholder: '52428800',
                        onChange: (e) => setForm({ ...form, maxBytes: e.target.value }),
                      }),
                    ),
                  ),
                  h(
                    'div',
                    { className: 'mm-checks' },
                    h(
                      'label',
                      { className: 'mm-check' },
                      h('input', {
                        type: 'checkbox',
                        checked: form.enabled,
                        onChange: (e) => setForm({ ...form, enabled: e.target.checked }),
                      }),
                      t('form.enabled'),
                    ),
                    h(
                      'label',
                      { className: 'mm-check' },
                      h('input', {
                        type: 'checkbox',
                        checked: form.isDefault,
                        onChange: (e) => setForm({ ...form, isDefault: e.target.checked }),
                      }),
                      t('form.isDefault'),
                    ),
                  ),
                  formError ? h('div', { className: 'mm-banner mm-banner-err' }, formError) : null,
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
                          disabled: testingKey !== null,
                          onClick: () => void handleTestDraft('models'),
                        },
                        testingKey === 'draft:models' ? t('action.testing') : t('action.testModels'),
                      ),
                      h(
                        'button',
                        {
                          className: 'mm-btn mm-btn-sm',
                          type: 'button',
                          disabled: testingKey !== null,
                          onClick: () => void handleTestDraft('transcribe'),
                        },
                        testingKey === 'draft:transcribe' ? t('action.testing') : t('action.testAudio'),
                      ),
                    ),
                    h(
                      'div',
                      { className: 'mm-actions' },
                      h(
                        'button',
                        {
                          className: 'mm-btn mm-btn-sm',
                          type: 'button',
                          onClick: () => {
                            setForm(null)
                            setFormError(null)
                            setDraftTestResult(null)
                          },
                        },
                        t('action.cancel'),
                      ),
                      h(
                        'button',
                        { className: 'mm-btn mm-btn-primary mm-btn-sm', type: 'submit', disabled: saving },
                        saving ? t('action.saving') : t('action.save'),
                      ),
                    ),
                  ),
                )
              : null,

            // Profile list
            profiles.length === 0 && !loading
              ? h(
                  'div',
                  { className: 'mm-empty' },
                  h('strong', null, t('empty.title')),
                  h('p', { className: 'mm-hint', style: { marginTop: 6 } }, t('empty.desc')),
                )
              : h(
                  'div',
                  { className: 'mm-list' },
                  profiles.map((p) => {
                    const ref = typeof p.credentialRef === 'string' ? p.credentialRef.trim() : ''
                    const cred = ref ? credMap[ref] : null
                    const isDefault = p.id === defaultAsr
                    const isEnabled = p.enabled !== false
                    return h(
                      'div',
                      { key: p.id, className: 'mm-card' },
                      h(
                        'div',
                        { className: 'mm-card-top' },
                        h(
                          'div',
                          { className: 'mm-card-title' },
                          h('span', { className: 'mm-card-name' }, p.label || p.id),
                          h('span', { className: 'mm-badge mm-mono' }, p.id),
                          isDefault ? h('span', { className: 'mm-badge mm-badge-accent' }, t('badge.default')) : null,
                          h(
                            'span',
                            { className: `mm-badge ${isEnabled ? 'mm-badge-ok' : ''}` },
                            isEnabled ? t('badge.enabled') : t('badge.disabled'),
                          ),
                          !ref
                            ? h('span', { className: 'mm-badge' }, t('badge.keyNone'))
                            : cred?.configured
                              ? h(
                                  'span',
                                  { className: 'mm-badge mm-badge-ok' },
                                  cred.masked ? `${t('badge.keyOk')} (${cred.masked})` : t('badge.keyOk'),
                                )
                              : h('span', { className: 'mm-badge mm-badge-warn' }, t('badge.keyMissing')),
                        ),
                        h(
                          'div',
                          { className: 'mm-actions' },
                          h(
                            'button',
                            {
                              className: 'mm-btn mm-btn-sm',
                              type: 'button',
                              disabled: testingKey !== null,
                              onClick: () => void handleTestProfile(p.id, 'models'),
                            },
                            testingKey === `${p.id}:models` ? t('action.testing') : t('action.testModels'),
                          ),
                          h(
                            'button',
                            {
                              className: 'mm-btn mm-btn-sm',
                              type: 'button',
                              disabled: testingKey !== null,
                              onClick: () => void handleTestProfile(p.id, 'transcribe'),
                            },
                            testingKey === `${p.id}:transcribe` ? t('action.testing') : t('action.testAudio'),
                          ),
                          ref
                            ? h(
                                'button',
                                {
                                  className: 'mm-btn mm-btn-sm',
                                  type: 'button',
                                  onClick: () => {
                                    setKeyModalRef(ref)
                                    setKeyInput('')
                                    setKeyConfirmClear(false)
                                    setKeyError(null)
                                  },
                                },
                                cred?.configured ? t('action.replaceKey') : t('action.manageKey'),
                              )
                            : null,
                          !isDefault
                            ? h(
                                'button',
                                {
                                  className: 'mm-btn mm-btn-sm',
                                  type: 'button',
                                  disabled: !writable || saving,
                                  onClick: () => void handleSetDefault(p),
                                },
                                t('action.setDefault'),
                              )
                            : null,
                          h(
                            'button',
                            {
                              className: 'mm-btn mm-btn-sm',
                              type: 'button',
                              disabled: !writable || saving,
                              onClick: () => void handleToggleEnabled(p),
                            },
                            isEnabled ? t('action.disable') : t('action.enable'),
                          ),
                          h(
                            'button',
                            {
                              className: 'mm-btn mm-btn-sm',
                              type: 'button',
                              disabled: !writable || saving,
                              onClick: () => openEditForm(p),
                            },
                            t('action.edit'),
                          ),
                          deleteConfirmId === p.id
                            ? h(
                                'button',
                                {
                                  className: 'mm-btn mm-btn-sm mm-btn-danger',
                                  type: 'button',
                                  disabled: !writable || saving,
                                  onClick: () => void handleDelete(p),
                                },
                                t('action.confirmDelete'),
                              )
                            : h(
                                'button',
                                {
                                  className: 'mm-btn mm-btn-sm mm-btn-danger',
                                  type: 'button',
                                  disabled: !writable || saving,
                                  onClick: () => setDeleteConfirmId(p.id),
                                },
                                t('action.delete'),
                              ),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'mm-meta' },
                        h('div', null, 'Model: ', h('span', { className: 'mm-mono' }, p.model)),
                        h('div', null, 'Endpoint: ', h('span', { className: 'mm-mono' }, p.baseURL)),
                        ref ? h('div', null, 'Credential Ref: ', h('span', { className: 'mm-mono' }, ref)) : null,
                        p.limits?.maxSeconds || p.limits?.maxBytes
                          ? h(
                              'div',
                              null,
                              'Limits: ',
                              [
                                p.limits.maxSeconds ? `${p.limits.maxSeconds}s` : null,
                                p.limits.maxBytes ? `${Math.round(p.limits.maxBytes / 1048576)} MiB` : null,
                              ]
                                .filter(Boolean)
                                .join(' · '),
                            )
                          : null,
                      ),
                      renderTestBox(testResults[p.id]),
                    )
                  }),
                ),
          ),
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

        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 45,
              locale: NS,
              label: () => t('panel.title'),
            },
            MediaIcon,
          ),
        )

        const MediaModelsPanel = createPanel(ctx, t)
        ctx.slots.inject('main', () =>
          ctx.slots.register(
            {
              name: 'main',
              key: PANEL_ID,
              locale: NS,
            },
            MediaModelsPanel,
          ),
        )
      },
    }
  },
})
