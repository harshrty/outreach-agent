import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Plus, Mail, Users, CheckCircle2, Clock, Settings, Trash2 } from 'lucide-react'
import { getSessions, deleteSession } from '../api/client'
import type { Session } from '../types'
import NewSessionModal from '../components/NewSessionModal'

function SessionCard({ session, onDeleted }: { session: Session; onDeleted: () => void }) {
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)

  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-700',
    generating: 'bg-blue-100 text-blue-700',
    done: 'bg-green-100 text-green-700',
    error: 'bg-red-100 text-red-700',
  }

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation()
    if (!confirm(`Delete "${session.name}"?`)) return
    setDeleting(true)
    try {
      await deleteSession(session.id)
      onDeleted()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div
      onClick={() => navigate(`/session/${session.id}`)}
      className="bg-white rounded-2xl border border-gray-200 p-5 cursor-pointer hover:border-indigo-300 hover:shadow-md transition-all group"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold text-gray-900 group-hover:text-indigo-700 transition-colors">{session.name}</h3>
          <p className="text-xs text-gray-400 mt-0.5">{session.your_name} · {new Date(session.created_at).toLocaleDateString()}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusColors[session.status] || 'bg-gray-100 text-gray-600'}`}>
            {session.status}
          </span>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-4 text-sm text-gray-500">
        <span className="flex items-center gap-1"><Users size={13} /> {session.contact_count} contacts</span>
        <span className="flex items-center gap-1"><Mail size={13} /> {session.generated_count} drafted</span>
        <span className="flex items-center gap-1"><CheckCircle2 size={13} className="text-green-500" /> {session.sent_count} sent</span>
      </div>

      {session.contact_count > 0 && (
        <div className="mt-3">
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-green-500 rounded-full transition-all"
              style={{ width: `${(session.sent_count / session.contact_count) * 100}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-1">
            {Math.round((session.sent_count / session.contact_count) * 100)}% sent
          </p>
        </div>
      )}
    </div>
  )
}

export default function HomePage() {
  const navigate = useNavigate()
  const [showModal, setShowModal] = useState(false)
  const { data: sessions = [], refetch } = useQuery({
    queryKey: ['sessions'],
    queryFn: getSessions,
  })

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top nav */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <Mail size={16} className="text-white" />
          </div>
          <span className="font-bold text-gray-900 text-lg">Outreach Agent</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/settings')}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <Settings size={18} />
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl font-medium hover:bg-indigo-700 transition-colors text-sm"
          >
            <Plus size={16} /> New Campaign
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {sessions.length === 0 ? (
          <div className="text-center py-24">
            <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Mail size={28} className="text-indigo-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">No campaigns yet</h2>
            <p className="text-gray-500 mb-6">Upload a contacts spreadsheet to start drafting personalized outreach emails with AI</p>
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-indigo-700 transition-colors"
            >
              <Plus size={18} /> Create your first campaign
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-6">
              <h1 className="text-2xl font-bold text-gray-900">Campaigns</h1>
              <div className="flex items-center gap-3 text-sm text-gray-500">
                <span className="flex items-center gap-1"><Clock size={13} /> {sessions.filter(s => s.status === 'pending').length} pending</span>
                <span className="flex items-center gap-1"><CheckCircle2 size={13} className="text-green-500" /> {sessions.reduce((a, s) => a + s.sent_count, 0)} emails sent</span>
              </div>
            </div>
            <div className="grid gap-4">
              {sessions.map((s) => (
                <SessionCard key={s.id} session={s} onDeleted={refetch} />
              ))}
            </div>
          </>
        )}
      </main>

      {showModal && (
        <NewSessionModal
          onClose={() => setShowModal(false)}
          onCreated={(id) => { setShowModal(false); navigate(`/session/${id}`) }}
        />
      )}
    </div>
  )
}
