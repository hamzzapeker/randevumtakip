import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import API_BASE_URL from './api.js';
import BRAND from './brand.js';
import { LANGUAGES, useLanguage, useTheme } from './landing/preferences.js';
import './LandingPage.css';

// Tanıtım sitesi (ana sayfa "/").
// Amaç: işletme sahibine ürünü hızlıca anlatmak ve başvuru almak.
// Not: Burada yalnızca sistemde GERÇEKTEN olan özellikler anlatılır.
//
// Metinler src/landing/locales/{tr,en}.js dosyalarındadır. Dil ve tema
// tercihi tarayıcıda hatırlanır (src/landing/preferences.js).

// Seçili dilin metinleri bütün alt bileşenlere buradan ulaşır
const TextContext = createContext(LANGUAGES.tr);

function useText() {
  return useContext(TextContext);
}

// ------------------------------------------------------------------
// Küçük çizgi ikonlar
// ------------------------------------------------------------------

const ICONS = {
  calendar: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75',
  user: 'M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3zM9 12l2 2 4-4',
  bell: 'M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16l-2-2zM10 21h4',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 1 1 8 0v4',
  link: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  swap: 'M7 7h13l-4-4M17 17H4l4 4',
  note: 'M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 17h5',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z',
  chat: 'M4 5h16v11H8l-4 4V5z',
  off: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  check: 'M5 12.5l4.5 4.5L19 7',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M6 9l6 6 6-6',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
};

function Icon({ name, size = 20 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

// ------------------------------------------------------------------
// Başvuru formu
// ------------------------------------------------------------------

const STAFF_OPTIONS = ['1', '2-3', '4-6', '7+'];

const EMPTY_FORM = {
  businessName: '',
  contactName: '',
  phone: '',
  city: '',
  sector: '',
  staffCount: '',
  message: '',
  consent: false,
  website: '',
};

async function getCsrfToken(connectionError) {
  const response = await fetch(`${API_BASE_URL}/admin/csrf`, {
    credentials: 'include',
  });

  if (!response.ok) throw new Error(connectionError);

  const data = await response.json();
  return data.token;
}

function ApplicationForm() {
  const t = useText().form;
  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');

    if (!form.businessName.trim() || !form.contactName.trim() || !form.phone.trim()) {
      setError(t.required);
      return;
    }

    if (!form.consent) {
      setError(t.consentRequired);
      return;
    }

    setSending(true);

    try {
      const token = await getCsrfToken(t.connectionError);

      const response = await fetch(`${API_BASE_URL}/applications`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': token,
        },
        body: JSON.stringify(form),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || data.message || t.sendError);
      }

      setDone(true);
      setForm(EMPTY_FORM);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <div className="lp-form lp-form--done" role="status">
        <h3>{t.doneTitle}</h3>
        <p>{t.doneText}</p>
        <button type="button" className="lp-btn lp-btn--ghost" onClick={() => setDone(false)}>
          {t.again}
        </button>
      </div>
    );
  }

  return (
    <form className="lp-form" onSubmit={submit} noValidate>
      <div className="lp-form__grid">
        <label className="lp-field lp-field--wide">
          <span>{t.businessName}</span>
          <input
            value={form.businessName}
            onChange={(event) => update('businessName', event.target.value)}
            maxLength={150}
            autoComplete="organization"
            required
          />
        </label>

        <label className="lp-field">
          <span>{t.contactName}</span>
          <input
            value={form.contactName}
            onChange={(event) => update('contactName', event.target.value)}
            maxLength={150}
            autoComplete="name"
            required
          />
        </label>

        <label className="lp-field">
          <span>{t.phone}</span>
          <input
            type="tel"
            inputMode="tel"
            placeholder={t.phonePlaceholder}
            value={form.phone}
            onChange={(event) => update('phone', event.target.value)}
            autoComplete="tel"
            required
          />
        </label>

        <label className="lp-field">
          <span>{t.sector}</span>
          <select value={form.sector} onChange={(event) => update('sector', event.target.value)}>
            <option value="">{t.choose}</option>
            {t.sectorOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="lp-field">
          <span>{t.staffCount}</span>
          <select
            value={form.staffCount}
            onChange={(event) => update('staffCount', event.target.value)}
          >
            <option value="">{t.choose}</option>
            {STAFF_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {t.staffLabel(option)}
              </option>
            ))}
          </select>
        </label>

        <label className="lp-field lp-field--wide">
          <span>{t.city}</span>
          <input
            value={form.city}
            onChange={(event) => update('city', event.target.value)}
            maxLength={80}
            placeholder={t.cityPlaceholder}
          />
        </label>

        <label className="lp-field lp-field--wide">
          <span>{t.message}</span>
          <textarea
            rows={3}
            value={form.message}
            onChange={(event) => update('message', event.target.value)}
            maxLength={1000}
            placeholder={t.messagePlaceholder}
          />
        </label>

        {/* Botlar için gizli alan; insanlar görmez ve doldurmaz */}
        <label className="lp-hp" aria-hidden="true">
          {t.honeypot}
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(event) => update('website', event.target.value)}
          />
        </label>
      </div>

      <label className="lp-consent">
        <input
          type="checkbox"
          checked={form.consent}
          onChange={(event) => update('consent', event.target.checked)}
        />
        <span>{t.consent}</span>
      </label>

      {error && (
        <p className="lp-form__error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="lp-btn lp-btn--primary lp-btn--block" disabled={sending}>
        {sending ? t.sending : t.submit}
      </button>
    </form>
  );
}

// ------------------------------------------------------------------
// Hero: telefonda gerçekten tıklanabilen örnek randevu ekranı
// ------------------------------------------------------------------

const DEMO_TIMES = ['10:00', '10:30', '11:00', '13:30', '14:00', '15:30'];
const DEMO_BUSY = ['11:00', '13:30'];

function useDemoDays(locale, todayLabel) {
  return useMemo(() => {
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    const today = new Date();

    return Array.from({ length: 5 }, (_, i) => {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      return {
        key: i,
        name: i === 0 ? todayLabel : weekday.format(date).replace('.', ''),
        day: date.getDate(),
      };
    });
  }, [locale, todayLabel]);
}

function PhoneDemo({ onBooked }) {
  const text = useText();
  const t = text.demo;
  const days = useDemoDays(text.meta.locale, t.today);
  const [service, setService] = useState(0);
  const [day, setDay] = useState(1);
  const [time, setTime] = useState('14:00');
  const [done, setDone] = useState(false);
  const [busyTime, setBusyTime] = useState('');

  function pickTime(value) {
    if (DEMO_BUSY.includes(value)) {
      setBusyTime(value);
      return;
    }

    setBusyTime('');
    setTime(value);
  }

  function confirm() {
    setDone(true);
    onBooked?.({ service, day, time });
  }

  return (
    <div className="lp-phone" aria-label={t.aria}>
      <div className="lp-phone__notch" aria-hidden="true" />
      <div className="lp-phone__screen">
        <div className="lp-phone__biz">
          <span className="lp-phone__avatar" aria-hidden="true">
            {t.businessInitials}
          </span>
          <div>
            <strong>{t.businessName}</strong>
            <span>{t.sample}</span>
          </div>
        </div>

        {done ? (
          <div className="lp-phone__done" role="status">
            <span className="lp-phone__tick" aria-hidden="true">
              <Icon name="check" size={28} />
            </span>
            <strong>{t.doneTitle}</strong>
            <p>
              {t.doneWhen(days[day].name, time)}
              <br />
              {t.services[service].name}
            </p>
            <button type="button" className="lp-phone__again" onClick={() => setDone(false)}>
              {t.again}
            </button>
          </div>
        ) : (
          <>
            <p className="lp-phone__label">{t.service}</p>
            <div className="lp-phone__chips">
              {t.services.map((item, index) => (
                <button
                  key={item.name}
                  type="button"
                  className={`lp-chip${service === index ? ' is-on' : ''}`}
                  onClick={() => setService(index)}
                >
                  {item.name}
                </button>
              ))}
            </div>

            <p className="lp-phone__label">{t.day}</p>
            <div className="lp-phone__days">
              {days.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`lp-day${day === item.key ? ' is-on' : ''}`}
                  onClick={() => setDay(item.key)}
                >
                  <span>{item.name}</span>
                  <strong>{item.day}</strong>
                </button>
              ))}
            </div>

            <p className="lp-phone__label">{t.time}</p>
            <div className="lp-phone__times">
              {DEMO_TIMES.map((value) => {
                const busy = DEMO_BUSY.includes(value);

                return (
                  <button
                    key={value}
                    type="button"
                    className={`lp-time${busy ? ' is-busy' : ''}${time === value ? ' is-on' : ''}`}
                    onClick={() => pickTime(value)}
                    aria-disabled={busy}
                  >
                    {value}
                  </button>
                );
              })}
            </div>

            <p className="lp-phone__hint" role="status">
              {busyTime ? t.busy(busyTime) : ''}
            </p>

            <button type="button" className="lp-phone__cta" onClick={confirm}>
              {t.cta}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function HeroVisual() {
  const text = useText();
  const t = text.demo;
  const days = useDemoDays(text.meta.locale, t.today);
  const [booked, setBooked] = useState(null);

  return (
    <div className="lp-hero__visual">
      <div className="lp-hero__stage">
        <PhoneDemo onBooked={setBooked} />

        <div className="lp-float lp-float--top" aria-live="polite">
          <span className="lp-float__icon">
            <Icon name="calendar" />
          </span>
          <div>
            <strong>{t.addedTitle}</strong>
            <span>
              {booked
                ? t.addedLine(t.services[booked.service].name, days[booked.day].name, booked.time)
                : t.addedDefault}
            </span>
          </div>
        </div>

        <div className="lp-float lp-float--bottom">
          <span className="lp-float__icon lp-float__icon--sun">
            <Icon name="bell" />
          </span>
          <div>
            <strong>{t.remindersTitle}</strong>
            <span>{t.remindersText}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Sektör şeridi (kayan)
// ------------------------------------------------------------------

function SectorMarquee() {
  const t = useText();
  const row = [...t.sectors, ...t.sectors];

  return (
    <div className="lp-marquee" aria-label={t.band.marqueeAria}>
      <ul className="lp-marquee__track">
        {row.map((sector, index) => (
          <li key={`${sector}-${index}`} aria-hidden={index >= t.sectors.length}>
            {sector}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------
// Kağıt defter görseli (eski düzen) — dertler bölümü
// ------------------------------------------------------------------

function Notebook() {
  const t = useText().notebook;

  return (
    <div className="lp-notebook" aria-hidden="true">
      <div className="lp-notebook__page">
        <p className="lp-hand lp-hand--title">{t.day}</p>
        {t.lines.map((line) => (
          <p
            key={line.text}
            className={`lp-hand${line.struck ? ' lp-hand--struck' : ''}${line.note ? ' lp-hand--note' : ''}`}
          >
            {line.text}
          </p>
        ))}
      </div>
      <div className="lp-notebook__screen">
        <span className="lp-notebook__badge">
          <Icon name="check" size={16} /> {t.badge}
        </span>
        <ul>
          {t.screen.map((row) => (
            <li key={row.time}>
              <b>{row.time}</b> {row.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Vitrin görselleri
// ------------------------------------------------------------------

function MiniBookingVisual() {
  const t = useText().mini;

  return (
    <div className="lp-mini" aria-hidden="true">
      <div className="lp-mini__biz">
        <span className="lp-phone__avatar">{t.initials}</span>
        <div>
          <strong>{t.businessName}</strong>
          <span>{t.sample}</span>
        </div>
      </div>
      <div className="lp-mini__chips">
        {t.chips.map((chip, index) => (
          <span key={chip} className={`lp-chip${index === 0 ? ' is-on' : ''}`}>
            {chip}
          </span>
        ))}
      </div>
      <div className="lp-mini__times">
        <span className="lp-time">10:00</span>
        <span className="lp-time">10:30</span>
        <span className="lp-time is-busy">11:00</span>
        <span className="lp-time">13:30</span>
        <span className="lp-time is-on">14:00</span>
        <span className="lp-time">15:30</span>
      </div>
      <span className="lp-phone__cta">{t.cta}</span>
    </div>
  );
}

function StaffCalendarVisual() {
  const t = useText().staffCalendar;

  return (
    <div className="lp-cal" aria-hidden="true">
      <div className="lp-cal__head">
        <Icon name="calendar" size={16} />
        <strong>{t.day}</strong>
      </div>
      <div className="lp-cal__cols">
        {t.staff.map((staff) => (
          <div key={staff.name} className="lp-cal__col">
            <span className={`lp-cal__name lp-cal__name--${staff.tone}`}>{staff.name}</span>
            <div className="lp-cal__lane">
              {staff.blocks.map((block) => (
                <span
                  key={block.label + block.top}
                  className={`lp-cal__block lp-cal__block--${staff.tone}`}
                  style={{
                    top: `${block.top * 28}px`,
                    height: `${block.height * 28 - 4}px`,
                  }}
                >
                  {block.label}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="lp-cal__toast">
        <span className="lp-float__icon lp-float__icon--sun">
          <Icon name="bell" size={18} />
        </span>
        <div>
          <strong>{t.toastTitle}</strong>
          <span>{t.toastText}</span>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Özellik sekmeleri
// ------------------------------------------------------------------

function FeatureTabs() {
  const t = useText().features;
  const [active, setActive] = useState(t.groups[0].key);
  const group = t.groups.find((item) => item.key === active) || t.groups[0];

  return (
    <div className="lp-ftabs">
      <div className="lp-ftabs__list" role="tablist" aria-label={t.tablistAria}>
        {t.groups.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active === item.key}
            className={`lp-ftab${active === item.key ? ' is-on' : ''}`}
            onClick={() => setActive(item.key)}
          >
            {item.label}
            <span className="lp-ftab__count">{item.items.length}</span>
          </button>
        ))}
      </div>

      <div className="lp-fgrid" role="tabpanel">
        {group.items.map((item) => (
          <article key={item.title} className="lp-fcard">
            <span className="lp-fcard__icon">
              <Icon name={item.icon} />
            </span>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Sayfa
// ------------------------------------------------------------------

function FloatingContact() {
  const t = useText().contact;

  if (!BRAND.phone && !BRAND.whatsapp) return null;

  const wa = BRAND.whatsapp.replace(/\D/g, '');

  return (
    <div className="lp-contact">
      {BRAND.whatsapp && (
        <a
          className="lp-contact__btn lp-contact__btn--wa"
          href={`https://wa.me/${wa}`}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="chat" size={18} />
          {t.whatsapp}
        </a>
      )}
      {BRAND.phone && (
        <a className="lp-contact__btn lp-contact__btn--call" href={`tel:${BRAND.phone}`}>
          <Icon name="phone" size={18} />
          {t.call}
        </a>
      )}
    </div>
  );
}

// Dil seçici: TR | EN
function LanguageSwitch({ language, onChange }) {
  const t = useText().header;

  return (
    <div className="lp-lang" role="group" aria-label={t.language}>
      {Object.keys(LANGUAGES).map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          className={`lp-lang__btn${language === code ? ' is-on' : ''}`}
          aria-pressed={language === code}
          onClick={() => onChange(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

// Tema düğmesi: açıkken ay, karanlıkken güneş gösterir
function ThemeToggle({ theme, onToggle, withLabel = false }) {
  const t = useText().header;
  const dark = theme === 'dark';
  const label = dark ? t.toLight : t.toDark;

  return (
    <button
      type="button"
      className={`lp-theme${withLabel ? ' lp-theme--labelled' : ''}`}
      aria-label={label}
      title={label}
      aria-pressed={dark}
      onClick={onToggle}
    >
      <Icon name={dark ? 'sun' : 'moon'} size={19} />
      {withLabel && <span>{dark ? t.light : t.dark}</span>}
    </button>
  );
}

function Header({ language, onLanguage, theme, onToggleTheme }) {
  const t = useText().header;
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`lp-header${scrolled ? ' is-scrolled' : ''}`}>
      <div className="lp-header__inner">
        <a className="lp-logo" href="/">
          <img className="lp-logo__mark" src="/favicon.svg" alt="" aria-hidden="true" />
          {BRAND.name}
        </a>

        <nav className="lp-nav" aria-label={t.mainMenu}>
          {t.nav.map((item) => (
            <a key={item.href} href={item.href} className="lp-nav__link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="lp-header__actions">
          {/* Telefonda bu ikisi menünün içinde gösterilir */}
          <div className="lp-prefs lp-hide-sm">
            <LanguageSwitch language={language} onChange={onLanguage} />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
          <a href="/admin" className="lp-btn lp-btn--ghost lp-btn--sm lp-hide-md">
            {t.panel}
          </a>
          <a href="#basvuru" className="lp-btn lp-btn--dark lp-btn--sm">
            {t.apply}
          </a>
          <button
            type="button"
            className="lp-burger"
            aria-label={open ? t.closeMenu : t.openMenu}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? 'close' : 'menu'} size={22} />
          </button>
        </div>
      </div>

      {open && (
        <nav className="lp-mobile-nav" aria-label={t.mobileMenu}>
          <div className="lp-mobile-nav__prefs">
            <LanguageSwitch language={language} onChange={onLanguage} />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} withLabel />
          </div>
          {t.nav.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
          <a href="/admin">{t.panel}</a>
        </nav>
      )}
    </header>
  );
}

function LandingPage() {
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  return (
    <TextContext.Provider value={t}>
      <div className="lp" data-theme={theme}>
        <Header
          language={language}
          onLanguage={setLanguage}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <main>
          {/* HERO */}
          <section className="lp-hero">
            <div className="lp-hero__text">
              <p className="lp-pill">
                <span className="lp-pill__dot" aria-hidden="true" />
                {t.hero.pill}
              </p>
              <h1>{t.hero.title}</h1>
              <p className="lp-lead">{t.hero.lead}</p>

              <ul className="lp-checks">
                {t.hero.checks.map((item) => (
                  <li key={item}>
                    <Icon name="check" size={18} />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="lp-hero__actions">
                <a href="#basvuru" className="lp-btn lp-btn--primary lp-btn--lg">
                  {t.hero.primary}
                </a>
                <a href="#nasil" className="lp-btn lp-btn--ghost lp-btn--lg">
                  {t.hero.secondary}
                </a>
              </div>
              <p className="lp-hero__note">{t.hero.note}</p>
            </div>

            <HeroVisual />
          </section>

          {/* SEKTÖRLER */}
          <section id="sektorler" className="lp-band">
            <p className="lp-band__title">{t.band.title}</p>
            <SectorMarquee />
            <ul className="lp-band__facts">
              {t.band.facts.map((fact) => (
                <li key={fact}>
                  <Icon name="check" size={18} /> {fact}
                </li>
              ))}
            </ul>
          </section>

          {/* DERTLER */}
          <section className="lp-section lp-pains">
            <div className="lp-section__head">
              <h2>{t.pains.title}</h2>
              <p>{t.pains.lead}</p>
            </div>

            <div className="lp-pains__grid">
              <Notebook />

              <div className="lp-pains__list">
                {t.pains.items.map((item) => (
                  <article key={item.pain} className="lp-pain">
                    <span className="lp-pain__icon">
                      <Icon name={item.icon} />
                    </span>
                    <div>
                      <p className="lp-pain__problem">{item.pain}</p>
                      <p className="lp-pain__fix">{item.fix}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* VİTRİN */}
          <section className="lp-section lp-showcase">
            {[
              { key: 'customer', visual: <MiniBookingVisual />, stage: 'lp-show__stage' },
              { key: 'owner', visual: <StaffCalendarVisual />, stage: 'lp-show__stage lp-show__stage--soft' },
            ].map(({ key, visual, stage }) => {
              const item = t.showcase[key];

              return (
                <article key={key} className="lp-show">
                  <p className="lp-show__for">{item.for}</p>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  <ul className="lp-checks lp-checks--sm">
                    {item.checks.map((check) => (
                      <li key={check}>
                        <Icon name="check" size={18} /> {check}
                      </li>
                    ))}
                  </ul>
                  <div className={stage}>{visual}</div>
                </article>
              );
            })}
          </section>

          {/* ÖZELLİKLER */}
          <section id="ozellikler" className="lp-section">
            <div className="lp-section__head">
              <h2>{t.features.title}</h2>
              <p>{t.features.lead}</p>
            </div>
            <FeatureTabs />
          </section>

          {/* NASIL ÇALIŞIR */}
          <section id="nasil" className="lp-section lp-how">
            <div className="lp-section__head">
              <h2>{t.how.title}</h2>
            </div>

            <ol className="lp-steps">
              {t.how.steps.map((step, index) => (
                <li key={step.title} className="lp-step">
                  <span className="lp-step__num" aria-hidden="true">
                    {index + 1}
                  </span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>

            <div className="lp-how__actions">
              <a href="#basvuru" className="lp-btn lp-btn--primary lp-btn--lg">
                {t.how.primary}
              </a>
              {BRAND.phone && (
                <a href={`tel:${BRAND.phone}`} className="lp-btn lp-btn--ghost lp-btn--lg">
                  {t.how.call}
                </a>
              )}
            </div>
          </section>

          {/* SORULAR */}
          <section id="sorular" className="lp-section lp-faq">
            <div className="lp-faq__head">
              <h2>{t.faq.title}</h2>
              <p>{t.faq.lead}</p>
            </div>

            <div className="lp-faq__list">
              {t.faq.items.map((item) => (
                <details key={item.q} className="lp-qa">
                  <summary>
                    {item.q}
                    <Icon name="chevron" size={18} />
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          {/* BAŞVURU */}
          <section id="basvuru" className="lp-apply">
            <div className="lp-apply__text">
              <h2>{t.apply.title}</h2>
              {t.apply.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>

            {/* Dil değişince form sıfırlanır; yarım kalan hata mesajı eski dilde kalmasın */}
            <ApplicationForm key={language} />
          </section>
        </main>

        <footer className="lp-footer">
          <div className="lp-footer__grid">
            <div className="lp-footer__brand">
              <a className="lp-logo" href="/">
                <img className="lp-logo__mark" src="/favicon.svg" alt="" aria-hidden="true" />
                {BRAND.name}
              </a>
              <p>{t.footer.tagline}</p>
            </div>

            <div>
              <h4>{t.footer.pages}</h4>
              <ul>
                {t.header.nav.map((item) => (
                  <li key={item.href}>
                    <a href={item.href}>{item.label}</a>
                  </li>
                ))}
                <li>
                  <a href="#basvuru">{t.footer.apply}</a>
                </li>
                <li>
                  <a href="/admin">{t.footer.panel}</a>
                </li>
              </ul>
            </div>

            <div className="lp-footer__sectors">
              <h4>{t.footer.forWhom}</h4>
              <ul>
                {t.sectors.map((sector) => (
                  <li key={sector}>{sector}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lp-footer__bottom">
            <span>
              © {new Date().getFullYear()} {BRAND.name}. {t.footer.rights}
            </span>
          </div>
        </footer>

        <FloatingContact />
      </div>
    </TextContext.Provider>
  );
}

export default LandingPage;
