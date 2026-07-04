import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge'
import { serversApi, projectsApi } from '../services/api'
import type { Server, Project } from '../types'

export default function ServersPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', host: '', environment: 'production', project_id: '' })

  const { data: servers, isLoading } = useQuery<Server[]>({
    queryKey: ['servers', search],
    queryFn: () => serversApi.list(search ? { search } : undefined).then(r => r.data),
    refetchInterval: 30000,
  })

  const { data: projects } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list().then(r => r.data),
  })

  const createMutation = useMutation({
    mutationFn: () => serversApi.create(form.project_id, {
      name: form.name,
      host: form.host,
      environment: form.environment,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['servers'] })
      setShowForm(false)
      setForm({ name: '', host: '', environment: 'production', project_id: '' })
    },
  })

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Servers</h1>
          <p className="mt-1 text-sm text-slate-400">Monitor server health and performance</p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search servers..."
              className="rounded-lg border border-slate-700 bg-surface-800 py-2 pl-10 pr-4 text-sm text-white focus:border-primary-500 focus:outline-none"
            />
          </div>
          <button onClick={() => setShowForm(true)} className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-500">
            <Plus className="h-4 w-4" /> Add Server
          </button>
        </div>
      </div>

      {showForm && (
        <div className="mb-6 rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h3 className="mb-4 font-semibold text-white">Add Server</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <select
              value={form.project_id}
              onChange={(e) => setForm({ ...form, project_id: e.target.value })}
              className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white focus:outline-none"
            >
              <option value="">Select project</option>
              {projects?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Server name" className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white focus:outline-none" />
            <input value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} placeholder="Host / IP" className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white focus:outline-none" />
            <select value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })} className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white focus:outline-none">
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={() => createMutation.mutate()} disabled={!form.name || !form.host || !form.project_id} className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-500 disabled:opacity-50">Add</button>
            <button onClick={() => setShowForm(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-400">Cancel</button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-surface-900">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-surface-800/50 text-left text-slate-400">
              <th className="px-6 py-3 font-medium">Name</th>
              <th className="px-6 py-3 font-medium">Host</th>
              <th className="px-6 py-3 font-medium">Environment</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3 font-medium">Health Score</th>
              <th className="px-6 py-3 font-medium">Last Seen</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={6} className="px-6 py-12 text-center"><div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></td></tr>
            ) : servers?.map((server) => (
              <tr key={server.id} className="border-b border-slate-800/50 hover:bg-surface-800/30">
                <td className="px-6 py-4">
                  <Link to={`/servers/${server.id}`} className="font-medium text-white hover:text-primary-400">{server.name}</Link>
                </td>
                <td className="px-6 py-4 text-slate-400">{server.host}</td>
                <td className="px-6 py-4 text-slate-400 capitalize">{server.environment}</td>
                <td className="px-6 py-4"><StatusBadge status={server.status} /></td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-20 rounded-full bg-slate-700">
                      <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${server.health_score}%` }} />
                    </div>
                    <span className="text-xs text-slate-400">{server.health_score.toFixed(0)}%</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-slate-500">{server.last_seen_at ? new Date(server.last_seen_at).toLocaleString() : 'Never'}</td>
              </tr>
            ))}
            {!isLoading && servers?.length === 0 && (
              <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-500">No servers found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
