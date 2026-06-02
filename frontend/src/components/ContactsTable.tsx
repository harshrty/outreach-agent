import { useState } from 'react'
import { Edit2, Eye, Send, CheckCircle2, Clock, AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import type { Contact } from '../types'
import { useSessionStore } from '../store/useSessionStore'
import { sendOne } from '../api/client'

interface Props {
  contacts: Contact[]
  sessionId: number
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
    unsent: { label: 'Not Sent', cls: 'bg-gray-100 text-gray-600', icon: <Clock size={11} /> },
    sent: { label: 'Sent', cls: 'bg-green-100 text-green-700', icon: <CheckCircle2 size={11} /> },
    error: { label: 'Error', cls: 'bg-red-100 text-red-700', icon: <AlertCircle size={11} /> },
    blocked: { label: 'Blocked', cls: 'bg-red-100 text-red-700', icon: <AlertCircle size={11} /> },
  }
  const cfg = map[status] || map.unsent
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cfg.cls}`}>
      {cfg.icon} {cfg.label}
    </span>
  )
}

function ContactFlags({ flags }: { flags: string }) {
  try {
    const f = JSON.parse(flags || '{}')
    return (
      <div className="flex flex-col gap-0.5">
        {f.blacklisted && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
            <AlertCircle size={10} /> Blacklisted
          </span>
        )}
        {f.already_sent && !f.blacklisted && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
            <AlertCircle size={10} /> Already Sent
          </span>
        )}
      </div>
    )
  } catch { return null }
}

function GenBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    pending: { label: 'Pending', cls: 'bg-yellow-100 text-yellow-700' },
    generated: { label: 'Drafted', cls: 'bg-blue-100 text-blue-700' },
    error: { label: 'Gen Error', cls: 'bg-red-100 text-red-700' },
  }
  const cfg = map[status] || map.pending
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  )
}

export default function ContactsTable({ contacts, sessionId }: Props) {
  const { selectedIds, toggleSelect, selectAll, clearSelection, setEditingContact, setPreviewContact, updateContact } = useSessionStore()
  const [sendingId, setSendingId] = useState<number | null>(null)
  const [sendError, setSendError] = useState<Record<number, string>>({})

  const allIds = contacts.map((c) => c.id)
  const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.has(id))

  function isBlocked(c: Contact) {
    try { return JSON.parse(c.flags || '{}').blacklisted === true } catch { return false }
  }

  async function handleSendOne(contact: Contact) {
    if (contact.send_status === 'sent' || isBlocked(contact)) return
    setSendingId(contact.id)
    setSendError((prev) => ({ ...prev, [contact.id]: '' }))
    try {
      await sendOne(sessionId, contact.id)
      updateContact(contact.id, { send_status: 'sent', sent_at: new Date().toISOString() })
    } catch (e: any) {
      setSendError((prev) => ({ ...prev, [contact.id]: e.message }))
      updateContact(contact.id, { send_status: 'error', send_error: e.message })
    } finally {
      setSendingId(null)
    }
  }

  if (contacts.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p className="text-lg font-medium">No contacts yet</p>
        <p className="text-sm mt-1">Upload a contacts file to get started</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200">
            <th className="px-4 py-3 text-left w-8">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => allSelected ? clearSelection() : selectAll(allIds)}
                className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
            </th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Contact</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Subject</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Flags</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Status</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Sent</th>
            <th className="px-4 py-3 text-right font-medium text-gray-600">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {contacts.map((c) => (
            <tr
              key={c.id}
              className={`hover:bg-gray-50 transition-colors ${selectedIds.has(c.id) ? 'bg-indigo-50/50' : ''} ${isBlocked(c) ? 'opacity-50' : ''}`}
            >
              <td className="px-4 py-3">
                <input
                  type="checkbox"
                  checked={selectedIds.has(c.id)}
                  onChange={() => toggleSelect(c.id)}
                  className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
              </td>

              <td className="px-4 py-3">
                <div className="font-medium text-gray-900">{c.name || c.email}</div>
                <div className="text-xs text-gray-400">{c.email}</div>
                {(() => {
                  try {
                    const raw = JSON.parse(c.raw_data || '{}')
                    const extras = Object.entries(raw)
                      .filter(([k, v]) => k !== 'Name' && k !== 'name' && v && String(v).toLowerCase() !== 'nan' && !String(v).includes('@'))
                      .slice(0, 2)
                    return extras.length > 0 ? (
                      <div className="text-xs text-gray-500 mt-0.5">
                        {extras.map(([, v]) => String(v)).join(' · ')}
                      </div>
                    ) : null
                  } catch { return null }
                })()}
              </td>

              <td className="px-4 py-3 max-w-xs">
                {c.generation_status === 'generated' ? (
                  <div>
                    <div className="font-medium text-gray-800 truncate">{c.subject}</div>
                    <div className="text-xs text-gray-400 truncate mt-0.5">{c.body?.slice(0, 80)}…</div>
                  </div>
                ) : c.generation_status === 'error' ? (
                  <div className="text-xs text-red-500 truncate">{c.generation_error}</div>
                ) : (
                  <GenBadge status={c.generation_status} />
                )}
              </td>

              <td className="px-4 py-3">
                <ContactFlags flags={c.flags} />
              </td>

              <td className="px-4 py-3">
                <div className="flex flex-col gap-1">
                  <GenBadge status={c.generation_status} />
                  <StatusBadge status={c.send_status} />
                </div>
              </td>

              <td className="px-4 py-3 text-xs text-gray-400">
                {c.sent_at ? new Date(c.sent_at).toLocaleDateString() : '—'}
              </td>

              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-1">
                  {/* Preview */}
                  <button
                    onClick={() => setPreviewContact(c)}
                    disabled={c.generation_status !== 'generated'}
                    title="Preview email"
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Eye size={15} />
                  </button>

                  {/* Edit */}
                  <button
                    onClick={() => setEditingContact(c)}
                    disabled={c.generation_status !== 'generated'}
                    title="Edit email"
                    className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Edit2 size={15} />
                  </button>

                  {/* Send */}
                  <button
                    onClick={() => handleSendOne(c)}
                    disabled={c.generation_status !== 'generated' || c.send_status === 'sent' || sendingId === c.id || isBlocked(c)}
                    title={isBlocked(c) ? 'Blacklisted — cannot send' : c.send_status === 'sent' ? 'Already sent' : 'Send email'}
                    className={`p-1.5 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed
                      ${c.send_status === 'sent'
                        ? 'text-green-500 cursor-default'
                        : 'text-gray-400 hover:text-green-600 hover:bg-green-50'}`}
                  >
                    {sendingId === c.id
                      ? <Loader2 size={15} className="animate-spin" />
                      : c.send_status === 'sent'
                        ? <CheckCircle2 size={15} />
                        : c.send_status === 'error'
                          ? <RefreshCw size={15} />
                          : <Send size={15} />
                    }
                  </button>
                </div>
                {sendError[c.id] && (
                  <p className="text-xs text-red-500 mt-1 text-right">{sendError[c.id]}</p>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
