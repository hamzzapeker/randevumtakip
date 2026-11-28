import { useEffect, useMemo, useRef, useState } from 'react';
import API_BASE_URL from './api.js';
import BRAND from './brand.js';
import CustomerPushCard from './CustomerPushCard.jsx';
import {
  confirmFirebaseCode,
  firebaseEnabled,
  firebaseErrorMessage,
  sendFirebaseCode,
} from './firebase.js';
import './CustomerBooking.css';

// Müşteriye kaç günlük tarih seçeneği gösterileceği
const DAY_COUNT = 14;

const STEPS = ['Hizmet', 'Tarih ve saat'];

// ---------------------------------------------------------------------------
// Yardımcı fonksiyonlar
// ---------------------------------------------------------------------------

// Date nesnesini "2026-11-17" biçimine çevirir (saat dilimi kaymasından etkilenmez)
function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Bugünden başlayarak DAY_COUNT kadar gün üretir
function buildDays() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return Array.from({ length: DAY_COUNT }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() + index);
    return day;
  });
}

const weekdayShort = new Intl.DateTimeFormat('tr-TR', { weekday: 'short' });
const monthShort = new Intl.DateTimeFormat('tr-TR', { month: 'short' });
const longDate = new Intl.DateTimeFormat('tr-TR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

// Backend'den gelen "2026-11-17T09:00:00" değerini yerel Date nesnesine çevirir
function parseSlot(slot) {
  const [datePart, timePart] = slot.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [h, mi] = timePart.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi);
}

function formatTime(date) {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function formatPrice(price) {
  const value = Number(price);

  if (!Number.isFinite(value) || value <= 0) {
    return '';
  }

  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function initialsOf(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase('tr-TR'))
    .join('');
}

// Telefon alanına yazılanı yalnızca 10 haneye (5XXXXXXXXX) indirger
function toPhoneDigits(value) {
  let digits = value.replace(/\D/g, '');

  if (digits.length > 10 && digits.startsWith('90')) {
    digits = digits.slice(2);
  }

  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits.slice(0, 10);
}

// 10 haneyi ekranda "(5XX) XXX XX XX" biçiminde gösterir
function formatPhone(digits) {
  if (!digits) {
    return '';
  }

  let output = `(${digits.slice(0, 3)}`;

  if (digits.length > 3) {
    output += `) ${digits.slice(3, 6)}`;
  }

  if (digits.length > 6) {
    output += ` ${digits.slice(6, 8)}`;
  }

  if (digits.length > 8) {
    output += ` ${digits.slice(8, 10)}`;
  }

  return output;
}

function isValidPhone(digits) {
  return /^5\d{9}$/.test(digits);
}

function formatCountdown(seconds) {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Ana bileşen
// ---------------------------------------------------------------------------

function CustomerBooking({ slug }) {
  const days = useMemo(() => buildDays(), []);

  // İşletme ve hizmetler
  const [business, setBusiness] = useState(null);
  const [pageState, setPageState] = useState('loading');
  const [services, setServices] = useState([]);
  const [profile, setProfile] = useState(null);

  // Hangi ekran: checking | phone | code | name | menu | profile | booking | appointments
  const [view, setView] = useState('checking');

  // Giriş
  const [customer, setCustomer] = useState(null);
  const [phoneDigits, setPhoneDigits] = useState('');
  const [code, setCode] = useState('');
  const [codeSentTo, setCodeSentTo] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [flash, setFlash] = useState('');
  const codeInputRef = useRef(null);
  // Firebase açıkken gönderilen kodun doğrulama bilgisi
  const firebaseConfirmRef = useRef(null);

  // Randevu adımları ve seçimler
  const [step, setStep] = useState(0);
  const [selectedServiceId, setSelectedServiceId] = useState('');

  // Çalışan seçimi ("" = Fark etmez)
  const [staffOptions, setStaffOptions] = useState({});
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [activeStaffCount, setActiveStaffCount] = useState(1);
  const [selectedDate, setSelectedDate] = useState(toDateKey(days[0]));
  const [selectedSlot, setSelectedSlot] = useState('');

  // Müsait saatler (schedule: günün bütün saatleri ve durumları)
  const [slots, setSlots] = useState([]);
  const [schedule, setSchedule] = useState([]);
  // Çizelge (bütün saatler) ya da yalnızca boş saatler
  const [onlyFree, setOnlyFree] = useState(false);
  const firstFreeRef = useRef(null);
  const [slotsState, setSlotsState] = useState('idle');
  const [slotsMessage, setSlotsMessage] = useState('');
  const [slotsRefreshKey, setSlotsRefreshKey] = useState(0);
  const [notice, setNotice] = useState('');

  // Onay ve sonuç
  const [notes, setNotes] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [booking, setBooking] = useState(null);

  // Randevularım
  const [myAppointments, setMyAppointments] = useState([]);
  const [myState, setMyState] = useState('idle');
  const [cancelMinHours, setCancelMinHours] = useState(2);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const authUrl = business
    ? `${API_BASE_URL}/businesses/${business.id}/customer-auth`
    : '';

  const selectedService = services.find(
    (service) => service.id === selectedServiceId
  );

  const currentStaffOptions = Array.isArray(staffOptions[selectedServiceId])
    ? staffOptions[selectedServiceId]
    : [];

  // Bu hizmeti birden fazla kişi veriyorsa müşteri seçebilir
  const showStaffPicker = currentStaffOptions.length > 1;

  const selectedStaff = currentStaffOptions.find(
    (item) => item.id === selectedStaffId
  );

  const slotStart = selectedSlot ? parseSlot(selectedSlot) : null;

  const slotEnd =
    slotStart && selectedService
      ? new Date(
          slotStart.getTime() + selectedService.durationMinutes * 60000
        )
      : null;

  // -------------------------------------------------------------------------
  // Sunucu ile konuşma
  // -------------------------------------------------------------------------

  // POST/PUT isteklerinde güvenlik tokenı ve oturum çerezi gönderir
  async function sendJson(url, method, body) {
    const csrfResponse = await fetch(`${authUrl}/csrf`, {
      credentials: 'include',
    });
    const csrf = await readJson(csrfResponse);

    const response = await fetch(url, {
      method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': csrf.token || '',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    return {
      ok: response.ok,
      status: response.status,
      data: await readJson(response),
    };
  }

  // Oturum düştüyse müşteriyi giriş ekranına götürür
  function handleSessionExpired() {
    setCustomer(null);
    setCode('');
    setAuthError('Oturumun sona erdi. Lütfen tekrar giriş yap.');
    setView('phone');
  }

  // 1) İşletmeyi, hizmetleri ve müşteri oturumunu yükle
  useEffect(() => {
    let cancelled = false;

    async function loadPage() {
      try {
        const businessResponse = await fetch(
          `${API_BASE_URL}/businesses/slug/${encodeURIComponent(slug)}`
        );

        if (!businessResponse.ok) {
          if (!cancelled) {
            setPageState('notfound');
          }
          return;
        }

        const businessData = await businessResponse.json();

        if (cancelled) {
          return;
        }

        setBusiness(businessData);
        document.title = `${businessData.name} | Online Randevu`;

        // İşletmenin tanıtım, adres ve iletişim bilgileri (olmasa da sayfa açılır)
        try {
          const profileResponse = await fetch(
            `${API_BASE_URL}/businesses/${businessData.id}/profile`
          );

          if (profileResponse.ok && !cancelled) {
            setProfile(await profileResponse.json());
          }
        } catch (error) {
          console.warn('İşletme bilgileri alınamadı:', error);
        }

        if (businessData.status !== 'ACTIVE') {
          setPageState('suspended');
          return;
        }

        const servicesResponse = await fetch(
          `${API_BASE_URL}/businesses/${businessData.id}/services/active`
        );

        if (!servicesResponse.ok) {
          throw new Error('Hizmetler alınamadı.');
        }

        const servicesData = await servicesResponse.json();

        try {
          const staffResponse = await fetch(
            `${API_BASE_URL}/businesses/${businessData.id}/staff-options`
          );

          if (staffResponse.ok && !cancelled) {
            setActiveStaffCount((await staffResponse.json()).length);
          }
        } catch (error) {
          console.warn('Çalışan listesi alınamadı:', error);
        }

        // Daha önce giriş yapmış mı?
        const meResponse = await fetch(
          `${API_BASE_URL}/businesses/${businessData.id}/customer-auth/me`,
          { credentials: 'include' }
        );

        const me = meResponse.ok ? await meResponse.json() : null;

        if (!cancelled) {
          setServices(servicesData);
          setPageState('ready');

          if (me) {
            setCustomer(me);
            setView(me.needsName ? 'name' : 'menu');
          } else {
            setView('phone');
          }
        }
      } catch (error) {
        console.error('Müşteri sayfası yüklenemedi:', error);

        if (!cancelled) {
          setPageState('error');
        }
      }
    }

    loadPage();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  // 2) "Tekrar gönder" geri sayımı
  useEffect(() => {
    if (resendIn <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => setResendIn((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  // Kod ekranında işlem bitince imleci kod kutusuna geri getir
  useEffect(() => {
    if (view === 'code' && !authBusy) {
      codeInputRef.current?.focus();
    }
  }, [view, authBusy]);

  // 3) Hizmet veya tarih değişince müsait saatleri getir
  useEffect(() => {
    if (
      !business ||
      view !== 'booking' ||
      !selectedServiceId ||
      step < 1
    ) {
      return;
    }

    let cancelled = false;

    async function loadSlots() {
      setSlotsState('loading');
      setSlotsMessage('');
      setSlots([]);
      setSchedule([]);

      try {
        const response = await fetch(
          `${API_BASE_URL}/businesses/${business.id}/appointments/day-schedule` +
            `?serviceId=${selectedServiceId}&date=${selectedDate}` +
            (selectedStaffId ? `&staffId=${selectedStaffId}` : '')
        );

        if (!response.ok) {
          const data = await readJson(response);
          const message = data.error || '';
          console.warn('Müsait saatler alınamadı:', message);

          if (!cancelled) {
            setSlotsState('error');
            setSlotsMessage(
              message.includes('online randevu kabul etmiyor')
                ? message
                : 'Bu gün için online randevu alınamıyor.'
            );
          }
          return;
        }

        const data = await response.json();

        if (!cancelled) {
          setSchedule(data);
          // Alınabilir saatler: eski düğme görünümü ve seçim kontrolü için
          setSlots(
            data.filter((item) => item.status === 'AVAILABLE').map((item) => item.time)
          );
          setSlotsState('ready');
        }
      } catch (error) {
        console.error('Müsait saat hatası:', error);

        if (!cancelled) {
          setSlotsState('error');
          setSlotsMessage(
            'Saatler yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.'
          );
        }
      }
    }

    loadSlots();

    return () => {
      cancelled = true;
    };
  }, [
    business,
    view,
    selectedServiceId,
    selectedStaffId,
    selectedDate,
    step,
    slotsRefreshKey,
  ]);

  // Çizelge açılınca ilk boş saate kaydır (önünde birkaç dolu/geçmiş saat varsa)
  useEffect(() => {
    if (slotsState !== 'ready' || onlyFree) return;

    const firstFreeIndex = schedule.findIndex((item) => item.status === 'AVAILABLE');
    if (firstFreeIndex < 4 || !firstFreeRef.current) return;

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    firstFreeRef.current.scrollIntoView({
      block: 'center',
      behavior: reduce ? 'auto' : 'smooth',
    });
  }, [slotsState, schedule, onlyFree]);

  // -------------------------------------------------------------------------
  // Giriş işlemleri
  // -------------------------------------------------------------------------

  async function requestCode(event) {
    event?.preventDefault();

    if (!isValidPhone(phoneDigits)) {
      setAuthError('Lütfen 5 ile başlayan 10 haneli cep numaranı yaz.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');

    // Kodu Google (Firebase) gönderir
    if (firebaseEnabled) {
      try {
        firebaseConfirmRef.current = await sendFirebaseCode(`+90${phoneDigits}`);
        setCode('');
        setCodeSentTo(
          `+90 ${phoneDigits.slice(0, 3)} *** ** ${phoneDigits.slice(8)}`
        );
        setResendIn(60);
        setView('code');
      } catch (error) {
        setAuthError(firebaseErrorMessage(error));
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    try {
      const result = await sendJson(`${authUrl}/request-code`, 'POST', {
        phone: `+90${phoneDigits}`,
      });

      if (!result.ok) {
        setAuthError(result.data.error || 'Kod gönderilemedi.');

        if (result.status === 429 && result.data.retryAfterSeconds) {
          setResendIn(result.data.retryAfterSeconds);
        }
        return;
      }

      setCode('');
      setCodeSentTo(result.data.phoneMasked);
      setResendIn(result.data.resendInSeconds || 60);
      setView('code');
    } catch (error) {
      console.error('Kod gönderme hatası:', error);
      setAuthError('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function verifyCode(codeValue) {
    if (!/^\d{6}$/.test(codeValue)) {
      setAuthError('Kod 6 haneli olmalı.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');

    try {
      let result;

      if (firebaseEnabled) {
        if (!firebaseConfirmRef.current) {
          setAuthError('Lütfen yeni kod iste.');
          return;
        }

        let idToken;

        try {
          idToken = await confirmFirebaseCode(firebaseConfirmRef.current, codeValue);
        } catch (error) {
          setAuthError(firebaseErrorMessage(error));
          setCode('');
          return;
        }

        result = await sendJson(`${authUrl}/firebase-login`, 'POST', { idToken });

        // Belge bir kez kullanılsın
        if (result.ok) firebaseConfirmRef.current = null;
      } else {
        result = await sendJson(`${authUrl}/verify-code`, 'POST', {
          phone: `+90${phoneDigits}`,
          code: codeValue,
        });
      }

      if (!result.ok) {
        setAuthError(result.data.error || 'Kod doğrulanamadı.');
        setCode('');
        return;
      }

      setCustomer(result.data);
      setCode('');
      setFlash('Telefonun doğrulandı.');

      if (result.data.needsName) {
        setNameInput('');
        setView('name');
      } else {
        setView('menu');
      }
    } catch (error) {
      console.error('Kod doğrulama hatası:', error);
      setAuthError('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      setAuthBusy(false);
    }
  }

  function handleCodeChange(value) {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    setCode(digits);

    // 6 hane tamamlanınca otomatik doğrula
    if (digits.length === 6 && !authBusy) {
      verifyCode(digits);
    }
  }

  async function saveName(event, nextView) {
    event.preventDefault();

    const name = nameInput.trim();

    if (name.length < 2) {
      setAuthError('Lütfen adını ve soyadını yaz.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');

    try {
      const result = await sendJson(`${authUrl}/me`, 'PUT', {
        fullName: name,
      });

      if (result.status === 401) {
        handleSessionExpired();
        return;
      }

      if (!result.ok) {
        setAuthError(result.data.error || 'Bilgiler kaydedilemedi.');
        return;
      }

      setCustomer(result.data);
      setFlash(nextView === 'menu' ? '' : 'Bilgilerin güncellendi.');
      setView(nextView);
    } catch (error) {
      console.error('Ad kaydetme hatası:', error);
      setAuthError('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function logout() {
    try {
      await sendJson(`${authUrl}/logout`, 'POST');
    } catch (error) {
      console.error('Çıkış hatası:', error);
    }

    setCustomer(null);
    setPhoneDigits('');
    setCode('');
    setAuthError('');
    setFlash('');
    resetBooking();
    setView('phone');
  }

  // -------------------------------------------------------------------------
  // Randevu işlemleri
  // -------------------------------------------------------------------------

  // -------------------------------------------------------------------------
  // Randevularım
  // -------------------------------------------------------------------------

  async function loadMyAppointments() {
    setMyState('loading');

    try {
      const response = await fetch(
        `${API_BASE_URL}/businesses/${business.id}/my-appointments`,
        { credentials: 'include' }
      );

      if (response.status === 401) {
        handleSessionExpired();
        return;
      }

      if (!response.ok) {
        throw new Error('Randevular alınamadı.');
      }

      const data = await response.json();
      setMyAppointments(data.appointments || []);
      setCancelMinHours(data.cancelMinHours ?? 2);
      setMyState('ready');
    } catch (error) {
      console.error('Randevularım yüklenemedi:', error);
      setMyState('error');
    }
  }

  function openAppointments() {
    openView('appointments');
    loadMyAppointments();
  }

  async function cancelMyAppointment() {
    if (!cancelTarget) {
      return;
    }

    setCancelBusy(true);
    setCancelError('');

    try {
      const result = await sendJson(
        `${API_BASE_URL}/businesses/${business.id}/my-appointments/${cancelTarget.id}/cancel`,
        'PATCH'
      );

      if (result.status === 401) {
        setCancelTarget(null);
        handleSessionExpired();
        return;
      }

      if (!result.ok) {
        setCancelError(result.data.error || 'Randevu iptal edilemedi.');
        return;
      }

      setCancelTarget(null);
      setFlash('Randevun iptal edildi.');
      loadMyAppointments();
    } catch (error) {
      console.error('İptal hatası:', error);
      setCancelError('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      setCancelBusy(false);
    }
  }

  function resetBooking() {
    setBooking(null);
    setStep(0);
    setSelectedServiceId('');
    setSelectedStaffId('');
    setSelectedSlot('');
    setSelectedDate(toDateKey(days[0]));
    setNotes('');
    setNotice('');
    setSubmitError('');
  }

  function openView(nextView) {
    setAuthError('');
    setFlash('');
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function startBooking() {
    resetBooking();
    openView('booking');
  }

  function goToStep(nextStep) {
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function loadStaffOptions(serviceId) {
    if (staffOptions[serviceId]) {
      return;
    }

    setStaffOptions((map) => ({ ...map, [serviceId]: 'loading' }));

    try {
      const response = await fetch(
        `${API_BASE_URL}/businesses/${business.id}/staff-options?serviceId=${serviceId}`
      );

      const data = response.ok ? await response.json() : [];
      setStaffOptions((map) => ({ ...map, [serviceId]: data }));
    } catch (error) {
      console.warn('Çalışanlar alınamadı:', error);
      setStaffOptions((map) => ({ ...map, [serviceId]: [] }));
    }
  }

  function chooseService(serviceId) {
    if (serviceId !== selectedServiceId) {
      setSelectedServiceId(serviceId);
      setSelectedStaffId('');
      setSelectedSlot('');
      loadStaffOptions(serviceId);
    }
  }

  function chooseStaff(staffId) {
    if (staffId !== selectedStaffId) {
      setSelectedStaffId(staffId);
      setSelectedSlot('');
    }
  }

  function chooseDate(dateKey) {
    if (dateKey !== selectedDate) {
      setSelectedDate(dateKey);
      setSelectedSlot('');
      setNotice('');
    }
  }

  function handlePrimaryAction() {
    if (step === 0 && selectedService) {
      goToStep(1);
      return;
    }

    if (step === 1 && selectedSlot) {
      setSubmitError('');
      setConfirmOpen(true);
    }
  }

  async function submitBooking() {
    setSubmitting(true);
    setSubmitError('');

    try {
      const result = await sendJson(
        `${API_BASE_URL}/businesses/${business.id}/appointments`,
        'POST',
        {
          serviceId: selectedServiceId,
          customerName: customer.fullName,
          customerPhone: customer.phone,
          startTime: selectedSlot,
          notes: notes.trim(),
          staffId: selectedStaffId || null,
        }
      );

      if (result.status === 401) {
        setConfirmOpen(false);
        handleSessionExpired();
        return;
      }

      if (!result.ok) {
        const message = result.data.error || '';

        const slotTaken =
          result.status === 409 ||
          message.includes('başka bir randevu') ||
          message.includes('kapalı');

        if (slotTaken) {
          // Saat bu arada doldu: müşteriyi saat seçimine geri götür
          setConfirmOpen(false);
          setSelectedSlot('');
          setNotice('Seçtiğin saat az önce doldu. Lütfen başka bir saat seç.');
          setSlotsRefreshKey((key) => key + 1);
          goToStep(1);
          return;
        }

        setSubmitError(message || 'Randevu oluşturulamadı. Lütfen tekrar dene.');
        return;
      }

      setBooking({
        id: result.data.id,
        staffName: activeStaffCount > 1 ? result.data.staffName : '',
        serviceName: selectedService.name,
        price: selectedService.price,
        start: slotStart,
        end: slotEnd,
      });

      setConfirmOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      console.error('Randevu oluşturma hatası:', error);
      setSubmitError('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
    } finally {
      setSubmitting(false);
    }
  }

  // -------------------------------------------------------------------------
  // Özel durum ekranları
  // -------------------------------------------------------------------------

  if (pageState === 'loading' || (pageState === 'ready' && view === 'checking')) {
    return (
      <div className="cb-page">
        <div className="cb-shell" aria-busy="true">
          <div className="cb-skeleton cb-skeleton--header" />
          <div className="cb-skeleton cb-skeleton--card" />
          <div className="cb-skeleton cb-skeleton--card" />
          <div className="cb-skeleton cb-skeleton--card" />
        </div>
      </div>
    );
  }

  if (pageState === 'notfound' || pageState === 'error') {
    return (
      <div className="cb-page">
        <div className="cb-shell">
          <div className="cb-state">
            <div className="cb-state__icon" aria-hidden="true">?</div>
            <h1 className="cb-state__title">
              {pageState === 'notfound'
                ? 'İşletme bulunamadı'
                : 'Sayfa yüklenemedi'}
            </h1>
            <p className="cb-state__text">
              {pageState === 'notfound'
                ? 'Bağlantı hatalı ya da işletme artık online randevu sayfası kullanmıyor olabilir.'
                : 'Bir bağlantı sorunu oluştu. Lütfen sayfayı yenileyip tekrar dene.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const header = business && (
    <header className="cb-header">
      <div className="cb-avatar" aria-hidden="true">
        {initialsOf(business.name)}
      </div>
      <div>
        <p className="cb-header__eyebrow">Online randevu</p>
        <h1 className="cb-header__title">{business.name}</h1>
      </div>
    </header>
  );

  const footer = (
    <footer className="cb-footer">{BRAND.name} altyapısıyla</footer>
  );

  // İşletme bilgileri kartı (panelde "İşletme ayarları"ndan doldurulur)
  const safeMapUrl =
    profile?.mapUrl && profile.mapUrl.startsWith('https://')
      ? profile.mapUrl
      : '';

  const hasInfo =
    profile &&
    (profile.description ||
      profile.address ||
      profile.phone ||
      safeMapUrl ||
      profile.instagram);

  const infoCard = hasInfo && (
    <section className="cb-info" aria-label="İşletme bilgileri">
      {profile.description && (
        <p className="cb-info__desc">{profile.description}</p>
      )}

      {profile.address && (
        <p className="cb-info__address">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z M12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
          {profile.address}
        </p>
      )}

      {(safeMapUrl || profile.phone || profile.instagram) && (
        <div className="cb-info__actions">
          {safeMapUrl && (
            <a
              className="cb-chip"
              href={safeMapUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Yol tarifi
            </a>
          )}
          {profile.phone && (
            <a className="cb-chip" href={`tel:${profile.phone}`}>
              Ara
            </a>
          )}
          {profile.instagram && (
            <a
              className="cb-chip"
              href={`https://instagram.com/${encodeURIComponent(profile.instagram)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram
            </a>
          )}
        </div>
      )}
    </section>
  );

  if (pageState === 'suspended') {
    return (
      <div className="cb-page">
        <div className="cb-shell">
          {header}
          <div className="cb-state">
            <div className="cb-state__icon" aria-hidden="true">!</div>
            <h2 className="cb-state__title">
              Şu anda online randevu alınamıyor
            </h2>
            <p className="cb-state__text">
              Randevu için lütfen işletmeyle doğrudan iletişime geç.
            </p>
          </div>
          {infoCard}
          {footer}
        </div>
      </div>
    );
  }

  const errorBox = authError && (
    <div className="cb-alert" role="alert">
      {authError}
    </div>
  );

  // -------------------------------------------------------------------------
  // GİRİŞ: TELEFON
  // -------------------------------------------------------------------------

  if (view === 'phone') {
    return (
      <div className="cb-page">
        <div className="cb-shell">
          {header}

          <form className="cb-card" onSubmit={requestCode} noValidate>
            <h2 className="cb-title">Telefonunla devam et</h2>
            <p className="cb-subtitle">
              Randevu almak için cep numaranı yaz. Sana 6 haneli bir
              doğrulama kodu göndereceğiz.
            </p>

            {errorBox}

            <div className="cb-field">
              <label htmlFor="cb-phone">Cep telefonu</label>
              <div className="cb-phone">
                <span className="cb-phone__prefix">+90</span>
                <input
                  id="cb-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  autoFocus
                  value={formatPhone(phoneDigits)}
                  onChange={(event) =>
                    setPhoneDigits(toPhoneDigits(event.target.value))
                  }
                  placeholder="(5XX) XXX XX XX"
                />
              </div>
            </div>

            <button
              type="submit"
              className="cb-button cb-button--block"
              disabled={authBusy || !isValidPhone(phoneDigits)}
            >
              {authBusy ? 'Gönderiliyor…' : 'Doğrulama kodu gönder'}
            </button>

            <p className="cb-fineprint">
              Numaran yalnızca randevu bilgilendirmeleri için
              {business ? ` ${business.name} ` : ' işletme '}
              ile paylaşılır.
            </p>
          </form>

          {infoCard}
          {footer}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // GİRİŞ: KOD
  // -------------------------------------------------------------------------

  if (view === 'code') {
    return (
      <div className="cb-page">
        <div className="cb-shell">
          {header}

          <form
            className="cb-card"
            onSubmit={(event) => {
              event.preventDefault();
              verifyCode(code);
            }}
            noValidate
          >
            <button
              type="button"
              className="cb-back"
              onClick={() => openView('phone')}
            >
              <span aria-hidden="true">←</span> Numarayı değiştir
            </button>

            <h2 className="cb-title">Kodu gir</h2>
            <p className="cb-subtitle">
              <strong>{codeSentTo}</strong> numarasına gönderdiğimiz 6 haneli
              kodu yaz.{firebaseEnabled ? '' : ' Kod 3 dakika geçerli.'}
            </p>

            {errorBox}

            <div className="cb-field">
              <label htmlFor="cb-code" className="cb-visually-hidden">
                Doğrulama kodu
              </label>
              <input
                id="cb-code"
                ref={codeInputRef}
                className="cb-code-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                value={code}
                onChange={(event) => handleCodeChange(event.target.value)}
                placeholder="••••••"
                disabled={authBusy}
              />
            </div>

            <button
              type="submit"
              className="cb-button cb-button--block"
              disabled={authBusy || code.length !== 6}
            >
              {authBusy ? 'Kontrol ediliyor…' : 'Doğrula'}
            </button>

            <div className="cb-resend">
              {resendIn > 0 ? (
                <span>
                  Yeni kod isteyebilmek için{' '}
                  <strong>{formatCountdown(resendIn)}</strong>
                </span>
              ) : (
                <button
                  type="button"
                  className="cb-link"
                  onClick={() => requestCode()}
                  disabled={authBusy}
                >
                  Kodu tekrar gönder
                </button>
              )}
            </div>

            <p className="cb-remember-note">
              Bu cihazda 6 ay hatırlanırsın, her gelişinde süre yenilenir.
              Ortak bir cihaz kullanıyorsan işin bitince “Çıkış yap”a bas.
            </p>
          </form>

          {footer}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // İLK GİRİŞTE AD SOYAD
  // -------------------------------------------------------------------------

  if (view === 'name') {
    return (
      <div className="cb-page">
        <div className="cb-shell">
          {header}

          <form
            className="cb-card"
            onSubmit={(event) => saveName(event, 'menu')}
            noValidate
          >
            {flash && <div className="cb-flash">{flash}</div>}

            <h2 className="cb-title">Sana nasıl hitap edelim?</h2>
            <p className="cb-subtitle">
              Adını bir kez yazman yeterli, sonraki randevularında
              hatırlayacağız.
            </p>

            {errorBox}

            <div className="cb-field">
              <label htmlFor="cb-name">Ad Soyad</label>
              <input
                id="cb-name"
                type="text"
                autoComplete="name"
                autoFocus
                maxLength={150}
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                placeholder="Adın ve soyadın"
              />
            </div>

            <button
              type="submit"
              className="cb-button cb-button--block"
              disabled={authBusy}
            >
              {authBusy ? 'Kaydediliyor…' : 'Devam et'}
            </button>
          </form>

          {footer}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // BİLGİLERİM
  // -------------------------------------------------------------------------

  if (view === 'profile') {
    return (
      <div className="cb-page">
        <div className="cb-shell">
          {header}

          <form
            className="cb-card"
            onSubmit={(event) => saveName(event, 'profile')}
            noValidate
          >
            <button
              type="button"
              className="cb-back"
              onClick={() => openView('menu')}
            >
              <span aria-hidden="true">←</span> Ana menü
            </button>

            <h2 className="cb-title">Bilgilerim</h2>

            {flash && <div className="cb-flash">{flash}</div>}
            {errorBox}

            <div className="cb-field">
              <label htmlFor="cb-profile-phone">Cep telefonu</label>
              <input
                id="cb-profile-phone"
                type="text"
                value={customer?.phoneMasked || ''}
                readOnly
                disabled
              />
              <span className="cb-field__hint">
                Numaranı değiştirmek için çıkış yapıp yeni numaranla giriş
                yapabilirsin.
              </span>
            </div>

            <div className="cb-field">
              <label htmlFor="cb-profile-name">Ad Soyad</label>
              <input
                id="cb-profile-name"
                type="text"
                autoComplete="name"
                maxLength={150}
                value={nameInput}
                onChange={(event) => {
                  setNameInput(event.target.value);
                  setFlash('');
                }}
              />
            </div>

            <button
              type="submit"
              className="cb-button cb-button--block"
              disabled={authBusy || nameInput.trim() === customer?.fullName}
            >
              {authBusy ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
          </form>

          {footer}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // RANDEVULARIM
  // -------------------------------------------------------------------------

  if (view === 'appointments') {
    // API en yeniden en eskiye döner; yaklaşanları en yakından başlat
    const upcoming = myAppointments
      .filter((item) => item.upcoming)
      .slice()
      .reverse();
    const past = myAppointments.filter((item) => !item.upcoming);

    const statusLabel = (item) => {
      if (item.status === 'CANCELLED') return 'İptal edildi';
      if (item.status === 'COMPLETED') return 'Tamamlandı';
      if (item.upcoming) return 'Onaylandı';
      return 'Geçti';
    };

    const renderItem = (item) => {
      const start = parseSlot(item.startTime);
      const end = parseSlot(item.endTime);
      const price = formatPrice(item.price);

      return (
        <li
          key={item.id}
          className={`cb-appt${item.upcoming ? '' : ' is-past'}`}
        >
          <div className="cb-appt__date" aria-hidden="true">
            <span className="cb-appt__day">{start.getDate()}</span>
            <span className="cb-appt__month">{monthShort.format(start)}</span>
          </div>

          <div className="cb-appt__body">
            <div className="cb-appt__top">
              <span className="cb-appt__service">{item.serviceName}</span>
              <span
                className={`cb-status cb-status--${
                  item.status === 'CANCELLED'
                    ? 'cancelled'
                    : item.upcoming
                      ? 'booked'
                      : 'past'
                }`}
              >
                {statusLabel(item)}
              </span>
            </div>

            {activeStaffCount > 1 && item.staffName && (
              <span className="cb-appt__meta">{item.staffName}</span>
            )}

            <span className="cb-appt__meta">
              {longDate.format(start)} · {formatTime(start)} –{' '}
              {formatTime(end)}
              {price && ` · ${price}`}
            </span>

            {item.upcoming &&
              (item.canCancel ? (
                <button
                  type="button"
                  className="cb-link cb-link--danger"
                  onClick={() => {
                    setCancelError('');
                    setCancelTarget(item);
                  }}
                >
                  Randevuyu iptal et
                </button>
              ) : (
                <span className="cb-appt__hint">
                  Randevuna {cancelMinHours} saatten az kaldı. İptal için
                  işletmeyle iletişime geç.
                </span>
              ))}
          </div>
        </li>
      );
    };

    return (
      <div className="cb-page">
        <div className="cb-shell">
          {header}

          <section className="cb-card">
            <button
              type="button"
              className="cb-back"
              onClick={() => openView('menu')}
            >
              <span aria-hidden="true">←</span> Ana menü
            </button>

            <h2 className="cb-title">Randevularım</h2>

            {flash && <div className="cb-flash">{flash}</div>}

            {myState === 'loading' && (
              <div aria-busy="true">
                <div className="cb-skeleton cb-skeleton--card" />
                <div className="cb-skeleton cb-skeleton--card" />
              </div>
            )}

            {myState === 'error' && (
              <p className="cb-empty">
                Randevuların yüklenemedi. Lütfen tekrar dene.
              </p>
            )}

            {myState === 'ready' && (
              <>
                <h3 className="cb-section-label">Yaklaşan</h3>

                {upcoming.length === 0 ? (
                  <div className="cb-empty">
                    <p className="cb-empty__text">Yaklaşan randevun yok.</p>
                    <button
                      type="button"
                      className="cb-button"
                      onClick={startBooking}
                    >
                      Randevu al
                    </button>
                  </div>
                ) : (
                  <ul className="cb-appts">{upcoming.map(renderItem)}</ul>
                )}

                {past.length > 0 && (
                  <>
                    <h3 className="cb-section-label">Geçmiş ve iptal edilenler</h3>
                    <ul className="cb-appts">{past.map(renderItem)}</ul>
                  </>
                )}
              </>
            )}
          </section>

          {footer}
        </div>

        {/* İptal onayı */}
        {cancelTarget && (
          <div
            className="cb-sheet-backdrop"
            onClick={() => !cancelBusy && setCancelTarget(null)}
          >
            <div
              className="cb-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cb-cancel-title"
              onClick={(event) => event.stopPropagation()}
            >
              <h2 id="cb-cancel-title" className="cb-title">
                Randevuyu iptal et
              </h2>
              <p className="cb-subtitle">
                Bu işlem geri alınamaz. Aynı saat başka müşterilere açılacak.
              </p>

              <dl className="cb-details">
                <div>
                  <dt>Hizmet</dt>
                  <dd>{cancelTarget.serviceName}</dd>
                </div>
                <div>
                  <dt>Tarih</dt>
                  <dd>{longDate.format(parseSlot(cancelTarget.startTime))}</dd>
                </div>
                <div>
                  <dt>Saat</dt>
                  <dd>
                    {formatTime(parseSlot(cancelTarget.startTime))} –{' '}
                    {formatTime(parseSlot(cancelTarget.endTime))}
                  </dd>
                </div>
              </dl>

              {cancelError && (
                <div className="cb-alert cb-alert--spaced" role="alert">
                  {cancelError}
                </div>
              )}

              <div className="cb-sheet__actions">
                <button
                  type="button"
                  className="cb-button cb-button--secondary"
                  onClick={() => setCancelTarget(null)}
                  disabled={cancelBusy}
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  className="cb-button cb-button--danger"
                  onClick={cancelMyAppointment}
                  disabled={cancelBusy}
                >
                  {cancelBusy ? 'İptal ediliyor…' : 'Evet, iptal et'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // ANA MENÜ
  // -------------------------------------------------------------------------

  if (view === 'menu') {
    return (
      <div className="cb-page">
        <div className="cb-shell">
          {header}

          <section className="cb-card">
            {flash && <div className="cb-flash">{flash}</div>}

            <p className="cb-hello">Hoş geldin,</p>
            <h2 className="cb-hello__name">{customer?.fullName}</h2>

            <div className="cb-menu">
              <button
                type="button"
                className="cb-menu__item cb-menu__item--primary"
                onClick={startBooking}
              >
                <span className="cb-menu__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="22" height="22">
                    <rect x="3.5" y="5" width="17" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M3.5 10h17M8 3v4M16 3v4M12 13v4M10 15h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="cb-menu__text">
                  <span className="cb-menu__title">Randevu al</span>
                  <span className="cb-menu__desc">
                    Hizmetini ve saatini seç
                  </span>
                </span>
                <span className="cb-menu__chevron" aria-hidden="true">›</span>
              </button>

              <button
                type="button"
                className="cb-menu__item"
                onClick={openAppointments}
              >
                <span className="cb-menu__text">
                  <span className="cb-menu__title">Randevularım</span>
                  <span className="cb-menu__desc">
                    Yaklaşan randevularını gör ve iptal et
                  </span>
                </span>
                <span className="cb-menu__chevron" aria-hidden="true">›</span>
              </button>

              <button
                type="button"
                className="cb-menu__item"
                onClick={() => {
                  setNameInput(customer?.fullName || '');
                  openView('profile');
                }}
              >
                <span className="cb-menu__text">
                  <span className="cb-menu__title">Bilgilerim</span>
                  <span className="cb-menu__desc">{customer?.phoneMasked}</span>
                </span>
                <span className="cb-menu__chevron" aria-hidden="true">›</span>
              </button>
            </div>

            {business && (
              <CustomerPushCard
                businessId={business.id}
                sendJson={sendJson}
                onSessionExpired={handleSessionExpired}
              />
            )}

            <button type="button" className="cb-logout" onClick={logout}>
              Çıkış yap
            </button>
          </section>

          {infoCard}
          {footer}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // RANDEVU OLUŞTURULDU
  // -------------------------------------------------------------------------

  if (booking) {
    return (
      <div className="cb-page">
        <div className="cb-shell">
          {header}

          <section className="cb-success">
            <div className="cb-success__badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28">
                <path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h2 className="cb-success__title">Randevun oluşturuldu</h2>
            <p className="cb-success__text">
              {customer?.fullName}, seni {longDate.format(booking.start)} saat{' '}
              {formatTime(booking.start)}'da bekliyoruz.
            </p>

            <dl className="cb-details">
              <div>
                <dt>Hizmet</dt>
                <dd>{booking.serviceName}</dd>
              </div>
              {booking.staffName && (
                <div>
                  <dt>Çalışan</dt>
                  <dd>{booking.staffName}</dd>
                </div>
              )}
              <div>
                <dt>Tarih</dt>
                <dd>{longDate.format(booking.start)}</dd>
              </div>
              <div>
                <dt>Saat</dt>
                <dd>
                  {formatTime(booking.start)} – {formatTime(booking.end)}
                </dd>
              </div>
              {formatPrice(booking.price) && (
                <div>
                  <dt>Ücret</dt>
                  <dd>{formatPrice(booking.price)}</dd>
                </div>
              )}
            </dl>

            {business && (
              <CustomerPushCard
                businessId={business.id}
                sendJson={sendJson}
                onSessionExpired={handleSessionExpired}
              />
            )}

            <div className="cb-stack">
              <button
                type="button"
                className="cb-button cb-button--block"
                onClick={() => {
                  resetBooking();
                  openView('menu');
                }}
              >
                Ana menüye dön
              </button>
              <button
                type="button"
                className="cb-button cb-button--secondary cb-button--block"
                onClick={() => {
                  resetBooking();
                  openAppointments();
                }}
              >
                Randevularımı gör
              </button>
            </div>
          </section>

          {footer}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // RANDEVU ADIMLARI
  // -------------------------------------------------------------------------

  const groupedSlots = [
    { label: 'Sabah', items: [] },
    { label: 'Öğleden sonra', items: [] },
    { label: 'Akşam', items: [] },
  ];

  slots.forEach((slot) => {
    const hour = parseSlot(slot).getHours();
    const groupIndex = hour < 12 ? 0 : hour < 17 ? 1 : 2;
    groupedSlots[groupIndex].items.push(slot);
  });

  // Çizelgede bir boş saate dokununca: seç ve onay penceresini aç
  function pickScheduleSlot(time) {
    setSelectedSlot(time);
    setNotice('');
    setSubmitError('');
    setConfirmOpen(true);
  }

  const SCHEDULE_LABELS = {
    AVAILABLE: 'Boş · seçmek için dokun',
    BUSY: 'Dolu',
    CLOSED: 'Kapalı',
    PAST: 'Saati geçti',
  };

  const hasFreeSlot = schedule.some((item) => item.status === 'AVAILABLE');
  const firstFreeTime = schedule.find((item) => item.status === 'AVAILABLE')?.time;

  const primaryLabel = step === 1 ? 'Onaya geç' : 'Devam et';

  const primaryDisabled =
    (step === 0 && !selectedService) || (step === 1 && !selectedSlot);

  return (
    <div className="cb-page">
      <div className="cb-shell">
        {header}

        {/* Adım göstergesi */}
        <nav className="cb-steps" aria-label="Randevu adımları">
          <ol>
            {STEPS.map((label, index) => (
              <li
                key={label}
                className={
                  index === step
                    ? 'is-current'
                    : index < step
                      ? 'is-done'
                      : ''
                }
                aria-current={index === step ? 'step' : undefined}
              >
                <span className="cb-steps__bar" />
                <span className="cb-steps__label">{label}</span>
              </li>
            ))}
          </ol>
        </nav>

        <main className="cb-card">
          <button
            type="button"
            className="cb-back"
            onClick={() =>
              step === 0 ? openView('menu') : goToStep(step - 1)
            }
          >
            <span aria-hidden="true">←</span>{' '}
            {step === 0 ? 'Ana menü' : 'Geri'}
          </button>

          {/* ADIM 1: HİZMET */}
          {step === 0 && (
            <section>
              <h2 className="cb-title">Hangi hizmeti almak istersin?</h2>

              {services.length === 0 ? (
                <p className="cb-empty">
                  Bu işletme henüz online randevuya hizmet eklememiş.
                </p>
              ) : (
                <ul className="cb-services">
                  {services.map((service) => {
                    const selected = service.id === selectedServiceId;
                    const price = formatPrice(service.price);

                    return (
                      <li key={service.id}>
                        <button
                          type="button"
                          className={`cb-service${selected ? ' is-selected' : ''}`}
                          aria-pressed={selected}
                          onClick={() => chooseService(service.id)}
                        >
                          <span className="cb-service__main">
                            <span className="cb-service__name">
                              {service.name}
                            </span>
                            <span className="cb-service__meta">
                              {service.durationMinutes} dk
                              {price && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <strong>{price}</strong>
                                </>
                              )}
                            </span>
                            {service.description && (
                              <span className="cb-service__note">
                                {service.description}
                              </span>
                            )}
                          </span>
                          <span className="cb-check" aria-hidden="true" />
                        </button>

                        {selected && showStaffPicker && (
                          <div
                            className="cb-staff"
                            role="radiogroup"
                            aria-label="Çalışan seç"
                          >
                            <p className="cb-staff__label">Kimden almak istersin?</p>
                            <div className="cb-staff__options">
                              {[
                                { id: '', name: 'Fark etmez', title: 'İlk uygun çalışan' },
                                ...currentStaffOptions,
                              ].map((item) => {
                                const checked = item.id === selectedStaffId;

                                return (
                                  <button
                                    key={item.id || 'any'}
                                    type="button"
                                    role="radio"
                                    aria-checked={checked}
                                    className={`cb-staff__option${checked ? ' is-selected' : ''}`}
                                    onClick={() => chooseStaff(item.id)}
                                  >
                                    <span className="cb-staff__avatar" aria-hidden="true">
                                      {item.id ? initialsOf(item.name) : '★'}
                                    </span>
                                    <span className="cb-staff__text">
                                      <span className="cb-staff__name">{item.name}</span>
                                      {item.title && (
                                        <span className="cb-staff__title">{item.title}</span>
                                      )}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {/* ADIM 2: TARİH VE SAAT */}
          {step === 1 && (
            <section>
              <h2 className="cb-title">Ne zaman gelmek istersin?</h2>
              {selectedStaff && (
                <p className="cb-subtitle cb-subtitle--tight">
                  {selectedStaff.name} için boş saatler
                </p>
              )}

              {notice && (
                <div className="cb-alert" role="alert">
                  {notice}
                </div>
              )}

              <div className="cb-days" role="listbox" aria-label="Tarih seç">
                {days.map((day, index) => {
                  const key = toDateKey(day);
                  const selected = key === selectedDate;

                  return (
                    <button
                      key={key}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`cb-day${selected ? ' is-selected' : ''}`}
                      onClick={() => chooseDate(key)}
                    >
                      <span className="cb-day__weekday">
                        {index === 0 ? 'Bugün' : weekdayShort.format(day)}
                      </span>
                      <span className="cb-day__number">{day.getDate()}</span>
                      <span className="cb-day__month">
                        {monthShort.format(day)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="cb-subtitle">
                {longDate.format(parseSlot(`${selectedDate}T00:00`))}
              </p>

              {slotsState === 'loading' && (
                <div className="cb-slots-grid" aria-busy="true">
                  {Array.from({ length: 8 }, (_, index) => (
                    <span key={index} className="cb-skeleton cb-skeleton--slot" />
                  ))}
                </div>
              )}

              {slotsState === 'error' && (
                <p className="cb-empty">{slotsMessage}</p>
              )}

              {slotsState === 'ready' && schedule.length === 0 && (
                <p className="cb-empty">
                  Bu gün kapalı. Başka bir gün seçebilirsin.
                </p>
              )}

              {slotsState === 'ready' && schedule.length > 0 && !hasFreeSlot && (
                <p className="cb-empty">
                  Bu gün için boş saat kalmadı. Başka bir gün seçebilirsin.
                </p>
              )}

              {slotsState === 'ready' && schedule.length > 0 && (
                <div className="cb-schedule-bar">
                  <ul className="cb-legend" aria-label="Renklerin anlamı">
                    <li className="cb-legend__item cb-legend__item--free">Boş</li>
                    <li className="cb-legend__item cb-legend__item--busy">Dolu</li>
                    <li className="cb-legend__item cb-legend__item--closed">Kapalı</li>
                    <li className="cb-legend__item cb-legend__item--past">Geçti</li>
                  </ul>
                  {hasFreeSlot && (
                    <label className="cb-switch">
                      <input
                        type="checkbox"
                        checked={onlyFree}
                        onChange={(event) => setOnlyFree(event.target.checked)}
                      />
                      <span>Sadece boş saatler</span>
                    </label>
                  )}
                </div>
              )}

              {slotsState === 'ready' && schedule.length > 0 && !onlyFree && (
                <ol className="cb-timeline" aria-label="Günün saatleri">
                  {schedule.map((item) => {
                    const free = item.status === 'AVAILABLE';
                    const selected = free && item.time === selectedSlot;
                    const statusClass = `is-${item.status.toLowerCase()}`;
                    const timeLabel = formatTime(parseSlot(item.time));

                    return (
                      <li
                        key={item.time}
                        className={`cb-trow ${statusClass}${selected ? ' is-selected' : ''}`}
                        ref={item.time === firstFreeTime ? firstFreeRef : undefined}
                      >
                        <span className="cb-trow__time">{timeLabel}</span>
                        {free ? (
                          <button
                            type="button"
                            className="cb-trow__cell"
                            onClick={() => pickScheduleSlot(item.time)}
                            aria-pressed={selected}
                            aria-label={`${timeLabel} boş, seç`}
                          >
                            {selected ? 'Seçildi' : SCHEDULE_LABELS.AVAILABLE}
                          </button>
                        ) : (
                          <span className="cb-trow__cell" aria-disabled="true">
                            {SCHEDULE_LABELS[item.status] || item.status}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}

              {slotsState === 'ready' &&
                onlyFree &&
                groupedSlots
                  .filter((group) => group.items.length > 0)
                  .map((group) => (
                    <div key={group.label} className="cb-slot-group">
                      <h3 className="cb-slot-group__label">{group.label}</h3>
                      <div className="cb-slots-grid">
                        {group.items.map((slot) => {
                          const selected = slot === selectedSlot;

                          return (
                            <button
                              key={slot}
                              type="button"
                              className={`cb-slot${selected ? ' is-selected' : ''}`}
                              aria-pressed={selected}
                              onClick={() => {
                                setSelectedSlot(slot);
                                setNotice('');
                              }}
                            >
                              {formatTime(parseSlot(slot))}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
            </section>
          )}
        </main>

        {footer}
      </div>

      {/* Alt sabit özet çubuğu */}
      <div className="cb-bar">
        <div className="cb-bar__inner">
          <div className="cb-bar__summary">
            {selectedService ? (
              <>
                <span className="cb-bar__service">{selectedService.name}</span>
                <span className="cb-bar__meta">
                  {slotStart
                    ? `${longDate.format(slotStart)} · ${formatTime(slotStart)}`
                    : `${selectedService.durationMinutes} dk`}
                  {selectedStaff ? ` · ${selectedStaff.name}` : ''}
                </span>
              </>
            ) : (
              <span className="cb-bar__meta">Henüz hizmet seçilmedi</span>
            )}
          </div>
          <button
            type="button"
            className="cb-button"
            disabled={primaryDisabled}
            onClick={handlePrimaryAction}
          >
            {primaryLabel}
          </button>
        </div>
      </div>

      {/* Onay penceresi */}
      {confirmOpen && selectedService && slotStart && (
        <div
          className="cb-sheet-backdrop"
          onClick={() => !submitting && setConfirmOpen(false)}
        >
          <div
            className="cb-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cb-sheet-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="cb-sheet-title" className="cb-title">
              Randevunu onayla
            </h2>

            <dl className="cb-details">
              <div>
                <dt>Hizmet</dt>
                <dd>{selectedService.name}</dd>
              </div>
              {showStaffPicker && (
                <div>
                  <dt>Çalışan</dt>
                  <dd>{selectedStaff ? selectedStaff.name : 'İlk uygun çalışan'}</dd>
                </div>
              )}
              <div>
                <dt>Tarih</dt>
                <dd>{longDate.format(slotStart)}</dd>
              </div>
              <div>
                <dt>Saat</dt>
                <dd>
                  {formatTime(slotStart)} – {formatTime(slotEnd)}
                  <span className="cb-details__hint">
                    {' '}
                    ({selectedService.durationMinutes} dk)
                  </span>
                </dd>
              </div>
              {formatPrice(selectedService.price) && (
                <div>
                  <dt>Ücret</dt>
                  <dd>{formatPrice(selectedService.price)}</dd>
                </div>
              )}
              <div>
                <dt>Ad Soyad</dt>
                <dd>{customer?.fullName}</dd>
              </div>
              <div>
                <dt>Telefon</dt>
                <dd>{customer?.phoneMasked}</dd>
              </div>
            </dl>

            <div className="cb-field cb-field--spaced">
              <label htmlFor="cb-notes">
                Not <span className="cb-optional">(isteğe bağlı)</span>
              </label>
              <textarea
                id="cb-notes"
                rows={2}
                maxLength={500}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="İşletmeye iletmek istediğin bir not varsa"
              />
            </div>

            {submitError && (
              <div className="cb-alert" role="alert">
                {submitError}
              </div>
            )}

            <div className="cb-sheet__actions">
              <button
                type="button"
                className="cb-button cb-button--secondary"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
              >
                Vazgeç
              </button>
              <button
                type="button"
                className="cb-button"
                onClick={submitBooking}
                disabled={submitting}
              >
                {submitting ? 'Oluşturuluyor…' : 'Onayla'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CustomerBooking;
