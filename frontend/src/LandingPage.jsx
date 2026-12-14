import { createContext, useContext, useEffect, useRef, useState } from 'react';
import API_BASE_URL from './api.js';
import BRAND from './brand.js';
import { LANGUAGES, useLanguage, useTheme } from './landing/preferences.js';
import { USAGE_CHAPTER_STARTS } from './landing/videoChapters.js';
import { LANDING_ONLY } from './landing/mode.js';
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
  volume: 'M11 5L6 9H3v6h3l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',
  mute: 'M11 5L6 9H3v6h3l5 4V5zM22 9l-6 6M16 9l6 6',
  pause: 'M9 5v14M15 5v14',
  play: 'M8 5.5v13l10.5-6.5z',
  captions: 'M3 6h18v12H3zM10.5 10.2a2.2 2.2 0 1 0 0 3.6M17.5 10.2a2.2 2.2 0 1 0 0 3.6',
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

// "+905398842502" → "+90 539 884 25 02" (Türkiye cep numarası değilse olduğu gibi)
function formatPhone(phone) {
  const digits = phone.replace(/\D/g, '');
  const match = digits.match(/^90(\d{3})(\d{3})(\d{2})(\d{2})$/);
  return match ? `+90 ${match[1]} ${match[2]} ${match[3]} ${match[4]}` : phone;
}

// "Sadece tanıtım" derlemesinde başvuru formunun yerine: WhatsApp ve telefon.
// Numaralar ortam değişkenlerinden gelir (brand.js).
function ContactBox() {
  const t = useText().contactBox;
  const whatsapp = BRAND.whatsapp.replace(/\D/g, '');

  return (
    <div className="lp-form lp-contactbox">
      <h3>{t.title}</h3>
      <p>{t.text}</p>

      <div className="lp-contactbox__actions">
        {BRAND.whatsapp && (
          <a
            className="lp-btn lp-btn--lg lp-btn--block lp-contactbox__wa"
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="chat" />
            {t.whatsapp}
          </a>
        )}
        {BRAND.phone && (
          <a className="lp-btn lp-btn--lg lp-btn--block lp-btn--ghost" href={`tel:${BRAND.phone}`}>
            <Icon name="phone" />
            {t.call}
            <span className="lp-contactbox__number">{formatPhone(BRAND.phone)}</span>
          </a>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Videolar
// ------------------------------------------------------------------

// Dosyalar public/videos/ altındadır (video/araclar/web-hazirla.mjs üretir)
const HERO_VIDEO = {
  wide: { src: '/videos/tanitim-yatay.mp4', poster: '/videos/tanitim-yatay.jpg' },
  tall: { src: '/videos/tanitim-dikey.mp4', poster: '/videos/tanitim-dikey.jpg' },
};

const USAGE_VIDEO = {
  src: '/videos/kullanim-videosu.mp4',
  poster: '/videos/kullanim-videosu.jpg',
  subtitles: '/videos/kullanim-videosu.tr.vtt',
};

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);

  return matches;
}

// Videodaki yazılar Türkçe: İngilizce sayfada köşede "Türkçe" etiketi
function LanguageTag({ text, note }) {
  if (!text) return null;

  return (
    <span className="lp-vtag" lang="tr" title={note}>
      <span className="lp-sr">{note}: </span>
      {text}
    </span>
  );
}

// Hero: tanıtım filmi. Masaüstünde yatay, telefonda dikey (telefon çerçevesinde).
// Sessiz ve döngüde oynar; "Hareketi azalt" açıksa kendiliğinden başlamaz.
function HeroVideo() {
  const t = useText().heroVideo;
  const tall = useMediaQuery('(max-width: 760px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const source = tall ? HERO_VIDEO.tall : HERO_VIDEO.wide;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    setMuted(true);

    if (reducedMotion) {
      video.pause();
      return;
    }

    video.play().catch(() => {
      // Tarayıcı kendiliğinden oynatmaya izin vermezse kapak görseli kalır
    });
  }, [source.src, reducedMotion]);

  function togglePlay() {
    const video = videoRef.current;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }

  function toggleSound() {
    const video = videoRef.current;
    video.muted = !video.muted;
    setMuted(video.muted);
    if (!video.muted && video.paused) video.play().catch(() => {});
  }

  return (
    <div className={`lp-hero__media${tall ? ' lp-hero__media--tall' : ''}`}>
      <div className={tall ? 'lp-vphone' : 'lp-vframe'}>
        <video
          key={source.src}
          ref={videoRef}
          className="lp-vframe__video"
          src={source.src}
          poster={source.poster}
          muted
          loop
          playsInline
          autoPlay={!reducedMotion}
          preload={reducedMotion ? 'none' : 'auto'}
          aria-label={t.label}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />

        <LanguageTag text={t.languageTag} note={t.languageNote} />

        {!playing && reducedMotion ? (
          <button type="button" className="lp-vplay" onClick={togglePlay} aria-label={t.play}>
            <Icon name="play" size={30} />
          </button>
        ) : (
          <div className="lp-vctrl">
            <button
              type="button"
              className="lp-vbtn"
              onClick={togglePlay}
              aria-label={playing ? t.pause : t.play}
              title={playing ? t.pause : t.play}
            >
              <Icon name={playing ? 'pause' : 'play'} size={18} />
            </button>
            <button
              type="button"
              className="lp-vbtn"
              onClick={toggleSound}
              aria-pressed={!muted}
              aria-label={muted ? t.soundOn : t.soundOff}
              title={muted ? t.soundOn : t.soundOff}
            >
              <Icon name={muted ? 'mute' : 'volume'} size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function formatClock(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

// "Nasıl çalışır?": kullanım videosu. Kendiliğinden oynamaz; video dosyası ancak
// oynat düğmesine (ya da bir bölüme) basılınca yüklenir. Bölüm listesi ve altyazı.
function UsageVideo() {
  const t = useText().usageVideo;
  const videoRef = useRef(null);
  const pendingSeek = useRef(0);
  const [started, setStarted] = useState(false);
  const [active, setActive] = useState(-1);
  const [subtitles, setSubtitles] = useState(true);

  // Kaynak ilk kez eklenince yükle, istenen saniyeye git ve oynat
  useEffect(() => {
    if (!started) return;
    const video = videoRef.current;

    function go() {
      if (pendingSeek.current) video.currentTime = pendingSeek.current;
      video.play().catch(() => {});
    }

    video.addEventListener('loadedmetadata', go, { once: true });
    video.load();
    return () => video.removeEventListener('loadedmetadata', go);
  }, [started]);

  // Altyazıyı aç/kapat; oynatıcının kendi altyazı düğmesiyle de eşit kalsın
  useEffect(() => {
    if (!started) return undefined;
    const tracks = videoRef.current.textTracks;

    function apply() {
      for (const track of tracks) track.mode = subtitles ? 'showing' : 'hidden';
    }

    function sync() {
      const track = tracks[0];
      if (track) setSubtitles(track.mode === 'showing');
    }

    apply();
    tracks.addEventListener('addtrack', apply);
    tracks.addEventListener('change', sync);
    return () => {
      tracks.removeEventListener('addtrack', apply);
      tracks.removeEventListener('change', sync);
    };
  }, [started, subtitles]);

  function playFrom(seconds) {
    const video = videoRef.current;

    if (!started) {
      pendingSeek.current = seconds;
      setStarted(true);
      return;
    }

    video.currentTime = seconds;
    video.play().catch(() => {});
  }

  function onTimeUpdate(event) {
    const now = event.currentTarget.currentTime + 0.2;
    let index = 0;
    USAGE_CHAPTER_STARTS.forEach((start, i) => {
      if (start <= now) index = i;
    });
    setActive(index);
  }

  return (
    <div className="lp-tour__grid">
      <div className="lp-tour__player">
        <div className="lp-vframe lp-vframe--flat">
          <video
            ref={videoRef}
            className="lp-vframe__video"
            poster={USAGE_VIDEO.poster}
            preload="none"
            playsInline
            controls={started}
            aria-label={t.label}
            onTimeUpdate={onTimeUpdate}
          >
            {started && <source src={USAGE_VIDEO.src} type="video/mp4" />}
            {started && (
              <track
                kind="subtitles"
                src={USAGE_VIDEO.subtitles}
                srcLang="tr"
                label={t.subtitleLabel}
                default
              />
            )}
          </video>

          <LanguageTag text={t.languageTag} note={t.languageNote} />

          {!started && (
            <button type="button" className="lp-tour__start" onClick={() => playFrom(0)}>
              <span className="lp-tour__play" aria-hidden="true">
                <Icon name="play" size={34} />
              </span>
              <span className="lp-sr">{t.play}</span>
              <span className="lp-tour__duration" aria-hidden="true">
                {t.duration}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="lp-tour__side">
        <div className="lp-tour__side-head">
          <h3>{t.chaptersTitle}</h3>
          <button
            type="button"
            className={`lp-cc${subtitles ? ' is-on' : ''}`}
            aria-pressed={subtitles}
            onClick={() => setSubtitles((value) => !value)}
          >
            <Icon name="captions" size={18} />
            {t.subtitles}: {subtitles ? t.subtitlesOn : t.subtitlesOff}
          </button>
        </div>
        <p className="lp-tour__hint">{t.chaptersHint}</p>

        <ol className="lp-chapters">
          {t.chapters.map((title, index) => (
            <li key={title}>
              <button
                type="button"
                className={`lp-chapter${active === index ? ' is-on' : ''}`}
                aria-current={active === index ? 'true' : undefined}
                onClick={() => playFrom(USAGE_CHAPTER_STARTS[index])}
              >
                <span className="lp-chapter__time">{formatClock(USAGE_CHAPTER_STARTS[index])}</span>
                <span className="lp-chapter__title">{title}</span>
              </button>
            </li>
          ))}
        </ol>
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
          {!LANDING_ONLY && (
            <a href="/admin" className="lp-btn lp-btn--ghost lp-btn--sm lp-hide-md">
              {t.panel}
            </a>
          )}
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
          {!LANDING_ONLY && <a href="/admin">{t.panel}</a>}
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

              <div className="lp-hero__actions">
                <a href="#basvuru" className="lp-btn lp-btn--primary lp-btn--lg">
                  {t.hero.primary}
                </a>
              </div>
            </div>

            <HeroVideo />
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

          {/* NASIL ÇALIŞIR: kullanım videosu */}
          <section id="nasil-calisir" className="lp-section lp-tour">
            <div className="lp-section__head">
              <h2>{t.usageVideo.title}</h2>
              <p>{t.usageVideo.lead}</p>
            </div>
            <UsageVideo />
          </section>

          {/* BAŞLANGIÇ ADIMLARI */}
          <section id="baslangic" className="lp-section lp-how">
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

            {/* Dil değişince form sıfırlanır; yarım kalan hata mesajı eski dilde kalmasın.
                "Sadece tanıtım" derlemesinde backend olmadığı için form yerine iletişim kutusu. */}
            {LANDING_ONLY ? <ContactBox /> : <ApplicationForm key={language} />}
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
                {!LANDING_ONLY && (
                  <li>
                    <a href="/admin">{t.footer.panel}</a>
                  </li>
                )}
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
