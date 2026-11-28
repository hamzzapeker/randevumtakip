
import { useState } from 'react';
import API_BASE_URL from './api.js';
import BRAND from './brand.js';
import PlatformBilling from './PlatformBilling.jsx';
import './PlatformAdmin.css';
import PlatformApplications from './PlatformApplications.jsx';

function PlatformAdmin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [csrfToken, setCsrfToken] = useState('');
  const [businesses, setBusinesses] = useState([]);
  const [businessName, setBusinessName] = useState('');
  const [businessSlug, setBusinessSlug] = useState('');
  const [editingBusiness, setEditingBusiness] = useState(null);
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const [adminBusiness, setAdminBusiness] = useState(null);
const [adminUsername, setAdminUsername] = useState('');
const [adminPassword, setAdminPassword] = useState('');
const [viewingAdminsBusiness, setViewingAdminsBusiness] = useState(null);
const [businessAdmins, setBusinessAdmins] = useState([]);
// Son sıfırlanan şifre (yalnızca ekranda bir kez gösterilir)
const [resetResult, setResetResult] = useState(null);
const [adminsLoading, setAdminsLoading] = useState(false);
// Üstteki sekmeler: işletmeler / başvurular / abonelik
const [activeSection, setActiveSection] = useState('businesses');

  async function getCsrfToken() {
    const response = await fetch(`${API_BASE_URL}/admin/csrf`, {
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('Güvenlik tokenı alınamadı.');
    }

    const data = await response.json();
    return data.token;
  }

  async function loadBusinesses() {
    const response = await fetch(`${API_BASE_URL}/businesses`, {
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('İşletmeler yüklenemedi.');
    }

    setBusinesses(await response.json());
  }

  async function handleLogin(event) {
    event.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const token = await getCsrfToken();

      const response = await fetch(
        `${API_BASE_URL}/platform-admin/login`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(token),
          },
          body: JSON.stringify({ email, password }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Giriş başarısız.');
      }

      setCsrfToken(token);
      setFullName(data.fullName);
      setPassword('');
      setLoggedIn(true);

      await loadBusinesses();
      setMessage('Giriş başarılı.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateBusiness(event) {
    event.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const response = await fetch(`${API_BASE_URL}/businesses`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': decodeURIComponent(csrfToken),
        },
        body: JSON.stringify({
          name: businessName.trim(),
          slug: businessSlug.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || 'İşletme oluşturulamadı.');
      }

      setBusinessName('');
      setBusinessSlug('');
      await loadBusinesses();
      setMessage('İşletme başarıyla oluşturuldu.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function startEditing(business) {
    setEditingBusiness(business);
    setEditName(business.name);
    setEditSlug(business.slug);
    setMessage('');
  }

  async function handleUpdateBusiness(event) {
    event.preventDefault();

    if (!editingBusiness) return;

    setLoading(true);
    setMessage('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/businesses/${editingBusiness.id}`,
        {
          method: 'PUT',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(csrfToken),
          },
          body: JSON.stringify({
            name: editName.trim(),
            slug: editSlug.trim().toLowerCase(),
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || 'İşletme güncellenemedi.');
      }

      setEditingBusiness(null);
      await loadBusinesses();
      setMessage('İşletme bilgileri güncellendi.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  
async function handleToggleStatus(business) {
  const nextStatus =
    business.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';

  const confirmed = window.confirm(
    `${business.name} işletmesi ${
      nextStatus === 'ACTIVE' ? 'aktif' : 'pasif'
    } yapılsın mı?`
  );

  if (!confirmed) return;

  setLoading(true);
  setMessage('');

  try {
    const response = await fetch(
      `${API_BASE_URL}/businesses/${business.id}/status`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': decodeURIComponent(csrfToken),
        },
        body: JSON.stringify({ status: nextStatus }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || 'İşletme durumu değiştirilemedi.');
    }

    await loadBusinesses();
    setMessage(
      nextStatus === 'ACTIVE'
        ? 'İşletme aktif edildi.'
        : 'İşletme pasife alındı.'
    );
  } catch (error) {
    setMessage(error.message);
  } finally {
    setLoading(false);
  }
}

async function handleViewBusinessAdmins(business) {
  setViewingAdminsBusiness(business);
  setBusinessAdmins([]);
  setAdminsLoading(true);
  setMessage('');

  try {
    const response = await fetch(
      `${API_BASE_URL}/platform-admin/business-admins/business/${business.id}`,
      {
        credentials: 'include',
      }
    );

    const data = await response.json().catch(() => []);

    if (!response.ok) {
      throw new Error(
        data.message || 'Yönetici hesapları yüklenemedi.'
      );
    }

    setBusinessAdmins(data);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setAdminsLoading(false);
  }
}

// Şifresini unutan işletme yöneticisine yeni geçici şifre
async function handleResetBusinessAdminPassword(admin) {
  const confirmed = window.confirm(
    `${admin.username} için yeni bir geçici şifre oluşturulsun mu? Eski şifre artık çalışmaz.`
  );

  if (!confirmed) return;

  setLoading(true);
  setMessage('');
  setResetResult(null);

  try {
    const response = await fetch(
      `${API_BASE_URL}/platform-admin/business-admins/${admin.id}/reset-password`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-XSRF-TOKEN': decodeURIComponent(csrfToken),
        },
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || data.error || 'Şifre sıfırlanamadı.');
    }

    setResetResult({
      username: admin.username,
      password: data.temporaryPassword,
    });
  } catch (error) {
    setMessage(error.message);
  } finally {
    setLoading(false);
  }
}

async function handleToggleBusinessAdmin(admin) {
  const nextActive = !admin.active;

  const confirmed = window.confirm(
    `${admin.username} hesabı ${
      nextActive ? 'aktif' : 'devre dışı'
    } yapılsın mı?`
  );

  if (!confirmed) return;

  setLoading(true);
  setMessage('');

  try {
    const response = await fetch(
      `${API_BASE_URL}/platform-admin/business-admins/${admin.id}/status`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': decodeURIComponent(csrfToken),
        },
        body: JSON.stringify({ active: nextActive }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || 'Yönetici hesabının durumu değiştirilemedi.'
      );
    }

    if (viewingAdminsBusiness) {
      await handleViewBusinessAdmins(viewingAdminsBusiness);
    }

    setMessage(data.message || 'Yönetici hesabı güncellendi.');
  } catch (error) {
    setMessage(error.message);
  } finally {
    setLoading(false);
  }
}

  async function handleCreateBusinessAdmin(event) {
    event.preventDefault();

    if (!adminBusiness) {
      setMessage('Önce bir işletme seçmelisin.');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/platform-admin/business-admins`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(csrfToken),
          },
          body: JSON.stringify({
            businessId: adminBusiness.id,
            username: adminUsername.trim(),
            password: adminPassword,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || 'İşletme yöneticisi hesabı oluşturulamadı.'
        );
      }

      setAdminBusiness(null);
      setAdminUsername('');
      setAdminPassword('');
      setMessage(
        `${adminBusiness.name} için yönetici hesabı oluşturuldu.`
      );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }



  async function handleLogout() {
    setLoading(true);
    setMessage('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/platform-admin/logout`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'X-XSRF-TOKEN': decodeURIComponent(csrfToken),
          },
        }
      );

      if (!response.ok) {
        throw new Error('Çıkış yapılamadı.');
      }

      setLoggedIn(false);
      setCsrfToken('');
      setFullName('');
      setEmail('');
      setPassword('');
      setBusinesses([]);
      setEditingBusiness(null);
      setMessage('Çıkış yapıldı.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  const sections = [
    { key: 'businesses', label: 'İşletmeler' },
    { key: 'applications', label: 'Başvurular' },
    { key: 'billing', label: 'Abonelik ve ödemeler' },
  ];

  if (!loggedIn) {
    return (
      <main className="pa pa--login">
        <form className="pa-login" onSubmit={handleLogin}>
          <a className="pa-brand" href="/">
            <img className="pa-brand__mark" src="/favicon.svg" alt="" aria-hidden="true" />
            {BRAND.name}
          </a>

          <h1>Platform yönetimi</h1>
          <p className="pa-muted">Devam etmek için giriş yap.</p>

          <label className="pa-field" htmlFor="platform-email">
            <span>E-posta</span>
            <input
              id="platform-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label className="pa-field" htmlFor="platform-password">
            <span>Şifre</span>
            <input
              id="platform-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          {message && (
            <p className="pa-alert" role="alert">
              {message}
            </p>
          )}

          <button type="submit" className="pa-btn pa-btn--primary pa-btn--block" disabled={loading}>
            {loading ? 'Kontrol ediliyor…' : 'Giriş yap'}
          </button>
        </form>
      </main>
    );
  }

  const activeCount = businesses.filter((item) => item.status === 'ACTIVE').length;

  return (
    <main className="pa">
      <header className="pa-topbar">
        <a className="pa-brand pa-brand--light" href="/">
          <img className="pa-brand__mark" src="/favicon.svg" alt="" aria-hidden="true" />
          {BRAND.name}
        </a>
        <span className="pa-topbar__label">Platform yönetimi</span>
        <div className="pa-topbar__right">
          <span className="pa-topbar__user">{fullName}</span>
          <button type="button" className="pa-btn pa-btn--on-dark" onClick={handleLogout} disabled={loading}>
            Çıkış yap
          </button>
        </div>
      </header>

      <nav className="pa-tabs" aria-label="Bölümler">
        {sections.map((section) => (
          <button
            key={section.key}
            type="button"
            className={`pa-tab${activeSection === section.key ? ' is-active' : ''}`}
            aria-current={activeSection === section.key ? 'page' : undefined}
            onClick={() => {
              setActiveSection(section.key);
              setMessage('');
            }}
          >
            {section.label}
          </button>
        ))}
      </nav>

      <div className="pa-content">
        {message && (
          <p className="pa-message" role="status">
            {message}
            <button type="button" className="pa-message__close" onClick={() => setMessage('')} aria-label="Mesajı kapat">
              ×
            </button>
          </p>
        )}

        {activeSection === 'businesses' && (
          <div className="pa-businesses">
            <div className="pa-summary">
              <div>
                <span>Toplam işletme</span>
                <strong>{businesses.length}</strong>
              </div>
              <div>
                <span>Aktif</span>
                <strong>{activeCount}</strong>
              </div>
              <div>
                <span>Pasif</span>
                <strong>{businesses.length - activeCount}</strong>
              </div>
            </div>

            <div className="pa-grid">
              <form className="pa-card pa-create" onSubmit={handleCreateBusiness}>
                <h2>Yeni işletme ekle</h2>
                <p className="pa-muted">
                  Başvurusu olmayan bir işletmeyi elle eklemek için. Başvurulardan
                  hesap açmak için Başvurular sekmesini kullan.
                </p>

                <label className="pa-field" htmlFor="business-name">
                  <span>İşletme adı</span>
                  <input
                    id="business-name"
                    value={businessName}
                    onChange={(event) => setBusinessName(event.target.value)}
                    placeholder="Örn. Yıldız Kuaför"
                    required
                  />
                </label>

                <label className="pa-field" htmlFor="business-slug">
                  <span>Sayfa adresi</span>
                  <input
                    id="business-slug"
                    value={businessSlug}
                    onChange={(event) =>
                      setBusinessSlug(event.target.value.toLowerCase().replace(/\s+/g, '-'))
                    }
                    placeholder="yildiz-kuafor"
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    title="Küçük İngilizce harfler, rakamlar ve tire kullan."
                    required
                  />
                </label>

                <button type="submit" className="pa-btn pa-btn--primary" disabled={loading}>
                  {loading ? 'İşleniyor…' : 'İşletmeyi ekle'}
                </button>
              </form>

              <section className="pa-card pa-list-card">
                <h2>Kayıtlı işletmeler</h2>

                {businesses.length === 0 ? (
                  <p className="pa-muted">Henüz işletme yok.</p>
                ) : (
                  <ul className="pa-list">
                    {businesses.map((business) => {
                      const isActive = business.status === 'ACTIVE';
                      const editingThis = editingBusiness?.id === business.id;
                      const adminsThis = viewingAdminsBusiness?.id === business.id;
                      const creatingAdminThis = adminBusiness?.id === business.id;

                      return (
                        <li key={business.id} className="pa-item">
                          <div className="pa-item__head">
                            <div className="pa-item__title">
                              <strong>{business.name}</strong>
                              <a href={`/${business.slug}`} target="_blank" rel="noreferrer">
                                /{business.slug}
                              </a>
                            </div>
                            <span className={`pa-pill ${isActive ? 'pa-pill--ok' : 'pa-pill--off'}`}>
                              {isActive ? 'Aktif' : 'Pasif'}
                            </span>
                          </div>

                          <div className="pa-item__actions">
                            <button type="button" className="pa-btn" disabled={loading} onClick={() => startEditing(business)}>
                              Düzenle
                            </button>
                            <button
                              type="button"
                              className="pa-btn"
                              disabled={loading || adminsLoading}
                              onClick={() => {
                                setResetResult(null);
                                handleViewBusinessAdmins(business);
                              }}
                            >
                              Yöneticiler
                            </button>
                            <button
                              type="button"
                              className="pa-btn"
                              onClick={() => {
                                setAdminBusiness(business);
                                setAdminUsername('');
                                setAdminPassword('');
                                setMessage('');
                              }}
                            >
                              Yönetici ekle
                            </button>
                            <button
                              type="button"
                              className={`pa-btn ${isActive ? 'pa-btn--danger' : 'pa-btn--ok'}`}
                              disabled={loading}
                              onClick={() => handleToggleStatus(business)}
                            >
                              {isActive ? 'Pasife al' : 'Aktif et'}
                            </button>
                          </div>

                          {editingThis && (
                            <form className="pa-panel" onSubmit={handleUpdateBusiness}>
                              <h3>İşletmeyi düzenle</h3>
                              <div className="pa-panel__grid">
                                <label className="pa-field" htmlFor="edit-business-name">
                                  <span>İşletme adı</span>
                                  <input
                                    id="edit-business-name"
                                    value={editName}
                                    onChange={(event) => setEditName(event.target.value)}
                                    required
                                  />
                                </label>
                                <label className="pa-field" htmlFor="edit-business-slug">
                                  <span>Sayfa adresi</span>
                                  <input
                                    id="edit-business-slug"
                                    value={editSlug}
                                    onChange={(event) =>
                                      setEditSlug(event.target.value.toLowerCase().replace(/\s+/g, '-'))
                                    }
                                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                                    required
                                  />
                                </label>
                              </div>
                              <p className="pa-muted pa-small">
                                Sayfa adresini değiştirirsen eski bağlantı çalışmaz; işletmeye yeni bağlantıyı ilet.
                              </p>
                              <div className="pa-panel__actions">
                                <button type="submit" className="pa-btn pa-btn--primary" disabled={loading}>
                                  {loading ? 'Kaydediliyor…' : 'Kaydet'}
                                </button>
                                <button type="button" className="pa-btn" disabled={loading} onClick={() => setEditingBusiness(null)}>
                                  Vazgeç
                                </button>
                              </div>
                            </form>
                          )}

                          {creatingAdminThis && (
                            <form className="pa-panel" onSubmit={handleCreateBusinessAdmin}>
                              <h3>Yeni yönetici hesabı</h3>
                              <div className="pa-panel__grid">
                                <label className="pa-field">
                                  <span>Kullanıcı adı</span>
                                  <input
                                    type="text"
                                    value={adminUsername}
                                    onChange={(event) => setAdminUsername(event.target.value)}
                                    required
                                    maxLength={100}
                                    autoComplete="off"
                                    placeholder="Örn. yildiz.admin"
                                  />
                                </label>
                                <label className="pa-field">
                                  <span>Şifre</span>
                                  <input
                                    type="password"
                                    value={adminPassword}
                                    onChange={(event) => setAdminPassword(event.target.value)}
                                    required
                                    minLength={8}
                                    autoComplete="new-password"
                                    placeholder="En az 8 karakter"
                                  />
                                </label>
                              </div>
                              <div className="pa-panel__actions">
                                <button type="submit" className="pa-btn pa-btn--primary" disabled={loading}>
                                  {loading ? 'Oluşturuluyor…' : 'Hesabı oluştur'}
                                </button>
                                <button type="button" className="pa-btn" disabled={loading} onClick={() => setAdminBusiness(null)}>
                                  Vazgeç
                                </button>
                              </div>
                            </form>
                          )}

                          {adminsThis && (
                            <div className="pa-panel">
                              <h3>Yönetici hesapları</h3>

                              {adminsLoading ? (
                                <p className="pa-muted">Yükleniyor…</p>
                              ) : businessAdmins.length === 0 ? (
                                <p className="pa-muted">Bu işletmenin yönetici hesabı yok.</p>
                              ) : (
                                <ul className="pa-admins">
                                  {businessAdmins.map((admin) => (
                                    <li key={admin.id}>
                                      <div>
                                        <strong>{admin.username}</strong>
                                        <span className={`pa-pill ${admin.active ? 'pa-pill--ok' : 'pa-pill--off'}`}>
                                          {admin.active ? 'Aktif' : 'Devre dışı'}
                                        </span>
                                      </div>
                                      <div className="pa-item__actions">
                                        <button
                                          type="button"
                                          className="pa-btn"
                                          disabled={loading || adminsLoading}
                                          onClick={() => handleResetBusinessAdminPassword(admin)}
                                        >
                                          Şifre sıfırla
                                        </button>
                                        <button
                                          type="button"
                                          className={`pa-btn ${admin.active ? 'pa-btn--danger' : 'pa-btn--ok'}`}
                                          disabled={loading || adminsLoading}
                                          onClick={() => handleToggleBusinessAdmin(admin)}
                                        >
                                          {admin.active ? 'Devre dışı bırak' : 'Aktif et'}
                                        </button>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              {resetResult && (
                                <div className="pa-secret" role="status">
                                  <strong>{resetResult.username} için yeni geçici şifre</strong>
                                  <code>{resetResult.password}</code>
                                  <p className="pa-muted pa-small">
                                    Bu şifre yalnızca şimdi görünür. İşletmeye ilet; girişten sonra
                                    İşletme ayarları &gt; Şifreni değiştir bölümünden değiştirsin.
                                  </p>
                                </div>
                              )}

                              <div className="pa-panel__actions">
                                <button
                                  type="button"
                                  className="pa-btn"
                                  disabled={loading || adminsLoading}
                                  onClick={() => {
                                    setViewingAdminsBusiness(null);
                                    setBusinessAdmins([]);
                                    setResetResult(null);
                                  }}
                                >
                                  Kapat
                                </button>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}

        {activeSection === 'applications' && (
          <PlatformApplications csrfToken={csrfToken} onBusinessCreated={loadBusinesses} />
        )}

        {activeSection === 'billing' && (
          <PlatformBilling csrfToken={csrfToken} refreshKey={businesses} />
        )}
      </div>
    </main>
  );
}

export default PlatformAdmin;
