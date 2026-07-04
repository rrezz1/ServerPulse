import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge'
import { apisApi, projectsApi } from '../services/api'
import type { APIEndpoint, Project } from '../types'

export default function APIsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', url: '', method: 'GET', interval_seconds: 60, project_id: '' })

  const { data: apis, isLoading } = useQuery<APIEndpoint[]>({
    queryKey: ['apis', search],
    queryFn: () => apisApi.list(search ? { search } : undefined).then(r => r.data),
    refetchInterval: 30000,
  })

  const { data: projects } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list().then(r => r.data),
  })

  const createMutation = useMutation({
    mutationFn: () => apisApi.create(form.project_id, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['apis'] })
      setShowForm(false)
    },
  })

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">API Monitoring</h1>
          <p className="mt-1 text-sm text-slate-400">Track API health, response times, and uptime</p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search APIs..." className="rounded-lg border border-slate-700 bg-surface-800 py-2 pl-10 pr-4 text-sm text-white focus:outline-none" />
          </div>
          <button onClick={() => setShowForm(true)} className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-500">
            <Plus className="h-4 w-4" /> Add API
          </button>
        </div>
      </div>

      {showForm && (
        <div className="mb-6 rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h3 className="mb-4 font-semibold text-white">Add API Endpoint</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <select value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white">
              <option value="">Select project</option>
              {projects?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="API name" className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white" />
            <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="URL" className="sm:col-span-2 rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white" />
            <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white">
              {['GET', 'POST', 'PUT', 'DELETE'].map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <select value={form.interval_seconds} onChange={(e) => setForm({ ...form, interval_seconds: Number(e.target.value) })} className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white">
              <option value={30}>Every 30 seconds</option>
              <option value={60}>Every 1 minute</option>
              <option value={300}>Every 5 minutes</option>
              <option value={600}>Every 10 minutes</option>
            </select>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={() => createMutation.mutate()} disabled={!form.name || !form.url || !form.project_id} className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Add</button>
            <button onClick={() => setShowForm(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-400">Cancel</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          <div className="col-span-full flex h-32 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></div>
        ) : apis?.map(api => (
          <Link key={api.id} to={`/apis/${api.id}`} className="rounded-xl border border-slate-800 bg-surface-900 p-5 transition-all hover:border-primary-500/50">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold text-white">{api.name}</h3>
              <StatusBadge status={api.status} />
            </div>
            <p className="mb-3 truncate text-xs text-slate-500">{api.method} {api.url}</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-slate-500">Uptime</span><p className="font-medium text-emerald-400">{api.uptime_percentage.toFixed(1)}%</p></div>
              <div><span className="text-slate-500">Avg Response</span><p className="font-medium text-white">{api.avg_response_time.toFixed(0)}ms</p></div>
            </div>
          </Link>
        ))}
        {!isLoading && apis?.length === 0 && (
          <div className="col-span-full py-16 text-center text-slate-500">No APIs configured yet</div>
        )}
      </div>
    </div>
  )
}
