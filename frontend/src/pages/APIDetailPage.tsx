import { useParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { Brain } from 'lucide-react'
import { useState } from 'react'
import StatusBadge from '../components/StatusBadge'
import { apisApi, aiApi } from '../services/api'
import type { APIEndpoint, APICheck, AIReport } from '../types'

export default function APIDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [range, setRange] = useState('24h')
  const [aiReport, setAiReport] = useState<AIReport | null>(null)

  const { data: api } = useQuery<APIEndpoint>({
    queryKey: ['api', id],
    queryFn: () => apisApi.get(id!).then(r => r.data),
    enabled: !!id,
    refetchInterval: 30000,
  })

  const { data: checks } = useQuery<APICheck[]>({
    queryKey: ['api-checks', id, range],
    queryFn: () => apisApi.checks(id!, range).then(r => r.data),
    enabled: !!id,
    refetchInterval: 30000,
  })

  const aiMutation = useMutation({
    mutationFn: () => aiApi.analyze({ api_id: id }).then(r => r.data),
    onSuccess: (data) => setAiReport(data),
  })

  const chartData = checks?.map(c => ({
    time: new Date(c.checked_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    responseTime: c.response_time_ms,
    success: c.is_success ? 1 : 0,
  })) || []

  if (!api) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></div>

  return (
    <div>
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{api.name}</h1>
          <p className="mt-1 text-sm text-slate-400">{api.method} {api.url}</p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={api.status} size="md" />
          <button onClick={() => aiMutation.mutate()} disabled={aiMutation.isPending} className="flex items-center gap-2 rounded-lg bg-purple-600/20 border border-purple-500/30 px-4 py-2 text-sm font-medium text-purple-400">
            <Brain className="h-4 w-4" /> AI Analysis
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Uptime', value: `${api.uptime_percentage.toFixed(1)}%` },
          { label: 'Avg Response', value: `${api.avg_response_time.toFixed(0)}ms` },
          { label: 'Last Check', value: api.last_check_at ? new Date(api.last_check_at).toLocaleString() : 'Never' },
          { label: 'SSL', value: api.ssl_valid === null ? 'N/A' : api.ssl_valid ? 'Valid' : 'Invalid' },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-slate-800 bg-surface-900 p-4">
            <p className="text-sm text-slate-400">{label}</p>
            <p className="mt-1 text-xl font-bold text-white">{value}</p>
          </div>
        ))}
      </div>

      {aiReport && (
        <div className="mb-6 rounded-xl border border-purple-500/30 bg-purple-500/5 p-6">
          <h3 className="mb-2 flex items-center gap-2 font-semibold text-purple-400"><Brain className="h-5 w-5" /> AI Diagnostics</h3>
          <p className="text-sm leading-relaxed text-slate-300">{aiReport.analysis}</p>
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-surface-900 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-white">Response Time</h2>
          <div className="flex gap-1">
            {['1h', '24h', '7d', '30d'].map(r => (
              <button key={r} onClick={() => setRange(r)} className={`rounded-lg px-3 py-1 text-xs font-medium ${range === r ? 'bg-primary-600 text-white' : 'text-slate-400'}`}>{r}</button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
            <YAxis stroke="#64748b" fontSize={11} />
            <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
            <Line type="monotone" dataKey="responseTime" stroke="#3b82f6" dot={false} name="Response Time (ms)" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
