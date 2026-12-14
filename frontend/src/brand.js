import { LANDING_ONLY } from './landing/mode.js';

// Ürünün görünen adı ve iletişim bilgileri.
// İsim ya da numara değişirse yalnızca burayı değiştirmek yeter.
const BRAND = {
  name: 'RandevumTakip',
  initials: 'RT',

  // Tanıtım sitesindeki "Hemen ara" ve "WhatsApp'tan yaz" düğmeleri için.
  // Örnek: '+905321234567'. Boş bırakılırsa bu düğmeler görünmez.
  // "Sadece tanıtım" derlemesinde numaralar koddan değil ortam değişkenlerinden
  // gelir (frontend/.env.landing.local: VITE_CONTACT_PHONE, VITE_CONTACT_WHATSAPP).
  phone: LANDING_ONLY ? import.meta.env.VITE_CONTACT_PHONE || '' : '+905398842502',
  whatsapp: LANDING_ONLY ? import.meta.env.VITE_CONTACT_WHATSAPP || '' : '+905398842502',
};

export default BRAND;
