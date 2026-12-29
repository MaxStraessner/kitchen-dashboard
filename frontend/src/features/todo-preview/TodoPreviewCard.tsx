import { Circle, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Card } from '../../components/Card'
import { usePreviewCapacity } from '../../hooks/usePreviewCapacity'
import { useTasks } from '../../hooks/useTasks'
import { useTodoist } from '../../hooks/useTodoist'

export function TodoPreviewCard() {
  const { tasks, loading } = useTasks()
  const { data, offline } = useTodoist()
  const openTasks = [
    ...(data?.tasks ?? []).map((task, i) => ({
      id: 'todoist-' + task.id + '-' + String(i),
      title: task.title,
      label: task.owner,
    })),
    ...tasks.filter((task) => !task.completed).map((task) => ({ ...task, label: 'Offen' })),
  ]
  const { ref, capacity } = usePreviewCapacity(openTasks.length, 44, 3)
  return (
    <Card className="list-card" aria-labelledby="todo-title">
      <header className="list-header">
        <div>
          <div className="card-eyebrow">
            <Sparkles aria-hidden="true" />{' '}
            {offline || data?.unavailable ? 'Todoist nicht aktuell' : 'Heute im Blick'}
          </div>
          <h2 id="todo-title">
            <Link to="/settings/tasks">Aufgaben</Link>
          </h2>
        </div>
        <span className="count-badge">{openTasks.length} offen</span>
      </header>
      <div className="task-list" ref={ref} aria-busy={loading}>
        {!loading && openTasks.length === 0 && <p className="task-empty">Keine offenen Aufgaben</p>}
        {openTasks.slice(0, capacity).map((task) => (
          <div className="task-row task-row--display" key={task.id}>
            <span className="task-status-icon" aria-hidden="true">
              <Circle />
            </span>
            <strong>{task.title}</strong>
            <span>{task.label}</span>
          </div>
        ))}
        {openTasks.length > capacity && (
          <Link className="preview-more" to="/settings/tasks">
            + {openTasks.length - capacity} weitere · Alle anzeigen
          </Link>
        )}
      </div>
    </Card>
  )
}
