import type { Session, Contact, SmtpConfig, ContextSettings } from '../types'

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || 'Request failed')
  }
  return res.json()
}

// Sessions
export const getSessions = () => request<Session[]>('/api/sessions')
export const getSession = (id: number) => request<Session>(`/api/sessions/${id}`)
export const deleteSession = (id: number) => request(`/api/sessions/${id}`, { method: 'DELETE' })

export const createSession = (form: FormData) =>
  fetch('/api/sessions', { method: 'POST', body: form }).then(async (res) => {
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }))
      throw new Error(err.detail || 'Failed to create session')
    }
    return res.json() as Promise<Session>
  })

// Contacts
export const getContacts = (sessionId: number, status?: string, page = 1, pageSize = 50) => {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) })
  if (status && status !== 'all') params.set('status', status)
  return request<import('../types').ContactsPage>(`/api/sessions/${sessionId}/contacts?${params}`)
}

export const updateContact = (sessionId: number, contactId: number, patch: { subject?: string; body?: string }) =>
  request<Contact>(`/api/sessions/${sessionId}/contacts/${contactId}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const exportContacts = (sessionId: number) => {
  window.open(`/api/sessions/${sessionId}/contacts/export`, '_blank')
}

// Generation
export const startGeneration = (sessionId: number, contactIds?: number[]) =>
  request(`/api/sessions/${sessionId}/generate`, {
    method: 'POST',
    body: JSON.stringify({ contact_ids: contactIds ?? null }),
  })

// Sending
export const sendOne = (sessionId: number, contactId: number) =>
  request(`/api/sessions/${sessionId}/send/one`, {
    method: 'POST',
    body: JSON.stringify({ contact_id: contactId }),
  })

export const sendBulk = (sessionId: number, contactIds: number[]) =>
  request(`/api/sessions/${sessionId}/send/bulk`, {
    method: 'POST',
    body: JSON.stringify({ contact_ids: contactIds }),
  })

// Blacklist
export const getBlacklist = () => request<import('../types').BlacklistEntry[]>('/api/blacklist')
export const getBlacklistStats = () => request<import('../types').BlacklistStats>('/api/blacklist/stats')
export const addToBlacklist = (value: string, reason = '') =>
  request<import('../types').BlacklistEntry>('/api/blacklist', {
    method: 'POST',
    body: JSON.stringify({ value, reason }),
  })
export const removeFromBlacklist = (id: number) =>
  request(`/api/blacklist/${id}`, { method: 'DELETE' })

// Settings
export const getSmtpConfig = () => request<SmtpConfig>('/api/settings/smtp')
export const updateSmtpConfig = (data: Omit<SmtpConfig, 'configured'> & { password: string }) =>
  request('/api/settings/smtp', { method: 'PUT', body: JSON.stringify(data) })
export const testSmtp = () => request<{ ok: boolean; error?: string }>('/api/settings/smtp/test', { method: 'POST' })

export const getContextSettings = () => request<ContextSettings>('/api/settings/context')
export const updateContextSettings = (data: ContextSettings) =>
  request('/api/settings/context', { method: 'PUT', body: JSON.stringify(data) })
