import { useEffect, useState } from 'react';
import tr from './locales/tr.js';
import en from './locales/en.js';
import { LANDING_ONLY } from './mode.js';

// Tanıtım sitesinin dil ve tema tercihi.
// Tercih tarayıcıda (localStorage) hatırlanır. Gizli pencerede ya da
// depolama kapalıysa sessizce varsayılana döner.

// "Sadece tanıtım" derlemesinde formdan söz eden metinler, her dil dosyasındaki
// landingOnly bölümüyle değiştirilir (bölüm bölüm birleştirilir).
// faq.answers: { sıra: 'yeni cevap' } yalnızca o soruların cevabını değiştirir.
function withLandingTexts(texts) {
  if (!LANDING_ONLY || !texts.landingOnly) return texts;

  const merged = { ...texts };
  for (const [section, override] of Object.entries(texts.landingOnly)) {
    merged[section] = { ...texts[section], ...override };
  }

  const answers = texts.landingOnly.faq?.answers;
  if (answers) {
    merged.faq.items = texts.faq.items.map((item, index) =>
      answers[index] ? { ...item, a: answers[index] } : item);
  }

  return merged;
}

export const LANGUAGES = { tr: withLandingTexts(tr), en: withLandingTexts(en) };
export const DEFAULT_LANGUAGE = 'tr';
export const THEMES = ['light', 'dark'];
export const DEFAULT_THEME = 'light';

const LANGUAGE_KEY = 'randevumtakip.lang';
const THEME_KEY = 'randevumtakip.theme';

function read(key, allowed, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Depolama kullanılamıyorsa tercih yalnızca bu oturumda geçerli olur
  }
}

function usePreference(key, allowed, fallback) {
  const [value, setValue] = useState(() => read(key, allowed, fallback));

  useEffect(() => {
    write(key, value);
  }, [key, value]);

  return [value, setValue];
}

// Seçili dilin metinleri; <html lang>, sayfa başlığı ve açıklaması da güncellenir
export function useLanguage() {
  const [language, setLanguage] = usePreference(
    LANGUAGE_KEY, Object.keys(LANGUAGES), DEFAULT_LANGUAGE);

  const t = LANGUAGES[language];

  useEffect(() => {
    document.documentElement.lang = t.meta.lang;
    document.title = t.meta.title;

    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute('content', t.meta.description);
  }, [t]);

  return { language, setLanguage, t };
}

const THEME_COLORS = { light: '#152420', dark: '#0b1210' };

// Açık / karanlık tema. Varsayılan açık (cihaz ayarına bakılmaz).
export function useTheme() {
  const [theme, setTheme] = usePreference(THEME_KEY, THEMES, DEFAULT_THEME);

  useEffect(() => {
    // Tarayıcının kendi denetimleri (kaydırma çubuğu, seçim kutuları) de uysun
    document.documentElement.style.colorScheme = theme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme]);
  }, [theme]);

  return {
    theme,
    toggleTheme: () => setTheme((current) => (current === 'dark' ? 'light' : 'dark')),
  };
}
