import { useEffect, useState } from 'react';
import API_BASE_URL from './api.js';
import BRAND from './brand.js';
import './PlatformBilling.css';

// Tanıtım sitesinden gelen işletme başvuruları (yalnızca platform yöneticisi).

const STATUS = {
  NEW: { label: 'Yeni', tone: 'warning' },
  CONTACTED: { label: 'Arandı', tone: 'muted' },
  APPROVED: { label: 'Hesap açıldı', tone: 'ok' },
  REJECTED: { label: 'Olumsuz', tone: 'danger' },
};

const FILTERS = [
  { key: 'OPEN', label: 'Bekleyenler' },
  { key: 'ALL', label: 'Tümü' },
  { key: 'APPROVED', label: 'Hesap açılanlar' },
  { key: 'REJECTED', label: 'Olumsuz' },
];

const SECTORS = {
  BARBER: 'Berber',
  HAIR: 'Kuaför',
  BEAUTY: 'Güzellik / bakım',
  HEALTH: 'Sağlık / danışmanlık',
  SPORT: 'Spor / antrenör',
  OTHER: 'Diğer',
};

// "+905321234567" -> "0532 123 45 67"
function formatPhone(phone) {
  if (!phone || phone.length !== 13) return phone || '';
  const d = phone.slice(3);
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}

// "Yıldız Kuaför" -> "yildiz-kuafor"
function toSlug(text) {
  const map = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };
  return (text || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşü]/g, (ch) => map[ch] || ch)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function formatDateTime(iso) {
  return new Date(iso).toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function PlatformApplications({ csrfToken, onBusinessCreated }) {
  const [items, setItems] = useState([]);
  const [state, setState] = useState('loading');
  const [filter, setFilter] = useState('OPEN');
  const [reloadTick, setReloadTick] = useState(0);

  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ status: 'NEW', adminNote: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Onay formu ve sonucu
  const [approvingId, setApprovingId] = useState(null);
  const [approveForm, setApproveForm] = useState(null);
  const [approveError, setApproveError] = useState('');
  const [approved, setApproved] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`${API_BASE_URL}/platform-admin/applications`, {
          credentials: 'include',
        });

        if (!response.ok) throw new Error();

        const data = await response.json();

        if (!cancelled) {
          setItems(data);
          setState('ready');
        }
      } catch {
        if (!cancelled) setState('error');
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const openCount = items.filter(
    (item) => item.status === 'NEW' || item.status === 'CONTACTED'
  ).length;

  const visible = items.filter((item) => {
    if (filter === 'ALL') return true;
    if (filter === 'OPEN') return item.status === 'NEW' || item.status === 'CONTACTED';
    return item.status === filter;
  });

  function startApprove(item) {
    const slug = toSlug(item.businessName);
    setEditingId(null);
    setApproveError('');
    setApproved(null);
    setApprovingId(item.id);
    setApproveForm({
      businessName: item.businessName,
      slug,
      username: slug,
      monthlyFee: '',
    });
  }

  async function approve(event, item) {
    event.preventDefault();
    setBusy(true);
    setApproveError('');

    try {
      const fee = String(approveForm.monthlyFee).trim().replace(',', '.');

      const response = await fetch(
        `${API_BASE_URL}/platform-admin/applications/${item.id}/approve`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(csrfToken || ''),
          },
          body: JSON.stringify({
            businessName: approveForm.businessName,
            slug: approveForm.slug,
            username: approveForm.username,
            monthlyFee: fee === '' ? null : Number(fee),
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Hesap açılamadı.');
      }

      setApprovingId(null);
      setApproved({ ...data, applicationId: item.id });
      setCopied(false);
      setReloadTick((tick) => tick + 1);
      Promise.resolve(onBusinessCreated?.()).catch(() => {});
    } catch (approveFailure) {
      setApproveError(approveFailure.message);
    } finally {
      setBusy(false);
    }
  }

  function welcomeMessage(result) {
    const origin = window.location.origin;
    return (
      `${BRAND.name} hesabın hazır.\n\n` +
      `Yönetim paneli: ${origin}/admin\n` +
      `Kullanıcı adı: ${result.username}\n` +
      `Şifre: ${result.temporaryPassword}\n\n` +
      `Müşterilerinin randevu alacağı sayfa: ${origin}/${result.slug}`
    );
  }

  async function copyWelcome() {
    try {
      await navigator.clipboard.writeText(welcomeMessage(approved));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function startEdit(item) {
    setApprovingId(null);
    setError('');
    setEditingId(item.id);
    setDraft({ status: item.status, adminNote: item.adminNote || '' });
  }

  async function save(event, item) {
    event.preventDefault();
    setBusy(true);
    setError('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/platform-admin/applications/${item.id}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(csrfToken || ''),
          },
          body: JSON.stringify(draft),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Kaydedilemedi.');
      }

      setEditingId(null);
      setReloadTick((tick) => tick + 1);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="pb">
      <div className="pb-head">
        <h2>
          Başvurular{' '}
          {openCount > 0 && <span className="pb-badge pb-badge--warning">{openCount} bekliyor</span>}
        </h2>
        <p>Tanıtım sitesindeki formdan gelen işletmeler. Arayıp durumunu buradan işaretle.</p>
      </div>

      <div className="pb-filters" role="tablist" style={{ marginTop: 16 }}>
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={filter === item.key}
            className={`pb-chip${filter === item.key ? ' is-active' : ''}`}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className="pb-chip"
          onClick={() => setReloadTick((tick) => tick + 1)}
        >
          Yenile
        </button>
      </div>

      {approved && (
        <div className="pb-panel pb-approved" role="status">
          <h4>{approved.businessName} için hesap açıldı</h4>
          <p className="pb-hint">
            Şifre yalnızca şimdi görünür; sayfadan çıkmadan işletmeye gönder.
          </p>
          <pre className="pb-approved__message">{welcomeMessage(approved)}</pre>
          <div className="pb-actions">
            <button type="button" className="pb-btn pb-btn--primary" onClick={copyWelcome}>
              {copied ? 'Kopyalandı' : 'Mesajı kopyala'}
            </button>
            <a
              className="pb-btn"
              href={`/${approved.slug}`}
              target="_blank"
              rel="noreferrer"
            >
              Randevu sayfasını aç
            </a>
            <button type="button" className="pb-btn" onClick={() => setApproved(null)}>
              Kapat
            </button>
          </div>
        </div>
      )}

      {state === 'loading' && <p className="pb-hint">Yükleniyor…</p>}
      {state === 'error' && <p className="pb-error">Başvurular yüklenemedi.</p>}
      {state === 'ready' && visible.length === 0 && (
        <p className="pb-hint">Bu listede başvuru yok.</p>
      )}

      {state === 'ready' && visible.length > 0 && (
        <ul className="pb-list">
          {visible.map((item) => {
            const status = STATUS[item.status] || STATUS.NEW;
            const details = [
              item.sector && SECTORS[item.sector],
              item.staffCount && (item.staffCount === '1' ? 'Tek kişi' : `${item.staffCount} çalışan`),
              item.city,
            ].filter(Boolean);

            return (
              <li key={item.id} className="pb-row pb-app">
                <div className="pb-row__main">
                  <div className="pb-row__title">
                    <strong>{item.businessName}</strong>
                    <span className={`pb-badge pb-badge--${status.tone}`}>{status.label}</span>
                  </div>
                  <span className="pb-row__slug">
                    {item.contactName} <a href={`tel:${item.phone}`}>{formatPhone(item.phone)}</a>
                  </span>
                  {details.length > 0 && (
                    <span className="pb-row__slug">{details.join(', ')}</span>
                  )}
                  {item.message && <p className="pb-app__message">“{item.message}”</p>}
                  {item.businessSlug && (
                    <span className="pb-row__slug">
                      Sayfası:{' '}
                      <a href={`/${item.businessSlug}`} target="_blank" rel="noreferrer">
                        /{item.businessSlug}
                      </a>
                    </span>
                  )}
                  {item.adminNote && editingId !== item.id && (
                    <p className="pb-app__note">Notun: {item.adminNote}</p>
                  )}
                </div>

                <div className="pb-row__until">
                  <span>Başvuru</span>
                  <strong>{formatDateTime(item.createdAt)}</strong>
                </div>

                <div className="pb-row__buttons">
                  {item.status !== 'APPROVED' && (
                    <button
                      type="button"
                      className="pb-btn pb-btn--primary"
                      onClick={() => startApprove(item)}
                    >
                      Onayla ve hesap aç
                    </button>
                  )}
                  <button type="button" className="pb-btn" onClick={() => startEdit(item)}>
                    {item.status === 'APPROVED' ? 'Not ekle' : 'Durumu değiştir'}
                  </button>
                </div>

                {approvingId === item.id && approveForm && (
                  <form className="pb-panel" onSubmit={(event) => approve(event, item)}>
                    <h4>Hesap aç</h4>
                    <p className="pb-hint">
                      İşletme, varsayılan bir çalışan ve işletme yöneticisi hesabı
                      birlikte açılır. Şifreyi sistem üretir.
                    </p>
                    {approveError && <p className="pb-error">{approveError}</p>}
                    <div className="pb-grid pb-grid--approve">
                      <label className="pb-field">
                        <span>İşletme adı</span>
                        <input
                          value={approveForm.businessName}
                          maxLength={150}
                          onChange={(event) =>
                            setApproveForm((form) => ({
                              ...form,
                              businessName: event.target.value,
                            }))
                          }
                          required
                        />
                      </label>
                      <label className="pb-field">
                        <span>Sayfa adresi</span>
                        <input
                          value={approveForm.slug}
                          maxLength={100}
                          onChange={(event) =>
                            setApproveForm((form) => ({
                              ...form,
                              slug: toSlug(event.target.value),
                            }))
                          }
                          required
                        />
                      </label>
                      <label className="pb-field">
                        <span>Kullanıcı adı</span>
                        <input
                          value={approveForm.username}
                          maxLength={100}
                          onChange={(event) =>
                            setApproveForm((form) => ({
                              ...form,
                              username: event.target.value.replace(/[^a-zA-Z0-9._-]/g, ''),
                            }))
                          }
                          required
                        />
                      </label>
                      <label className="pb-field">
                        <span>Aylık ücret (isteğe bağlı)</span>
                        <input
                          inputMode="decimal"
                          value={approveForm.monthlyFee}
                          placeholder="Boş = ücretsiz / deneme"
                          onChange={(event) =>
                            setApproveForm((form) => ({
                              ...form,
                              monthlyFee: event.target.value,
                            }))
                          }
                        />
                      </label>
                    </div>
                    <p className="pb-preview">
                      Randevu sayfası:{' '}
                      <strong>
                        {window.location.host}/{approveForm.slug || '…'}
                      </strong>
                    </p>
                    <div className="pb-actions">
                      <button type="submit" className="pb-btn pb-btn--primary" disabled={busy}>
                        {busy ? 'Açılıyor…' : 'Hesabı aç'}
                      </button>
                      <button
                        type="button"
                        className="pb-btn"
                        onClick={() => setApprovingId(null)}
                        disabled={busy}
                      >
                        Vazgeç
                      </button>
                    </div>
                  </form>
                )}

                {editingId === item.id && (
                  <form className="pb-panel" onSubmit={(event) => save(event, item)}>
                    {error && <p className="pb-error">{error}</p>}
                    <div className="pb-grid">
                      <label className="pb-field">
                        <span>Durum</span>
                        <select
                          value={draft.status}
                          onChange={(event) =>
                            setDraft((current) => ({ ...current, status: event.target.value }))
                          }
                        >
                          {Object.entries(STATUS)
                            .filter(([key]) =>
                              item.status === 'APPROVED'
                                ? key === 'APPROVED'
                                : key !== 'APPROVED'
                            )
                            .map(([key, value]) => (
                              <option key={key} value={key}>
                                {value.label}
                              </option>
                            ))}
                        </select>
                      </label>
                    </div>
                    <label className="pb-field">
                      <span>Not (yalnızca sen görürsün)</span>
                      <input
                        maxLength={1000}
                        value={draft.adminNote}
                        onChange={(event) =>
                          setDraft((current) => ({ ...current, adminNote: event.target.value }))
                        }
                        placeholder="Örn. Pazartesi tekrar aranacak"
                      />
                    </label>
                    <div className="pb-actions">
                      <button type="submit" className="pb-btn pb-btn--primary" disabled={busy}>
                        {busy ? 'Kaydediliyor…' : 'Kaydet'}
                      </button>
                      <button
                        type="button"
                        className="pb-btn"
                        onClick={() => setEditingId(null)}
                        disabled={busy}
                      >
                        Vazgeç
                      </button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default PlatformApplications;
