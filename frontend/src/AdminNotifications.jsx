import { useCallback, useEffect, useState } from 'react';
import API_BASE_URL from './api.js';
import AdminPushCard from './AdminPushCard.jsx';

// İşletme paneli > İşletme ayarları altında:
// 1) Bildirim (SMS) ayarları  2) Gönderilen mesajların geçmişi

const TYPE_LABELS = {
  OTP: 'Doğrulama kodu',
  BOOKING_CONFIRMED: 'Randevu onayı',
  BOOKING_CANCELLED: 'İptal',
  BOOKING_RESCHEDULED: 'Saat değişikliği',
  REMINDER: 'Hatırlatma',
  OWNER_NEW_BOOKING: 'Sana: yeni randevu',
  OWNER_CANCELLED: 'Sana: iptal',
};

const STATUS_LABELS = {
  SENT: { text: 'Gönderildi', className: 'ap-pill ap-pill--booked' },
  FAILED: { text: 'Gönderilemedi', className: 'ap-pill ap-pill--cancelled' },
  PENDING: { text: 'Bekliyor', className: 'ap-pill ap-pill--done' },
};

const REMINDER_OPTIONS = [1, 2, 3, 4, 6, 12, 24, 48];

// "+905321234567" -> "0532 123 45 67"
function formatPhone(phone) {
  if (!phone || !phone.startsWith('+90') || phone.length !== 13) return phone || '';
  const d = phone.slice(3);
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}

function formatDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function AdminNotifications({ businessId, adminFetch }) {
  const [form, setForm] = useState(null);
  const [smsLive, setSmsLive] = useState(false);
  const [loadState, setLoadState] = useState('loading');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [history, setHistory] = useState({ state: 'idle', items: [] });
  const [historyOpen, setHistoryOpen] = useState(false);

  const settingsUrl = `${API_BASE_URL}/businesses/${businessId}/notification-settings`;
  const messagesUrl = `${API_BASE_URL}/businesses/${businessId}/sms-messages`;

  function applyResponse(data) {
    setForm({
      smsConfirmation: data.smsConfirmation,
      smsChanges: data.smsChanges,
      smsReminder: data.smsReminder,
      reminderHoursBefore: data.reminderHoursBefore,
      notifyOwner: data.notifyOwner,
      notifyPhone: data.notifyPhone ? formatPhone(data.notifyPhone) : '',
    });
    setSmsLive(Boolean(data.smsLive));
  }

  useEffect(() => {
    if (!businessId) return undefined;

    let cancelled = false;

    async function load() {
      try {
        const response = await adminFetch(settingsUrl);
        if (!response.ok) throw new Error('Bildirim ayarları yüklenemedi.');
        const data = await response.json();

        if (!cancelled) {
          applyResponse(data);
          setLoadState('ready');
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message);
          setLoadState('error');
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [businessId, adminFetch, settingsUrl]);

  const loadHistory = useCallback(async () => {
    setHistory({ state: 'loading', items: [] });

    try {
      const response = await adminFetch(messagesUrl);
      if (!response.ok) throw new Error();
      setHistory({ state: 'ready', items: await response.json() });
    } catch {
      setHistory({ state: 'error', items: [] });
    }
  }, [adminFetch, messagesUrl]);

  function toggleHistory() {
    const next = !historyOpen;
    setHistoryOpen(next);
    if (next) loadHistory();
  }

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setMessage('');
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const response = await adminFetch(settingsUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          reminderHoursBefore: Number(form.reminderHoursBefore),
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Ayarlar kaydedilemedi.');
      }

      applyResponse(data);
      setMessage('Bildirim ayarları kaydedildi.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  if (loadState === 'loading') {
    return (
      <div className="ap-settings">
        <p className="ap-empty">Bildirim ayarları yükleniyor…</p>
      </div>
    );
  }

  if (loadState === 'error') {
    return (
      <div className="ap-settings">
        <div className="ap-card">
          <p className="ap-alert" role="alert">
            {error}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="ap-settings ap-notify">
      <AdminPushCard businessId={businessId} adminFetch={adminFetch} />

      <form className="ap-card" onSubmit={save} noValidate>
        <h2 className="ap-card__title">Bildirimler</h2>
        <p className="ap-card__desc">
          Müşterin bildirimlere izin verdiyse hatırlatma, iptal ve saat değişikliği
          haberleri ona <strong>ücretsiz bildirim</strong> olarak gider. Aşağıdaki SMS
          seçenekleri yalnızca bildirime izin vermemiş müşteriler içindir ve SMS
          ücretlidir.
        </p>

        {!smsLive && (
          <div className="ap-notice" role="status">
            Test modu: SMS'ler şu an gerçekten gönderilmiyor, yalnızca aşağıdaki
            geçmişe kaydediliyor.
          </div>
        )}

        <div className="ap-notify__group">
          <p className="ap-notify__label">Müşteriye</p>

          <label className="ap-check">
            <input
              type="checkbox"
              checked={form.smsConfirmation}
              onChange={(event) => update('smsConfirmation', event.target.checked)}
            />
            Randevu alınınca onay mesajı
          </label>

          <label className="ap-check">
            <input
              type="checkbox"
              checked={form.smsChanges}
              onChange={(event) => update('smsChanges', event.target.checked)}
            />
            Randevu iptal edilince ya da saati değişince
          </label>

          <label className="ap-check">
            <input
              type="checkbox"
              checked={form.smsReminder}
              onChange={(event) => update('smsReminder', event.target.checked)}
            />
            Randevudan önce hatırlatma
          </label>

          {form.smsReminder && (
            <label className="ap-field ap-field--narrow ap-notify__indent">
              <span>Hatırlatma ne zaman gitsin?</span>
              <select
                className="ap-input"
                value={form.reminderHoursBefore}
                onChange={(event) =>
                  update('reminderHoursBefore', Number(event.target.value))
                }
              >
                {REMINDER_OPTIONS.map((hours) => (
                  <option key={hours} value={hours}>
                    Randevudan {hours} saat önce
                  </option>
                ))}
              </select>
            </label>
          )}

          <span className="ap-hint">
            Doğrulama kodu her zaman gönderilir; müşteri bir cihazda 6 ay
            hatırlandığı için sık gitmez.
          </span>
        </div>

        <div className="ap-notify__group">
          <p className="ap-notify__label">Sana</p>

          <label className="ap-check">
            <input
              type="checkbox"
              checked={form.notifyOwner}
              onChange={(event) => update('notifyOwner', event.target.checked)}
            />
            Müşteri randevu alınca ya da iptal edince bana SMS gönder
          </label>

          {form.notifyOwner && (
            <label className="ap-field ap-field--narrow ap-notify__indent">
              <span>Cep telefonun</span>
              <input
                className="ap-input"
                type="tel"
                inputMode="tel"
                placeholder="0532 123 45 67"
                value={form.notifyPhone}
                onChange={(event) => update('notifyPhone', event.target.value)}
              />
            </label>
          )}
        </div>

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

        <div className="ap-settings__actions">
          <button type="submit" className="ap-btn ap-btn--lg" disabled={saving}>
            {saving ? 'Kaydediliyor…' : 'Bildirim ayarlarını kaydet'}
          </button>
        </div>
      </form>

      <section className="ap-card">
        <div className="ap-notify__head">
          <div>
            <h2 className="ap-card__title">SMS geçmişi</h2>
            <p className="ap-card__desc ap-notify__desc">
              Son 100 mesaj. Doğrulama kodları güvenlik için gizlenir.
            </p>
          </div>
          <div className="ap-notify__head-actions">
            {historyOpen && (
              <button
                type="button"
                className="ap-btn ap-btn--ghost"
                onClick={loadHistory}
              >
                Yenile
              </button>
            )}
            <button type="button" className="ap-btn ap-btn--ghost" onClick={toggleHistory}>
              {historyOpen ? 'Gizle' : 'Göster'}
            </button>
          </div>
        </div>

        {historyOpen && history.state === 'loading' && (
          <p className="ap-empty">Yükleniyor…</p>
        )}

        {historyOpen && history.state === 'error' && (
          <p className="ap-alert" role="alert">
            Geçmiş yüklenemedi.
          </p>
        )}

        {historyOpen && history.state === 'ready' && history.items.length === 0 && (
          <p className="ap-empty">Henüz mesaj gönderilmedi.</p>
        )}

        {historyOpen && history.state === 'ready' && history.items.length > 0 && (
          <ul className="ap-sms-list">
            {history.items.map((item) => {
              const status = STATUS_LABELS[item.status] || STATUS_LABELS.PENDING;

              return (
                <li key={item.id} className="ap-sms">
                  <div className="ap-sms__top">
                    <strong>{TYPE_LABELS[item.type] || item.type}</strong>
                    <span className={status.className}>{status.text}</span>
                  </div>
                  <div className="ap-sms__meta">
                    {formatPhone(item.phone)} · {formatDateTime(item.createdAt)}
                  </div>
                  <p className="ap-sms__body">{item.body}</p>
                  {item.status === 'FAILED' && item.error && (
                    <p className="ap-sms__error">{item.error}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export default AdminNotifications;
