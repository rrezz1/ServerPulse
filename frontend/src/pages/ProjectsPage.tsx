import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, FolderKanban, Server, Globe, Bell } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { projectsApi } from '../services/api'
import type { Project } from '../types'

export default function ProjectsPage() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list().then(r => r.data),
  })

  const createMutation = useMutation({
    mutationFn: () => projectsApi.create({ name, description: description || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      setShowForm(false)
      setName('')
      setDescription('')
    },
  })

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Projects</h1>
          <p className="mt-1 text-sm text-slate-400">Organize your monitoring resources</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-500"
        >
          <Plus className="h-4 w-4" /> New Project
        </button>
      </div>

      {showForm && (
        <div className="mb-6 rounded-xl border border-slate-800 bg-surface-900 p-6">
          <h3 className="mb-4 text-lg font-semibold text-white">Create Project</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Project name"
              className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white focus:border-primary-500 focus:outline-none"
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional)"
              className="rounded-lg border border-slate-700 bg-surface-800 px-4 py-2.5 text-sm text-white focus:border-primary-500 focus:outline-none"
            />
          </div>
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => createMutation.mutate()}
              disabled={!name || createMutation.isPending}
              className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-500 disabled:opacity-50"
            >
              Create
            </button>
            <button onClick={() => setShowForm(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-400 hover:text-white">
              Cancel
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex h-32 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects?.map((project) => (
            <Link
              key={project.id}
              to={`/projects/${project.id}`}
              className="group rounded-xl border border-slate-800 bg-surface-900 p-6 transition-all hover:border-primary-500/50 hover:shadow-lg hover:shadow-primary-500/5"
            >
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-lg bg-primary-600/20 p-2.5">
                  <FolderKanban className="h-5 w-5 text-primary-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-white group-hover:text-primary-400">{project.name}</h3>
                  {project.description && <p className="text-xs text-slate-500">{project.description}</p>}
                </div>
              </div>
              <div className="flex gap-4 text-sm text-slate-400">
                <span className="flex items-center gap-1"><Server className="h-3.5 w-3.5" /> {project.server_count}</span>
                <span className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" /> {project.api_count}</span>
                <span className="flex items-center gap-1"><Bell className="h-3.5 w-3.5" /> {project.active_alerts}</span>
              </div>
            </Link>
          ))}
          {projects?.length === 0 && (
            <div className="col-span-full py-16 text-center text-slate-500">
              <FolderKanban className="mx-auto mb-3 h-12 w-12 opacity-50" />
              <p>No projects yet. Create your first monitoring project.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
