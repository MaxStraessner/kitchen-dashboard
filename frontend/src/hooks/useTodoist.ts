import { useCallback, useEffect, useRef, useState } from 'react'

import { todoistApi } from '../services/api'
import type { TodoistOverview } from '../types/api'

export function useTodoist() {
  const [data, setData] = useState<TodoistOverview | null>(null)
  const [offline, setOffline] = useState(false)
  const version = useRef(0)
  const refresh = useCallback(async () => {
    const current = ++version.current
    try {
      const response = await todoistApi.overview()
      if (current === version.current && Array.isArray(response.tasks)) {
        setData(response)
        setOffline(false)
      }
    } catch {
      if (current === version.current) setOffline(true)
    }
  }, [])
  useEffect(() => {
    void refresh()
    const visible = () => {
      if (!document.hidden) void refresh()
    }
    const timer = window.setInterval(visible, 15000)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [refresh])
  return { data, refresh, offline }
}
