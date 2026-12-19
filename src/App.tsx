import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import { AuthScreen, Dashboard } from './screens'

function AppRoutes() {
  const { user } = useAuth()
  const { hash, search } = useLocation()
  const failedConfirmation = [hash, search].some(part =>
    new URLSearchParams(part.slice(1)).has('error')
  )
  if (user) {
    return (
      <Routes>
        <Route path="/dashboard" element={<Dashboard key={user.id} />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    )
  }
  return (
    <>
      {failedConfirmation && <p role="alert" className="p-3 text-center">
        This confirmation link is invalid or expired. Try the latest link in your email.
      </p>}
      <Routes>
        <Route path="/login" element={<AuthScreen mode="login" />} />
        <Route path="/signup" element={<AuthScreen mode="signup" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </>
  )
}

export function App() {
  return <AuthProvider><AppRoutes /></AuthProvider>
}
