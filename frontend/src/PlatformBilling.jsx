import { useEffect, useMemo, useState } from 'react';
import API_BASE_URL from './api.js';
import './PlatformBilling.css';

// Abonelik ve ödeme takibi (yalnızca platform yöneticisi).
// Ödemeler şimdilik elle kaydedilir: havale, kart, elden...

const METHOD_LABELS = {
  TRANSFER: 'Havale / EFT',
  CARD: 'Kart',
  CASH: 'Elden',
  OTHER: 'Diğer',
};

const MONTH_OPTIONS = [1, 2, 3, 6, 12];

const FILTERS = [
  { key: 'ALL', label: 'Tümü' },
  { key: 'OVERDUE', label: 'Gecikmiş' },
  { key: 'DUE_SOON', label: 'Yaklaşan' },
  { key: 'NOT_STARTED', label: 'Ödeme yok' },
];

const money = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  maximumFractionDigits: 2,
});

function formatMoney(value) {
  if (value === null || value === undefined || value === '') return '—';
  return money.format(Number(value));
}

// "2026-12-17" -> "17.12.2026"
function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

function todayIso() {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

function parseIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toIso(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

function addMonthsMinusDay(startIso, months) {
  const start = parseIso(startIso);
  const day = start.getDate();
  const end = new Date(start.getFullYear(), start.getMonth() + months, 1);
  // Ayın son gününü aşma (31 Ocak + 1 ay = 28/29 Şubat)
  const lastDay = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
  end.setDate(Math.min(day, lastDay));
  end.setDate(end.getDate() - 1);
  return toIso(end);
}

// Sunucudaki hesabın aynısı: süresi geçmemişse eski bitişin ertesi günü başlar
function previewPeriod(paidUntil, months) {
  const today = todayIso();
  let start = today;

  if (paidUntil && paidUntil >= today) {
    const next = parseIso(paidUntil);
    next.setDate(next.getDate() + 1);
    start = toIso(next);
  }

  return { start, end: addMonthsMinusDay(start, months) };
}

function stateInfo(row) {
  switch (row.billingState) {
    case 'OVERDUE':
      return {
        tone: 'danger',
        label: `${Math.abs(row.daysLeft)} gün gecikti`,
      };
    case 'DUE_SOON':
      return {
        tone: 'warning',
        label: row.daysLeft === 0 ? 'Bugün bitiyor' : `${row.daysLeft} gün kaldı`,
      };
    case 'OK':
      return { tone: 'ok', label: `${row.daysLeft} gün kaldı` };
    default:
      return { tone: 'muted', label: 'Henüz ödeme yok' };
  }
}

function PlatformBilling({ csrfToken, refreshKey }) {
  const [rows, setRows] = useState([]);
  const [state, setState] = useState('loading');
  const [filter, setFilter] = useState('ALL');
  const [reloadTick, setReloadTick] = useState(0);

  // Açık olan işlem: { businessId, type: 'fee' | 'payment' | 'history' }
  const [panel, setPanel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [panelError, setPanelError] = useState('');
  const [flash, setFlash] = useState('');

  const [feeInput, setFeeInput] = useState('');
  const [payForm, setPayForm] = useState(null);
  const [history, setHistory] = useState({ state: 'idle', items: [] });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`${API_BASE_URL}/platform-admin/billing`, {
          credentials: 'include',
        });

        if (!response.ok) throw new Error('Abonelikler yüklenemedi.');

        const data = await response.json();

        if (!cancelled) {
          setRows(data);
          setState('ready');
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) setState('error');
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [refreshKey, reloadTick]);

  const summary = useMemo(() => {
    const active = rows.filter((row) => row.status === 'ACTIVE');

    return {
      expected: active.reduce(
        (sum, row) => sum + (row.monthlyFee ? Number(row.monthlyFee) : 0),
        0
      ),
      overdue: rows.filter((row) => row.billingState === 'OVERDUE').length,
      dueSoon: rows.filter((row) => row.billingState === 'DUE_SOON').length,
    };
  }, [rows]);

  const visibleRows =
    filter === 'ALL' ? rows : rows.filter((row) => row.billingState === filter);

  async function send(url, method, body) {
    const response = await fetch(url, {
      method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': decodeURIComponent(csrfToken || ''),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || data.message || 'İşlem yapılamadı.');
    }

    return data;
  }

  function closePanel() {
    setPanel(null);
    setPanelError('');
  }

  function openFee(row) {
    setFlash('');
    setPanelError('');
    setFeeInput(row.monthlyFee ?? '');
    setPanel({ businessId: row.id, type: 'fee' });
  }

  function openPayment(row) {
    setFlash('');
    setPanelError('');
    setPayForm({
      amount: row.monthlyFee ?? '',
      months: 1,
      paidOn: todayIso(),
      method: 'TRANSFER',
      note: '',
    });
    setPanel({ businessId: row.id, type: 'payment' });
  }

  async function openHistory(row) {
    setFlash('');
    setPanelError('');
    setPanel({ businessId: row.id, type: 'history' });
    setHistory({ state: 'loading', items: [] });

    try {
      const response = await fetch(
        `${API_BASE_URL}/platform-admin/billing/${row.id}/payments`,
        { credentials: 'include' }
      );

      if (!response.ok) throw new Error();

      setHistory({ state: 'ready', items: await response.json() });
    } catch {
      setHistory({ state: 'error', items: [] });
    }
  }

  async function saveFee(event, row) {
    event.preventDefault();
    setBusy(true);
    setPanelError('');

    try {
      const value = String(feeInput).trim().replace(',', '.');

      await send(`${API_BASE_URL}/platform-admin/billing/${row.id}/fee`, 'PUT', {
        monthlyFee: value === '' ? null : Number(value),
      });

      closePanel();
      setFlash(`${row.name}: aylık ücret kaydedildi.`);
      setReloadTick((tick) => tick + 1);
    } catch (error) {
      setPanelError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function savePayment(event, row) {
    event.preventDefault();
    setBusy(true);
    setPanelError('');

    try {
      const amount = String(payForm.amount).trim().replace(',', '.');

      const saved = await send(
        `${API_BASE_URL}/platform-admin/billing/${row.id}/payments`,
        'POST',
        {
          amount: amount === '' ? null : Number(amount),
          months: Number(payForm.months),
          paidOn: payForm.paidOn,
          method: payForm.method,
          note: payForm.note,
        }
      );

      closePanel();
      setFlash(
        `${row.name}: ${formatMoney(saved.amount)} kaydedildi. ` +
          `${formatDate(saved.periodEnd)} tarihine kadar ödendi.`
      );
      setReloadTick((tick) => tick + 1);
    } catch (error) {
      setPanelError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function undoLatest(row) {
    const ok = window.confirm(
      `${row.name} için EN SON kaydedilen ödeme silinsin mi? ` +
        'Ödeme tarihi bir önceki haline döner.'
    );

    if (!ok) return;

    setBusy(true);
    setPanelError('');

    try {
      await send(
        `${API_BASE_URL}/platform-admin/billing/${row.id}/payments/latest`,
        'DELETE'
      );

      closePanel();
      setFlash(`${row.name}: son ödeme geri alındı.`);
      setReloadTick((tick) => tick + 1);
    } catch (error) {
      setPanelError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function renderPanel(row) {
    if (!panel || panel.businessId !== row.id) return null;

    const errorBox = panelError ? (
      <p className="pb-error" role="alert">
        {panelError}
      </p>
    ) : null;

    if (panel.type === 'fee') {
      return (
        <form className="pb-panel" onSubmit={(event) => saveFee(event, row)}>
          <h4>Aylık ücret</h4>
          {errorBox}
          <label className="pb-field">
            <span>Tutar (TL)</span>
            <input
              type="text"
              inputMode="decimal"
              value={feeInput}
              onChange={(event) => setFeeInput(event.target.value)}
              placeholder="Örn. 1500"
              autoFocus
            />
          </label>
          <p className="pb-hint">
            Boş bırakırsan ücret kaldırılır. Ücreti olmayan işletmenin sayfası
            ödeme yüzünden hiç kapanmaz (deneme / ücretsiz).
          </p>
          <div className="pb-actions">
            <button type="submit" className="pb-btn pb-btn--primary" disabled={busy}>
              {busy ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
            <button type="button" className="pb-btn" onClick={closePanel} disabled={busy}>
              Vazgeç
            </button>
          </div>
        </form>
      );
    }

    if (panel.type === 'payment' && payForm) {
      const preview = previewPeriod(row.paidUntil, Number(payForm.months));

      return (
        <form className="pb-panel" onSubmit={(event) => savePayment(event, row)}>
          <h4>Ödeme al</h4>
          {errorBox}

          <div className="pb-grid">
            <label className="pb-field">
              <span>Kaç ay</span>
              <select
                value={payForm.months}
                onChange={(event) => {
                  const months = Number(event.target.value);
                  setPayForm((form) => ({
                    ...form,
                    months,
                    amount: row.monthlyFee
                      ? String(Number(row.monthlyFee) * months)
                      : form.amount,
                  }));
                }}
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m} ay
                  </option>
                ))}
              </select>
            </label>

            <label className="pb-field">
              <span>Tutar (TL)</span>
              <input
                type="text"
                inputMode="decimal"
                value={payForm.amount}
                onChange={(event) =>
                  setPayForm((form) => ({ ...form, amount: event.target.value }))
                }
                required
              />
            </label>

            <label className="pb-field">
              <span>Ödeme tarihi</span>
              <input
                type="date"
                value={payForm.paidOn}
                max={todayIso()}
                onChange={(event) =>
                  setPayForm((form) => ({ ...form, paidOn: event.target.value }))
                }
                required
              />
            </label>

            <label className="pb-field">
              <span>Yöntem</span>
              <select
                value={payForm.method}
                onChange={(event) =>
                  setPayForm((form) => ({ ...form, method: event.target.value }))
                }
              >
                {Object.entries(METHOD_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="pb-field">
            <span>Not (isteğe bağlı)</span>
            <input
              type="text"
              maxLength={300}
              value={payForm.note}
              onChange={(event) =>
                setPayForm((form) => ({ ...form, note: event.target.value }))
              }
              placeholder="Örn. fatura no, dekont açıklaması"
            />
          </label>

          <p className="pb-preview">
            Kapsadığı dönem: <strong>{formatDate(preview.start)}</strong> –{' '}
            <strong>{formatDate(preview.end)}</strong>
          </p>

          <div className="pb-actions">
            <button type="submit" className="pb-btn pb-btn--primary" disabled={busy}>
              {busy ? 'Kaydediliyor…' : 'Ödemeyi kaydet'}
            </button>
            <button type="button" className="pb-btn" onClick={closePanel} disabled={busy}>
              Vazgeç
            </button>
          </div>
        </form>
      );
    }

    if (panel.type === 'history') {
      return (
        <div className="pb-panel">
          <h4>Ödeme geçmişi</h4>
          {errorBox}

          {history.state === 'loading' && <p className="pb-hint">Yükleniyor…</p>}
          {history.state === 'error' && (
            <p className="pb-error">Geçmiş yüklenemedi.</p>
          )}
          {history.state === 'ready' && history.items.length === 0 && (
            <p className="pb-hint">Henüz ödeme kaydı yok.</p>
          )}

          {history.state === 'ready' && history.items.length > 0 && (
            <ul className="pb-history">
              {history.items.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{formatMoney(item.amount)}</strong>
                    <span>
                      {' '}
                      · {item.months} ay · {METHOD_LABELS[item.method] || item.method}
                    </span>
                  </div>
                  <div className="pb-history__meta">
                    Ödendi: {formatDate(item.paidOn)} · Dönem:{' '}
                    {formatDate(item.periodStart)} – {formatDate(item.periodEnd)}
                  </div>
                  {item.note && <div className="pb-history__note">{item.note}</div>}
                </li>
              ))}
            </ul>
          )}

          <div className="pb-actions">
            {history.state === 'ready' && history.items.length > 0 && (
              <button
                type="button"
                className="pb-btn pb-btn--danger"
                onClick={() => undoLatest(row)}
                disabled={busy}
              >
                Son ödemeyi geri al
              </button>
            )}
            <button type="button" className="pb-btn" onClick={closePanel} disabled={busy}>
              Kapat
            </button>
          </div>
        </div>
      );
    }

    return null;
  }

  return (
    <section className="pb">
      <div className="pb-head">
        <h2>Abonelik ve ödemeler</h2>
        <p>Ödemeleri buradan kaydet; kimin ne zamana kadar ödediğini gör.</p>
      </div>

      <div className="pb-stats">
        <div className="pb-stat">
          <span>Aylık beklenen</span>
          <strong>{formatMoney(summary.expected)}</strong>
        </div>
        <div className="pb-stat pb-stat--danger">
          <span>Gecikmiş</span>
          <strong>{summary.overdue}</strong>
        </div>
        <div className="pb-stat pb-stat--warning">
          <span>7 gün içinde bitecek</span>
          <strong>{summary.dueSoon}</strong>
        </div>
      </div>

      <div className="pb-filters" role="tablist">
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
      </div>

      {flash && (
        <p className="pb-flash" role="status">
          {flash}
        </p>
      )}

      {state === 'loading' && <p className="pb-hint">Yükleniyor…</p>}
      {state === 'error' && (
        <p className="pb-error">Abonelikler yüklenemedi. Sayfayı yenileyip tekrar giriş yap.</p>
      )}

      {state === 'ready' && visibleRows.length === 0 && (
        <p className="pb-hint">Bu filtrede işletme yok.</p>
      )}

      {state === 'ready' && (
        <ul className="pb-list">
          {visibleRows.map((row) => {
            const info = stateInfo(row);

            return (
              <li key={row.id} className="pb-row">
                <div className="pb-row__main">
                  <div className="pb-row__title">
                    <strong>{row.name}</strong>
                    {row.status !== 'ACTIVE' &&
                      (row.suspendedReason === 'UNPAID' ? (
                        <span className="pb-badge pb-badge--danger">
                          Ödenmediği için kapalı
                        </span>
                      ) : (
                        <span className="pb-badge pb-badge--muted">Pasif</span>
                      ))}
                  </div>
                  <span className="pb-row__slug">/{row.slug}</span>
                </div>

                <div className="pb-row__fee">
                  <span>Aylık</span>
                  <strong>
                    {row.monthlyFee !== null ? formatMoney(row.monthlyFee) : 'Belirlenmedi'}
                  </strong>
                </div>

                <div className="pb-row__until">
                  <span>Ödendiği son gün</span>
                  <strong>{formatDate(row.paidUntil)}</strong>
                  <span className={`pb-badge pb-badge--${info.tone}`}>{info.label}</span>
                  {row.status === 'ACTIVE' &&
                    row.autoSuspendOn &&
                    (row.billingState === 'OVERDUE' ||
                      row.billingState === 'DUE_SOON') && (
                      <span className="pb-row__warn">
                        Ödeme gelmezse {formatDate(row.autoSuspendOn)} günü kapanır
                      </span>
                    )}
                </div>

                <div className="pb-row__buttons">
                  <button
                    type="button"
                    className="pb-btn pb-btn--primary"
                    onClick={() => openPayment(row)}
                  >
                    Ödeme al
                  </button>
                  <button type="button" className="pb-btn" onClick={() => openFee(row)}>
                    Ücret
                  </button>
                  <button type="button" className="pb-btn" onClick={() => openHistory(row)}>
                    Geçmiş
                  </button>
                </div>

                {renderPanel(row)}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default PlatformBilling;
