import { useState } from 'react'
import { Send, Loader2, X, Filter } from 'lucide-react'
import { useSessionStore } from '../store/useSessionStore'
import { startGeneration, sendBulk } from '../api/client'
import type { Contact, Session } from '../types'

interface Props {
  sessionId: number
  contacts: Contact[]
  session?: Session
  onGenerateStart: () => void
  statusFilter: string
  onStatusFilterChange: (v: string) => void
}

export default function BulkSendToolbar({
  sessionId,
  contacts,
  session,
  onGenerateStart,
  statusFilter,
  onStatusFilterChange,
}: Props) {
  const { selectedIds, clearSelection, isSending, setSending, updateContact } = useSessionStore()
  const [bulkError, setBulkError] = useState('')

  const selectedList = [...selectedIds]
  // Use session-level stats for total counts; visible contacts for send targets
  const pendingTotal = session ? session.contact_count - session.generated_count : contacts.filter((c) => c.generation_status === 'pending').length
  const generatedUnsent = contacts.filter((c) => c.generation_status === 'generated' && c.send_status !== 'sent')

  async function handleBulkSend() {
    const toSend = selectedList.length > 0
      ? selectedList
      : generatedUnsent.map((c) => c.id)

    if (toSend.length === 0) { setBulkError('No emails ready to send'); return }

    setSending(true)
    setBulkError('')
    try {
      await sendBulk(sessionId, toSend)

      // Subscribe to SSE stream
      const es = new EventSource(`/api/sessions/${sessionId}/send/stream`)
      es.onmessage = (e) => {
        const event = JSON.parse(e.data)
        if (event.type === 'sent') {
          updateContact(event.contact_id, { send_status: 'sent', sent_at: new Date().toISOString() })
        } else if (event.type === 'error') {
          updateContact(event.contact_id, { send_status: 'error', send_error: event.message })
        } else if (event.type === 'done') {
          es.close()
          setSending(false)
          clearSelection()
        }
      }
      es.onerror = () => { es.close(); setSending(false) }
    } catch (e: any) {
      setBulkError(e.message)
      setSending(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3 bg-white border-b border-gray-200">
      {/* Status filter */}
      <div className="flex items-center gap-1.5 text-sm text-gray-500">
        <Filter size={14} />
        <select
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="all">All contacts</option>
          <option value="pending">Pending generation</option>
          <option value="generated">Drafted</option>
          <option value="sent">Sent</option>
          <option value="error">Error</option>
        </select>
      </div>

      <div className="flex-1" />

      {selectedIds.size > 0 && (
        <span className="text-sm text-indigo-600 font-medium">
          {selectedIds.size} selected
        </span>
      )}

      {/* Re-generate pending */}
      {pendingTotal > 0 && (
        <button
          onClick={onGenerateStart}
          className="flex items-center gap-1.5 text-sm bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors font-medium"
        >
          ⚡ Generate {pendingTotal.toLocaleString()} emails
        </button>
      )}

      {/* Bulk send */}
      {(selectedList.length > 0 || generatedUnsent.length > 0) && (
        <button
          onClick={handleBulkSend}
          disabled={isSending}
          className="flex items-center gap-1.5 text-sm bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50"
        >
          {isSending
            ? <><Loader2 size={14} className="animate-spin" /> Sending...</>
            : <><Send size={14} /> {selectedList.length > 0 ? `Send ${selectedList.length} selected` : `Send all (${generatedUnsent.length})`}</>
          }
        </button>
      )}

      {selectedIds.size > 0 && (
        <button onClick={clearSelection} className="text-gray-400 hover:text-gray-600 p-1">
          <X size={16} />
        </button>
      )}

      {bulkError && <p className="w-full text-xs text-red-500">{bulkError}</p>}
    </div>
  )
}
