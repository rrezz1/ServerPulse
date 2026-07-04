import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import StatusBadge from '../components/StatusBadge'
import { alertsApi } from '../services/api'
import type { Alert } from '../types'

export default function AlertsPage() {
  const queryClient = useQueryClient()

  const { data: alerts, isLoading } = useQuery<Alert[]>({
    queryKey: ['alerts'],
    queryFn: () => alertsApi.list().then(r => r.data),
    refetchInterval: 30000,
  })

  const resolveMutation = useMutation({
    mutationFn: (id: string) => alertsApi.update(id, { status: 'resolved' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  })

  const active = alerts?.filter(a => a.status === 'active') || []
  const resolved = alerts?.filter(a => a.status === 'resolved') || []

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Alerts</h1>
        <p className="mt-1 text-sm text-slate-400">{active.length} active · {resolved.length} resolved</p>
      </div>

      {isLoading ? (
        <div className="flex h-32 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></div>
      ) : (
        <div className="space-y-3">
          {alerts?.map(alert => (
            <div key={alert.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-surface-900 p-5">
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <h3 className="font-medium text-white">{alert.title}</h3>
                  <StatusBadge status={alert.severity} />
                  <StatusBadge status={alert.status} />
                </div>
                <p className="mt-1 text-sm text-slate-400">{alert.description}</p>
                <p className="mt-1 text-xs text-slate-500">{new Date(alert.created_at).toLocaleString()}</p>
              </div>
              {alert.status === 'active' && (
                <button
                  onClick={() => resolveMutation.mutate(alert.id)}
                  className="ml-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-400 hover:bg-emerald-500/20"
                >
                  Resolve
                </button>
              )}
            </div>
          ))}
          {alerts?.length === 0 && (
            <div className="py-16 text-center text-slate-500">No alerts</div>
          )}
        </div>
      )}
    </div>
  )
}
