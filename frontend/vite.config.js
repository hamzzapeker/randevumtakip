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
export default defineConfig(({ command, mode }) => {
  // İletişim numaraları ortam değişkenlerinden gelir (src/brand.js); derlemede boşsa uyar
  if (command === 'build') {
    const env = loadEnv(mode, process.cwd())
    if (!env.VITE_CONTACT_PHONE && !env.VITE_CONTACT_WHATSAPP) {
      console.warn(
        '\n[iletişim] VITE_CONTACT_PHONE ve VITE_CONTACT_WHATSAPP boş: WhatsApp / "Bizi ara" düğmeleri görünmeyecek.' +
          '\n           frontend/.env.local (sadece tanıtım için .env.landing.local) dosyasını doldur.\n',
      )
    }
  }

  return { plugins: mode === 'landing' ? [react(), landingEntry()] : [react()] }
})
