import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Save, CheckCircle2, AlertCircle, Loader2, Eye, EyeOff, Trash2, Plus, ShieldOff, History } from 'lucide-react'
import { getSmtpConfig, updateSmtpConfig, testSmtp, getContextSettings, updateContextSettings, getBlacklist, getBlacklistStats, addToBlacklist, removeFromBlacklist } from '../api/client'

export default function SettingsPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  // SMTP form state
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com')
  const [smtpPort, setSmtpPort] = useState(587)
  const [smtpUser, setSmtpUser] = useState('')
  const [smtpPass, setSmtpPass] = useState('')
  const [smtpTls, setSmtpTls] = useState(true)
  const [showPass, setShowPass] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; error?: string } | null>(null)
  const [testing, setTesting] = useState(false)

  // Context form state
  const [yourName, setYourName] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [model, setModel] = useState('llama-3.3-70b-versatile')
  const [additionalContext, setAdditionalContext] = useState('')
  const [ctxSaved, setCtxSaved] = useState(false)

  useQuery({
    queryKey: ['smtp'],
    queryFn: getSmtpConfig,
    onSuccess: (cfg: any) => {
      setSmtpHost(cfg.host)
      setSmtpPort(cfg.port)
      setSmtpUser(cfg.username)
      setSmtpTls(cfg.use_tls)
    },
  } as any)

  useQuery({
    queryKey: ['context-settings'],
    queryFn: getContextSettings,
    onSuccess: (cfg: any) => {
      setYourName(cfg.your_name)
      setGithubUrl(cfg.github_url)
      setModel(cfg.model)
      setAdditionalContext(cfg.additional_context)
    },
  } as any)

  const smtpMutation = useMutation({
    mutationFn: () =>
      updateSmtpConfig({ host: smtpHost, port: smtpPort, username: smtpUser, password: smtpPass, use_tls: smtpTls, configured: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['smtp'] }),
  })

  const ctxMutation = useMutation({
    mutationFn: () =>
      updateContextSettings({ your_name: yourName, github_url: githubUrl, model, additional_context: additionalContext }),
    onSuccess: () => { setCtxSaved(true); setTimeout(() => setCtxSaved(false), 2000) },
  })

  async function handleTestSmtp() {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await testSmtp()
      setTestResult(res)
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center gap-3 sticky top-0 z-10">
        <button onClick={() => navigate('/')} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
          <ArrowLeft size={18} />
        </button>
        <h1 className="font-semibold text-gray-900">Settings</h1>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8 space-y-8">
        {/* SMTP Settings */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-1">Email Account (SMTP)</h2>
          <p className="text-sm text-gray-500 mb-5">
            For Gmail, use an{' '}
            <a href="https://support.google.com/accounts/answer/185833" target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
              App Password
            </a>
            {' '}instead of your main password.
          </p>

          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-600 mb-1">SMTP Host</label>
                <input type="text" value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Port</label>
                <input type="number" value={smtpPort} onChange={(e) => setSmtpPort(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Email Address</label>
              <input type="email" value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Password / App Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder="Leave blank to keep existing"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" checked={smtpTls} onChange={(e) => setSmtpTls(e.target.checked)}
                className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500" />
              Use STARTTLS (recommended)
            </label>

            {testResult && (
              <div className={`flex items-center gap-2 text-sm rounded-lg px-4 py-3 ${testResult.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                {testResult.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                {testResult.ok ? 'Connection successful!' : testResult.error}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                onClick={handleTestSmtp}
                disabled={testing}
                className="flex items-center gap-1.5 text-sm border border-gray-300 text-gray-700 px-4 py-2 rounded-xl hover:bg-gray-50 font-medium disabled:opacity-50"
              >
                {testing ? <Loader2 size={14} className="animate-spin" /> : null}
                Test Connection
              </button>
              <button
                onClick={() => smtpMutation.mutate()}
                disabled={smtpMutation.isPending}
                className="flex items-center gap-1.5 text-sm bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 font-medium disabled:opacity-50"
              >
                {smtpMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Save SMTP Settings
              </button>
            </div>
          </div>
        </section>

        {/* Profile defaults */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-1">Default Profile</h2>
          <p className="text-sm text-gray-500 mb-5">These values pre-fill when you create a new campaign.</p>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Your Name</label>
              <input type="text" value={yourName} onChange={(e) => setYourName(e.target.value)}
                placeholder="Full name used in emails"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">GitHub URL</label>
              <input type="text" value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/username"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Default Model</label>
              <select value={model} onChange={(e) => setModel(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <option value="llama-3.3-70b-versatile">Llama 3.3 70B (Recommended)</option>
                <option value="llama-3.1-8b-instant">Llama 3.1 8B (Fast)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Additional Context</label>
              <textarea value={additionalContext} onChange={(e) => setAdditionalContext(e.target.value)}
                rows={3} placeholder="Target roles, locations, key differentiators…"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" />
            </div>

            <button
              onClick={() => ctxMutation.mutate()}
              disabled={ctxMutation.isPending}
              className="flex items-center gap-1.5 text-sm bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 font-medium disabled:opacity-50"
            >
              {ctxMutation.isPending
                ? <Loader2 size={14} className="animate-spin" />
                : ctxSaved
                  ? <CheckCircle2 size={14} />
                  : <Save size={14} />
              }
              {ctxSaved ? 'Saved!' : 'Save Defaults'}
            </button>
          </div>
        </section>

        {/* Blacklist & Sent History */}
        <BlacklistSection />
      </main>
    </div>
  )
}

function BlacklistSection() {
  const qc = useQueryClient()
  const [newValue, setNewValue] = useState('')
  const [addError, setAddError] = useState('')

  const { data: entries = [] } = useQuery({ queryKey: ['blacklist'], queryFn: getBlacklist })
  const { data: stats } = useQuery({ queryKey: ['blacklist-stats'], queryFn: getBlacklistStats })

  const addMutation = useMutation({
    mutationFn: () => addToBlacklist(newValue.trim()),
    onSuccess: () => {
      setNewValue('')
      setAddError('')
      qc.invalidateQueries({ queryKey: ['blacklist'] })
      qc.invalidateQueries({ queryKey: ['blacklist-stats'] })
    },
    onError: (e: any) => setAddError(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => removeFromBlacklist(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['blacklist'] })
      qc.invalidateQueries({ queryKey: ['blacklist-stats'] })
    },
  })

  function handleAdd() {
    if (!newValue.trim()) { setAddError('Enter an email or @domain.com'); return }
    addMutation.mutate()
  }

  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-6">
      <h2 className="text-base font-semibold text-gray-900 mb-1">Blacklist & Sent History</h2>
      <p className="text-sm text-gray-500 mb-5">
        Block email addresses or entire domains. Contacts matching the blacklist cannot be sent to.
      </p>

      {/* Stats */}
      {stats && (
        <div className="flex gap-4 mb-5">
          <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-4 py-3 text-sm">
            <History size={14} className="text-gray-400" />
            <span className="text-gray-500">Emails sent:</span>
            <span className="font-semibold text-gray-900">{stats.unique_emails_sent} unique</span>
          </div>
          <div className="flex items-center gap-2 bg-red-50 rounded-xl px-4 py-3 text-sm">
            <ShieldOff size={14} className="text-red-400" />
            <span className="text-gray-500">Blacklisted:</span>
            <span className="font-semibold text-red-700">{stats.blacklist_count} entries</span>
          </div>
        </div>
      )}

      {/* Add entry */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="email@example.com or @domain.com"
          className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          onClick={handleAdd}
          disabled={addMutation.isPending}
          className="flex items-center gap-1.5 text-sm bg-red-600 text-white px-4 py-2 rounded-xl hover:bg-red-700 font-medium disabled:opacity-50"
        >
          {addMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          Block
        </button>
      </div>
      {addError && <p className="text-xs text-red-500 mb-3">{addError}</p>}

      {/* List */}
      {entries.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-6">No blacklist entries yet.</p>
      ) : (
        <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
          {entries.map((e) => (
            <div key={e.id} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50">
              <div>
                <span className="text-sm font-mono font-medium text-gray-800">{e.value}</span>
                {e.reason && <span className="text-xs text-gray-400 ml-2">— {e.reason}</span>}
              </div>
              <button
                onClick={() => deleteMutation.mutate(e.id)}
                className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                title="Remove from blacklist"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
