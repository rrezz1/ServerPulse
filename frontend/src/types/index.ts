export interface User {
  id: string
  email: string
  full_name: string
  role: string
  is_active: boolean
  is_verified: boolean
  avatar_url: string | null
  created_at: string
}

export interface Project {
  id: string
  name: string
  description: string | null
  owner_id: string
  created_at: string
  updated_at: string
  server_count: number
  api_count: number
  active_alerts: number
}

export interface Server {
  id: string
  project_id: string
  name: string
  description: string | null
  host: string
  environment: string
  operating_system: string | null
  tags: string[] | null
  status: string
  health_score: number
  agent_token: string | null
  last_seen_at: string | null
  created_at: string
  updated_at: string
}

export interface ServerMetric {
  id: string
  server_id: string
  cpu_usage: number
  ram_usage: number
  disk_usage: number
  network_in: number
  network_out: number
  uptime_seconds: number
  temperature: number | null
  recorded_at: string
}

export interface ServerProcess {
  id: string
  pid: number
  name: string
  cpu_percent: number
  memory_percent: number
  status: string
  recorded_at: string
}

export interface APIEndpoint {
  id: string
  project_id: string
  name: string
  url: string
  method: string
  interval_seconds: number
  status: string
  uptime_percentage: number
  avg_response_time: number
  last_check_at: string | null
  last_success_at: string | null
  last_failure_at: string | null
  ssl_valid: boolean | null
  ssl_expires_at: string | null
  created_at: string
}

export interface APICheck {
  id: string
  response_time_ms: number
  status_code: number | null
  response_size: number | null
  is_success: boolean
  error_message: string | null
  ssl_valid: boolean | null
  checked_at: string
}

export interface Alert {
  id: string
  project_id: string
  server_id: string | null
  api_id: string | null
  alert_type: string
  severity: string
  status: string
  title: string
  description: string
  threshold_value: number | null
  current_value: number | null
  created_at: string
  resolved_at: string | null
}

export interface Notification {
  id: string
  notification_type: string
  title: string
  message: string
  is_read: boolean
  link: string | null
  created_at: string
}

export interface LogEntry {
  id: string
  project_id: string
  server_id: string | null
  service: string | null
  level: string
  message: string
  timestamp: string
}

export interface DashboardStats {
  total_servers: number
  healthy_servers: number
  offline_servers: number
  apis_monitored: number
  active_alerts: number
  avg_cpu_usage: number
  avg_ram_usage: number
  avg_response_time: number
  avg_uptime: number
  network_traffic_in: number
  network_traffic_out: number
}

export interface Analytics {
  avg_cpu_usage: number
  avg_ram_usage: number
  most_active_servers: { name: string; score: number; status: string }[]
  most_frequent_alerts: { type: string; count: number }[]
  api_availability: number
  avg_response_time: number
  alert_trends: { date: string; count: number }[]
  monthly_uptime: { month: string; uptime: number }[]
  server_health_scores: { name: string; score: number; status: string }[]
}

export interface AIReport {
  id: string
  analysis: string
  created_at: string
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
}
