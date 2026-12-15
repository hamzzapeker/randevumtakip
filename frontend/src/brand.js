// Ürünün görünen adı ve iletişim bilgileri.
const BRAND = {
  name: 'RandevumTakip',
  initials: 'RT',

  // Tanıtım sitesindeki "Bizi ara" ve "WhatsApp" düğmeleri için.
  // Numaralar koda yazılmaz; derleme sırasında ortam değişkenlerinden gelir:
  //   VITE_CONTACT_PHONE, VITE_CONTACT_WHATSAPP (örn. +905551234567)
  // Yerelde frontend/.env.local (ve "sadece tanıtım" için .env.landing.local);
  // ikisi de git'e girmez. Boş kalan düğme görünmez.
  phone: import.meta.env.VITE_CONTACT_PHONE || '',
  whatsapp: import.meta.env.VITE_CONTACT_WHATSAPP || '',
};

export default BRAND;
