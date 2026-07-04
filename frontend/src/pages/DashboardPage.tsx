import { useQuery } from '@tanstack/react-query'
import { Server, Globe, Bell, Cpu, HardDrive, Clock, Wifi, Activity } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import StatCard from '../components/StatCard'
import StatusBadge from '../components/StatusBadge'
import { dashboardApi, alertsApi, serversApi } from '../services/api'
import type { DashboardStats, Alert, Server as ServerType, ServerMetric } from '../types'

export default function DashboardPage() {
  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: () => dashboardApi.stats().then(r => r.data),
    refetchInterval: 30000,
  })

  const { data: alerts } = useQuery<Alert[]>({
    queryKey: ['recent-alerts'],
    queryFn: () => alertsApi.list({ status: 'active' }).then(r => r.data),
    refetchInterval: 30000,
  })

  const { data: servers } = useQuery<ServerType[]>({
    queryKey: ['servers-list'],
    queryFn: () => serversApi.list().then(r => r.data),
    refetchInterval: 30000,
  })

  const primaryServer = servers?.[0]

  const { data: metrics } = useQuery<ServerMetric[]>({
    queryKey: ['dashboard-metrics', primaryServer?.id],
    queryFn: () => serversApi.metrics(primaryServer!.id, '1h').then(r => r.data),
    enabled: !!primaryServer?.id,
    refetchInterval: 30000,
  })

  const chartData = metrics?.slice(-20).map(m => ({
    time: new Date(m.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    cpu: m.cpu_usage,
    ram: m.ram_usage,
  })) || []

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">Real-time overview of your infrastructure</p>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard title="Total Servers" value={stats?.total_servers ?? 0} icon={Server} color="blue" />
        <StatCard title="Healthy" value={stats?.healthy_servers ?? 0} icon={Activity} color="green" subtitle={`${stats?.offline_servers ?? 0} offline`} />
        <StatCard title="APIs Monitored" value={stats?.apis_monitored ?? 0} icon={Globe} color="purple" />
        <StatCard title="Active Alerts" value={stats?.active_alerts ?? 0} icon={Bell} color="red" />
        <StatCard title="Avg Uptime" value={`${stats?.avg_uptime ?? 0}%`} icon={Clock} color="green" />
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Avg CPU" value={`${stats?.avg_cpu_usage ?? 0}%`} icon={Cpu} color="yellow" />
        <StatCard title="Avg RAM" value={`${stats?.avg_ram_usage ?? 0}%`} icon={HardDrive} color="blue" />
        <StatCard title="Avg Response" value={`${stats?.avg_response_time ?? 0}ms`} icon={Clock} color="purple" />
        <StatCard title="Network In/Out" value={`${((stats?.network_traffic_in ?? 0) / 1000).toFixed(1)}K`} icon={Wifi} color="green" subtitle={`Out: ${((stats?.network_traffic_out ?? 0) / 1000).toFixed(1)}K`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">Resource Usage</h2>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="ramGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
              <Area type="monotone" dataKey="cpu" stroke="#3b82f6" fill="url(#cpuGrad)" name="CPU %" />
              <Area type="monotone" dataKey="ram" stroke="#8b5cf6" fill="url(#ramGrad)" name="RAM %" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">Active Alerts</h2>
          <div className="space-y-3">
            {alerts?.length === 0 && (
              <p className="text-sm text-slate-500">No active alerts</p>
            )}
            {alerts?.slice(0, 6).map((alert) => (
              <div key={alert.id} className="rounded-lg border border-slate-800 bg-surface-800/50 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-white truncate">{alert.title}</p>
                  <StatusBadge status={alert.severity} />
                </div>
                <p className="mt-1 text-xs text-slate-500">{new Date(alert.created_at).toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-slate-800 bg-surface-900 p-6">
        <h2 className="mb-4 text-lg font-semibold text-white">Server Status</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-left text-slate-400">
                <th className="pb-3 pr-4 font-medium">Name</th>
                <th className="pb-3 pr-4 font-medium">Host</th>
                <th className="pb-3 pr-4 font-medium">Environment</th>
                <th className="pb-3 pr-4 font-medium">Status</th>
                <th className="pb-3 font-medium">Health</th>
              </tr>
            </thead>
            <tbody>
              {servers?.map((server) => (
                <tr key={server.id} className="border-b border-slate-800/50">
                  <td className="py-3 pr-4 font-medium text-white">{server.name}</td>
                  <td className="py-3 pr-4 text-slate-400">{server.host}</td>
                  <td className="py-3 pr-4 text-slate-400 capitalize">{server.environment}</td>
                  <td className="py-3 pr-4"><StatusBadge status={server.status} /></td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 rounded-full bg-slate-700">
                        <div
                          className="h-2 rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${server.health_score}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-400">{server.health_score.toFixed(0)}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              {servers?.length === 0 && (
                <tr><td colSpan={5} className="py-8 text-center text-slate-500">No servers configured yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
