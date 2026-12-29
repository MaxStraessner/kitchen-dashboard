import { useCallback, useEffect, useRef, useState } from 'react'

import { dashboardApi } from '../../services/api'
import type { CalendarSelection } from '../../types/api'

export function useCalendarDisplay(remote: boolean) {
  const [selection, setSelection] = useState<CalendarSelection>({
    view: remote ? 'day' : 'agenda',
    anchor: null,
  })
  const [message, setMessage] = useState<'success' | 'error' | null>(null)
  const [saving, setSaving] = useState(false)
  const revision = useRef(0)
  const sending = useRef(false)
  const queue = useRef<CalendarSelection | null>(null)

  useEffect(() => {
    if (remote) return
    const controller = new AbortController()
    async function read() {
      if (sending.current || document.hidden) return
      const version = ++revision.current
      try {
        const value = await dashboardApi.getDisplay(controller.signal)
        if (
          !controller.signal.aborted &&
          version === revision.current &&
          ['day', 'week', 'month', 'agenda'].includes(value.view)
        ) {
          setSelection(value)
        }
      } catch {
        // Keep the last working view during an outage.
      }
    }
    void read()
    const refresh = () => void read()
    const timer = window.setInterval(refresh, 4000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [remote])

  const send = useCallback(
    async (next: CalendarSelection) => {
      ++revision.current
      queue.current = next
      if (sending.current) return
      sending.current = true
      setSaving(true)
      while (queue.current) {
        const choice = queue.current
        queue.current = null
        try {
          await dashboardApi.setDisplay(choice)
          setMessage(remote ? 'success' : null)
        } catch {
          setMessage('error')
        }
      }
      sending.current = false
      setSaving(false)
    },
    [remote],
  )
  function choose(next: CalendarSelection) {
    setMessage(null)
    setSelection(next)
    if (!remote) void send(next)
  }
  return { selection, choose, message, saving, show: () => void send(selection) }
}
