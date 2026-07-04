import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCheck } from 'lucide-react'
import { notificationsApi } from '../services/api'
import type { Notification } from '../types'

export default function NotificationsPage() {
  const queryClient = useQueryClient()

  const { data: notifications, isLoading } = useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list().then(r => r.data),
    refetchInterval: 30000,
  })

  const markAllRead = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Notifications</h1>
          <p className="mt-1 text-sm text-slate-400">Stay updated on your infrastructure</p>
        </div>
        <button
          onClick={() => markAllRead.mutate()}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-400 hover:text-white"
        >
          <CheckCheck className="h-4 w-4" /> Mark all read
        </button>
      </div>

      {isLoading ? (
        <div className="flex h-32 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></div>
      ) : (
        <div className="space-y-2">
          {notifications?.map(n => (
            <div
              key={n.id}
              onClick={() => !n.is_read && markRead.mutate(n.id)}
              className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                n.is_read ? 'border-slate-800 bg-surface-900/50 opacity-60' : 'border-primary-500/30 bg-primary-500/5'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-medium text-white">{n.title}</h3>
                  <p className="mt-1 text-sm text-slate-400">{n.message}</p>
                </div>
                {!n.is_read && <span className="h-2 w-2 rounded-full bg-primary-500" />}
              </div>
              <p className="mt-2 text-xs text-slate-500">{new Date(n.created_at).toLocaleString()}</p>
            </div>
          ))}
          {notifications?.length === 0 && (
            <div className="py-16 text-center text-slate-500">No notifications</div>
          )}
        </div>
      )}
    </div>
  )
}
