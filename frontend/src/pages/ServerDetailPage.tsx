import { useParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { Brain, Cpu, HardDrive, Wifi } from 'lucide-react'
import { useState } from 'react'
import StatusBadge from '../components/StatusBadge'
import { serversApi, alertsApi, logsApi, aiApi } from '../services/api'
import type { Server, ServerMetric, Alert, LogEntry, ServerProcess, AIReport } from '../types'

export default function ServerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [range, setRange] = useState('24h')
  const [aiReport, setAiReport] = useState<AIReport | null>(null)

  const { data: server } = useQuery<Server>({
    queryKey: ['server', id],
    queryFn: () => serversApi.get(id!).then(r => r.data),
    enabled: !!id,
    refetchInterval: 30000,
  })

  const { data: metrics } = useQuery<ServerMetric[]>({
    queryKey: ['server-metrics', id, range],
    queryFn: () => serversApi.metrics(id!, range).then(r => r.data),
    enabled: !!id,
    refetchInterval: 30000,
  })

  const { data: processes } = useQuery<ServerProcess[]>({
    queryKey: ['server-processes', id],
    queryFn: () => serversApi.processes(id!).then(r => r.data),
    enabled: !!id,
  })

  const { data: alerts } = useQuery<Alert[]>({
    queryKey: ['server-alerts', id],
    queryFn: () => alertsApi.list().then(r => r.data.filter(a => a.server_id === id)),
    enabled: !!id,
  })

  const { data: logs } = useQuery<LogEntry[]>({
    queryKey: ['server-logs', id],
    queryFn: () => logsApi.list({ server_id: id!, limit: '10' }).then(r => r.data),
    enabled: !!id,
  })

  const aiMutation = useMutation({
    mutationFn: () => aiApi.analyze({ server_id: id }).then(r => r.data),
    onSuccess: (data) => setAiReport(data),
  })

  const chartData = metrics?.map(m => ({
    time: new Date(m.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    cpu: m.cpu_usage,
    ram: m.ram_usage,
    disk: m.disk_usage,
    network: m.network_in + m.network_out,
  })) || []

  if (!server) {
    return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></div>
  }

  return (
    <div>
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{server.name}</h1>
          <p className="mt-1 text-sm text-slate-400">{server.host} · {server.environment}</p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={server.status} size="md" />
          <button onClick={() => aiMutation.mutate()} disabled={aiMutation.isPending} className="flex items-center gap-2 rounded-lg bg-purple-600/20 border border-purple-500/30 px-4 py-2 text-sm font-medium text-purple-400 hover:bg-purple-600/30">
            <Brain className="h-4 w-4" /> {aiMutation.isPending ? 'Analyzing...' : 'AI Analysis'}
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Health Score', value: `${server.health_score.toFixed(0)}%`, icon: Cpu, color: 'text-emerald-400' },
          { label: 'CPU', value: `${metrics?.[metrics.length - 1]?.cpu_usage?.toFixed(1) ?? 0}%`, icon: Cpu, color: 'text-blue-400' },
          { label: 'RAM', value: `${metrics?.[metrics.length - 1]?.ram_usage?.toFixed(1) ?? 0}%`, icon: HardDrive, color: 'text-purple-400' },
          { label: 'Disk', value: `${metrics?.[metrics.length - 1]?.disk_usage?.toFixed(1) ?? 0}%`, icon: HardDrive, color: 'text-amber-400' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-xl border border-slate-800 bg-surface-900 p-4">
            <div className="flex items-center gap-2 text-sm text-slate-400"><Icon className={`h-4 w-4 ${color}`} /> {label}</div>
            <p className="mt-1 text-2xl font-bold text-white">{value}</p>
          </div>
        ))}
      </div>

      {aiReport && (
        <div className="mb-6 rounded-xl border border-purple-500/30 bg-purple-500/5 p-6">
          <h3 className="mb-2 flex items-center gap-2 font-semibold text-purple-400"><Brain className="h-5 w-5" /> AI Diagnostics</h3>
          <p className="text-sm leading-relaxed text-slate-300">{aiReport.analysis}</p>
        </div>
      )}

      <div className="mb-6 rounded-xl border border-slate-800 bg-surface-900 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-white">Historical Metrics</h2>
          <div className="flex gap-1">
            {['1h', '24h', '7d', '30d'].map(r => (
              <button key={r} onClick={() => setRange(r)} className={`rounded-lg px-3 py-1 text-xs font-medium ${range === r ? 'bg-primary-600 text-white' : 'text-slate-400 hover:text-white'}`}>{r}</button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
            <YAxis stroke="#64748b" fontSize={11} />
            <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
            <Legend />
            <Line type="monotone" dataKey="cpu" stroke="#3b82f6" dot={false} name="CPU %" />
            <Line type="monotone" dataKey="ram" stroke="#8b5cf6" dot={false} name="RAM %" />
            <Line type="monotone" dataKey="disk" stroke="#f59e0b" dot={false} name="Disk %" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h2 className="mb-4 font-semibold text-white">Top Processes</h2>
          <div className="space-y-2">
            {processes?.map(p => (
              <div key={p.id} className="flex items-center justify-between rounded-lg bg-surface-800/50 px-3 py-2">
                <span className="text-sm text-white">{p.name} <span className="text-slate-500">({p.pid})</span></span>
                <span className="text-xs text-slate-400">CPU: {p.cpu_percent}% · RAM: {p.memory_percent}%</span>
              </div>
            ))}
            {processes?.length === 0 && <p className="text-sm text-slate-500">No process data</p>}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h2 className="mb-4 font-semibold text-white">Recent Alerts</h2>
          <div className="space-y-2">
            {alerts?.slice(0, 5).map(a => (
              <div key={a.id} className="rounded-lg bg-surface-800/50 px-3 py-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-white">{a.title}</span>
                  <StatusBadge status={a.severity} />
                </div>
              </div>
            ))}
            {alerts?.length === 0 && <p className="text-sm text-slate-500">No alerts</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
