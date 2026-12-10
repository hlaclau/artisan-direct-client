import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AdminRoute } from './components/AdminRoute'
import { Header } from './components/Header'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthProvider'
import { AdminPage } from './pages/AdminPage'
import { ArtisanProfilePage } from './pages/ArtisanProfilePage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { AccountPage } from './pages/AccountPage'
import { DoomEasterEgg } from './components/DoomEasterEgg'

function AppHeader() {
  // The landing page ships its own navigation
  const { pathname } = useLocation()
  return pathname === '/' ? null : <Header />
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppHeader />
        <DoomEasterEgg />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <AccountPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profil-artisan"
            element={
              <ProtectedRoute>
                <ArtisanProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <AdminRoute>
                <AdminPage />
              </AdminRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
