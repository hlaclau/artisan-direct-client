import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AdminRoute } from './components/AdminRoute'
import { Header } from './components/Header'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthProvider'
import { AdminPage } from './pages/AdminPage'
import { ArtisanProfilePage } from './pages/ArtisanProfilePage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'
import { InterventionsPage } from './pages/InterventionsPage'
import { LoginPage } from './pages/LoginPage'
import { NewInterventionPage } from './pages/NewInterventionPage'
import { RegisterPage } from './pages/RegisterPage'
import { SendInterventionPage } from './pages/SendInterventionPage'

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
            path="/profil-artisan"
            element={
              <ProtectedRoute>
                <ArtisanProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/demandes"
            element={
              <ProtectedRoute>
                <InterventionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/demandes/nouvelle"
            element={
              <ProtectedRoute>
                <NewInterventionPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/demandes/:id/envoyer"
            element={
              <ProtectedRoute>
                <SendInterventionPage />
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
