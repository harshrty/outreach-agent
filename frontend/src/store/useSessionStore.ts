import { create } from 'zustand'
import type { Contact, Session } from '../types'

interface SessionStore {
  // Current session contacts (live-updated during generation/sending)
  contacts: Contact[]
  setContacts: (contacts: Contact[]) => void
  updateContact: (id: number, patch: Partial<Contact>) => void

  // Selected contact IDs for bulk actions
  selectedIds: Set<number>
  toggleSelect: (id: number) => void
  selectAll: (ids: number[]) => void
  clearSelection: () => void

  // Generation state
  isGenerating: boolean
  generationProgress: { current: number; total: number }
  setGenerating: (val: boolean) => void
  setGenerationProgress: (current: number, total: number) => void

  // Sending state
  isSending: boolean
  setSending: (val: boolean) => void

  // Edit modal
  editingContact: Contact | null
  setEditingContact: (c: Contact | null) => void

  // Preview modal
  previewContact: Contact | null
  setPreviewContact: (c: Contact | null) => void
}

export const useSessionStore = create<SessionStore>((set) => ({
  contacts: [],
  setContacts: (contacts) => set({ contacts }),
  updateContact: (id, patch) =>
    set((state) => ({
      contacts: state.contacts.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })),

  selectedIds: new Set(),
  toggleSelect: (id) =>
    set((state) => {
      const next = new Set(state.selectedIds)
      next.has(id) ? next.delete(id) : next.add(id)
      return { selectedIds: next }
    }),
  selectAll: (ids) => set({ selectedIds: new Set(ids) }),
  clearSelection: () => set({ selectedIds: new Set() }),

  isGenerating: false,
  generationProgress: { current: 0, total: 0 },
  setGenerating: (val) => set({ isGenerating: val }),
  setGenerationProgress: (current, total) => set({ generationProgress: { current, total } }),

  isSending: false,
  setSending: (val) => set({ isSending: val }),

  editingContact: null,
  setEditingContact: (c) => set({ editingContact: c }),

  previewContact: null,
  setPreviewContact: (c) => set({ previewContact: c }),
}))
