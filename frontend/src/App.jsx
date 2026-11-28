import './App.css';
import AdminAppointments from './AdminAppointments.jsx';
import PlatformAdmin from './PlatformAdmin.jsx';
import CustomerBooking from './CustomerBooking.jsx';
import LandingPage from './LandingPage.jsx';

// Adrese göre hangi sayfanın açılacağına karar verir:
//   /                -> tanıtım sitesi
//   /admin           -> işletme paneli
//   /platform-admin  -> platform paneli
//   /isletme-adresi  -> o işletmenin müşteri randevu sayfası
//
// (Eski deneme sayfası ve onun kullandığı "bütün işletmeleri listele"
// isteği kaldırıldı; o liste artık yalnızca platform yöneticisine açık.)
function App() {
  const path = window.location.pathname;

  if (path === '/admin') {
    return <AdminAppointments />;
  }

  if (path === '/platform-admin') {
    return <PlatformAdmin />;
  }

  const businessSlug = path.split('/').filter(Boolean)[0];

  if (businessSlug) {
    return <CustomerBooking slug={businessSlug} />;
  }

  return <LandingPage />;
}

export default App;
