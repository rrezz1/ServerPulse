import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { logsApi } from '../services/api'
import type { LogEntry } from '../types'
import clsx from 'clsx'

const levelColors: Record<string, string> = {
  debug: 'text-slate-400',
  info: 'text-blue-400',
  warning: 'text-amber-400',
  error: 'text-red-400',
  critical: 'text-red-500 font-bold',
}

export default function LogsPage() {
  const [level, setLevel] = useState('')
  const [search, setSearch] = useState('')

  const { data: logs, isLoading } = useQuery<LogEntry[]>({
    queryKey: ['logs', level, search],
    queryFn: () => logsApi.list({
      ...(level && { level }),
      ...(search && { search }),
      limit: '200',
    }).then(r => r.data),
    refetchInterval: 15000,
  })

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Logs</h1>
          <p className="mt-1 text-sm text-slate-400">Application and monitoring logs</p>
        </div>
        <div className="flex gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search logs..."
            className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2 text-sm text-white focus:outline-none"
          />
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2 text-sm text-white"
          >
            <option value="">All levels</option>
            {['debug', 'info', 'warning', 'error', 'critical'].map(l => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-surface-950 font-mono text-sm">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></div>
        ) : logs?.map(log => (
          <div key={log.id} className="flex gap-4 border-b border-slate-800/50 px-4 py-2 hover:bg-surface-900/50">
            <span className="shrink-0 text-slate-500">{new Date(log.timestamp).toLocaleString()}</span>
            <span className={clsx('shrink-0 w-16 uppercase', levelColors[log.level])}>{log.level}</span>
            {log.service && <span className="shrink-0 text-purple-400">[{log.service}]</span>}
            <span className="text-slate-300">{log.message}</span>
          </div>
        ))}
        {!isLoading && logs?.length === 0 && (
          <div className="py-16 text-center text-slate-500">No logs found</div>
        )}
      </div>
    </div>
  )
}
