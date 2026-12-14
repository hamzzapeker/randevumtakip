import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './App.css'
import LandingPage from './LandingPage.jsx'

// "Sadece tanıtım" derlemesinin giriş noktası (vite.config.js, --mode landing).
// Adres ne olursa olsun (/admin, /platform-admin, /isletme-adi) tanıtım sayfası açılır.
// Backend'e istek atan hiçbir şey yok: işletme manifesti, uygulama yardımcısı
// (service worker) ve panel / müşteri sayfası kodu bu derlemeye girmez.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LandingPage />
  </StrictMode>,
)
