import { useEffect, useState } from 'react';
import API_BASE_URL from './api.js';

// Müşteri sayfası: "Hatırlatmayı bildirim olarak al" (ücretsiz).
// - Android / bilgisayar: izin vermek yeterli.
// - iPhone: önce sayfanın ana ekrana eklenmesi gerekiyor (Apple kuralı).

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

function CustomerPushCard({ businessId, sendJson, onSessionExpired }) {
  const [support] = useState(detectSupport);
  const [state, setState] = useState('checking'); // checking | off | on | denied
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const baseUrl = `${API_BASE_URL}/businesses/${businessId}/customer-push`;

  useEffect(() => {
    if (support !== 'supported') return undefined;

    let cancelled = false;

    async function check() {
      try {
        if (Notification.permission === 'denied') {
          if (!cancelled) setState('denied');
          return;
        }

        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();

        if (cancelled) return;

        if (subscription && Notification.permission === 'granted') {
          setState('on');
          // Sunucudaki kaydı tazele (giriş yapan müşteri değişmiş olabilir)
          sendJson(`${baseUrl}/subscribe`, 'POST', subscription.toJSON()).catch(() => {});
        } else {
          setState('off');
        }
      } catch {
        if (!cancelled) setState('off');
      }
    }

    check();

    return () => {
      cancelled = true;
    };
    // sendJson her çizimde yeniden oluşuyor; yalnızca işletme değişince kontrol et
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [support, baseUrl]);

  async function enable() {
    setBusy(true);
    setError('');

    try {
      const permission = await Notification.requestPermission();

      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'off');
        return;
      }

      const keyResponse = await fetch(`${baseUrl}/public-key`);
      if (!keyResponse.ok) throw new Error('Bildirim şu anda açılamadı.');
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
        const old = await registration.pushManager.getSubscription();
        if (old) await old.unsubscribe();
        subscription = await registration.pushManager.subscribe(options);
      }

      const result = await sendJson(`${baseUrl}/subscribe`, 'POST', subscription.toJSON());

      if (result.status === 401) {
        onSessionExpired?.();
        return;
      }

      if (!result.ok) {
        throw new Error(result.data.error || 'Bildirim şu anda açılamadı.');
      }

      setState('on');
    } catch (enableError) {
      setError(enableError.message || 'Bildirim şu anda açılamadı.');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError('');

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        await sendJson(`${baseUrl}/unsubscribe`, 'POST', { endpoint: subscription.endpoint });
      }

      setState('off');
    } catch {
      setError('Bildirim kapatılamadı.');
    } finally {
      setBusy(false);
    }
  }

  if (support === 'unsupported') return null;

  return (
    <div className={`cb-push${state === 'on' ? ' is-on' : ''}`}>
      <div className="cb-push__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path
            d="M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16l-2-2zM10 21h4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="cb-push__body">
        {support === 'ios-needs-install' ? (
          <>
            <strong>Randevunu unutma</strong>
            <p>
              Hatırlatma bildirimi için bu sayfayı ana ekranına ekle: alttaki{' '}
              <b>Paylaş</b> düğmesine, sonra <b>“Ana Ekrana Ekle”</b>ye dokun.
              Ana ekrandaki simgeden açıp bildirimleri aç.
            </p>
          </>
        ) : state === 'on' ? (
          <>
            <strong>Bildirimler açık</strong>
            <p>Randevundan önce ve randevun değişirse bu telefona haber vereceğiz.</p>
            <button type="button" className="cb-push__link" onClick={disable} disabled={busy}>
              Kapat
            </button>
          </>
        ) : state === 'denied' ? (
          <>
            <strong>Bildirimler engellenmiş</strong>
            <p>
              Hatırlatma almak için tarayıcı ayarlarından bu siteye bildirim izni ver.
            </p>
          </>
        ) : (
          <>
            <strong>Randevunu unutma</strong>
            <p>Randevundan önce ve randevun değişirse bu telefona ücretsiz bildirim gönderelim.</p>
            {error && <p className="cb-push__error">{error}</p>}
            <button
              type="button"
              className="cb-button cb-push__button"
              onClick={enable}
              disabled={busy || state === 'checking'}
            >
              {busy ? 'Açılıyor…' : 'Bildirimleri aç'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default CustomerPushCard;
