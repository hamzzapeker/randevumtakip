import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import API_BASE_URL from './api.js'

// --- Uygulama gibi kurulabilme (PWA) ---
// Uygulama kimliği yalnızca tanıtım sitesi ve yönetim panellerinde eklenir.
// İşletmelerin müşteri sayfaları (/deneme-berber gibi) şimdilik dahil değil;
// yoksa müşteri "Ana ekrana ekle" dediğinde işletme paneli açılırdı.
const path = window.location.pathname
const isAppPage = path === '/' || path === '/admin' || path === '/platform-admin'

// İşletmenin müşteri sayfası mı? (/deneme-berber gibi tek parçalı adres)
const slugMatch = path.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/)
const businessSlug = !isAppPage && slugMatch ? slugMatch[1] : null

function addHeadLink(rel, href) {
  const link = document.createElement('link')
  link.rel = rel
  link.href = href
  document.head.appendChild(link)
  return link
}

if (isAppPage) {
  addHeadLink('manifest', '/manifest.webmanifest?v=2')
} else if (businessSlug) {
  // Müşteri sayfası, işletmenin KENDİ adı ve baş harfli simgesiyle eklenir
  const appBase = `${API_BASE_URL}/public/app/${businessSlug}`
  addHeadLink('manifest', `${appBase}/manifest`)

  const appleIcon = document.querySelector('link[rel="apple-touch-icon"]')
  if (appleIcon) appleIcon.href = `${appBase}/icon/180?maskable=true`

  // iPhone'da ana ekrandaki ad
  fetch(`${appBase}/manifest`)
    .then((response) => (response.ok ? response.json() : null))
    .then((manifest) => {
      const title = document.querySelector('meta[name="apple-mobile-web-app-title"]')
      if (manifest && title) title.content = manifest.short_name || manifest.name
    })
    .catch(() => {})
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Uygulama yardımcısı yüklenemedi:', error)
    })
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
