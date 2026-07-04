import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Server, Globe, Bell, FileText, BarChart3,
  FolderKanban, LogOut, Moon, Sun, Activity, ChevronLeft, ChevronRight,
} from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import { useQuery } from '@tanstack/react-query'
import { notificationsApi } from '../services/api'
import { useState } from 'react'

const navItems = [
  { path: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/projects', icon: FolderKanban, label: 'Projects' },
  { path: '/servers', icon: Server, label: 'Servers' },
  { path: '/apis', icon: Globe, label: 'APIs' },
  { path: '/alerts', icon: Bell, label: 'Alerts' },
  { path: '/notifications', icon: Activity, label: 'Notifications' },
  { path: '/logs', icon: FileText, label: 'Logs' },
  { path: '/analytics', icon: BarChart3, label: 'Analytics' },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [collapsed, setCollapsed] = useState(false)

  const { data: unreadData } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: () => notificationsApi.unreadCount().then(r => r.data),
    refetchInterval: 30000,
  })

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className={clsx(
        'flex flex-col border-r border-slate-800 bg-surface-900 transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}>
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <Activity className="h-6 w-6 text-primary-500" />
              <span className="text-lg font-bold text-white">ServerPulse</span>
            </div>
          )}
          <button onClick={() => setCollapsed(!collapsed)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map(({ path, icon: Icon, label }) => {
            const isActive = location.pathname === path || (path !== '/' && location.pathname.startsWith(path))
            return (
              <Link
                key={path}
                to={path}
                className={clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary-600/20 text-primary-400'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span>{label}</span>}
                {!collapsed && label === 'Notifications' && unreadData?.count > 0 && (
                  <span className="ml-auto rounded-full bg-red-500 px-1.5 py-0.5 text-xs text-white">
                    {unreadData.count}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-slate-800 p-3 space-y-1">
          <button onClick={toggleTheme} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-400 hover:bg-slate-800 hover:text-white">
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            {!collapsed && <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
          </button>
          {!collapsed && user && (
            <div className="flex items-center gap-3 rounded-lg px-3 py-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">
                {user.full_name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 truncate">
                <p className="text-sm font-medium text-white truncate">{user.full_name}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
            </div>
          )}
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-400 hover:bg-red-500/10 hover:text-red-400">
            <LogOut className="h-5 w-5" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        <div className="p-6 lg:p-8">{children}</div>
      </main>
    </div>
  )
}
