import { useState, useRef } from 'react'
import { X, Upload, Loader2 } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { createSession } from '../api/client'

interface Props {
  onClose: () => void
  onCreated: (sessionId: number) => void
}

const MODELS = [
  { value: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (Recommended)' },
  { value: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B (Fast)' },
]

export default function NewSessionModal({ onClose, onCreated }: Props) {
  const qc = useQueryClient()
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [contactsFile, setContactsFile] = useState<File | null>(null)
  const [cvFile, setCvFile] = useState<File | null>(null)
  const [yourName, setYourName] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [model, setModel] = useState('llama-3.3-70b-versatile')
  const [additionalContext, setAdditionalContext] = useState('')

  const contactsRef = useRef<HTMLInputElement>(null)
  const cvRef = useRef<HTMLInputElement>(null)

  async function handleSubmit() {
    if (!contactsFile) { setError('Please upload a contacts file'); return }
    if (!yourName.trim()) { setError('Your name is required'); return }

    setLoading(true)
    setError('')
    try {
      const form = new FormData()
      form.append('contacts_file', contactsFile)
      if (cvFile) form.append('cv_file', cvFile)
      form.append('your_name', yourName)
      form.append('github_url', githubUrl)
      form.append('model', model)
      form.append('additional_context', additionalContext)

      const session = await createSession(form)
      await qc.invalidateQueries({ queryKey: ['sessions'] })
      onCreated(session.id)
    } catch (e: any) {
      setError(e.message || 'Failed to create session')
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold text-gray-900">New Outreach Campaign</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Step indicator */}
          <div className="flex gap-2 text-xs font-medium">
            {['Contacts File', 'Your Profile', 'Review'].map((label, i) => (
              <div key={i} className={`flex items-center gap-1 ${step > i + 1 ? 'text-green-600' : step === i + 1 ? 'text-indigo-600' : 'text-gray-400'}`}>
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold
                  ${step > i + 1 ? 'bg-green-100 text-green-700' : step === i + 1 ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-400'}`}>
                  {step > i + 1 ? '✓' : i + 1}
                </div>
                {label}
                {i < 2 && <span className="text-gray-300 ml-1">→</span>}
              </div>
            ))}
          </div>

          {/* Step 1: Upload contacts */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Contacts File <span className="text-red-500">*</span>
                </label>
                <div
                  className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors"
                  onClick={() => contactsRef.current?.click()}
                >
                  <Upload className="mx-auto text-gray-400 mb-2" size={24} />
                  {contactsFile ? (
                    <p className="text-sm font-medium text-indigo-600">{contactsFile.name}</p>
                  ) : (
                    <>
                      <p className="text-sm text-gray-500">Click to upload Excel or CSV</p>
                      <p className="text-xs text-gray-400 mt-1">Required columns: Name, Company, Role, Email</p>
                    </>
                  )}
                  <input ref={contactsRef} type="file" accept=".xlsx,.xls,.csv" className="hidden"
                    onChange={(e) => e.target.files?.[0] && setContactsFile(e.target.files[0])} />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  CV / Resume <span className="text-gray-400 font-normal">(optional PDF or TXT)</span>
                </label>
                <div
                  className="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors"
                  onClick={() => cvRef.current?.click()}
                >
                  {cvFile ? (
                    <p className="text-sm font-medium text-indigo-600">{cvFile.name}</p>
                  ) : (
                    <p className="text-sm text-gray-500">Click to upload CV/Resume (PDF or TXT)</p>
                  )}
                  <input ref={cvRef} type="file" accept=".pdf,.txt" className="hidden"
                    onChange={(e) => e.target.files?.[0] && setCvFile(e.target.files[0])} />
                </div>
              </div>

              <button
                onClick={() => { if (!contactsFile) { setError('Please upload a contacts file'); return } setError(''); setStep(2) }}
                className="w-full bg-indigo-600 text-white py-2.5 rounded-xl font-medium hover:bg-indigo-700 transition-colors"
              >
                Next →
              </button>
            </div>
          )}

          {/* Step 2: Profile */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Your Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={yourName}
                  onChange={(e) => setYourName(e.target.value)}
                  placeholder="e.g. Harsh Singh"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">GitHub URL</label>
                <input
                  type="text"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Model</label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {MODELS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Additional Context</label>
                <textarea
                  value={additionalContext}
                  onChange={(e) => setAdditionalContext(e.target.value)}
                  placeholder="e.g. Looking for product roles in Bangalore, 3 years in fintech, open to Series A–C startups"
                  rows={3}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setStep(1)} className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-xl font-medium hover:bg-gray-50 transition-colors">
                  ← Back
                </button>
                <button onClick={() => setStep(3)} className="flex-1 bg-indigo-600 text-white py-2.5 rounded-xl font-medium hover:bg-indigo-700 transition-colors">
                  Next →
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Contacts file:</span><span className="font-medium">{contactsFile?.name}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">CV file:</span><span className="font-medium">{cvFile?.name || 'None'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Your name:</span><span className="font-medium">{yourName}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">GitHub:</span><span className="font-medium truncate ml-4">{githubUrl || 'None'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Model:</span><span className="font-medium">{model}</span></div>
              </div>

              {error && (
                <div className="bg-red-50 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>
              )}

              <div className="flex gap-3">
                <button onClick={() => setStep(2)} disabled={loading} className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-xl font-medium hover:bg-gray-50 transition-colors disabled:opacity-50">
                  ← Back
                </button>
                <button onClick={handleSubmit} disabled={loading} className="flex-1 bg-indigo-600 text-white py-2.5 rounded-xl font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                  {loading ? <><Loader2 size={16} className="animate-spin" /> Creating...</> : 'Create Campaign'}
                </button>
              </div>
            </div>
          )}

          {error && step !== 3 && (
            <div className="bg-red-50 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>
          )}
        </div>
      </div>
    </div>
  )
}
