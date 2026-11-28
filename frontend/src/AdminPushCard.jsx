import { useEffect, useState } from 'react';
import API_BASE_URL from './api.js';

// İşletme paneli: "Bu cihazda bildirim al" (ücretsiz anlık bildirim).
// Yeni online randevu ya da müşteri iptali olunca bu cihaza bildirim gelir.

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = window.atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

function detectSupport() {
  if (typeof window === 'undefined') return 'unsupported';

  const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  const supported =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  if (isIos && !standalone) return 'ios-needs-install';
  if (!supported) return 'unsupported';
  return 'supported';
}

function AdminPushCard({ businessId, adminFetch }) {
  const [support] = useState(detectSupport);
  const [subscribed, setSubscribed] = useState(false);
  const [permission, setPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const baseUrl = `${API_BASE_URL}/businesses/${businessId}/push`;

  // Açılışta: bu cihaz zaten kayıtlı mı? Kayıtlıysa sunucuyla eşitle.
  useEffect(() => {
    if (support !== 'supported') return undefined;

    let cancelled = false;

    async function check() {
      try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();

        if (cancelled) return;
        setSubscribed(Boolean(subscription));

        if (subscription) {
          await adminFetch(`${baseUrl}/subscribe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(subscription.toJSON()),
          });
        }
      } catch {
        // Sessizce geç: kullanıcı düğmeyle tekrar deneyebilir
      }
    }

    check();

    return () => {
      cancelled = true;
    };
  }, [support, adminFetch, baseUrl]);

  async function enable() {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result !== 'granted') {
        throw new Error(
          'Bildirim izni verilmedi. Tarayıcının adres çubuğundaki kilit simgesinden izin verebilirsin.'
        );
      }

      const keyResponse = await adminFetch(`${baseUrl}/public-key`);
      if (!keyResponse.ok) throw new Error('Bildirim anahtarı alınamadı.');
      const { publicKey } = await keyResponse.json();

      const registration = await navigator.serviceWorker.ready;
      const options = {
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      };

      let subscription;

      try {
        subscription = await registration.pushManager.subscribe(options);
      } catch {
        // Eski bir anahtarla kalmış kayıt varsa temizleyip tekrar dene
        const old = await registration.pushManager.getSubscription();
        if (old) await old.unsubscribe();
        subscription = await registration.pushManager.subscribe(options);
      }

      const response = await adminFetch(`${baseUrl}/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription.toJSON()),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || data.message || 'Bildirimler açılamadı.');

      setSubscribed(true);
      setMessage('Bu cihazda bildirimler açıldı. İstersen bir deneme bildirimi gönder.');
    } catch (enableError) {
      setError(enableError.message || 'Bildirimler açılamadı.');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        await adminFetch(`${baseUrl}/unsubscribe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }

      setSubscribed(false);
      setMessage('Bu cihazda bildirimler kapatıldı.');
    } catch (disableError) {
      setError(disableError.message || 'Bildirimler kapatılamadı.');
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const response = await adminFetch(`${baseUrl}/test`, { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || data.message || 'Deneme gönderilemedi.');
      setMessage(`${data.message} Birkaç saniye içinde gelmesi gerekir.`);
    } catch (testError) {
      setError(testError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ap-card">
      <h2 className="ap-card__title">Bu cihazda bildirim al</h2>
      <p className="ap-card__desc">
        Müşteri online randevu aldığında ya da iptal ettiğinde bu cihaza anında
        bildirim gelir. Ücretsizdir; SMS harcamaz.
      </p>

      {support === 'ios-needs-install' && (
        <div className="ap-notice" role="status">
          iPhone’da bildirim için önce paneli ana ekrana ekle: Safari’de Paylaş
          düğmesine, sonra “Ana Ekrana Ekle”ye dokun. Ardından ana ekrandaki
          RandevumTakip simgesinden açıp bu düğmeye bas.
        </div>
      )}

      {support === 'unsupported' && (
        <div className="ap-notice" role="status">
          Bu tarayıcı anlık bildirimleri desteklemiyor. Chrome, Edge, Firefox ya da
          Safari’nin güncel sürümünü kullanabilirsin.
        </div>
      )}

      {support === 'supported' && (
        <>
          <p className="ap-push__status">
            Durum:{' '}
            <strong>
              {subscribed
                ? 'Açık'
                : permission === 'denied'
                  ? 'Tarayıcıda engellenmiş'
                  : 'Kapalı'}
            </strong>
          </p>

          {permission === 'denied' && !subscribed && (
            <p className="ap-hint">
              Bu sitenin bildirimleri tarayıcıda engellenmiş. Adres çubuğundaki kilit
              simgesine tıklayıp “Bildirimler” iznini aç, sonra sayfayı yenile.
            </p>
          )}

          {error && (
            <p className="ap-alert" role="alert">
              {error}
            </p>
          )}

          {message && (
            <div className="ap-flash" role="status">
              {message}
            </div>
          )}

          <div className="ap-settings__actions ap-push__actions">
            {subscribed ? (
              <>
                <button type="button" className="ap-btn ap-btn--ghost" onClick={disable} disabled={busy}>
                  Bu cihazda kapat
                </button>
                <button type="button" className="ap-btn" onClick={sendTest} disabled={busy}>
                  {busy ? 'Gönderiliyor…' : 'Deneme bildirimi gönder'}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="ap-btn ap-btn--lg"
                onClick={enable}
                disabled={busy || permission === 'denied'}
              >
                {busy ? 'Açılıyor…' : 'Bildirimleri aç'}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default AdminPushCard;
