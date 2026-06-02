import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, RefreshCw, Settings, Mail, CheckCircle2, AlertCircle, Clock, ChevronLeft, ChevronRight } from 'lucide-react'
import { getContacts, getSession, startGeneration, exportContacts } from '../api/client'
import { useSessionStore } from '../store/useSessionStore'
import ContactsTable from '../components/ContactsTable'
import BulkSendToolbar from '../components/BulkSendToolbar'
import GenerationProgressBar from '../components/GenerationProgressBar'
import EmailEditModal from '../components/EmailEditModal'
import EmailPreviewModal from '../components/EmailPreviewModal'

const PAGE_SIZE = 50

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
  const [page, setPage] = useState(1)
  const [genError, setGenError] = useState('')

  // Reset to page 1 when filter changes
  useEffect(() => { setPage(1) }, [statusFilter])

  const { data: session, refetch: refetchSession } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => getSession(sessionId),
    refetchInterval: isGenerating ? 3000 : false,
  })

  const { data: contactsPage, refetch: refetchContacts, isFetching } = useQuery({
    queryKey: ['contacts', sessionId, statusFilter, page],
    queryFn: () => getContacts(sessionId, statusFilter, page, PAGE_SIZE),
    staleTime: 0,
    placeholderData: (prev) => prev,
  })

  useEffect(() => {
    if (contactsPage?.items) setContacts(contactsPage.items)
  }, [contactsPage, setContacts])

  const totalContacts = contactsPage?.total ?? 0
  const totalPages = Math.ceil(totalContacts / PAGE_SIZE)

  async function handleGenerateStart() {
    setGenError('')
    setGenerating(true)
    // Count pending in current session (use session stats)
    setGenerationProgress(0, (session?.contact_count ?? 0) - (session?.generated_count ?? 0))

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

  // Stats from session (not filtered contacts)
  const totalCount = session?.contact_count ?? 0
  const draftedCount = session?.generated_count ?? 0
  const sentCount = session?.sent_count ?? 0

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
            className={`p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors ${isFetching ? 'animate-spin' : ''}`}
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
          <button onClick={() => navigate('/settings')} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* Stats row */}
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-6 text-sm">
        <div className="flex items-center gap-1.5 text-gray-600">
          <Mail size={14} /> <span className="font-medium">{totalCount.toLocaleString()}</span> total
        </div>
        <div className="flex items-center gap-1.5 text-blue-600">
          <Clock size={14} /> <span className="font-medium">{draftedCount.toLocaleString()}</span> drafted
        </div>
        <div className="flex items-center gap-1.5 text-green-600">
          <CheckCircle2 size={14} /> <span className="font-medium">{sentCount.toLocaleString()}</span> sent
        </div>
        {isGenerating && (
          <span className="ml-auto text-xs text-indigo-600 font-medium animate-pulse">⚡ Generating…</span>
        )}
      </div>

      {genError && (
        <div className="mx-6 mt-4 bg-red-50 text-red-700 text-sm rounded-xl px-4 py-3 flex items-center gap-2">
          <AlertCircle size={14} /> {genError}
        </div>
      )}

      <GenerationProgressBar />

      <BulkSendToolbar
        sessionId={sessionId}
        contacts={contacts}
        onGenerateStart={handleGenerateStart}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        session={session}
      />

      {/* Table */}
      <div className="flex-1 bg-white overflow-hidden border-b border-gray-200">
        <ContactsTable contacts={contacts} sessionId={sessionId} />
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white border-t border-gray-200 px-6 py-3 flex items-center justify-between text-sm">
          <span className="text-gray-500">
            Showing {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, totalContacts).toLocaleString()} of {totalContacts.toLocaleString()} contacts
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-3 py-1 text-gray-700 font-medium">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {editingContact && (
        <EmailEditModal contact={editingContact} onClose={() => setEditingContact(null)} />
      )}
      {previewContact && (
        <EmailPreviewModal contact={previewContact} onClose={() => setPreviewContact(null)} />
      )}
    </div>
  )
}
