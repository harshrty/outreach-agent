import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, RefreshCw, Settings, Mail, CheckCircle2, AlertCircle, Clock } from 'lucide-react'
import { getContacts, getSession, startGeneration, exportContacts } from '../api/client'
import { useSessionStore } from '../store/useSessionStore'
import ContactsTable from '../components/ContactsTable'
import BulkSendToolbar from '../components/BulkSendToolbar'
import GenerationProgressBar from '../components/GenerationProgressBar'
import EmailEditModal from '../components/EmailEditModal'
import EmailPreviewModal from '../components/EmailPreviewModal'

export default function SessionPage() {
  const { id } = useParams<{ id: string }>()
  const sessionId = Number(id)
  const navigate = useNavigate()

  const {
    contacts, setContacts, updateContact,
    isGenerating, setGenerating, setGenerationProgress,
    editingContact, setEditingContact,
    previewContact, setPreviewContact,
  } = useSessionStore()

  const [statusFilter, setStatusFilter] = useState('all')
  const [genError, setGenError] = useState('')

  const { data: session, refetch: refetchSession } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => getSession(sessionId),
    refetchInterval: isGenerating ? 3000 : false,
  })

  const { data: rawContacts = [], refetch: refetchContacts } = useQuery({
    queryKey: ['contacts', sessionId],
    queryFn: () => getContacts(sessionId),
    staleTime: 0,
  })

  useEffect(() => {
    setContacts(rawContacts)
  }, [rawContacts, setContacts])

  // Filter contacts for display
  const displayContacts = contacts.filter((c) => {
    if (statusFilter === 'all') return true
    if (statusFilter === 'pending') return c.generation_status === 'pending'
    if (statusFilter === 'generated') return c.generation_status === 'generated'
    if (statusFilter === 'sent') return c.send_status === 'sent'
    if (statusFilter === 'error') return c.generation_status === 'error' || c.send_status === 'error'
    return true
  })

  async function handleGenerateStart() {
    setGenError('')
    setGenerating(true)
    setGenerationProgress(0, contacts.filter((c) => c.generation_status === 'pending').length)

    try {
      await startGeneration(sessionId)
      const es = new EventSource(`/api/sessions/${sessionId}/generate/stream`)

      es.onmessage = (e) => {
        const event = JSON.parse(e.data)

        if (event.type === 'done') {
          updateContact(event.contact_id, {
            subject: event.subject,
            body: event.body,
            generation_status: 'generated',
          })
          setGenerationProgress(event.index, event.total)
        } else if (event.type === 'error') {
          updateContact(event.contact_id, {
            generation_status: 'error',
            generation_error: event.message,
          })
          setGenerationProgress(event.index, event.total)
        } else if (event.type === 'complete') {
          es.close()
          setGenerating(false)
          refetchSession()
          refetchContacts()
        } else if (event.type === 'fatal') {
          es.close()
          setGenerating(false)
          setGenError(event.message)
        }
      }

      es.onerror = () => {
        es.close()
        setGenerating(false)
      }
    } catch (e: any) {
      setGenerating(false)
      setGenError(e.message)
    }
  }

  const totalCount = contacts.length
  const draftedCount = contacts.filter((c) => c.generation_status === 'generated').length
  const sentCount = contacts.filter((c) => c.send_status === 'sent').length
  const errorCount = contacts.filter((c) => c.generation_status === 'error' || c.send_status === 'error').length

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top bar */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="font-semibold text-gray-900">{session?.name || 'Loading…'}</h1>
            <p className="text-xs text-gray-400">{session?.your_name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => { refetchContacts(); refetchSession() }}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw size={16} />
          </button>
          <button
            onClick={() => exportContacts(sessionId)}
            className="flex items-center gap-1.5 text-sm border border-gray-300 text-gray-700 px-3 py-2 rounded-xl hover:bg-gray-50 transition-colors font-medium"
          >
            <Download size={14} /> Export
          </button>
          <button
            onClick={() => navigate('/settings')}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* Stats row */}
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-6 text-sm">
        <div className="flex items-center gap-1.5 text-gray-600">
          <Mail size={14} /> <span className="font-medium">{totalCount}</span> total
        </div>
        <div className="flex items-center gap-1.5 text-blue-600">
          <Clock size={14} /> <span className="font-medium">{draftedCount}</span> drafted
        </div>
        <div className="flex items-center gap-1.5 text-green-600">
          <CheckCircle2 size={14} /> <span className="font-medium">{sentCount}</span> sent
        </div>
        {errorCount > 0 && (
          <div className="flex items-center gap-1.5 text-red-500">
            <AlertCircle size={14} /> <span className="font-medium">{errorCount}</span> errors
          </div>
        )}
        {isGenerating && (
          <span className="ml-auto text-xs text-indigo-600 font-medium animate-pulse">⚡ Generating…</span>
        )}
      </div>

      {genError && (
        <div className="mx-6 mt-4 bg-red-50 text-red-700 text-sm rounded-xl px-4 py-3 flex items-center gap-2">
          <AlertCircle size={14} /> {genError}
        </div>
      )}

      {/* Generation progress */}
      <GenerationProgressBar />

      {/* Toolbar */}
      <BulkSendToolbar
        sessionId={sessionId}
        contacts={contacts}
        onGenerateStart={handleGenerateStart}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
      />

      {/* Table */}
      <div className="flex-1 bg-white mx-0 overflow-hidden border-b border-gray-200">
        <ContactsTable contacts={displayContacts} sessionId={sessionId} />
      </div>

      {/* Edit modal */}
      {editingContact && (
        <EmailEditModal
          contact={editingContact}
          onClose={() => setEditingContact(null)}
        />
      )}

      {/* Preview modal */}
      {previewContact && (
        <EmailPreviewModal
          contact={previewContact}
          onClose={() => setPreviewContact(null)}
        />
      )}
    </div>
  )
}
