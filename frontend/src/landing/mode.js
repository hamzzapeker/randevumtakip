// "Sadece tanıtım" derleme modu: npm run build -- --mode landing
// (frontend/.env.landing içinde VITE_LANDING_ONLY=true).
// Backend sunucusu yokken yalnızca tanıtım sayfasını yayınlamak içindir:
// her adres tanıtım sayfasını açar, backend'e istek gitmez, "Panele gir"
// bağlantıları gizlenir, başvuru formu yerine WhatsApp / telefon kutusu çıkar.
//
// Değer derleme sırasında sabitlenir; normal derlemede bu moda ait kod
// paketten tamamen çıkar.
export const LANDING_ONLY = import.meta.env.VITE_LANDING_ONLY === 'true';
