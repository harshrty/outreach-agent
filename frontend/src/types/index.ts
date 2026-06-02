export interface Contact {
  id: number
  session_id: number
  name: string
  email: string
  raw_data: string   // JSON string of all original columns
  flags: string      // JSON string: {"already_sent": bool, "blacklisted": bool}
  subject: string
  body: string
  generation_status: 'pending' | 'generated' | 'error'
  send_status: 'unsent' | 'sent' | 'error' | 'blocked'
  generation_error: string
  send_error: string
  sent_at: string | null
  created_at: string
}

export interface ContactsPage {
  total: number
  page: number
  page_size: number
  items: Contact[]
}

export interface BlacklistEntry {
  id: number
  value: string
  reason: string
  added_at: string
}

export interface BlacklistStats {
  blacklist_count: number
  history_total: number
  unique_emails_sent: number
}

export interface Session {
  id: number
  name: string
  your_name: string
  github_url: string
  model: string
  additional_context: string
  status: 'pending' | 'generating' | 'done' | 'error'
  created_at: string
  contact_count: number
  generated_count: number
  sent_count: number
}

export interface SessionDetail extends Session {
  contacts: Contact[]
}

export interface SmtpConfig {
  host: string
  port: number
  username: string
  use_tls: boolean
  configured: boolean
}

export interface ContextSettings {
  your_name: string
  github_url: string
  model: string
  additional_context: string
}
