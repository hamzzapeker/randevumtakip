// Müşteri telefon doğrulaması: SMS kodunu Google (Firebase) gönderir.
//
// Ayarlar yalnızca çevre değişkenlerinden gelir (frontend/.env.local ya da
// .env.production). Biri bile eksikse Firebase kapalıdır ve eski akış
// (kod sunucu konsoluna yazılır) çalışır.
//
// Firebase kütüphanesi yalnızca müşteri kod istediğinde yüklenir; yönetim
// paneli ve tanıtım sayfası bundan etkilenmez.

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseEnabled = Object.values(config).every(
  (value) => typeof value === 'string' && value.trim() !== ''
);

let modulesPromise = null;
let auth = null;
let verifier = null;

async function loadAuth() {
  if (!modulesPromise) {
    modulesPromise = Promise.all([import('firebase/app'), import('firebase/auth')]);
  }

  const [appModule, authModule] = await modulesPromise;

  if (!auth) {
    const app = appModule.getApps().length
      ? appModule.getApp()
      : appModule.initializeApp(config);

    auth = authModule.getAuth(app);
    auth.languageCode = 'tr';
  }

  return { auth, authModule };
}

// Görünmez robot kontrolü için sayfada bir kutu (React dışında, böylece
// telefon ve kod ekranları arasında geçişte kaybolmaz). Her yeni kontrol
// için kutu sıfırdan oluşturulur; Google aynı kutuyu ikinci kez kullanmaz.
function freshRecaptchaContainer() {
  document.getElementById('rt-recaptcha')?.remove();

  const element = document.createElement('div');
  element.id = 'rt-recaptcha';
  document.body.appendChild(element);

  return element;
}

function resetVerifier() {
  try {
    verifier?.clear();
  } catch {
    // zaten temizlenmiş
  }

  verifier = null;
  document.getElementById('rt-recaptcha')?.remove();
}

// Kodu gönderir. Dönen nesne kodu doğrulamak için saklanır.
export async function sendFirebaseCode(phoneE164) {
  const { auth: currentAuth, authModule } = await loadAuth();

  if (!verifier) {
    verifier = new authModule.RecaptchaVerifier(currentAuth, freshRecaptchaContainer(), {
      size: 'invisible',
    });
  }

  try {
    return await authModule.signInWithPhoneNumber(currentAuth, phoneE164, verifier);
  } catch (error) {
    // Hata sonrası robot kontrolü yeniden kurulmalı
    resetVerifier();
    throw error;
  }
}

// Kodu Google'a doğrulatır ve sunucuya gönderilecek kimlik belgesini döndürür.
// Firebase tarafındaki oturum hemen kapatılır; asıl oturumu bizim sunucu açar.
export async function confirmFirebaseCode(confirmation, code) {
  const { auth: currentAuth, authModule } = await loadAuth();
  const credential = await confirmation.confirm(code);
  const idToken = await credential.user.getIdToken();

  authModule.signOut(currentAuth).catch(() => {});

  return idToken;
}

// Firebase hata kodlarını müşterinin anlayacağı Türkçe mesajlara çevirir
export function firebaseErrorMessage(error) {
  const code = error?.code || '';

  switch (code) {
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return 'Telefon numarası geçersiz. Lütfen kontrol et.';
    case 'auth/too-many-requests':
      return 'Çok fazla deneme yapıldı. Lütfen bir süre sonra tekrar dene.';
    case 'auth/quota-exceeded':
      return 'Şu anda kod gönderilemiyor. Lütfen biraz sonra tekrar dene.';
    case 'auth/invalid-verification-code':
      return 'Kod hatalı. Lütfen kontrol edip tekrar yaz.';
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'Kodun süresi doldu. Lütfen yeni kod iste.';
    case 'auth/captcha-check-failed':
      return 'Güvenlik kontrolü tamamlanamadı. Sayfayı yenileyip tekrar dene.';
    case 'auth/network-request-failed':
      return 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.';
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
    case 'auth/billing-not-enabled':
    case 'auth/invalid-api-key':
    case 'auth/invalid-app-credential':
      // Kurulum hatası: geliştirici için konsola ayrıntı yaz
      console.error('Firebase kurulum hatası:', code, error);
      return 'Doğrulama şu anda kullanılamıyor. Lütfen işletmeyle iletişime geç.';
    default:
      console.error('Firebase hatası:', error);
      return 'Kod gönderilemedi. Lütfen biraz sonra tekrar dene.';
  }
}
