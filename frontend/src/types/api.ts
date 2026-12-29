export interface ProviderMeta {
  updated_at: string
  stale: boolean
  demo_mode: boolean
}

export interface WeatherData {
  location: string
  temperature: number
  condition: string
  weather_code: number
  icon: string
  is_day: boolean
  wind_speed: number
  precipitation_probability: number
  high: number
  low: number
  observed_at: string
  forecast: WeatherForecastDay[]
}

export interface WeatherForecastDay {
  date: string
  condition: string
  weather_code: number
  icon: string
  precipitation_probability: number
  high: number
  low: number
}

export interface WeatherResponse {
  data: WeatherData
  meta: ProviderMeta
}

export interface CalendarEvent {
  id: string
  calendarId: string
  calendarName: string
  title: string
  start: string
  end: string
  allDay: boolean
  location: string | null
  description: string | null
  color: string
  source: string
  lastModified: string | null
  cancelled: boolean
  stale: boolean
}

export interface CalendarSource {
  id: string
  name: string
  color: string
  category: string | null
  stale: boolean
  last_success_at: string | null
}

export interface CalendarResponse {
  events: CalendarEvent[]
  sources: CalendarSource[]
  hidden_event_count: number
  meta: ProviderMeta
}

export type CalendarView = 'day' | 'week' | 'month' | 'agenda'
export interface CalendarSelection {
  view: CalendarView
  anchor: string | null
}

export interface TodoistOverview {
  enabled: boolean
  connected: boolean
  writable: boolean
  project: string | null
  tasks: { id: string; title: string; owner: string; editable: boolean }[]
  unavailable: boolean
}

export interface DashboardResponse {
  weather: WeatherResponse
  calendar: CalendarResponse
  meta: ProviderMeta
}

export interface Task {
  id: string
  title: string
  completed: boolean
  createdAt: string
  updatedAt: string
  completedAt: string | null
  sortOrder: number
}

export interface TaskListResponse {
  tasks: Task[]
}

export interface Photo {
  id: string
  uploaderUserId: string
  uploaderDisplayName: string
  originalName: string
  originalMimeType: string
  mimeType: string
  originalFileSize: number
  fileSize: number
  width: number
  height: number
  uploadedAt: string
  imageUrl: string
  thumbnailUrl: string
  canDelete: boolean
}

export interface PhotoListResponse {
  photos: Photo[]
}

export type BringState =
  | 'ok'
  | 'disabled'
  | 'configuration_missing'
  | 'authentication_failed'
  | 'rate_limited'
  | 'unavailable'

export interface BringItem {
  id: string
  name: string
  specification: string
  position: number
}

export interface BringItemsResponse {
  items: BringItem[]
  configured: boolean
  available: boolean
  stale: boolean
  status: BringState
  last_successful_sync_at: string | null
  revision: number
}

export interface CameraModeStatus {
  active: boolean
  expiresAt: string | null
  streamUrl: string
  revision: number
}

export interface CameraModeEvent extends CameraModeStatus {
  type: 'camera_mode_changed'
}

export interface MealPlan {
  id: string
  originalName: string
  width: number
  height: number
  uploadedAt: string
  imageUrl: string
  thumbnailUrl: string
}

export interface CurrentMealPlanResponse {
  plan: MealPlan | null
}
