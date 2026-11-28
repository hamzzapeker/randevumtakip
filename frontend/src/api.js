// Backend adresi.
// - Geliştirirken: http://localhost:8080/api (varsayılan)
// - Canlıda: site ve backend aynı alan adında çalışır, adres "/api" olur.
//   Bunu derleme sırasında VITE_API_BASE_URL ile veririz (frontend/.env.production).
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

export default API_BASE_URL;
