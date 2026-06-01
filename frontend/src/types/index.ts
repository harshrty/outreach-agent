export interface Contact {
  id: number
  session_id: number
  name: string
  company: string
  role: string
  email: string
  linkedin: string
  notes: string
  subject: string
  body: string
  generation_status: 'pending' | 'generated' | 'error'
  send_status: 'unsent' | 'sent' | 'error'
  generation_error: string
  send_error: string
  sent_at: string | null
  created_at: string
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
