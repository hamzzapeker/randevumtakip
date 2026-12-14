import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// "Sadece tanıtım" modu (--mode landing): sayfa src/main.jsx yerine
// src/landing-main.jsx ile açılır. Böylece panel, müşteri sayfası ve
// backend'e istek atan kod bu derlemeye hiç girmez. Diğer modlar değişmez.
function landingEntry() {
  return {
    name: 'landing-entry',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace('/src/main.jsx', '/src/landing-main.jsx'),
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  if (mode !== 'landing') {
    return { plugins: [react()] }
  }

  const env = loadEnv(mode, process.cwd())
  if (!env.VITE_CONTACT_PHONE && !env.VITE_CONTACT_WHATSAPP) {
    console.warn(
      '\n[landing] VITE_CONTACT_PHONE ve VITE_CONTACT_WHATSAPP boş: iletişim düğmeleri görünmeyecek.' +
        '\n          frontend/.env.landing.local dosyasını doldur (örnek: .env.landing.local.example).\n',
    )
  }

  return { plugins: [react(), landingEntry()] }
})
