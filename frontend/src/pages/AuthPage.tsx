import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, Mail, Lock, User } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'

interface FormData {
  email: string
  password: string
  full_name?: string
}

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const { register: formRegister, handleSubmit, formState: { isSubmitting } } = useForm<FormData>()

  const onSubmit = async (data: FormData) => {
    setError('')
    try {
      if (mode === 'login') {
        await login(data.email, data.password)
      } else {
        await register(data.email, data.password, data.full_name || '')
      }
      navigate('/')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } }
      setError(axiosErr.response?.data?.detail || 'Authentication failed')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-950 p-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary-900/20 via-surface-950 to-surface-950" />
      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600/20">
            <Activity className="h-7 w-7 text-primary-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">ServerPulse</h1>
          <p className="mt-1 text-sm text-slate-400">
            {mode === 'login' ? 'Sign in to your monitoring dashboard' : 'Create your account'}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="rounded-2xl border border-slate-800 bg-surface-900/80 p-8 backdrop-blur-sm">
          {error && (
            <div className="mb-4 rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-400">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div className="mb-4">
              <label className="mb-1.5 block text-sm font-medium text-slate-300">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  {...formRegister('full_name', { required: true })}
                  className="w-full rounded-lg border border-slate-700 bg-surface-800 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  placeholder="John Doe"
                />
              </div>
            </div>
          )}

          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-medium text-slate-300">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                {...formRegister('email', { required: true })}
                type="email"
                className="w-full rounded-lg border border-slate-700 bg-surface-800 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                placeholder="you@company.com"
              />
            </div>
          </div>

          <div className="mb-6">
            <label className="mb-1.5 block text-sm font-medium text-slate-300">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                {...formRegister('password', { required: true, minLength: 8 })}
                type="password"
                className="w-full rounded-lg border border-slate-700 bg-surface-800 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-primary-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-500 disabled:opacity-50"
          >
            {isSubmitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>

          <p className="mt-4 text-center text-sm text-slate-400">
            {mode === 'login' ? (
              <>Don't have an account? <Link to="/register" className="text-primary-400 hover:text-primary-300">Sign up</Link></>
            ) : (
              <>Already have an account? <Link to="/login" className="text-primary-400 hover:text-primary-300">Sign in</Link></>
            )}
          </p>

          {mode === 'login' && (
            <p className="mt-2 text-center">
              <Link to="/forgot-password" className="text-xs text-slate-500 hover:text-slate-400">Forgot password?</Link>
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
