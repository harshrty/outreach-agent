import { X } from 'lucide-react'
import type { Contact } from '../types'

interface Props {
  contact: Contact
  onClose: () => void
}

export default function EmailPreviewModal({ contact, onClose }: Props) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Email Preview</h2>
            <p className="text-sm text-gray-500">To: {contact.name} &lt;{contact.email}&gt;</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-gray-50 rounded-lg px-4 py-3">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Subject</span>
            <p className="mt-1 text-sm font-medium text-gray-900">{contact.subject || '(no subject)'}</p>
          </div>
          <div className="bg-gray-50 rounded-lg px-4 py-4">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Body</span>
            <p className="mt-2 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
              {contact.body || '(no body)'}
            </p>
          </div>
        </div>
        <div className="px-6 pb-6">
          <button onClick={onClose} className="w-full border border-gray-300 text-gray-700 py-2.5 rounded-xl font-medium hover:bg-gray-50">
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
