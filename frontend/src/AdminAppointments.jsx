
import { useEffect, useState } from 'react';
import API_BASE_URL from './api.js';
import BRAND from './brand.js';
import AdminNotifications from './AdminNotifications.jsx';
import AdminDayCalendar from './AdminDayCalendar.jsx';
import AdminPasswordCard from './AdminPasswordCard.jsx';
import './AdminPanel.css';

// Menüdeki küçük simgeler
function NavIcon({ name }) {
  const paths = {
    home: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z',
    list: 'M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01',
    tag: 'M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5l8 8-9 9z M8.5 8.5h.01',
    clock: 'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    ban: 'M5.6 5.6l12.8 12.8 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    store: 'M3.5 10 5 4.5h14l1.5 5.5 M4 10h16 M5 10v9.5h14V10 M10 19.5v-5h4v5',
    person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4.5 20.5a7.5 7.5 0 0 1 15 0',
    users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18 14.2a6.5 6.5 0 0 1 3.5 5.8',
  };

  return (
    <svg
      className="ap-nav__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}



async function getCsrfToken() {
  const response = await fetch(`${API_BASE_URL}/admin/csrf`, {
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error('Güvenlik tokenı alınamadı. Sayfayı yenile.');
  }

  const data = await response.json();
  return data.token;
}

async function adminFetch(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = { ...options.headers };

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-XSRF-TOKEN'] = await getCsrfToken();
  }

  const response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  // 401: giriş yok ya da bu panelin oturumu düşmüş
  // (ör. aynı tarayıcıda platform paneline giriş yapıldıysa)
  if (response.status === 401) {
    throw new Error('Oturum sona erdi. Lütfen yeniden giriş yap.');
  }

  // 403: giriş var ama bu işletme/işlem için yetki yok
  if (response.status === 403) {
    let body = null;

    try {
      body = await response.clone().json();
    } catch {
      // Gövde JSON değilse genel mesajı göster
    }

    // Güvenlik tokenı eskimiş (sayfa uzun süre açık kalmış ya da oturum yenilenmiş)
    if (body?.code === 'CSRF_INVALID') {
      throw new Error('Sayfanın süresi doldu, lütfen sayfayı yenile.');
    }

    if (body?.code === 'FORBIDDEN' || !(body?.error || body?.message)) {
      throw new Error(
        'Bu işlem için yetkin yok. Farklı bir hesapla giriş yapmış olabilirsin; '
          + 'çıkış yapıp kendi hesabınla yeniden giriş yap.'
      );
    }

    throw new Error(body.error || body.message);
  }

  return response;
}

function AdminAppointments() {
  const [businessId, setBusinessId] = useState(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Panel menüsü ve işletme bilgisi
  const [activeTab, setActiveTab] = useState('overview');
  const [businessInfo, setBusinessInfo] = useState(null);
  const [linkCopied, setLinkCopied] = useState(false);

  // Randevular sekmesi
  // Geniş ekranda takvim, telefonda günlük liste ile açılır
  const [apView, setApView] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth >= 900 ? 'calendar' : 'day'
  );
  // Takvimde seçilen randevu (ayrıntısı altında açılır)
  const [apSelectedId, setApSelectedId] = useState(null);
  const [apDate, setApDate] = useState(() =>
    new Date().toLocaleDateString('en-CA')
  );
  const [listFilter, setListFilter] = useState('upcoming');
  const [apStaffFilter, setApStaffFilter] = useState('');
  const [apMessage, setApMessage] = useState('');

  // Panelden randevu ekleme
  const emptyNewForm = {
    name: '',
    phone: '',
    serviceId: '',
    staffId: '',
    date: '',
    time: '',
    notes: '',
  };
  const [newOpen, setNewOpen] = useState(false);
  const [newForm, setNewForm] = useState(emptyNewForm);
  const [newSlots, setNewSlots] = useState([]);
  const [newSlotsState, setNewSlotsState] = useState('idle');
  const [newSaving, setNewSaving] = useState(false);
  const [newError, setNewError] = useState('');

  // İşletme ayarları
  const emptySettingsForm = {
    description: '',
    phone: '',
    address: '',
    mapUrl: '',
    instagram: '',
    customerCancelMinHours: 2,
    maxBookingDaysAhead: 30,
    maxActiveAppointmentsPerCustomer: 3,
  };
  const [settingsForm, setSettingsForm] = useState(emptySettingsForm);
  const [settingsState, setSettingsState] = useState('idle');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [settingsMessage, setSettingsMessage] = useState('');

  // Müşteriler
  const [customers, setCustomers] = useState([]);
  const [customersState, setCustomersState] = useState('idle');
  const [customersError, setCustomersError] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerSort, setCustomerSort] = useState('recent');
  const [customerDetail, setCustomerDetail] = useState(null);
  const [customerDetailState, setCustomerDetailState] = useState('idle');
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteMessage, setNoteMessage] = useState('');

  // Personel
  const [staffList, setStaffList] = useState([]);
  const [staffState, setStaffState] = useState('idle');
  const [staffError, setStaffError] = useState('');
  const [staffMessage, setStaffMessage] = useState('');
  const [staffEditor, setStaffEditor] = useState(null);
  const [staffSaving, setStaffSaving] = useState(false);
  const [staffEditorError, setStaffEditorError] = useState('');

  // Çalışan programı ve izinleri
  const emptyTimeOffForm = {
    date: '',
    allDay: true,
    startTime: '',
    endTime: '',
    reason: '',
  };
  const [scheduleStaff, setScheduleStaff] = useState(null);
  const [scheduleState, setScheduleState] = useState('idle');
  const [scheduleDays, setScheduleDays] = useState([]);
  const [scheduleTimeOffs, setScheduleTimeOffs] = useState([]);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleError, setScheduleError] = useState('');
  const [scheduleMessage, setScheduleMessage] = useState('');
  const [staffTimeOffForm, setStaffTimeOffForm] = useState(emptyTimeOffForm);

  // Randevu iptali
  const [apCancelTarget, setApCancelTarget] = useState(null);
  const [apCancelBusy, setApCancelBusy] = useState(false);
  const [apCancelError, setApCancelError] = useState('');

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [editingAppointmentId, setEditingAppointmentId] = useState(null);
const [newAppointmentDate, setNewAppointmentDate] = useState('');
const [newAppointmentTime, setNewAppointmentTime] = useState('');
const [availableSlots, setAvailableSlots] = useState([]);
const [slotsLoading, setSlotsLoading] = useState(false);
const [slotsError, setSlotsError] = useState('');
const [rescheduleError, setRescheduleError] = useState('');
const [rescheduleMessage, setRescheduleMessage] = useState('');
const [savingAppointment, setSavingAppointment] = useState(false);

  // Kapalı zamanlar
  const [timeOffs, setTimeOffs] = useState([]);
  const [timeOffLoading, setTimeOffLoading] = useState(false);
  const [timeOffSaving, setTimeOffSaving] = useState(false);
  const [timeOffError, setTimeOffError] = useState('');
  const [timeOffMessage, setTimeOffMessage] = useState('');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [calendarSelectedDate, setCalendarSelectedDate] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });

  const [timeOffForm, setTimeOffForm] = useState({
    date: '',
    allDay: true,
    startTime: '09:00',
    endTime: '18:00',
    reason: '',
  });

  const [services, setServices] = useState([]);



    // Çalışma saatleri
  const [workingHours, setWorkingHours] = useState([]);
  
  const [workingHoursLoading, setWorkingHoursLoading] = useState(false);
  const [workingHoursSaving, setWorkingHoursSaving] = useState(false);
  const [workingHoursError, setWorkingHoursError] = useState('');
  const [workingHoursMessage, setWorkingHoursMessage] = useState('');
  
  const weekdays = [
    { day: 1, name: 'Pazartesi' },
    { day: 2, name: 'Salı' },
    { day: 3, name: 'Çarşamba' },
    { day: 4, name: 'Perşembe' },
    { day: 5, name: 'Cuma' },
    { day: 6, name: 'Cumartesi' },
    { day: 7, name: 'Pazar' },
  ];
  const [servicesLoading, setServicesLoading] = useState(false);
  const [serviceError, setServiceError] = useState('');
  const [serviceMessage, setServiceMessage] = useState('');
  const [savingService, setSavingService] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [serviceForm, setServiceForm] = useState({
    name: '',
    description: '',
    durationMinutes: '30',
    price: '',
  });

  const servicesUrl = businessId
  ? `${API_BASE_URL}/businesses/${businessId}/services`
  : null;

    const timeOffsUrl = `${API_BASE_URL}/businesses/${businessId}/time-offs`;
  
  
async function checkSession() {
  setCheckingSession(true);

  try {
    const response = await fetch(`${API_BASE_URL}/admin/me`, {
      credentials: 'include',
    });

    if (!response.ok) {
      setAuthenticated(false);
      setBusinessId(null);
      setAppointments([]);
      setServices([]);
      setWorkingHours([]);
      setEditingAppointmentId(null);
      setEditingServiceId(null);
      return;
    }

    const data = await response.json();

    if (!data.businessId) {
      setAuthenticated(false);
      setBusinessId(null);
      setAppointments([]);
      setServices([]);
      setWorkingHours([]);
      return;
    }

    setBusinessId(data.businessId);
    setBusinessInfo({
      name: data.businessName || '',
      slug: data.businessSlug || '',
      status: data.businessStatus || 'ACTIVE',
      billing: data.billing || null,
    });
    setAuthenticated(true);
  } catch {
    setAuthenticated(false);
    setBusinessId(null);
    setAppointments([]);
    setServices([]);
    setWorkingHours([]);
  } finally {
    setCheckingSession(false);
  }
}

  async function login(event) {
    event.preventDefault();
    setLoginError('');

    try {
      const token = await getCsrfToken();

      const response = await fetch(`${API_BASE_URL}/admin/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': token,
        },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Giriş yapılamadı.');
      }

      setPassword('');
      await checkSession();
    } catch (err) {
      setLoginError(err.message || 'Sunucuya bağlanılamadı.');
    }
  }

  async function logout() {
    try {
      const response = await adminFetch(
        `${API_BASE_URL}/admin/logout`,
        { method: 'POST' }
      );

      if (!response.ok) {
        throw new Error('Çıkış yapılamadı.');
      }
    } catch (err) {
      window.alert(err.message);
    } finally {
      setAuthenticated(false);
      setBusinessId(null);
      setAppointments([]);
      setServices([]);
      setPassword('');
    }
  }

  async function fetchAppointments() {
    setLoading(true);
    setError('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/appointments`
      );

      if (!response.ok) {
        throw new Error('Randevular alınamadı.');
      }

      setAppointments(await response.json());
    } catch (err) {
      if (err.message.includes('Oturum sona erdi')) {
        setAuthenticated(false);
      }
      setError(err.message || 'Sunucuya bağlanılamadı.');
    } finally {
      setLoading(false);
    }
  }

  async function fetchServices() {
  setServicesLoading(true);
  setServiceError('');
  setServiceMessage('');

  try {
    const response = await adminFetch(servicesUrl);

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || 'Hizmetler alınamadı.');
    }

    setServices(await response.json());
  } catch (err) {
    if (err.message.includes('Oturum sona erdi')) {
      setAuthenticated(false);
      setServices([]);
      setAppointments([]);
      setWorkingHours([]);
      setEditingAppointmentId(null);
      setEditingServiceId(null);
    }

    setServiceError(err.message || 'Sunucuya bağlanılamadı.');
  } finally {
    setServicesLoading(false);
  }
}
    // Çalışma saatlerini sunucudan getir
  async function fetchWorkingHours() {
    setWorkingHoursLoading(true);
    setWorkingHoursError('');
    setWorkingHoursMessage('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/working-hours`
      );

      if (!response.ok) {
        throw new Error('Çalışma saatleri alınamadı.');
      }

      const data = await response.json();
     

      const formattedHours = weekdays.map((weekday) => {
        const savedDay = data.find(
          (item) => item.dayOfWeek === weekday.day
        );

        return {
          dayOfWeek: weekday.day,
          name: weekday.name,
          openTime: savedDay?.openTime?.slice(0, 5) || '09:00',
          closeTime: savedDay?.closeTime?.slice(0, 5) || '18:00',
          closed: savedDay?.closed ?? false,
        };
      });
console.log('Günler state öncesi:', formattedHours);
      setWorkingHours(formattedHours);
      console.log('Günler state güncellendi.');
      
      
    } catch (err) {
  if (err.message.includes('Oturum sona erdi')) {
    setAuthenticated(false);
  }

  setWorkingHoursError(err.message);
} finally {
      setWorkingHoursLoading(false);
    }
  }

    async function fetchTimeOffs() {
    if (!businessId) return;

    setTimeOffLoading(true);
    setTimeOffError('');

    try {
      const response = await adminFetch(timeOffsUrl);

      if (!response.ok) {
        throw new Error('Kapalı zamanlar yüklenemedi.');
      }

      const data = await response.json();
      setTimeOffs(data);
    } catch (err) {
      if (err.message.includes('Oturum sona erdi')) {
        setAuthenticated(false);
      }

      setTimeOffError(err.message || 'Sunucuya bağlanılamadı.');
    } finally {
      setTimeOffLoading(false);
    }
  }

    async function saveTimeOff(event) {
    event.preventDefault();

    setTimeOffError('');
    setTimeOffMessage('');

    if (!timeOffForm.date) {
      setTimeOffError('Lütfen bir tarih seç.');
      return;
    }

    if (
      !timeOffForm.allDay &&
      (!timeOffForm.startTime ||
        !timeOffForm.endTime ||
        timeOffForm.endTime <= timeOffForm.startTime)
    ) {
      setTimeOffError('Geçerli bir başlangıç ve bitiş saati seç.');
      return;
    }

    setTimeOffSaving(true);

    try {
      const response = await adminFetch(timeOffsUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          date: timeOffForm.date,
          allDay: timeOffForm.allDay,
          startTime: timeOffForm.allDay ? null : timeOffForm.startTime,
          endTime: timeOffForm.allDay ? null : timeOffForm.endTime,
          reason: timeOffForm.reason.trim(),
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          data.message || data.error || 'Kapalı zaman kaydedilemedi.'
        );
      }

      setTimeOffMessage('Kapalı zaman başarıyla eklendi.');
      setCalendarSelectedDate(timeOffForm.date);
      const [savedYear, savedMonth] = timeOffForm.date.split('-').map(Number);
      setCalendarMonth(new Date(savedYear, savedMonth - 1, 1));

      setTimeOffForm({
        date: '',
        allDay: true,
        startTime: '09:00',
        endTime: '18:00',
        reason: '',
      });

      await fetchTimeOffs();
    } catch (err) {
      if (err.message.includes('Oturum sona erdi')) {
        setAuthenticated(false);
      }

      setTimeOffError(err.message || 'Sunucuya bağlanılamadı.');
    } finally {
      setTimeOffSaving(false);
    }
  }

    async function deleteTimeOff(timeOffId) {
    if (!window.confirm('Bu kapalı zamanı silmek istiyor musun?')) {
      return;
    }

    setTimeOffError('');
    setTimeOffMessage('');

    try {
      const response = await adminFetch(
        `${timeOffsUrl}/${timeOffId}`,
        { method: 'DELETE' }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          data.message || data.error || 'Kapalı zaman silinemedi.'
        );
      }

      setTimeOffMessage('Kapalı zaman silindi.');
      await fetchTimeOffs();
    } catch (err) {
      if (err.message.includes('Oturum sona erdi')) {
        setAuthenticated(false);
      }

      setTimeOffError(err.message || 'Sunucuya bağlanılamadı.');
    }
  }

  // Bir günün çalışma saatlerini kaydet
  async function saveWorkingHours(day) {
    setWorkingHoursSaving(true);
    setWorkingHoursError('');
    setWorkingHoursMessage('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/working-hours/${day.dayOfWeek}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            openTime: day.closed ? null : `${day.openTime}:00`,
            closeTime: day.closed ? null : `${day.closeTime}:00`,
            closed: day.closed,
          }),
        }
      );

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || 'Çalışma saatleri kaydedilemedi.');
      }

      await fetchWorkingHours();
setWorkingHoursMessage(`${day.name} çalışma saatleri kaydedildi.`);
    } catch (err) {
      setWorkingHoursError(err.message);
    } finally {
      setWorkingHoursSaving(false);
    }
  }

  useEffect(() => {
    checkSession();
  }, []);

 useEffect(() => {
  if (authenticated && businessId) {
    fetchAppointments();
    fetchServices();
    fetchWorkingHours();
    fetchTimeOffs();
  }
}, [authenticated, businessId]);

async function fetchAvailableSlots(appointmentId, date) {
  setAvailableSlots([]);
  setSlotsError('');

  if (!date) {
    return;
  }

  const appointment = appointments.find(
    (item) => item.id === appointmentId
  );

  if (!appointment) {
    setSlotsError('Randevu bilgisi bulunamadı.');
    return;
  }

  setSlotsLoading(true);

  try {
    // Randevu aynı çalışanda kalır; boş saatler o çalışana göre gelir
    const url =
      `${API_BASE_URL}/businesses/${businessId}/appointments/available-slots` +
      `?serviceId=${appointment.serviceId}&date=${date}` +
      (appointment.staffId ? `&staffId=${appointment.staffId}` : '');

    const response = await adminFetch(url);

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(
        data.error || data.message || 'Müsait saatler alınamadı.'
      );
    }

    setAvailableSlots(await response.json());
  } catch (err) {
    if (err.message.includes('Oturum sona erdi')) {
      setAuthenticated(false);
    }

    setSlotsError(err.message || 'Sunucuya bağlanılamadı.');
  } finally {
    setSlotsLoading(false);
  }
}
  function startRescheduling(appointment) {
  setEditingAppointmentId(appointment.id);
  setNewAppointmentDate(appointment.startTime.slice(0, 10));
  setNewAppointmentTime('');
  setAvailableSlots([]);
  setSlotsError('');
  setRescheduleError('');
  setRescheduleMessage('');

  fetchAvailableSlots(
    appointment.id,
    appointment.startTime.slice(0, 10)
  );
}

function stopRescheduling() {
  setEditingAppointmentId(null);
  setNewAppointmentDate('');
  setNewAppointmentTime('');
  setRescheduleError('');
}

async function saveRescheduledAppointment(appointmentId) {
  setRescheduleError('');
  
  setRescheduleMessage('');

  if (!newAppointmentDate || !newAppointmentTime) {
    setRescheduleError('Lütfen yeni tarih ve saati seç.');
    return;
  }

  const newStartTime = `${newAppointmentDate}T${newAppointmentTime}`;

  if (new Date(newStartTime) <= new Date()) {
    setRescheduleError('Gelecekte bir tarih ve saat seçmelisin.');
    return;
  }

  setSavingAppointment(true);

  try {
    const response = await adminFetch(
      `${API_BASE_URL}/businesses/${businessId}/appointments/${appointmentId}/reschedule`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          newStartTime,
        }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error || data.message || 'Randevu tarihi değiştirilemedi.'
      );
    }

    setEditingAppointmentId(null);
    setNewAppointmentDate('');
    setNewAppointmentTime('');
    setRescheduleMessage('Randevu başarıyla güncellendi.');
    
    await fetchAppointments();
  } catch (err) {
    if (err.message.includes('Oturum sona erdi')) {
      setAuthenticated(false);
    }

    setRescheduleError(
      err.message || 'Sunucuya bağlanılamadı.'
    );
  } finally {
    setSavingAppointment(false);
  }
}
  function resetServiceForm() {
    setEditingServiceId(null);
    setServiceForm({
      name: '',
      description: '',
      durationMinutes: '30',
      price: '',
    });
  }

  function startEditingService(service) {
    setEditingServiceId(service.id);
    setServiceForm({
      name: service.name || '',
      description: service.description || '',
      durationMinutes: String(service.durationMinutes ?? 30),
      price: String(service.price ?? ''),
    });
    setServiceMessage('');
    setServiceError('');
  }

  async function saveService(event) {
    event.preventDefault();
    setServiceError('');
    setServiceMessage('');

    const durationMinutes = Number(serviceForm.durationMinutes);
    const price = Number(serviceForm.price);

    if (!serviceForm.name.trim()) {
      setServiceError('Hizmet adı zorunludur.');
      return;
    }

    if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
      setServiceError('Süre pozitif bir tam sayı olmalıdır.');
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setServiceError('Geçerli, sıfır veya daha büyük bir fiyat gir.');
      return;
    }

    setSavingService(true);

    try {
      const editing = editingServiceId !== null;
      const url = editing
        ? `${servicesUrl}/${editingServiceId}`
        : servicesUrl;

      const response = await adminFetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: serviceForm.name.trim(),
          description: serviceForm.description.trim(),
          durationMinutes,
          price,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Hizmet kaydedilemedi.');
      }

      resetServiceForm();
      setServiceMessage(
        editing ? 'Hizmet güncellendi.' : 'Yeni hizmet eklendi.'
      );
      await fetchServices();
    } catch (err) {
      if (err.message.includes('Oturum sona erdi')) {
        setAuthenticated(false);
      }
      setServiceError(err.message || 'Sunucuya bağlanılamadı.');
    } finally {
      setSavingService(false);
    }
  }

  async function changeServiceStatus(service) {
    const isActive = service.status === 'ACTIVE';
    const action = isActive ? 'deactivate' : 'reactivate';
    const message = isActive
      ? 'Bu hizmeti pasife almak istiyor musun?'
      : 'Bu hizmeti yeniden aktifleştirmek istiyor musun?';

    if (!window.confirm(message)) {
      return;
    }

    setServiceError('');
    setServiceMessage('');

    try {
      const response = await adminFetch(
        `${servicesUrl}/${service.id}/${action}`,
        { method: 'PATCH' }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Hizmet durumu değiştirilemedi.');
      }

      setServiceMessage(
        isActive ? 'Hizmet pasife alındı.' : 'Hizmet aktifleştirildi.'
      );
      await fetchServices();
    } catch (err) {
      if (err.message.includes('Oturum sona erdi')) {
        setAuthenticated(false);
      }
      setServiceError(err.message || 'Sunucuya bağlanılamadı.');
    }
  }


  function formatPrice(value) {
    return Number(value).toLocaleString('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      maximumFractionDigits: 2,
    });
  }

  function dateToKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  const calendarDays = (() => {
    const firstDay = new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth(),
      1
    );
    const daysInMonth = new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth() + 1,
      0
    ).getDate();
    const mondayOffset = (firstDay.getDay() + 6) % 7;
    const cells = [];

    for (let i = 0; i < mondayOffset; i += 1) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth(),
        day
      ));
    }

    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    return cells;
  })();

  const selectedDateTimeOffs = timeOffs.filter(
    (item) => item.date === calendarSelectedDate
  );

  function changeCalendarMonth(amount) {
    setCalendarMonth((current) =>
      new Date(current.getFullYear(), current.getMonth() + amount, 1)
    );
  }

  const inputStyle = {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    padding: 10,
    marginTop: 5,
  };

  // -------------------------------------------------------------------------
  // Panel yardımcıları
  // -------------------------------------------------------------------------

  const navItems = [
    { id: 'overview', label: 'Genel bakış', icon: 'home' },
    { id: 'appointments', label: 'Randevular', icon: 'list' },
    { id: 'customers', label: 'Müşteriler', icon: 'users' },
    { id: 'services', label: 'Hizmetler', icon: 'tag' },
    { id: 'staff', label: 'Personel', icon: 'person' },
    { id: 'hours', label: 'Çalışma saatleri', icon: 'clock' },
    { id: 'timeoff', label: 'Kapalı zamanlar', icon: 'ban' },
    { id: 'settings', label: 'İşletme ayarları', icon: 'store' },
  ];

  const activeNav =
    navItems.find((item) => item.id === activeTab) || navItems[0];

  const customerPageUrl = businessInfo?.slug
    ? `${window.location.origin}/${businessInfo.slug}`
    : '';

  // Abonelik uyarısı (ödeme yaklaşıyor / gecikti / ödeme yapılmadığı için kapalı)
  const billingNotice = (() => {
    const billing = businessInfo?.billing;

    if (!billing) return null;

    // "2026-12-17" -> "17.12.2026"
    const trDate = (iso) => (iso ? iso.split('-').reverse().join('.') : '');

    if (
      businessInfo.status === 'SUSPENDED' &&
      billing.suspendedReason === 'UNPAID'
    ) {
      return {
        tone: 'danger',
        text:
          'Abonelik ödemen yapılmadığı için randevu sayfan kapatıldı; ' +
          'müşterilerin şu anda online randevu alamıyor. ' +
          'Ödemen kaydedildiğinde sayfan hemen tekrar açılır.',
      };
    }

    if (businessInfo.status !== 'ACTIVE') return null;

    if (billing.billingState === 'OVERDUE') {
      const late = Math.abs(billing.daysLeft);

      return {
        tone: 'danger',
        text: billing.autoSuspendOn
          ? `Abonelik ödemen ${late} gün gecikti. ` +
            `${trDate(billing.autoSuspendOn)} tarihine kadar ödeme ` +
            'yapılmazsa randevu sayfan kapanacak.'
          : `Abonelik ödemen ${late} gün gecikti.`,
      };
    }

    if (billing.billingState === 'DUE_SOON') {
      return {
        tone: 'warn',
        text:
          billing.daysLeft === 0
            ? 'Aboneliğin bugün bitiyor.'
            : `Aboneliğin ${trDate(billing.paidUntil)} tarihinde bitiyor ` +
              `(${billing.daysLeft} gün kaldı).`,
      };
    }

    return null;
  })();

  // "2026-11-18T10:00:00" -> yerel saatle Date
  function parseLocal(value) {
    const [datePart, timePart = '00:00'] = String(value).split('T');
    const [y, m, d] = datePart.split('-').map(Number);
    const [h, mi] = timePart.split(':').map(Number);
    return new Date(y, m - 1, d, h, mi);
  }

  function timeOf(value) {
    return String(value).slice(11, 16);
  }

  const byStart = (a, b) => String(a.startTime).localeCompare(String(b.startTime));

  const now = new Date();
  const todayKey = dateToKey(now);
  const weekEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const serviceNameById = Object.fromEntries(
    services.map((service) => [service.id, service.name])
  );

  const bookedAppointments = appointments.filter(
    (item) => item.status === 'BOOKED'
  );

  const todayAppointments = appointments
    .filter((item) => String(item.startTime).slice(0, 10) === todayKey)
    .sort(byStart);

  const todayBookedCount = todayAppointments.filter(
    (item) => item.status === 'BOOKED'
  ).length;

  const todayRemainingCount = todayAppointments.filter(
    (item) => item.status === 'BOOKED' && parseLocal(item.startTime) > now
  ).length;

  // Bugünkü aktif randevuların hizmet fiyatları toplamı (tahmini)
  const todayRevenue = todayAppointments
    .filter((item) => item.status === 'BOOKED')
    .reduce((sum, item) => {
      const service = services.find((entry) => entry.id === item.serviceId);
      return sum + (service?.price ? Number(service.price) : 0);
    }, 0);

  const weekCount = bookedAppointments.filter((item) => {
    const start = parseLocal(item.startTime);
    return start > now && start < weekEnd;
  }).length;

  const upcomingAppointments = bookedAppointments
    .filter(
      (item) =>
        parseLocal(item.startTime) > now &&
        String(item.startTime).slice(0, 10) !== todayKey
    )
    .sort(byStart)
    .slice(0, 6);

  const activeServiceCount = services.filter(
    (service) => service.status === 'ACTIVE'
  ).length;

  const shortDateFormat = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  });

  const todayLabel = new Intl.DateTimeFormat('tr-TR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);

  function statusPill(status, startTime) {
    if (status === 'BOOKED' && startTime && parseLocal(startTime) < now) {
      return <span className="ap-pill ap-pill--done">Geçti</span>;
    }

    if (status === 'CANCELLED') {
      return <span className="ap-pill ap-pill--cancelled">İptal</span>;
    }

    if (status === 'COMPLETED') {
      return <span className="ap-pill ap-pill--done">Tamamlandı</span>;
    }

    return <span className="ap-pill ap-pill--booked">Aktif</span>;
  }

  async function copyCustomerLink() {
    try {
      await navigator.clipboard.writeText(customerPageUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (err) {
      console.error('Bağlantı kopyalanamadı:', err);
    }
  }

  function refreshAll() {
    fetchAppointments();
    fetchServices();
    fetchWorkingHours();
    fetchTimeOffs();
    loadStaff();

    if (activeTab === 'customers') {
      loadCustomers();
    }
  }

  function goTo(tab) {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });

    if (tab === 'settings') {
      loadSettings();
    }

    if (tab === 'customers') {
      loadCustomers();
    }

    if (tab === 'staff') {
      loadStaff();
    }
  }

  // -------------------------------------------------------------------------
  // Personel
  // -------------------------------------------------------------------------

  const staffUrl = `${API_BASE_URL}/businesses/${businessId}/staff`;
  const activeStaffCount = staffList.filter((item) => item.active).length;

  // Birden fazla çalışan varsa adlar ve süzme seçenekleri gösterilir
  const multiStaff = staffList.length > 1;

  function staffCanDo(staff, serviceId) {
    return (
      staff.active &&
      (staff.allServices || (staff.serviceIds || []).includes(serviceId))
    );
  }

  function initialsOf(name) {
    return (name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toLocaleUpperCase('tr-TR');
  }

  async function loadStaff() {
    setStaffState('loading');
    setStaffError('');

    try {
      const response = await adminFetch(staffUrl);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Personel listesi alınamadı.');
      }

      setStaffList(data);
      setStaffState('ready');
    } catch (err) {
      setStaffState('error');
      handleAdminError(err, setStaffError);
    }
  }

  // Girişten sonra personeli de yükle (adlar ve süzme için gerekli)
  useEffect(() => {
    if (authenticated && businessId) {
      loadStaff();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, businessId]);

  function openStaffEditor(staff = null) {
    setStaffEditorError('');
    setStaffMessage('');
    setStaffEditor(
      staff
        ? {
            id: staff.id,
            name: staff.name,
            title: staff.title || '',
            allServices: staff.allServices,
            serviceIds: staff.serviceIds || [],
          }
        : { id: null, name: '', title: '', allServices: true, serviceIds: [] }
    );
  }

  function toggleEditorService(serviceId) {
    setStaffEditorError('');
    setStaffEditor((editor) => ({
      ...editor,
      serviceIds: editor.serviceIds.includes(serviceId)
        ? editor.serviceIds.filter((id) => id !== serviceId)
        : [...editor.serviceIds, serviceId],
    }));
  }

  async function saveStaff(event) {
    event.preventDefault();

    if (!staffEditor.name.trim()) {
      setStaffEditorError('Çalışanın adını yaz.');
      return;
    }

    if (!staffEditor.allServices && staffEditor.serviceIds.length === 0) {
      setStaffEditorError('Çalışanın yapabileceği en az bir hizmet seç.');
      return;
    }

    setStaffSaving(true);
    setStaffEditorError('');

    try {
      const response = await adminFetch(
        staffEditor.id ? `${staffUrl}/${staffEditor.id}` : staffUrl,
        {
          method: staffEditor.id ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: staffEditor.name,
            title: staffEditor.title,
            allServices: staffEditor.allServices,
            serviceIds: staffEditor.allServices ? [] : staffEditor.serviceIds,
          }),
        }
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Çalışan kaydedilemedi.');
      }

      setStaffMessage(
        staffEditor.id
          ? `${data.name} güncellendi.`
          : `${data.name} eklendi.`
      );
      setStaffEditor(null);
      await loadStaff();
    } catch (err) {
      handleAdminError(err, setStaffEditorError);
    } finally {
      setStaffSaving(false);
    }
  }

  async function toggleStaffActive(staff) {
    setStaffError('');
    setStaffMessage('');

    try {
      const response = await adminFetch(`${staffUrl}/${staff.id}/active`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !staff.active }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Durum değiştirilemedi.');
      }

      setStaffMessage(
        data.active
          ? `${data.name} yeniden aktif.`
          : `${data.name} pasife alındı. Yeni randevu alamaz; mevcut randevuları silinmez.`
      );
      await loadStaff();
    } catch (err) {
      handleAdminError(err, setStaffError);
    }
  }

  // ---------- Program ve izinler ----------

  const weekDayNames = [
    'Pazartesi',
    'Salı',
    'Çarşamba',
    'Perşembe',
    'Cuma',
    'Cumartesi',
    'Pazar',
  ];

  function applySchedule(data) {
    setScheduleDays(
      data.days.map((day) => ({
        dayOfWeek: day.dayOfWeek,
        mode: day.mode,
        openTime: day.openTime ? String(day.openTime).slice(0, 5) : '',
        closeTime: day.closeTime ? String(day.closeTime).slice(0, 5) : '',
      }))
    );
    setScheduleTimeOffs(data.timeOffs);
  }

  async function openSchedule(staff) {
    setScheduleStaff(staff);
    setScheduleState('loading');
    setScheduleError('');
    setScheduleMessage('');
    setStaffTimeOffForm({ ...emptyTimeOffForm, date: todayKey });

    try {
      const response = await adminFetch(`${staffUrl}/${staff.id}/schedule`);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Program alınamadı.');
      }

      applySchedule(data);
      setScheduleState('ready');
    } catch (err) {
      setScheduleState('error');
      handleAdminError(err, setScheduleError);
    }
  }

  function closeSchedule() {
    setScheduleStaff(null);
    setScheduleState('idle');
  }

  // İşletmenin o günkü saati (özel saat kutularına varsayılan olarak)
  function businessHoursFor(dayOfWeek) {
    const row = workingHours.find((item) => item.dayOfWeek === dayOfWeek);

    if (!row || row.closed) {
      return null;
    }

    return {
      open: String(row.openTime).slice(0, 5),
      close: String(row.closeTime).slice(0, 5),
    };
  }

  function updateScheduleDay(dayOfWeek, changes) {
    setScheduleMessage('');
    setScheduleDays((days) =>
      days.map((day) => {
        if (day.dayOfWeek !== dayOfWeek) {
          return day;
        }

        const next = { ...day, ...changes };

        if (changes.mode === 'CUSTOM' && (!next.openTime || !next.closeTime)) {
          const hours = businessHoursFor(dayOfWeek);
          next.openTime = next.openTime || hours?.open || '09:00';
          next.closeTime = next.closeTime || hours?.close || '18:00';
        }

        return next;
      })
    );
  }

  async function saveScheduleHours() {
    setScheduleSaving(true);
    setScheduleError('');
    setScheduleMessage('');

    try {
      const response = await adminFetch(`${staffUrl}/${scheduleStaff.id}/hours`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          scheduleDays.map((day) => ({
            dayOfWeek: day.dayOfWeek,
            mode: day.mode,
            openTime: day.mode === 'CUSTOM' ? day.openTime : null,
            closeTime: day.mode === 'CUSTOM' ? day.closeTime : null,
          }))
        ),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Program kaydedilemedi.');
      }

      applySchedule(data);
      setScheduleMessage('Haftalık program kaydedildi.');
    } catch (err) {
      handleAdminError(err, setScheduleError);
    } finally {
      setScheduleSaving(false);
    }
  }

  async function addStaffTimeOff(event) {
    event.preventDefault();
    setScheduleError('');
    setScheduleMessage('');

    if (!staffTimeOffForm.date) {
      setScheduleError('İzin tarihini seç.');
      return;
    }

    if (
      !staffTimeOffForm.allDay &&
      (!staffTimeOffForm.startTime ||
        !staffTimeOffForm.endTime ||
        staffTimeOffForm.startTime >= staffTimeOffForm.endTime)
    ) {
      setScheduleError('İzin başlangıç saati bitişten önce olmalı.');
      return;
    }

    setScheduleSaving(true);

    try {
      const response = await adminFetch(`${staffUrl}/${scheduleStaff.id}/time-offs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: staffTimeOffForm.date,
          allDay: staffTimeOffForm.allDay,
          startTime: staffTimeOffForm.allDay ? null : staffTimeOffForm.startTime,
          endTime: staffTimeOffForm.allDay ? null : staffTimeOffForm.endTime,
          reason: staffTimeOffForm.reason,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'İzin eklenemedi.');
      }

      setScheduleTimeOffs((list) =>
        [...list, data.timeOff].sort((a, b) =>
          `${a.date}${a.startTime || ''}`.localeCompare(
            `${b.date}${b.startTime || ''}`
          )
        )
      );
      setStaffTimeOffForm({ ...emptyTimeOffForm, date: staffTimeOffForm.date });

      if (data.conflictingAppointments > 0) {
        setScheduleError(
          `İzin eklendi, ancak bu aralıkta ${data.conflictingAppointments} randevusu var. ` +
            'Randevular iptal edilmedi; Randevular sekmesinden ertele ya da iptal et.'
        );
      } else {
        setScheduleMessage('İzin eklendi.');
      }
    } catch (err) {
      handleAdminError(err, setScheduleError);
    } finally {
      setScheduleSaving(false);
    }
  }

  async function deleteStaffTimeOff(timeOffId) {
    setScheduleError('');
    setScheduleMessage('');

    try {
      const response = await adminFetch(
        `${staffUrl}/${scheduleStaff.id}/time-offs/${timeOffId}`,
        { method: 'DELETE' }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'İzin silinemedi.');
      }

      setScheduleTimeOffs((list) => list.filter((item) => item.id !== timeOffId));
      setScheduleMessage('İzin silindi.');
    } catch (err) {
      handleAdminError(err, setScheduleError);
    }
  }

  function staffServicesLabel(staff) {
    if (staff.allServices) {
      return 'Tüm hizmetler';
    }

    const names = staff.serviceIds
      .map((id) => serviceNameById[id])
      .filter(Boolean);

    return names.length > 0 ? names.join(', ') : 'Hizmet seçilmemiş';
  }

  // -------------------------------------------------------------------------
  // Müşteriler
  // -------------------------------------------------------------------------

  const fullDateFormat = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  function formatMoney(value) {
    return Number(value || 0).toLocaleString('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      maximumFractionDigits: 0,
    });
  }

  async function loadCustomers() {
    setCustomersState('loading');
    setCustomersError('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/customers`
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Müşteriler alınamadı.');
      }

      setCustomers(data);
      setCustomersState('ready');
    } catch (err) {
      setCustomersState('error');
      handleAdminError(err, setCustomersError);
    }
  }

  async function openCustomer(customerId) {
    setCustomerDetail(null);
    setCustomerDetailState('loading');
    setNoteMessage('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/customers/${customerId}`
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Müşteri bilgisi alınamadı.');
      }

      setCustomerDetail(data);
      setNoteDraft(data.adminNote || '');
      setCustomerDetailState('ready');
    } catch (err) {
      setCustomerDetailState('error');
      handleAdminError(err, setCustomersError);
    }
  }

  function closeCustomer() {
    setCustomerDetail(null);
    setCustomerDetailState('idle');
  }

  async function saveCustomerNote() {
    if (!customerDetail) {
      return;
    }

    setNoteSaving(true);
    setNoteMessage('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/customers/${customerDetail.summary.id}/note`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ note: noteDraft }),
        }
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Not kaydedilemedi.');
      }

      setCustomerDetail(data);
      setNoteDraft(data.adminNote || '');
      setNoteMessage('Not kaydedildi.');
      setCustomers((list) =>
        list.map((item) =>
          item.id === data.summary.id ? data.summary : item
        )
      );
    } catch (err) {
      handleAdminError(err, setNoteMessage);
    } finally {
      setNoteSaving(false);
    }
  }

  function bookForCustomer(summary) {
    closeCustomer();
    setActiveTab('appointments');
    window.scrollTo({ top: 0 });
    openNewAppointment({
      name: summary.fullName || '',
      phone: summary.phone,
    });
  }

  const customerSearch = customerQuery.trim().toLocaleLowerCase('tr-TR');
  const customerSearchDigits = customerSearch
    .replace(/\D/g, '')
    .replace(/^0/, '');

  const visibleCustomers = customers
    .filter((item) => {
      if (!customerSearch) {
        return true;
      }

      const name = (item.fullName || '').toLocaleLowerCase('tr-TR');

      return (
        name.includes(customerSearch) ||
        (customerSearchDigits.length >= 3 &&
          item.phone.includes(customerSearchDigits))
      );
    })
    .sort((a, b) => {
      if (customerSort === 'visits') {
        return b.visitCount - a.visitCount;
      }

      if (customerSort === 'name') {
        return (a.fullName || '').localeCompare(b.fullName || '', 'tr');
      }

      return String(b.createdAt).localeCompare(String(a.createdAt));
    });

  // -------------------------------------------------------------------------
  // İşletme ayarları
  // -------------------------------------------------------------------------

  // "+902161234567" -> "0216 123 45 67"
  function formatTrPhone(value) {
    if (!value) {
      return '';
    }

    const d = String(value).replace(/\D/g, '').replace(/^90/, '');

    if (d.length !== 10) {
      return value;
    }

    return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
  }

  function fillSettingsForm(data) {
    setSettingsForm({
      description: data.description || '',
      phone: formatTrPhone(data.phone),
      address: data.address || '',
      mapUrl: data.mapUrl || '',
      instagram: data.instagram || '',
      customerCancelMinHours: data.customerCancelMinHours ?? 2,
      maxBookingDaysAhead: data.maxBookingDaysAhead ?? 30,
      maxActiveAppointmentsPerCustomer: data.maxActiveAppointmentsPerCustomer ?? 3,
    });
  }

  async function loadSettings() {
    setSettingsState('loading');
    setSettingsError('');
    setSettingsMessage('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/settings`
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Ayarlar alınamadı.');
      }

      fillSettingsForm(data);
      setSettingsState('ready');
    } catch (err) {
      setSettingsState('error');
      handleAdminError(err, setSettingsError);
    }
  }

  async function saveSettings(event) {
    event.preventDefault();
    setSettingsSaving(true);
    setSettingsError('');
    setSettingsMessage('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/settings`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...settingsForm,
            customerCancelMinHours: Number(settingsForm.customerCancelMinHours),
            maxBookingDaysAhead: Number(settingsForm.maxBookingDaysAhead),
            maxActiveAppointmentsPerCustomer: Number(
              settingsForm.maxActiveAppointmentsPerCustomer
            ),
          }),
        }
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Ayarlar kaydedilemedi.');
      }

      fillSettingsForm(data);
      setSettingsMessage('Ayarların kaydedildi. Müşteri sayfan güncellendi.');
    } catch (err) {
      handleAdminError(err, setSettingsError);
    } finally {
      setSettingsSaving(false);
    }
  }

  function updateSettings(changes) {
    setSettingsForm((form) => ({ ...form, ...changes }));
    setSettingsMessage('');
  }

  // -------------------------------------------------------------------------
  // Randevular sekmesi yardımcıları
  // -------------------------------------------------------------------------

  const longDateFormat = new Intl.DateTimeFormat('tr-TR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const durationById = Object.fromEntries(
    services.map((service) => [service.id, service.durationMinutes])
  );

  const activeServices = services.filter(
    (service) => service.status === 'ACTIVE'
  );

  function shiftApDate(days) {
    const date = parseLocal(`${apDate}T00:00`);
    date.setDate(date.getDate() + days);
    setApDate(dateToKey(date));
  }

  // Seçili günün çalışma saati (1 = Pazartesi ... 7 = Pazar)
  const apDayOfWeek = ((parseLocal(`${apDate}T00:00`).getDay() + 6) % 7) + 1;
  const apDayHours = workingHours.find(
    (item) => item.dayOfWeek === apDayOfWeek
  );

  let apHoursLabel = 'Çalışma saati tanımlı değil';

  if (apDayHours) {
    apHoursLabel = apDayHours.closed
      ? 'Kapalı gün'
      : `Açık ${String(apDayHours.openTime).slice(0, 5)}–${String(
          apDayHours.closeTime
        ).slice(0, 5)}`;
  }

  const apDayTimeOffs = timeOffs.filter((item) => item.date === apDate);

  const matchesStaffFilter = (item) =>
    !apStaffFilter || item.staffId === apStaffFilter;

  const apDayAppointments = appointments
    .filter((item) => String(item.startTime).slice(0, 10) === apDate)
    .filter(matchesStaffFilter)
    .sort(byStart);

  const apDayActiveCount = apDayAppointments.filter(
    (item) => item.status === 'BOOKED'
  ).length;

  // Liste görünümü: seçilen filtreye göre, güne göre gruplu
  const listItems = appointments
    .filter(matchesStaffFilter)
    .filter((item) => {
      const isFuture = parseLocal(item.startTime) > now;

      if (listFilter === 'upcoming') {
        return item.status === 'BOOKED' && isFuture;
      }

      if (listFilter === 'past') {
        return item.status !== 'CANCELLED' && !isFuture;
      }

      return item.status === 'CANCELLED';
    })
    .sort((a, b) =>
      listFilter === 'upcoming' ? byStart(a, b) : byStart(b, a)
    );

  const listGroups = [];

  listItems.forEach((item) => {
    const key = String(item.startTime).slice(0, 10);
    const last = listGroups[listGroups.length - 1];

    if (last && last.key === key) {
      last.items.push(item);
    } else {
      listGroups.push({ key, items: [item] });
    }
  });

  function handleAdminError(err, setter) {
    if (String(err.message).includes('Oturum sona erdi')) {
      setAuthenticated(false);
    }

    setter(err.message || 'Sunucuya bağlanılamadı.');
  }

  async function loadNewSlots(serviceId, date, staffId = '') {
    setNewSlots([]);

    if (!serviceId || !date) {
      setNewSlotsState('idle');
      return;
    }

    setNewSlotsState('loading');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/appointments/available-slots` +
          `?serviceId=${serviceId}&date=${date}` +
          (staffId ? `&staffId=${staffId}` : '')
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setNewSlotsState('error');
        setNewError(data.error || 'Bu gün için saat bulunamadı.');
        return;
      }

      setNewSlots(data);
      setNewSlotsState('ready');
    } catch (err) {
      setNewSlotsState('error');
      handleAdminError(err, setNewError);
    }
  }

  function updateNewForm(changes) {
    // Hizmet değişirse çalışan seçimi sıfırlanır (o hizmeti yapmıyor olabilir)
    const next = {
      ...newForm,
      ...changes,
      ...('serviceId' in changes ? { staffId: '' } : {}),
    };
    setNewForm(next);
    setNewError('');

    if ('serviceId' in changes || 'date' in changes || 'staffId' in changes) {
      setNewForm({ ...next, time: '' });
      loadNewSlots(next.serviceId, next.date, next.staffId);
    }
  }

  function openNewAppointment(prefill = {}) {
    const date =
      apView !== 'list' && apDate >= todayKey ? apDate : todayKey;
    const serviceId = activeServices[0]?.id || '';

    setNewForm({
      ...emptyNewForm,
      serviceId,
      date,
      name: prefill.name || '',
      phone: prefill.phone ? formatTrPhone(prefill.phone) : '',
    });
    setNewError('');
    setApMessage('');
    setRescheduleMessage('');
    setNewOpen(true);
    loadNewSlots(serviceId, date);
  }

  async function saveNewAppointment(event) {
    event.preventDefault();

    if (newForm.name.trim().length < 2) {
      setNewError('Müşterinin adını ve soyadını yaz.');
      return;
    }

    if (newForm.phone.replace(/\D/g, '').length < 10) {
      setNewError('Müşterinin cep telefonunu yaz.');
      return;
    }

    if (!newForm.serviceId || !newForm.date || !newForm.time) {
      setNewError('Hizmet, tarih ve saat seç.');
      return;
    }

    setNewSaving(true);
    setNewError('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/appointments/manual`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serviceId: newForm.serviceId,
            customerName: newForm.name.trim(),
            customerPhone: newForm.phone,
            startTime: `${newForm.date}T${newForm.time}:00`,
            notes: newForm.notes.trim(),
            staffId: newForm.staffId || null,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setNewError(data.error || 'Randevu eklenemedi.');

        if (response.status === 409) {
          setNewForm((form) => ({ ...form, time: '' }));
          loadNewSlots(newForm.serviceId, newForm.date, newForm.staffId);
        }
        return;
      }

      setNewOpen(false);
      setApView((view) => (view === 'list' ? 'day' : view));
      setApDate(newForm.date);
      setApMessage(
        `${data.customerName || newForm.name.trim()} için ${newForm.time} randevusu eklendi` +
          (multiStaff && data.staffName ? ` (${data.staffName}).` : '.')
      );
      await fetchAppointments();
    } catch (err) {
      handleAdminError(err, setNewError);
    } finally {
      setNewSaving(false);
    }
  }

  function askCancel(item) {
    setApCancelError('');
    setApMessage('');
    setRescheduleMessage('');
    setApCancelTarget(item);
  }

  async function confirmCancel() {
    if (!apCancelTarget) {
      return;
    }

    setApCancelBusy(true);
    setApCancelError('');

    try {
      const response = await adminFetch(
        `${API_BASE_URL}/businesses/${businessId}/appointments/${apCancelTarget.id}/cancel`,
        { method: 'PATCH' }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Randevu iptal edilemedi.');
      }

      setApMessage(`${apCancelTarget.customerName} randevusu iptal edildi.`);
      setApCancelTarget(null);
      await fetchAppointments();
    } catch (err) {
      handleAdminError(err, setApCancelError);
    } finally {
      setApCancelBusy(false);
    }
  }

  const reschedulingAppointment = appointments.find(
    (item) => item.id === editingAppointmentId
  );

  function renderAppointmentRow(item, showDate = false) {
    const start = parseLocal(item.startTime);
    const canChange = item.status === 'BOOKED' && start > now;
    const duration = durationById[item.serviceId];

    return (
      <li
        key={item.id}
        className={`ap-appt${item.status !== 'BOOKED' || start < now ? ' is-muted' : ''}`}
      >
        <div className="ap-appt__time">
          {timeOf(item.startTime)}
          <small>
            {showDate ? shortDateFormat.format(start) : timeOf(item.endTime)}
          </small>
        </div>

        <div className="ap-appt__main">
          <div className="ap-appt__top">
            <span className="ap-appt__name">{item.customerName}</span>
            {statusPill(item.status, item.startTime)}
          </div>
          <div className="ap-appt__meta">
            {multiStaff && item.staffName && (
              <strong className="ap-appt__staff">{item.staffName} · </strong>
            )}
            {serviceNameById[item.serviceId] || 'Hizmet'}
            {duration ? ` · ${duration} dk` : ''} ·{' '}
            <a href={`tel:${item.customerPhone}`}>{formatTrPhone(item.customerPhone)}</a>
          </div>
          {item.notes && <div className="ap-appt__note">“{item.notes}”</div>}
        </div>

        {canChange && (
          <div className="ap-appt__actions">
            <button
              type="button"
              className="ap-btn ap-btn--ghost ap-btn--sm"
              onClick={() => {
                setApMessage('');
                startRescheduling(item);
              }}
            >
              Ertele
            </button>
            <button
              type="button"
              className="ap-btn ap-btn--ghost ap-btn--sm ap-btn--danger-text"
              onClick={() => askCancel(item)}
            >
              İptal
            </button>
          </div>
        )}
      </li>
    );
  }

  // -------------------------------------------------------------------------
  // Oturum kontrolü ve giriş ekranı
  // -------------------------------------------------------------------------

  if (checkingSession) {
    return (
      <div className="ap-root">
        <div className="ap-auth">
          <p className="ap-auth__text">Oturum kontrol ediliyor…</p>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="ap-root">
        <main className="ap-auth">
          <div className="ap-auth__card">
            <div className="ap-auth__brand">
              <img className="ap-logo" src="/favicon.svg" alt="" aria-hidden="true" />
              {BRAND.name}
            </div>

            <h1 className="ap-auth__title">İşletme paneli</h1>
            <p className="ap-auth__text">
              Randevularını, hizmetlerini ve çalışma saatlerini yönetmek için
              giriş yap.
            </p>

            <form onSubmit={login} className="ap-auth__form">
              <label className="ap-field">
                Kullanıcı adı
                <input
                  className="ap-input"
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  required
                />
              </label>

              <label className="ap-field">
                Şifre
                <input
                  className="ap-input"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>

              {loginError && (
                <p role="alert" className="ap-alert">
                  {loginError}
                </p>
              )}

              <button type="submit" className="ap-btn ap-btn--lg">
                Giriş yap
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="ap-root">
      <div className="ap-layout">
        {/* SOL MENÜ (telefonda üstte yatay menü) */}
        <aside className="ap-sidebar">
          <div className="ap-sidebar__brand">
            <img className="ap-logo" src="/favicon.svg" alt="" aria-hidden="true" />
            <span className="ap-brand-desktop">{BRAND.name}</span>
            <span className="ap-brand-mobile">{businessInfo?.name}</span>
          </div>

          <div className="ap-business">
            <span className="ap-business__label">İşletme</span>
            <span className="ap-business__name">{businessInfo?.name}</span>
          </div>

          <nav className="ap-nav" aria-label="Panel menüsü">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`ap-nav__item${
                  activeTab === item.id ? ' is-active' : ''
                }`}
                aria-current={activeTab === item.id ? 'page' : undefined}
                onClick={() => goTo(item.id)}
              >
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
                {item.id === 'appointments' && todayRemainingCount > 0 && (
                  <span
                    className="ap-nav__count"
                    title="Bugün kalan randevu"
                  >
                    {todayRemainingCount}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="ap-sidebar__footer">
            {customerPageUrl && (
              <a
                className="ap-btn ap-btn--ghost"
                href={customerPageUrl}
                target="_blank"
                rel="noreferrer"
              >
                Müşteri sayfası ↗
              </a>
            )}
            <button
              type="button"
              className="ap-btn ap-btn--ghost"
              onClick={logout}
            >
              Çıkış yap
            </button>
          </div>
        </aside>

        <div className="ap-main">
          <header className="ap-topbar">
            <h1 className="ap-topbar__title">{activeNav.label}</h1>
            <div className="ap-topbar__actions">
              <button
                type="button"
                className="ap-btn ap-btn--ghost"
                onClick={refreshAll}
              >
                Yenile
              </button>
              <button
                type="button"
                className="ap-btn ap-btn--ghost ap-mobile-only"
                onClick={logout}
              >
                Çıkış
              </button>
            </div>
          </header>

          <div className="ap-page">
            {billingNotice && (
              <div
                className={`ap-notice ap-billing-notice${
                  billingNotice.tone === 'danger' ? ' ap-notice--danger' : ''
                }`}
                role="status"
              >
                {billingNotice.text}
              </div>
            )}

            {/* GENEL BAKIŞ */}
            {activeTab === 'overview' && (
              <div className="ap-overview">
                {businessInfo?.status &&
                  businessInfo.status !== 'ACTIVE' &&
                  businessInfo.billing?.suspendedReason !== 'UNPAID' && (
                  <div className="ap-notice" role="status">
                    İşletmen şu anda askıda. Müşterilerin online randevu
                    alamıyor.
                  </div>
                )}

                {customerPageUrl && (
                  <div className="ap-card ap-share">
                    <div className="ap-share__text">
                      <p className="ap-share__label">
                        Müşterilerinin randevu alacağı sayfa
                      </p>
                      <span className="ap-share__url">
                        {customerPageUrl.replace(/^https?:\/\//, '')}
                      </span>
                    </div>
                    <div className="ap-share__actions">
                      <button
                        type="button"
                        className="ap-btn"
                        onClick={copyCustomerLink}
                      >
                        {linkCopied ? 'Kopyalandı ✓' : 'Bağlantıyı kopyala'}
                      </button>
                      <a
                        className="ap-btn ap-btn--ghost"
                        href={customerPageUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Sayfayı aç ↗
                      </a>
                    </div>
                  </div>
                )}

                <div className="ap-stats">
                  <div className="ap-stat">
                    <span className="ap-stat__label">Bugün</span>
                    <span className="ap-stat__value">{todayBookedCount}</span>
                    <span className="ap-stat__hint">
                      {todayRemainingCount > 0
                        ? `${todayRemainingCount} randevu kaldı`
                        : 'Kalan randevu yok'}
                    </span>
                  </div>
                  <div className="ap-stat">
                    <span className="ap-stat__label">Bugünkü tahmini kazanç</span>
                    <span className="ap-stat__value">
                      {new Intl.NumberFormat('tr-TR', {
                        style: 'currency',
                        currency: 'TRY',
                        maximumFractionDigits: 0,
                      }).format(todayRevenue)}
                    </span>
                    <span className="ap-stat__hint">hizmet fiyatlarına göre</span>
                  </div>
                  <div className="ap-stat">
                    <span className="ap-stat__label">Önümüzdeki 7 gün</span>
                    <span className="ap-stat__value">{weekCount}</span>
                    <span className="ap-stat__hint">aktif randevu</span>
                  </div>
                  <div className="ap-stat">
                    <span className="ap-stat__label">Aktif hizmet</span>
                    <span className="ap-stat__value">{activeServiceCount}</span>
                    <span className="ap-stat__hint">
                      müşteri sayfasında görünüyor
                    </span>
                  </div>
                </div>

                <div className="ap-columns">
                  <section className="ap-card" aria-labelledby="ap-today">
                    <div className="ap-card__head">
                      <h2 id="ap-today" className="ap-card__title">
                        Bugün · {todayLabel}
                      </h2>
                      <button
                        type="button"
                        className="ap-card__link"
                        onClick={() => goTo('appointments')}
                      >
                        Tüm randevular
                      </button>
                    </div>

                    {loading && appointments.length === 0 ? (
                      <p className="ap-empty">Yükleniyor…</p>
                    ) : todayAppointments.length === 0 ? (
                      <p className="ap-empty">Bugün için randevu yok.</p>
                    ) : (
                      <ul className="ap-list">
                        {todayAppointments.map((item) => (
                          <li
                            key={item.id}
                            className="ap-list__item"
                            style={
                              item.status !== 'BOOKED' ||
                              parseLocal(item.startTime) < now
                                ? { opacity: 0.5 }
                                : undefined
                            }
                          >
                            <span className="ap-time">
                              {timeOf(item.startTime)}
                              <small>{timeOf(item.endTime)}</small>
                            </span>
                            <span className="ap-list__main">
                              <span className="ap-list__name">
                                {item.customerName}
                              </span>
                              <span className="ap-list__meta">
                                {multiStaff && item.staffName
                                  ? `${item.staffName} · `
                                  : ''}
                                {serviceNameById[item.serviceId] || 'Hizmet'} ·{' '}
                                <a href={`tel:${item.customerPhone}`}>
                                  {formatTrPhone(item.customerPhone)}
                                </a>
                              </span>
                            </span>
                            {statusPill(item.status, item.startTime)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="ap-card" aria-labelledby="ap-next">
                    <div className="ap-card__head">
                      <h2 id="ap-next" className="ap-card__title">
                        Sıradaki günler
                      </h2>
                    </div>

                    {upcomingAppointments.length === 0 ? (
                      <p className="ap-empty">Yaklaşan randevu yok.</p>
                    ) : (
                      <ul className="ap-list">
                        {upcomingAppointments.map((item) => (
                          <li key={item.id} className="ap-list__item">
                            <span className="ap-time">
                              {timeOf(item.startTime)}
                              <small>
                                {shortDateFormat.format(
                                  parseLocal(item.startTime)
                                )}
                              </small>
                            </span>
                            <span className="ap-list__main">
                              <span className="ap-list__name">
                                {item.customerName}
                              </span>
                              <span className="ap-list__meta">
                                {serviceNameById[item.serviceId] || 'Hizmet'}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </div>
            )}

            {/* PERSONEL */}
            {activeTab === 'staff' && (
              <div className="ap-staff">
                <div className="ap-toolbar">
                  <p className="ap-hint ap-toolbar__text">
                    {activeStaffCount > 1
                      ? 'Birden fazla aktif çalışanın var. Müşterilerin randevu alırken çalışan seçebilecek.'
                      : 'Tek aktif çalışanın var. Müşterilerin çalışan seçme adımını görmez.'}
                  </p>
                  <button
                    type="button"
                    className="ap-btn ap-toolbar__add"
                    onClick={() => openStaffEditor()}
                  >
                    + Çalışan ekle
                  </button>
                </div>

                {staffMessage && (
                  <div className="ap-flash" role="status">
                    {staffMessage}
                  </div>
                )}

                {staffError && (
                  <p className="ap-alert" role="alert">
                    {staffError}
                  </p>
                )}

                {staffState === 'loading' && staffList.length === 0 ? (
                  <p className="ap-empty">Personel yükleniyor…</p>
                ) : (
                  <ul className="ap-staff-grid">
                    {staffList.map((staff) => (
                      <li
                        key={staff.id}
                        className={`ap-card ap-staff-card${staff.active ? '' : ' is-muted'}`}
                      >
                        <div className="ap-staff-card__head">
                          <span className="ap-avatar ap-avatar--lg" aria-hidden="true">
                            {initialsOf(staff.name)}
                          </span>
                          <span className="ap-staff-card__who">
                            <span className="ap-staff-card__name">{staff.name}</span>
                            <span className="ap-staff-card__title">
                              {staff.title || 'Unvan yok'}
                            </span>
                          </span>
                          {staff.active ? (
                            <span className="ap-pill ap-pill--booked">Aktif</span>
                          ) : (
                            <span className="ap-pill ap-pill--done">Pasif</span>
                          )}
                        </div>

                        <p className="ap-staff-card__services">
                          {staffServicesLabel(staff)}
                        </p>

                        <div className="ap-staff-card__actions">
                          <button
                            type="button"
                            className="ap-btn ap-btn--ghost ap-btn--sm"
                            onClick={() => openStaffEditor(staff)}
                          >
                            Düzenle
                          </button>
                          <button
                            type="button"
                            className="ap-btn ap-btn--ghost ap-btn--sm"
                            onClick={() => openSchedule(staff)}
                          >
                            Program ve izinler
                          </button>
                          <button
                            type="button"
                            className="ap-btn ap-btn--ghost ap-btn--sm"
                            onClick={() => toggleStaffActive(staff)}
                            disabled={staff.active && activeStaffCount <= 1}
                            title={
                              staff.active && activeStaffCount <= 1
                                ? 'En az bir aktif çalışan kalmalı'
                                : undefined
                            }
                          >
                            {staff.active ? 'Pasife al' : 'Aktifleştir'}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {/* PROGRAM VE İZİNLER */}
                {scheduleStaff && (
                  <div
                    className="ap-sheet-backdrop"
                    onClick={() => !scheduleSaving && closeSchedule()}
                  >
                    <div
                      className="ap-sheet ap-sheet--wide"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="ap-schedule-title"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <div className="ap-cdetail__head">
                        <div>
                          <h2 id="ap-schedule-title" className="ap-sheet__title">
                            {scheduleStaff.name}
                          </h2>
                          <p className="ap-sheet__text">
                            Çalışma programı ve izinleri. Müşterilere yalnızca
                            çalıştığı saatler açılır.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="ap-icon-btn"
                          aria-label="Kapat"
                          onClick={closeSchedule}
                        >
                          ×
                        </button>
                      </div>

                      {scheduleState === 'loading' && (
                        <p className="ap-hint">Yükleniyor…</p>
                      )}

                      {scheduleError && (
                        <p className="ap-alert" role="alert">
                          {scheduleError}
                        </p>
                      )}

                      {scheduleMessage && (
                        <div className="ap-flash" role="status">
                          {scheduleMessage}
                        </div>
                      )}

                      {scheduleState === 'ready' && (
                        <>
                          <h3 className="ap-group__label">Haftalık program</h3>

                          <div className="ap-week">
                            {scheduleDays.map((day) => {
                              const business = businessHoursFor(day.dayOfWeek);

                              return (
                                <div key={day.dayOfWeek} className="ap-week__row">
                                  <span className="ap-week__day">
                                    {weekDayNames[day.dayOfWeek - 1]}
                                  </span>

                                  <select
                                    className="ap-input ap-week__mode"
                                    value={day.mode}
                                    onChange={(event) =>
                                      updateScheduleDay(day.dayOfWeek, {
                                        mode: event.target.value,
                                      })
                                    }
                                    aria-label={`${weekDayNames[day.dayOfWeek - 1]} programı`}
                                  >
                                    <option value="BUSINESS">
                                      {business
                                        ? `İşletme saatleri (${business.open}–${business.close})`
                                        : 'İşletme saatleri (kapalı)'}
                                    </option>
                                    <option value="CUSTOM">Özel saat</option>
                                    <option value="OFF">Çalışmıyor</option>
                                  </select>

                                  {day.mode === 'CUSTOM' ? (
                                    <span className="ap-week__times">
                                      <input
                                        className="ap-input"
                                        type="time"
                                        value={day.openTime}
                                        onChange={(event) =>
                                          updateScheduleDay(day.dayOfWeek, {
                                            openTime: event.target.value,
                                          })
                                        }
                                        aria-label="Başlangıç"
                                      />
                                      <span aria-hidden="true">–</span>
                                      <input
                                        className="ap-input"
                                        type="time"
                                        value={day.closeTime}
                                        onChange={(event) =>
                                          updateScheduleDay(day.dayOfWeek, {
                                            closeTime: event.target.value,
                                          })
                                        }
                                        aria-label="Bitiş"
                                      />
                                    </span>
                                  ) : (
                                    <span className="ap-week__times ap-hint">
                                      {day.mode === 'OFF' ? 'Randevu alınmaz' : ''}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <p className="ap-hint">
                            Özel saat işletme saatlerinin dışına taşarsa,
                            müşterilere yalnızca ikisinin kesiştiği saatler açılır.
                          </p>

                          <div className="ap-sheet__actions">
                            <button
                              type="button"
                              className="ap-btn"
                              onClick={saveScheduleHours}
                              disabled={scheduleSaving}
                            >
                              {scheduleSaving ? 'Kaydediliyor…' : 'Programı kaydet'}
                            </button>
                          </div>

                          <h3 className="ap-group__label">
                            Yaklaşan izinler
                            <span>{scheduleTimeOffs.length}</span>
                          </h3>

                          {scheduleTimeOffs.length === 0 ? (
                            <p className="ap-hint">Yaklaşan izni yok.</p>
                          ) : (
                            <ul className="ap-timeoff-list">
                              {scheduleTimeOffs.map((item) => (
                                <li key={item.id}>
                                  <span>
                                    <strong>
                                      {fullDateFormat.format(parseLocal(`${item.date}T00:00`))}
                                    </strong>{' '}
                                    ·{' '}
                                    {item.allDay
                                      ? 'Tüm gün'
                                      : `${String(item.startTime).slice(0, 5)}–${String(
                                          item.endTime
                                        ).slice(0, 5)}`}
                                    {item.reason ? ` · ${item.reason}` : ''}
                                  </span>
                                  <button
                                    type="button"
                                    className="ap-btn ap-btn--ghost ap-btn--sm ap-btn--danger-text"
                                    onClick={() => deleteStaffTimeOff(item.id)}
                                  >
                                    Sil
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}

                          <form
                            className="ap-timeoff-form"
                            onSubmit={addStaffTimeOff}
                            noValidate
                          >
                            <label className="ap-field">
                              Tarih
                              <input
                                className="ap-input"
                                type="date"
                                min={todayKey}
                                value={staffTimeOffForm.date}
                                onChange={(event) =>
                                  setStaffTimeOffForm({
                                    ...staffTimeOffForm,
                                    date: event.target.value,
                                  })
                                }
                              />
                            </label>

                            <label className="ap-check ap-timeoff-form__allday">
                              <input
                                type="checkbox"
                                checked={staffTimeOffForm.allDay}
                                onChange={(event) =>
                                  setStaffTimeOffForm({
                                    ...staffTimeOffForm,
                                    allDay: event.target.checked,
                                  })
                                }
                              />
                              Tüm gün
                            </label>

                            {!staffTimeOffForm.allDay && (
                              <span className="ap-week__times">
                                <input
                                  className="ap-input"
                                  type="time"
                                  value={staffTimeOffForm.startTime}
                                  onChange={(event) =>
                                    setStaffTimeOffForm({
                                      ...staffTimeOffForm,
                                      startTime: event.target.value,
                                    })
                                  }
                                  aria-label="İzin başlangıcı"
                                />
                                <span aria-hidden="true">–</span>
                                <input
                                  className="ap-input"
                                  type="time"
                                  value={staffTimeOffForm.endTime}
                                  onChange={(event) =>
                                    setStaffTimeOffForm({
                                      ...staffTimeOffForm,
                                      endTime: event.target.value,
                                    })
                                  }
                                  aria-label="İzin bitişi"
                                />
                              </span>
                            )}

                            <label className="ap-field ap-timeoff-form__reason">
                              <span>
                                Açıklama <span className="ap-optional">(isteğe bağlı)</span>
                              </span>
                              <input
                                className="ap-input"
                                type="text"
                                maxLength={200}
                                placeholder="Örn. Yıllık izin, doktor"
                                value={staffTimeOffForm.reason}
                                onChange={(event) =>
                                  setStaffTimeOffForm({
                                    ...staffTimeOffForm,
                                    reason: event.target.value,
                                  })
                                }
                              />
                            </label>

                            <button
                              type="submit"
                              className="ap-btn ap-btn--ghost"
                              disabled={scheduleSaving}
                            >
                              + İzin ekle
                            </button>
                          </form>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* ÇALIŞAN EKLE / DÜZENLE */}
                {staffEditor && (
                  <div
                    className="ap-sheet-backdrop"
                    onClick={() => !staffSaving && setStaffEditor(null)}
                  >
                    <form
                      className="ap-sheet"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="ap-staff-title"
                      onClick={(event) => event.stopPropagation()}
                      onSubmit={saveStaff}
                      noValidate
                    >
                      <h2 id="ap-staff-title" className="ap-sheet__title">
                        {staffEditor.id ? 'Çalışanı düzenle' : 'Çalışan ekle'}
                      </h2>

                      <div className="ap-form-grid">
                        <label className="ap-field">
                          Ad Soyad
                          <input
                            className="ap-input"
                            type="text"
                            maxLength={100}
                            value={staffEditor.name}
                            onChange={(event) =>
                              setStaffEditor({ ...staffEditor, name: event.target.value })
                            }
                            autoFocus
                          />
                        </label>
                        <label className="ap-field">
                          <span>
                            Unvan <span className="ap-optional">(isteğe bağlı)</span>
                          </span>
                          <input
                            className="ap-input"
                            type="text"
                            maxLength={100}
                            placeholder="Örn. Usta berber"
                            value={staffEditor.title}
                            onChange={(event) =>
                              setStaffEditor({ ...staffEditor, title: event.target.value })
                            }
                          />
                        </label>
                      </div>

                      <fieldset className="ap-fieldset">
                        <legend>Hangi hizmetleri yapıyor?</legend>
                        <label className="ap-radio">
                          <input
                            type="radio"
                            name="ap-staff-services"
                            checked={staffEditor.allServices}
                            onChange={() =>
                              setStaffEditor({ ...staffEditor, allServices: true })
                            }
                          />
                          Tüm hizmetler
                        </label>
                        <label className="ap-radio">
                          <input
                            type="radio"
                            name="ap-staff-services"
                            checked={!staffEditor.allServices}
                            onChange={() =>
                              setStaffEditor({ ...staffEditor, allServices: false })
                            }
                          />
                          Yalnızca seçtiğim hizmetler
                        </label>

                        {!staffEditor.allServices && (
                          <div className="ap-checklist">
                            {services.length === 0 && (
                              <p className="ap-hint">Önce Hizmetler sekmesinden hizmet ekle.</p>
                            )}
                            {services.map((service) => (
                              <label key={service.id} className="ap-check">
                                <input
                                  type="checkbox"
                                  checked={staffEditor.serviceIds.includes(service.id)}
                                  onChange={() => toggleEditorService(service.id)}
                                />
                                <span>
                                  {service.name}
                                  {service.status !== 'ACTIVE' && (
                                    <span className="ap-optional"> (pasif)</span>
                                  )}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </fieldset>

                      {staffEditorError && (
                        <p className="ap-alert" role="alert">
                          {staffEditorError}
                        </p>
                      )}

                      <div className="ap-sheet__actions">
                        <button
                          type="button"
                          className="ap-btn ap-btn--ghost"
                          onClick={() => setStaffEditor(null)}
                          disabled={staffSaving}
                        >
                          Vazgeç
                        </button>
                        <button type="submit" className="ap-btn" disabled={staffSaving}>
                          {staffSaving ? 'Kaydediliyor…' : 'Kaydet'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* MÜŞTERİLER */}
            {activeTab === 'customers' && (
              <div className="ap-customers">
                <div className="ap-toolbar">
                  <input
                    className="ap-input ap-search"
                    type="search"
                    placeholder="Ad veya telefonla ara"
                    value={customerQuery}
                    onChange={(event) => setCustomerQuery(event.target.value)}
                    aria-label="Müşteri ara"
                  />
                  <select
                    className="ap-input ap-sort"
                    value={customerSort}
                    onChange={(event) => setCustomerSort(event.target.value)}
                    aria-label="Sıralama"
                  >
                    <option value="recent">En yeni müşteri</option>
                    <option value="visits">En çok gelen</option>
                    <option value="name">Ada göre (A–Z)</option>
                  </select>
                </div>

                {customersError && (
                  <p className="ap-alert" role="alert">
                    {customersError}
                  </p>
                )}

                <div className="ap-card ap-card--flush">
                  {customersState === 'loading' && customers.length === 0 ? (
                    <p className="ap-empty">Müşteriler yükleniyor…</p>
                  ) : customers.length === 0 ? (
                    <p className="ap-empty">
                      Henüz müşterin yok. Müşterilerin telefonla randevu
                      aldıkça ya da sen panelden randevu ekledikçe burada
                      görünecek.
                    </p>
                  ) : visibleCustomers.length === 0 ? (
                    <p className="ap-empty">Aramana uyan müşteri yok.</p>
                  ) : (
                    <>
                      <div className="ap-ctable__head" aria-hidden="true">
                        <span>Müşteri</span>
                        <span>Gelme</span>
                        <span>Son geliş</span>
                        <span>Sıradaki randevu</span>
                      </div>
                      <ul className="ap-ctable">
                        {visibleCustomers.map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              className="ap-crow"
                              onClick={() => openCustomer(item.id)}
                            >
                              <span className="ap-crow__who">
                                <span className="ap-avatar" aria-hidden="true">
                                  {(item.fullName || '?')
                                    .trim()
                                    .split(/\s+/)
                                    .slice(0, 2)
                                    .map((part) => part[0])
                                    .join('')
                                    .toLocaleUpperCase('tr-TR')}
                                </span>
                                <span className="ap-crow__text">
                                  <span className="ap-crow__name">
                                    {item.fullName || 'İsimsiz müşteri'}
                                    {item.hasNote && (
                                      <span className="ap-dot" title="Notu var" />
                                    )}
                                  </span>
                                  <span className="ap-crow__phone">
                                    {formatTrPhone(item.phone)}
                                  </span>
                                </span>
                              </span>
                              <span className="ap-crow__cell" data-label="Gelme">
                                {item.visitCount}
                              </span>
                              <span className="ap-crow__cell" data-label="Son geliş">
                                {item.lastVisit
                                  ? fullDateFormat.format(parseLocal(item.lastVisit))
                                  : '—'}
                              </span>
                              <span className="ap-crow__cell" data-label="Sıradaki">
                                {item.nextAppointment ? (
                                  <span className="ap-pill ap-pill--booked">
                                    {shortDateFormat.format(
                                      parseLocal(item.nextAppointment)
                                    )}{' '}
                                    {timeOf(item.nextAppointment)}
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>

                <p className="ap-hint">
                  {visibleCustomers.length} müşteri gösteriliyor. Eski
                  sistemden kalan, müşteri kaydına bağlanmamış randevular bu
                  listede sayılmaz.
                </p>

                {/* MÜŞTERİ KARTI */}
                {customerDetailState !== 'idle' && (
                  <div className="ap-sheet-backdrop" onClick={closeCustomer}>
                    <div
                      className="ap-sheet ap-sheet--wide"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="ap-customer-title"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {customerDetailState === 'loading' && (
                        <p className="ap-hint">Yükleniyor…</p>
                      )}

                      {customerDetailState === 'error' && (
                        <>
                          <p className="ap-alert" role="alert">
                            {customersError || 'Müşteri bilgisi alınamadı.'}
                          </p>
                          <div className="ap-sheet__actions">
                            <button
                              type="button"
                              className="ap-btn ap-btn--ghost"
                              onClick={closeCustomer}
                            >
                              Kapat
                            </button>
                          </div>
                        </>
                      )}

                      {customerDetailState === 'ready' && customerDetail && (
                        <>
                          <div className="ap-cdetail__head">
                            <div>
                              <h2 id="ap-customer-title" className="ap-sheet__title">
                                {customerDetail.summary.fullName || 'İsimsiz müşteri'}
                              </h2>
                              <p className="ap-cdetail__phone">
                                <a href={`tel:${customerDetail.summary.phone}`}>
                                  {formatTrPhone(customerDetail.summary.phone)}
                                </a>
                                {customerDetail.summary.phoneVerified && (
                                  <span className="ap-pill ap-pill--booked">
                                    Telefonu doğrulanmış
                                  </span>
                                )}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="ap-icon-btn"
                              aria-label="Kapat"
                              onClick={closeCustomer}
                            >
                              ×
                            </button>
                          </div>

                          <div className="ap-cdetail__stats">
                            <div>
                              <span>Gelme</span>
                              <strong>{customerDetail.summary.visitCount}</strong>
                            </div>
                            <div>
                              <span>İptal</span>
                              <strong>{customerDetail.summary.cancelledCount}</strong>
                            </div>
                            <div>
                              <span>Toplam</span>
                              <strong>{formatMoney(customerDetail.totalSpent)}</strong>
                            </div>
                            <div>
                              <span>Müşteri</span>
                              <strong>
                                {fullDateFormat.format(
                                  new Date(customerDetail.summary.createdAt)
                                )}
                              </strong>
                            </div>
                          </div>

                          <label className="ap-field">
                            <span className="ap-field__row">
                              Notun
                              <span className="ap-optional">
                                yalnızca sen görürsün
                              </span>
                            </span>
                            <textarea
                              className="ap-input"
                              rows={2}
                              maxLength={1000}
                              placeholder="Örn. Kısa kesim sever, sakalı sadece düzeltilir."
                              value={noteDraft}
                              onChange={(event) => {
                                setNoteDraft(event.target.value);
                                setNoteMessage('');
                              }}
                            />
                          </label>

                          <div className="ap-cdetail__actions">
                            {noteMessage && (
                              <span className="ap-hint">{noteMessage}</span>
                            )}
                            <button
                              type="button"
                              className="ap-btn ap-btn--ghost ap-btn--sm"
                              disabled={
                                noteSaving ||
                                noteDraft.trim() ===
                                  (customerDetail.adminNote || '')
                              }
                              onClick={saveCustomerNote}
                            >
                              {noteSaving ? 'Kaydediliyor…' : 'Notu kaydet'}
                            </button>
                            <button
                              type="button"
                              className="ap-btn ap-btn--sm"
                              disabled={activeServices.length === 0}
                              onClick={() =>
                                bookForCustomer(customerDetail.summary)
                              }
                            >
                              + Randevu ekle
                            </button>
                          </div>

                          <h3 className="ap-group__label">
                            Randevu geçmişi
                            <span>{customerDetail.appointments.length}</span>
                          </h3>

                          {customerDetail.appointments.length === 0 ? (
                            <p className="ap-empty">Henüz randevusu yok.</p>
                          ) : (
                            <ul className="ap-agenda">
                              {customerDetail.appointments.map((item) => {
                                const start = parseLocal(item.startTime);

                                return (
                                  <li
                                    key={item.id}
                                    className={`ap-appt${
                                      item.status !== 'BOOKED' || start < now
                                        ? ' is-muted'
                                        : ''
                                    }`}
                                  >
                                    <div className="ap-appt__time">
                                      {timeOf(item.startTime)}
                                      <small>{shortDateFormat.format(start)}</small>
                                    </div>
                                    <div className="ap-appt__main">
                                      <div className="ap-appt__top">
                                        <span className="ap-appt__name">
                                          {item.serviceName}
                                        </span>
                                        {statusPill(item.status, item.startTime)}
                                      </div>
                                      <div className="ap-appt__meta">
                                        {multiStaff && item.staffName
                                          ? `${item.staffName} · `
                                          : ''}
                                        {item.price > 0
                                          ? formatMoney(item.price)
                                          : 'Ücret belirtilmemiş'}
                                      </div>
                                      {item.notes && (
                                        <div className="ap-appt__note">
                                          “{item.notes}”
                                        </div>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* İŞLETME AYARLARI */}
            {activeTab === 'settings' && (
              <form className="ap-settings" onSubmit={saveSettings} noValidate>
                {settingsState === 'loading' && (
                  <p className="ap-empty">Ayarlar yükleniyor…</p>
                )}

                {settingsState === 'error' && (
                  <div className="ap-card">
                    <p className="ap-alert" role="alert">
                      {settingsError}
                    </p>
                    <button
                      type="button"
                      className="ap-btn ap-btn--ghost"
                      onClick={loadSettings}
                      style={{ marginTop: 12 }}
                    >
                      Tekrar dene
                    </button>
                  </div>
                )}

                {settingsState === 'ready' && (
                  <>
                    <section className="ap-card">
                      <h2 className="ap-card__title">Temel bilgiler</h2>
                      <p className="ap-card__desc">
                        İşletmenin adı ve sayfa adresi platform tarafından
                        tanımlanır. Değişiklik için destekle iletişime geç.
                      </p>

                      <div className="ap-form-grid">
                        <label className="ap-field">
                          İşletme adı
                          <input
                            className="ap-input"
                            type="text"
                            value={businessInfo?.name || ''}
                            disabled
                          />
                        </label>
                        <label className="ap-field">
                          Sayfa adresi
                          <input
                            className="ap-input"
                            type="text"
                            value={customerPageUrl.replace(/^https?:\/\//, '')}
                            disabled
                          />
                        </label>
                      </div>
                    </section>

                    <section className="ap-card">
                      <h2 className="ap-card__title">Müşteri sayfasında görünenler</h2>
                      <p className="ap-card__desc">
                        Bu bilgiler randevu sayfanda müşterilerine gösterilir.
                        Hepsi isteğe bağlıdır; boş bıraktıkların görünmez.
                      </p>

                      <div className="ap-settings__fields">
                        <label className="ap-field">
                          <span className="ap-field__row">
                            Kısa tanıtım
                            <span className="ap-optional">
                              {settingsForm.description.length}/500
                            </span>
                          </span>
                          <textarea
                            className="ap-input"
                            rows={3}
                            maxLength={500}
                            placeholder="Örn. 2010'dan beri Kadıköy'de erkek kuaförü. Randevulu çalışıyoruz."
                            value={settingsForm.description}
                            onChange={(event) =>
                              updateSettings({ description: event.target.value })
                            }
                          />
                        </label>

                        <div className="ap-form-grid">
                          <label className="ap-field">
                            İşletme telefonu
                            <input
                              className="ap-input"
                              type="tel"
                              inputMode="tel"
                              placeholder="0216 123 45 67"
                              value={settingsForm.phone}
                              onChange={(event) =>
                                updateSettings({ phone: event.target.value })
                              }
                            />
                          </label>

                          <label className="ap-field">
                            Instagram
                            <span className="ap-prefix">
                              <span aria-hidden="true">@</span>
                              <input
                                className="ap-input"
                                type="text"
                                autoCapitalize="none"
                                placeholder="kullaniciadi"
                                value={settingsForm.instagram}
                                onChange={(event) =>
                                  updateSettings({
                                    instagram: event.target.value.replace(/^@/, ''),
                                  })
                                }
                              />
                            </span>
                          </label>
                        </div>

                        <label className="ap-field">
                          Adres
                          <textarea
                            className="ap-input"
                            rows={2}
                            maxLength={300}
                            placeholder="Mahalle, cadde, no, ilçe / il"
                            value={settingsForm.address}
                            onChange={(event) =>
                              updateSettings({ address: event.target.value })
                            }
                          />
                        </label>

                        <label className="ap-field">
                          Harita bağlantısı
                          <input
                            className="ap-input"
                            type="url"
                            inputMode="url"
                            placeholder="https://maps.app.goo.gl/..."
                            value={settingsForm.mapUrl}
                            onChange={(event) =>
                              updateSettings({ mapUrl: event.target.value })
                            }
                          />
                          <span className="ap-hint">
                            Google Haritalar'da işletmeni bul → Paylaş →
                            Bağlantıyı kopyala. Müşterilerin "Yol tarifi" ile
                            buraya gider.
                          </span>
                        </label>
                      </div>
                    </section>

                    <section className="ap-card">
                      <h2 className="ap-card__title">Randevu kuralları</h2>

                      <label className="ap-field ap-field--narrow">
                        Müşteri online iptali
                        <select
                          className="ap-input"
                          value={settingsForm.customerCancelMinHours}
                          onChange={(event) =>
                            updateSettings({
                              customerCancelMinHours: Number(event.target.value),
                            })
                          }
                        >
                          <option value={0}>Randevu saatine kadar iptal edebilir</option>
                          {[1, 2, 3, 6, 12, 24, 48].map((hours) => (
                            <option key={hours} value={hours}>
                              Randevudan en geç {hours} saat önce
                            </option>
                          ))}
                        </select>
                        <span className="ap-hint">
                          Bu süreden sonra müşteri randevusunu sayfadan iptal
                          edemez, seni araması gerekir.
                        </span>
                      </label>

                      <label className="ap-field ap-field--narrow">
                        İleri tarih sınırı (gün)
                        <input
                          className="ap-input"
                          type="number"
                          min={1}
                          max={365}
                          required
                          value={settingsForm.maxBookingDaysAhead}
                          onChange={(event) =>
                            updateSettings({
                              maxBookingDaysAhead: event.target.value,
                            })
                          }
                        />
                        <span className="ap-hint">
                          Müşteri en fazla bu kadar gün sonrasına online
                          randevu alabilir (1–365). Panelden elle eklediğin
                          randevular bu sınıra takılmaz.
                        </span>
                      </label>

                      <label className="ap-field ap-field--narrow">
                        Müşteri başına aktif randevu sınırı
                        <input
                          className="ap-input"
                          type="number"
                          min={1}
                          max={20}
                          required
                          value={settingsForm.maxActiveAppointmentsPerCustomer}
                          onChange={(event) =>
                            updateSettings({
                              maxActiveAppointmentsPerCustomer: event.target.value,
                            })
                          }
                        />
                        <span className="ap-hint">
                          Bir müşterinin aynı anda alabileceği en fazla
                          gelecekteki randevu sayısı (1–20). Panelden elle
                          eklediğin randevular bu sınıra takılmaz.
                        </span>
                      </label>
                    </section>

                    {settingsError && (
                      <p className="ap-alert" role="alert">
                        {settingsError}
                      </p>
                    )}

                    {settingsMessage && (
                      <div className="ap-flash" role="status">
                        {settingsMessage}
                      </div>
                    )}

                    <div className="ap-settings__actions">
                      {customerPageUrl && (
                        <a
                          className="ap-btn ap-btn--ghost"
                          href={customerPageUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Müşteri sayfasını aç ↗
                        </a>
                      )}
                      <button
                        type="submit"
                        className="ap-btn ap-btn--lg"
                        disabled={settingsSaving}
                      >
                        {settingsSaving ? 'Kaydediliyor…' : 'Değişiklikleri kaydet'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}

            {activeTab === 'settings' && businessId && (
              <AdminNotifications businessId={businessId} adminFetch={adminFetch} />
            )}

            {activeTab === 'settings' && businessId && (
              <AdminPasswordCard adminFetch={adminFetch} onSessionEnded={checkSession} />
            )}

            {/* ÇALIŞMA SAATLERİ */}
            {activeTab === 'hours' && (
        <section
  style={{
    marginBottom: 30,
    padding: 20,
    border: '1px solid #ddd',
    borderRadius: 12,
  }}
>
  <h2>Çalışma Saatleri</h2>

  <p style={{ color: '#666' }}>
    İşletmenin haftanın her günü için açılış ve kapanış saatlerini belirle.
  </p>

  {workingHoursLoading && <p>Çalışma saatleri yükleniyor...</p>}

  {workingHoursError && (
    <p style={{ color: 'red' }}>{workingHoursError}</p>
  )}

  {workingHoursMessage && (
    <p style={{ color: 'green' }}>{workingHoursMessage}</p>
  )}


  {!workingHoursLoading &&
    workingHours.map((day) => (
      <div
        key={day.dayOfWeek}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          padding: '14px 0',
          borderBottom: '1px solid #eee',
        }}
      >
        <strong style={{ width: 110 }}>{day.name}</strong>

        <label>
          <input
            type="checkbox"
            checked={day.closed}
            onChange={(event) => {
              setWorkingHours((previous) =>
                previous.map((item) =>
                  item.dayOfWeek === day.dayOfWeek
                    ? { ...item, closed: event.target.checked }
                    : item
                )
              );
            }}
          />{' '}
          Kapalı
        </label>

        <input
          type="time"
          value={day.openTime}
          disabled={day.closed}
          onChange={(event) => {
            setWorkingHours((previous) =>
              previous.map((item) =>
                item.dayOfWeek === day.dayOfWeek
                  ? { ...item, openTime: event.target.value }
                  : item
              )
            );
          }}
          style={inputStyle}
        />

        <span>–</span>

        <input
          type="time"
          value={day.closeTime}
          disabled={day.closed}
          onChange={(event) => {
            setWorkingHours((previous) =>
              previous.map((item) =>
                item.dayOfWeek === day.dayOfWeek
                  ? { ...item, closeTime: event.target.value }
                  : item
              )
            );
          }}
          style={inputStyle}
        />

        <button
          type="button"
          disabled={workingHoursSaving}
          onClick={() => saveWorkingHours(day)}
          style={{
            padding: '8px 14px',
            cursor: workingHoursSaving ? 'wait' : 'pointer',
          }}
        >
          Kaydet
        </button>
      </div>
    ))}
</section>
            )}


        {/* KAPALI ZAMANLAR */}
        {activeTab === 'timeoff' && (
        <section
          style={{
            margin: '30px 0',
            padding: 20,
            border: '1px solid #ddd',
            borderRadius: 12,
          }}
        >
          <h2>Kapalı Zamanlar</h2>

          <p style={{ color: '#666' }}>
            İşletmenin belirli günlerini veya saat aralıklarını randevuya kapat.
          </p>

          <div style={{ maxWidth: 760, margin: '22px 0 28px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 14,
            }}>
              <button type="button" onClick={() => changeCalendarMonth(-1)}>
                Önceki ay
              </button>
              <h3 style={{ margin: 0, textTransform: 'capitalize' }}>
                {calendarMonth.toLocaleDateString('tr-TR', {
                  month: 'long',
                  year: 'numeric',
                })}
              </h3>
              <button type="button" onClick={() => changeCalendarMonth(1)}>
                Sonraki ay
              </button>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              gap: 6,
              marginBottom: 6,
            }}>
              {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((name) => (
                <div key={name} style={{
                  textAlign: 'center',
                  padding: '8px 2px',
                  color: '#64748b',
                  fontWeight: 700,
                  fontSize: 13,
                }}>
                  {name}
                </div>
              ))}

              {calendarDays.map((date, index) => {
                if (!date) {
                  return <div key={`empty-${index}`} />;
                }

                const dateKey = dateToKey(date);
                const dayTimeOffs = timeOffs.filter((item) => item.date === dateKey);
                const hasAllDay = dayTimeOffs.some((item) => item.allDay);
                const isSelected = calendarSelectedDate === dateKey;

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => {
                      setCalendarSelectedDate(dateKey);
                      setTimeOffForm((current) => ({ ...current, date: dateKey }));
                      setTimeOffError('');
                      setTimeOffMessage('');
                    }}
                    aria-label={`${dateKey}${dayTimeOffs.length ? ', kapalı zaman var' : ''}`}
                    style={{
                      minWidth: 0,
                      minHeight: 66,
                      padding: '8px 3px',
                      borderRadius: 9,
                      border: isSelected ? '2px solid #2563eb' : '1px solid #dbe2ea',
                      background: hasAllDay ? '#fee2e2' : dayTimeOffs.length ? '#fef3c7' : '#fff',
                      color: '#1e293b',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                    }}
                  >
                    <strong>{date.getDate()}</strong>
                    {dayTimeOffs.length > 0 && (
                      <span style={{ fontSize: 10, lineHeight: 1.2 }}>
                        {hasAllDay ? 'Tüm gün' : `${dayTimeOffs.length} kapalı`}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, color: '#64748b' }}>
              <span>🟥 Tüm gün kapalı</span>
              <span>🟨 Saat aralığı kapalı</span>
              <span>🔵 Seçili gün</span>
            </div>

            <div style={{
              marginTop: 18,
              padding: 14,
              border: '1px solid #dbe2ea',
              borderRadius: 10,
              background: '#f8fafc',
            }}>
              <h3 style={{ margin: '0 0 10px' }}>
                {new Date(`${calendarSelectedDate}T00:00:00`).toLocaleDateString('tr-TR', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })} – Kapalı zamanlar
              </h3>

              {selectedDateTimeOffs.length === 0 ? (
                <p style={{ margin: 0, color: '#64748b' }}>
                  Bu tarihte tanımlı kapalı zaman yok. Yeni kayıt eklemek için aşağıdaki formu kullanabilirsin.
                </p>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {selectedDateTimeOffs.map((item) => (
                    <div key={item.id} style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: 10,
                      background: '#fff',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                    }}>
                      <span>
                        <strong>{item.allDay ? 'Tüm gün kapalı' : `${item.startTime?.slice(0, 5)} – ${item.endTime?.slice(0, 5)}`}</strong>
                        {item.reason ? ` · ${item.reason}` : ''}
                      </span>
                      <button type="button" onClick={() => deleteTimeOff(item.id)}>
                        Sil
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <form
            onSubmit={saveTimeOff}
            style={{
              display: 'grid',
              gap: 14,
              maxWidth: 620,
              marginTop: 20,
            }}
          >
            <label>
              Tarih
              <input
                type="date"
                value={timeOffForm.date}
                min={new Date().toLocaleDateString('en-CA')}
                onChange={(event) => {
                  const date = event.target.value;
                  setTimeOffForm({ ...timeOffForm, date });
                  if (date) {
                    setCalendarSelectedDate(date);
                    const [year, month] = date.split('-').map(Number);
                    setCalendarMonth(new Date(year, month - 1, 1));
                  }
                }}
                required
                style={inputStyle}
              />
            </label>

            <label>
              <input
                type="checkbox"
                checked={timeOffForm.allDay}
                onChange={(event) =>
                  setTimeOffForm({
                    ...timeOffForm,
                    allDay: event.target.checked,
                  })
                }
              />{' '}
              Tüm gün kapalı
            </label>

            {!timeOffForm.allDay && (
              <div
                style={{
                  display: 'flex',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <label style={{ flex: 1, minWidth: 150 }}>
                  Başlangıç saati
                  <input
                    type="time"
                    value={timeOffForm.startTime}
                    onChange={(event) =>
                      setTimeOffForm({
                        ...timeOffForm,
                        startTime: event.target.value,
                      })
                    }
                    required
                    style={inputStyle}
                  />
                </label>

                <label style={{ flex: 1, minWidth: 150 }}>
                  Bitiş saati
                  <input
                    type="time"
                    value={timeOffForm.endTime}
                    onChange={(event) =>
                      setTimeOffForm({
                        ...timeOffForm,
                        endTime: event.target.value,
                      })
                    }
                    required
                    style={inputStyle}
                  />
                </label>
              </div>
            )}

            <label>
              Açıklama (isteğe bağlı)
              <input
                type="text"
                value={timeOffForm.reason}
                onChange={(event) =>
                  setTimeOffForm({
                    ...timeOffForm,
                    reason: event.target.value,
                  })
                }
                maxLength={250}
                placeholder="Örn. İzin günü, özel iş, tatil..."
                style={inputStyle}
              />
            </label>

            {timeOffError && (
              <p role="alert" style={{ color: '#b91c1c' }}>
                {timeOffError}
              </p>
            )}

            {timeOffMessage && (
              <p role="status" style={{ color: '#166534' }}>
                {timeOffMessage}
              </p>
            )}

            <button type="submit" disabled={timeOffSaving}>
              {timeOffSaving ? 'Kaydediliyor...' : 'Kapalı zamanı ekle'}
            </button>
          </form>

          <hr style={{ margin: '28px 0', border: 0, borderTop: '1px solid #eee' }} />

          <h3>Tanımlı Kapalı Zamanlar</h3>

          {timeOffLoading && <p>Kapalı zamanlar yükleniyor...</p>}

          {!timeOffLoading && timeOffs.length === 0 && (
            <p>Henüz kapalı zaman tanımlanmamış.</p>
          )}

          {!timeOffLoading && timeOffs.length > 0 && (
            <div style={{ display: 'grid', gap: 12 }}>
              {timeOffs.map((item) => (
                <article
                  key={item.id}
                  style={{
                    padding: 16,
                    border: '1px solid #dbe2ea',
                    borderRadius: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>
                      {new Date(`${item.date}T00:00:00`).toLocaleDateString(
                        'tr-TR'
                      )}
                    </strong>

                    <p style={{ margin: '6px 0' }}>
                      {item.allDay
                        ? 'Tüm gün kapalı'
                        : `${item.startTime?.slice(0, 5)} – ${item.endTime?.slice(0, 5)}`}
                    </p>

                    {item.reason && (
                      <p style={{ margin: '4px 0', color: '#64748b' }}>
                        Açıklama: {item.reason}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteTimeOff(item.id)}
                  >
                    Sil
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
        )}

        {/* HİZMETLER */}
        {activeTab === 'services' && (
        <section>
        <h2>Hizmet Yönetimi</h2>
        <p>Hizmetlerini ekle, düzenle ve durumlarını değiştir.</p>

        <form onSubmit={saveService} style={{ display: 'grid', gap: 14, maxWidth: 620 }}>
          <h3>{editingServiceId ? 'Hizmeti düzenle' : 'Yeni hizmet ekle'}</h3>

          <label>
            Hizmet adı
            <input
              value={serviceForm.name}
              onChange={(event) =>
                setServiceForm({ ...serviceForm, name: event.target.value })
              }
              required
              maxLength={120}
              style={inputStyle}
              placeholder="Örn. Saç Kesimi"
            />
          </label>

          <label>
            Açıklama
            <textarea
              value={serviceForm.description}
              onChange={(event) =>
                setServiceForm({ ...serviceForm, description: event.target.value })
              }
              rows={3}
              style={inputStyle}
              placeholder="Hizmet hakkında kısa açıklama"
            />
          </label>

          <label>
            Süre (dakika)
            <input
              type="number"
              min="1"
              step="1"
              value={serviceForm.durationMinutes}
              onChange={(event) =>
                setServiceForm({ ...serviceForm, durationMinutes: event.target.value })
              }
              required
              style={inputStyle}
            />
          </label>

          <label>
            Fiyat (TL)
            <input
              type="number"
              min="0"
              step="0.01"
              value={serviceForm.price}
              onChange={(event) =>
                setServiceForm({ ...serviceForm, price: event.target.value })
              }
              required
              style={inputStyle}
              placeholder="600"
            />
          </label>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" disabled={savingService}>
              {savingService
                ? 'Kaydediliyor...'
                : editingServiceId
                  ? 'Değişiklikleri kaydet'
                  : 'Hizmeti ekle'}
            </button>

            {editingServiceId && (
              <button type="button" onClick={resetServiceForm}>
                Düzenlemeyi iptal et
              </button>
            )}
          </div>
        </form>

        {serviceError && (
          <p role="alert" style={{ color: '#b91c1c' }}>
            Hata: {serviceError}
          </p>
        )}

        {serviceMessage && (
          <p role="status" style={{ color: '#166534' }}>
            {serviceMessage}
          </p>
        )}

        <h3 style={{ marginTop: 30 }}>Mevcut hizmetler</h3>

        {servicesLoading && <p>Hizmetler yükleniyor...</p>}

        {!servicesLoading && services.length === 0 && !serviceError && (
          <p>Henüz hizmet bulunamadı.</p>
        )}

        {!servicesLoading && services.length > 0 && (
          <div style={{ display: 'grid', gap: 12 }}>
            {services.map((service) => (
              <article
                key={service.id}
                style={{
                  padding: 16,
                  border: '1px solid #dbe2ea',
                  borderRadius: 10,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <h4 style={{ margin: '0 0 8px' }}>{service.name}</h4>
                  <p style={{ margin: '4px 0' }}>
                    Süre: {service.durationMinutes} dakika
                  </p>
                  <p style={{ margin: '4px 0' }}>
                    Fiyat: {formatPrice(service.price)}
                  </p>
                  <p style={{ margin: '4px 0' }}>
                    Durum: {service.status === 'ACTIVE' ? 'Aktif' : 'Pasif'}
                  </p>
                  {service.description && (
                    <p style={{ margin: '4px 0' }}>
                      Açıklama: {service.description}
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => startEditingService(service)}
                  >
                    Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => changeServiceStatus(service)}
                  >
                    {service.status === 'ACTIVE'
                      ? 'Pasife al'
                      : 'Yeniden aktifleştir'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
        </section>
        )}

      {/* RANDEVULAR */}
      {activeTab === 'appointments' && (
        <div className="ap-appointments">
          <div className="ap-toolbar">
            <div className="ap-seg" role="group" aria-label="Görünüm">
              <button
                type="button"
                className={apView === 'calendar' ? 'is-active' : ''}
                aria-pressed={apView === 'calendar'}
                onClick={() => setApView('calendar')}
              >
                Takvim
              </button>
              <button
                type="button"
                className={apView === 'day' ? 'is-active' : ''}
                aria-pressed={apView === 'day'}
                onClick={() => setApView('day')}
              >
                Günlük
              </button>
              <button
                type="button"
                className={apView === 'list' ? 'is-active' : ''}
                aria-pressed={apView === 'list'}
                onClick={() => setApView('list')}
              >
                Liste
              </button>
            </div>

            {apView !== 'list' ? (
              <div className="ap-datenav">
                <button
                  type="button"
                  className="ap-icon-btn"
                  aria-label="Önceki gün"
                  onClick={() => shiftApDate(-1)}
                >
                  ‹
                </button>
                <input
                  type="date"
                  className="ap-input ap-input--date"
                  value={apDate}
                  onChange={(event) =>
                    event.target.value && setApDate(event.target.value)
                  }
                  aria-label="Gün seç"
                />
                <button
                  type="button"
                  className="ap-icon-btn"
                  aria-label="Sonraki gün"
                  onClick={() => shiftApDate(1)}
                >
                  ›
                </button>
                {apDate !== todayKey && (
                  <button
                    type="button"
                    className="ap-btn ap-btn--ghost ap-btn--sm"
                    onClick={() => setApDate(todayKey)}
                  >
                    Bugün
                  </button>
                )}
              </div>
            ) : (
              <div className="ap-seg" role="group" aria-label="Filtre">
                {[
                  ['upcoming', 'Yaklaşan'],
                  ['past', 'Geçmiş'],
                  ['cancelled', 'İptal edilen'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={listFilter === value ? 'is-active' : ''}
                    aria-pressed={listFilter === value}
                    onClick={() => setListFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {multiStaff && (
              <select
                className="ap-input ap-sort"
                value={apStaffFilter}
                onChange={(event) => setApStaffFilter(event.target.value)}
                aria-label="Çalışana göre süz"
              >
                <option value="">Tüm çalışanlar</option>
                {staffList.map((staff) => (
                  <option key={staff.id} value={staff.id}>
                    {staff.name}
                    {staff.active ? '' : ' (pasif)'}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              className="ap-btn ap-toolbar__add"
              onClick={() => openNewAppointment()}
              disabled={activeServices.length === 0}
              title={
                activeServices.length === 0
                  ? 'Önce en az bir aktif hizmet ekle'
                  : undefined
              }
            >
              + Randevu ekle
            </button>
          </div>

          {(apMessage || rescheduleMessage) && (
            <div className="ap-flash" role="status">
              {apMessage || rescheduleMessage}
            </div>
          )}

          {error && (
            <p className="ap-alert" role="alert">
              {error}
            </p>
          )}

          {apView === 'day' && (
            <div className="ap-card">
              <div className="ap-day-head">
                <div>
                  <h2 className="ap-card__title">
                    {longDateFormat.format(parseLocal(`${apDate}T00:00`))}
                  </h2>
                  <span className="ap-day-sub">
                    {apHoursLabel} · {apDayActiveCount} aktif randevu
                  </span>
                </div>
              </div>

              {apDayTimeOffs.map((item) => (
                <div key={item.id} className="ap-timeoff">
                  <strong>Kapalı:</strong>{' '}
                  {item.allDay
                    ? 'Tüm gün'
                    : `${String(item.startTime).slice(0, 5)}–${String(
                        item.endTime
                      ).slice(0, 5)}`}
                  {item.reason ? ` · ${item.reason}` : ''}
                </div>
              ))}

              {loading && appointments.length === 0 ? (
                <p className="ap-empty">Yükleniyor…</p>
              ) : apDayAppointments.length === 0 ? (
                <p className="ap-empty">Bu gün için randevu yok.</p>
              ) : (
                <ul className="ap-agenda">
                  {apDayAppointments.map((item) => renderAppointmentRow(item))}
                </ul>
              )}
            </div>
          )}

          {apView === 'calendar' && (
            <div className="ap-card">
              <div className="ap-day-head">
                <div>
                  <h2 className="ap-card__title">
                    {longDateFormat.format(parseLocal(`${apDate}T00:00`))}
                  </h2>
                  <span className="ap-day-sub">
                    {apHoursLabel} · {apDayActiveCount} aktif randevu
                  </span>
                </div>
              </div>

              {loading && appointments.length === 0 ? (
                <p className="ap-empty">Yükleniyor…</p>
              ) : (
                <AdminDayCalendar
                  dateKey={apDate}
                  appointments={apDayAppointments}
                  staff={staffList.filter(
                    (staff) =>
                      (!apStaffFilter || staff.id === apStaffFilter) &&
                      (staff.active ||
                        apDayAppointments.some((item) => item.staffId === staff.id))
                  )}
                  dayHours={apDayHours}
                  timeOffs={apDayTimeOffs}
                  serviceNameById={serviceNameById}
                  selectedId={apSelectedId}
                  onSelect={setApSelectedId}
                />
              )}

              {(() => {
                const selected = apDayAppointments.find((item) => item.id === apSelectedId);

                return selected ? (
                  <ul className="ap-agenda ap-cal__detail">{renderAppointmentRow(selected)}</ul>
                ) : (
                  apDayActiveCount > 0 && (
                    <p className="ap-cal__tip">
                      Ayrıntı, erteleme ve iptal için bir randevuya dokun.
                    </p>
                  )
                );
              })()}
            </div>
          )}

          {apView === 'list' && (
            <div className="ap-card">
              {listGroups.length === 0 ? (
                <p className="ap-empty">
                  {listFilter === 'upcoming'
                    ? 'Yaklaşan randevu yok.'
                    : listFilter === 'past'
                      ? 'Geçmiş randevu yok.'
                      : 'İptal edilen randevu yok.'}
                </p>
              ) : (
                listGroups.map((group) => (
                  <div key={group.key} className="ap-group">
                    <h3 className="ap-group__label">
                      {group.key === todayKey
                        ? 'Bugün'
                        : longDateFormat.format(
                            parseLocal(`${group.key}T00:00`)
                          )}
                      <span>{group.items.length}</span>
                    </h3>
                    <ul className="ap-agenda">
                      {group.items.map((item) => renderAppointmentRow(item))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          )}

          {/* RANDEVU EKLEME PENCERESİ */}
          {newOpen && (
            <div
              className="ap-sheet-backdrop"
              onClick={() => !newSaving && setNewOpen(false)}
            >
              <form
                className="ap-sheet"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ap-new-title"
                onClick={(event) => event.stopPropagation()}
                onSubmit={saveNewAppointment}
                noValidate
              >
                <h2 id="ap-new-title" className="ap-sheet__title">
                  Randevu ekle
                </h2>
                <p className="ap-sheet__text">
                  Telefonla arayan veya dükkâna gelen müşterin için randevu
                  oluştur.
                </p>

                <div className="ap-form-grid">
                  <label className="ap-field">
                    Ad Soyad
                    <input
                      className="ap-input"
                      type="text"
                      value={newForm.name}
                      onChange={(event) =>
                        updateNewForm({ name: event.target.value })
                      }
                      autoFocus
                    />
                  </label>

                  <label className="ap-field">
                    Cep telefonu
                    <input
                      className="ap-input"
                      type="tel"
                      inputMode="tel"
                      placeholder="0532 123 45 67"
                      value={newForm.phone}
                      onChange={(event) =>
                        updateNewForm({ phone: event.target.value })
                      }
                    />
                  </label>

                  <label className="ap-field">
                    Hizmet
                    <select
                      className="ap-input"
                      value={newForm.serviceId}
                      onChange={(event) =>
                        updateNewForm({ serviceId: event.target.value })
                      }
                    >
                      {activeServices.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.name} ({service.durationMinutes} dk)
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="ap-field">
                    Tarih
                    <input
                      className="ap-input"
                      type="date"
                      min={todayKey}
                      value={newForm.date}
                      onChange={(event) =>
                        updateNewForm({ date: event.target.value })
                      }
                    />
                  </label>

                  {staffList.filter((staff) =>
                    staffCanDo(staff, newForm.serviceId)
                  ).length > 1 && (
                    <label className="ap-field">
                      Çalışan
                      <select
                        className="ap-input"
                        value={newForm.staffId}
                        onChange={(event) =>
                          updateNewForm({ staffId: event.target.value })
                        }
                      >
                        <option value="">Fark etmez (ilk uygun)</option>
                        {staffList
                          .filter((staff) => staffCanDo(staff, newForm.serviceId))
                          .map((staff) => (
                            <option key={staff.id} value={staff.id}>
                              {staff.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                </div>

                <div className="ap-field">
                  <span>Saat</span>
                  {newSlotsState === 'loading' && (
                    <p className="ap-hint">Boş saatler yükleniyor…</p>
                  )}
                  {newSlotsState === 'ready' && newSlots.length === 0 && (
                    <p className="ap-hint">Bu gün için boş saat yok.</p>
                  )}
                  {newSlotsState === 'ready' && newSlots.length > 0 && (
                    <div className="ap-slots">
                      {newSlots.map((slot) => {
                        const time = String(slot).slice(11, 16);

                        return (
                          <button
                            key={slot}
                            type="button"
                            className={`ap-slot${newForm.time === time ? ' is-selected' : ''}`}
                            aria-pressed={newForm.time === time}
                            onClick={() => updateNewForm({ time })}
                          >
                            {time}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <label className="ap-field">
                  <span>
                    Not <span className="ap-optional">(isteğe bağlı)</span>
                  </span>
                  <textarea
                    className="ap-input"
                    rows={2}
                    maxLength={500}
                    value={newForm.notes}
                    onChange={(event) =>
                      updateNewForm({ notes: event.target.value })
                    }
                  />
                </label>

                {newError && (
                  <p className="ap-alert" role="alert">
                    {newError}
                  </p>
                )}

                <div className="ap-sheet__actions">
                  <button
                    type="button"
                    className="ap-btn ap-btn--ghost"
                    onClick={() => setNewOpen(false)}
                    disabled={newSaving}
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    className="ap-btn"
                    disabled={newSaving || !newForm.time}
                  >
                    {newSaving ? 'Kaydediliyor…' : 'Randevuyu kaydet'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ERTELEME PENCERESİ */}
          {reschedulingAppointment && (
            <div
              className="ap-sheet-backdrop"
              onClick={() => !savingAppointment && stopRescheduling()}
            >
              <div
                className="ap-sheet"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ap-move-title"
                onClick={(event) => event.stopPropagation()}
              >
                <h2 id="ap-move-title" className="ap-sheet__title">
                  Randevuyu ertele
                </h2>
                <p className="ap-sheet__text">
                  <strong>{reschedulingAppointment.customerName}</strong> ·{' '}
                  {serviceNameById[reschedulingAppointment.serviceId] ||
                    'Hizmet'}{' '}
                  {multiStaff && reschedulingAppointment.staffName
                    ? `· ${reschedulingAppointment.staffName} `
                    : ''}
                  · şu an{' '}
                  {shortDateFormat.format(
                    parseLocal(reschedulingAppointment.startTime)
                  )}{' '}
                  {timeOf(reschedulingAppointment.startTime)}
                </p>

                <label className="ap-field">
                  Yeni tarih
                  <input
                    className="ap-input"
                    type="date"
                    min={todayKey}
                    value={newAppointmentDate}
                    onChange={(event) => {
                      const date = event.target.value;
                      setNewAppointmentDate(date);
                      setNewAppointmentTime('');
                      fetchAvailableSlots(reschedulingAppointment.id, date);
                    }}
                  />
                </label>

                <div className="ap-field">
                  <span>Yeni saat</span>
                  {slotsLoading && (
                    <p className="ap-hint">Boş saatler yükleniyor…</p>
                  )}
                  {!slotsLoading && !slotsError && availableSlots.length === 0 && (
                    <p className="ap-hint">Bu gün için boş saat yok.</p>
                  )}
                  {!slotsLoading && availableSlots.length > 0 && (
                    <div className="ap-slots">
                      {availableSlots.map((slot) => {
                        const time = String(slot).slice(11, 16);

                        return (
                          <button
                            key={slot}
                            type="button"
                            className={`ap-slot${newAppointmentTime === time ? ' is-selected' : ''}`}
                            aria-pressed={newAppointmentTime === time}
                            onClick={() => setNewAppointmentTime(time)}
                          >
                            {time}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {(slotsError || rescheduleError) && (
                  <p className="ap-alert" role="alert">
                    {rescheduleError || slotsError}
                  </p>
                )}

                <div className="ap-sheet__actions">
                  <button
                    type="button"
                    className="ap-btn ap-btn--ghost"
                    onClick={stopRescheduling}
                    disabled={savingAppointment}
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    className="ap-btn"
                    disabled={savingAppointment || !newAppointmentTime}
                    onClick={() =>
                      saveRescheduledAppointment(reschedulingAppointment.id)
                    }
                  >
                    {savingAppointment ? 'Kaydediliyor…' : 'Yeni saati kaydet'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* İPTAL PENCERESİ */}
          {apCancelTarget && (
            <div
              className="ap-sheet-backdrop"
              onClick={() => !apCancelBusy && setApCancelTarget(null)}
            >
              <div
                className="ap-sheet ap-sheet--narrow"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ap-cancel-title"
                onClick={(event) => event.stopPropagation()}
              >
                <h2 id="ap-cancel-title" className="ap-sheet__title">
                  Randevuyu iptal et
                </h2>
                <p className="ap-sheet__text">
                  <strong>{apCancelTarget.customerName}</strong> ·{' '}
                  {serviceNameById[apCancelTarget.serviceId] || 'Hizmet'} ·{' '}
                  {shortDateFormat.format(parseLocal(apCancelTarget.startTime))}{' '}
                  {timeOf(apCancelTarget.startTime)}
                  <br />
                  Bu saat yeniden müşterilere açılacak.
                </p>

                {apCancelError && (
                  <p className="ap-alert" role="alert">
                    {apCancelError}
                  </p>
                )}

                <div className="ap-sheet__actions">
                  <button
                    type="button"
                    className="ap-btn ap-btn--ghost"
                    onClick={() => setApCancelTarget(null)}
                    disabled={apCancelBusy}
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    className="ap-btn ap-btn--danger"
                    onClick={confirmCancel}
                    disabled={apCancelBusy}
                  >
                    {apCancelBusy ? 'İptal ediliyor…' : 'Evet, iptal et'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminAppointments;
