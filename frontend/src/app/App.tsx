import { Navigate, Route, Routes } from 'react-router-dom'

import { DashboardPage } from '../pages/DashboardPage'
import { ControlPage, CalendarPage, ShoppingPage } from '../pages/ControlPage'
import { AdminRoute, LoginRoute, ProtectedRoute, SetupRoute } from '../auth/RouteGuards'
import { AccountPage } from '../pages/AccountPage'
import { LoginPage } from '../pages/LoginPage'
import { MealPlanPage } from '../pages/MealPlanPage'
import { PhotosPage } from '../pages/PhotosPage'
import { SettingsPage } from '../pages/SettingsPage'
import { TasksPage } from '../pages/TasksPage'
import { SetupPage } from '../pages/SetupPage'
import { UsersPage } from '../pages/UsersPage'

export function App() {
  return (
    <Routes>
      <Route
        path="/setup"
        element={
          <SetupRoute>
            <SetupPage />
          </SetupRoute>
        }
      />
      <Route
        path="/login"
        element={
          <LoginRoute>
            <LoginPage />
          </LoginRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            {typeof window.matchMedia === 'function' &&
            window.matchMedia('(max-width: 720px), (pointer: coarse) and (max-height: 500px)')
              .matches ? (
              <ControlPage />
            ) : (
              <DashboardPage />
            )}
          </ProtectedRoute>
        }
      />
      <Route
        path="/control"
        element={
          <ProtectedRoute>
            <ControlPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/calendar"
        element={
          <ProtectedRoute>
            <CalendarPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/shopping"
        element={
          <ProtectedRoute>
            <ShoppingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/account"
        element={
          <ProtectedRoute allowPasswordChange>
            <AccountPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings/tasks"
        element={
          <ProtectedRoute>
            <TasksPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings/photos"
        element={
          <ProtectedRoute>
            <PhotosPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings/meal-plan"
        element={
          <ProtectedRoute>
            <MealPlanPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings/users"
        element={
          <AdminRoute>
            <UsersPage />
          </AdminRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
