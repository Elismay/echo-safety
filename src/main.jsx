import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './i18n/index.js'
import { AuthProvider } from './context/AuthContext.jsx'
import { NotificationsProvider } from './context/NotificationsContext.jsx'
import { VolunteersProvider } from './context/VolunteersContext.jsx'
import './styles/globals.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <NotificationsProvider>
        <VolunteersProvider>
          <App />
        </VolunteersProvider>
      </NotificationsProvider>
    </AuthProvider>
  </StrictMode>,
)