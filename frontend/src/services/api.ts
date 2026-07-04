import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: `${API_URL}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const refreshToken = localStorage.getItem('refresh_token')
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${API_URL}/api/v1/auth/refresh`, {
            refresh_token: refreshToken,
          })
          localStorage.setItem('access_token', data.access_token)
          localStorage.setItem('refresh_token', data.refresh_token)
          original.headers.Authorization = `Bearer ${data.access_token}`
          return api(original)
        } catch {
          localStorage.removeItem('access_token')
          localStorage.removeItem('refresh_token')
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api

export const authApi = {
  register: (data: { email: string; password: string; full_name: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token: string, new_password: string) =>
    api.post('/auth/reset-password', { token, new_password }),
  verifyEmail: (token: string) => api.post('/auth/verify-email', { token }),
}

export const projectsApi = {
  list: () => api.get('/projects'),
  get: (id: string) => api.get(`/projects/${id}`),
  create: (data: { name: string; description?: string }) => api.post('/projects', data),
  update: (id: string, data: { name?: string; description?: string }) =>
    api.patch(`/projects/${id}`, data),
  delete: (id: string) => api.delete(`/projects/${id}`),
}

export const serversApi = {
  list: (params?: Record<string, string>) => api.get('/servers', { params }),
  get: (id: string) => api.get(`/servers/${id}`),
  create: (projectId: string, data: Record<string, unknown>) =>
    api.post(`/servers/projects/${projectId}/servers`, data),
  update: (id: string, data: Record<string, unknown>) => api.patch(`/servers/${id}`, data),
  delete: (id: string) => api.delete(`/servers/${id}`),
  metrics: (id: string, range = '24h') => api.get(`/servers/${id}/metrics`, { params: { range } }),
  processes: (id: string) => api.get(`/servers/${id}/processes`),
}

export const apisApi = {
  list: (params?: Record<string, string>) => api.get('/apis', { params }),
  get: (id: string) => api.get(`/apis/${id}`),
  create: (projectId: string, data: Record<string, unknown>) =>
    api.post(`/apis/projects/${projectId}/apis`, data),
  update: (id: string, data: Record<string, unknown>) => api.patch(`/apis/${id}`, data),
  delete: (id: string) => api.delete(`/apis/${id}`),
  checks: (id: string, range = '24h') => api.get(`/apis/${id}/checks`, { params: { range } }),
}

export const alertsApi = {
  list: (params?: Record<string, string>) => api.get('/alerts', { params }),
  update: (id: string, data: { status?: string }) => api.patch(`/alerts/${id}`, data),
  thresholds: (projectId: string) => api.get(`/alerts/thresholds/${projectId}`),
  createThreshold: (projectId: string, data: Record<string, unknown>) =>
    api.post(`/alerts/thresholds/${projectId}`, data),
}

export const notificationsApi = {
  list: (unreadOnly = false) => api.get('/notifications', { params: { unread_only: unreadOnly } }),
  unreadCount: () => api.get('/notifications/unread-count'),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/mark-all-read'),
}

export const logsApi = {
  list: (params?: Record<string, string>) => api.get('/logs', { params }),
}

export const dashboardApi = {
  stats: (projectId?: string) =>
    api.get('/dashboard/stats', { params: projectId ? { project_id: projectId } : {} }),
  analytics: (projectId?: string) =>
    api.get('/dashboard/analytics', { params: projectId ? { project_id: projectId } : {} }),
}

export const aiApi = {
  analyze: (data: { server_id?: string; api_id?: string; project_id?: string }) =>
    api.post('/ai/analyze', data),
  reports: (resourceId: string) => api.get(`/ai/reports/${resourceId}`),
}

export const teamsApi = {
  invite: (projectId: string, data: { email: string; role?: string }) =>
    api.post(`/teams/projects/${projectId}/invite`, data),
  members: (projectId: string) => api.get(`/teams/projects/${projectId}/members`),
}
