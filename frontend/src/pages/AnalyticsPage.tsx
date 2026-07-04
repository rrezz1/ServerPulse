import { useQuery } from '@tanstack/react-query'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import StatCard from '../components/StatCard'
import { Cpu, HardDrive, Globe, Clock } from 'lucide-react'
import { dashboardApi } from '../services/api'
import type { Analytics } from '../types'

const COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#10b981']

export default function AnalyticsPage() {
  const { data: analytics, isLoading } = useQuery<Analytics>({
    queryKey: ['analytics'],
    queryFn: () => dashboardApi.analytics().then(r => r.data),
    refetchInterval: 60000,
  })

  if (isLoading) {
    return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></div>
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <p className="mt-1 text-sm text-slate-400">Performance insights and trends</p>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Avg CPU" value={`${analytics?.avg_cpu_usage ?? 0}%`} icon={Cpu} color="yellow" />
        <StatCard title="Avg RAM" value={`${analytics?.avg_ram_usage ?? 0}%`} icon={HardDrive} color="blue" />
        <StatCard title="API Availability" value={`${analytics?.api_availability ?? 0}%`} icon={Globe} color="green" />
        <StatCard title="Avg Response" value={`${analytics?.avg_response_time ?? 0}ms`} icon={Clock} color="purple" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h2 className="mb-4 font-semibold text-white">Alert Trends</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={analytics?.alert_trends || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
              <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h2 className="mb-4 font-semibold text-white">Most Frequent Alerts</h2>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={analytics?.most_frequent_alerts || []}
                dataKey="count"
                nameKey="type"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label={(props) => `${props.name ?? ''}: ${props.value ?? 0}`}
              >
                {(analytics?.most_frequent_alerts || []).map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h2 className="mb-4 font-semibold text-white">Server Health Scores</h2>
          <div className="space-y-3">
            {analytics?.server_health_scores?.map((s, i) => (
              <div key={i} className="flex items-center gap-4">
                <span className="w-32 truncate text-sm text-white">{s.name}</span>
                <div className="flex-1 h-3 rounded-full bg-slate-700">
                  <div
                    className="h-3 rounded-full transition-all"
                    style={{
                      width: `${s.score}%`,
                      backgroundColor: s.score > 80 ? '#10b981' : s.score > 50 ? '#f59e0b' : '#ef4444',
                    }}
                  />
                </div>
                <span className="w-12 text-right text-sm text-slate-400">{s.score.toFixed(0)}%</span>
              </div>
            ))}
            {analytics?.server_health_scores?.length === 0 && (
              <p className="text-sm text-slate-500">No server data available</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
