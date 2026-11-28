import { useState } from 'react';
import API_BASE_URL from './api.js';

// İşletme paneli > İşletme ayarları: "Şifreni değiştir"

const EMPTY = { currentPassword: '', newPassword: '', repeatPassword: '' };

function AdminPasswordCard({ adminFetch, onSessionEnded }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [show, setShow] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setMessage('');
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!form.currentPassword || !form.newPassword) {
      setError('Mevcut şifreni ve yeni şifreni yaz.');
      return;
    }

    if (form.newPassword !== form.repeatPassword) {
      setError('Yeni şifre ile tekrarı aynı değil.');
      return;
    }

    setSaving(true);

    try {
      const response = await adminFetch(`${API_BASE_URL}/admin/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Şifre değiştirilemedi.');
      }

      setForm(EMPTY);
      setMessage('Şifren değiştirildi. Bir dahaki girişte yeni şifreni kullan.');
    } catch (saveError) {
      setError(saveError.message);

      // Çok fazla hatalı denemede sunucu oturumu kapatır
      if (saveError.message.startsWith('Oturum') || saveError.message.startsWith('Çok fazla')) {
        window.setTimeout(() => onSessionEnded?.(), 2500);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ap-settings ap-notify">
      <form className="ap-card" onSubmit={save} noValidate>
        <h2 className="ap-card__title">Şifreni değiştir</h2>
        <p className="ap-card__desc">
          Sana verilen geçici şifreyi ilk girişte değiştirmeni öneririz. En az 8
          karakter, içinde en az bir harf ve bir rakam olsun.
        </p>

        <div className="ap-settings__fields">
          <label className="ap-field ap-field--narrow">
            <span>Mevcut şifre</span>
            <input
              className="ap-input"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.currentPassword}
              onChange={(event) => update('currentPassword', event.target.value)}
            />
          </label>

          <label className="ap-field ap-field--narrow">
            <span>Yeni şifre</span>
            <input
              className="ap-input"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.newPassword}
              onChange={(event) => update('newPassword', event.target.value)}
            />
          </label>

          <label className="ap-field ap-field--narrow">
            <span>Yeni şifre (tekrar)</span>
            <input
              className="ap-input"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.repeatPassword}
              onChange={(event) => update('repeatPassword', event.target.value)}
            />
          </label>

          <label className="ap-check">
            <input
              type="checkbox"
              checked={show}
              onChange={(event) => setShow(event.target.checked)}
            />
            Şifreleri göster
          </label>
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
            {saving ? 'Kaydediliyor…' : 'Şifreyi değiştir'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AdminPasswordCard;
