
package randevumonline_api.service;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Appointment;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.BusinessWorkingHours;
import randevumonline_api.entity.Customer;
import randevumonline_api.entity.Staff;
import randevumonline_api.entity.StaffTimeOff;
import randevumonline_api.entity.StaffWorkingHours;
import randevumonline_api.notification.AppointmentEvent;
import randevumonline_api.entity.ServiceOffering;
import randevumonline_api.repository.AppointmentRepository;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.BusinessWorkingHoursRepository;
import randevumonline_api.repository.CustomerRepository;
import randevumonline_api.repository.StaffRepository;
import randevumonline_api.repository.StaffTimeOffRepository;
import randevumonline_api.repository.StaffWorkingHoursRepository;
import randevumonline_api.repository.ServiceOfferingRepository;

import randevumonline_api.entity.BusinessTimeOff;
import randevumonline_api.repository.BusinessTimeOffRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Map;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final BusinessRepository businessRepository;
    private final ServiceOfferingRepository serviceOfferingRepository;
    private final BusinessWorkingHoursRepository workingHoursRepository;
    private final BusinessTimeOffRepository timeOffRepository;
    private final CustomerRepository customerRepository;
    private final StaffRepository staffRepository;
    private final StaffWorkingHoursRepository staffHoursRepository;
    private final StaffTimeOffRepository staffTimeOffRepository;
    private final ApplicationEventPublisher events;
    private final BusinessClock businessClock;

    public AppointmentService(
        AppointmentRepository appointmentRepository,
        BusinessRepository businessRepository,
        ServiceOfferingRepository serviceOfferingRepository,
        BusinessWorkingHoursRepository workingHoursRepository,
        BusinessTimeOffRepository timeOffRepository,
        CustomerRepository customerRepository,
        StaffRepository staffRepository,
        StaffWorkingHoursRepository staffHoursRepository,
        StaffTimeOffRepository staffTimeOffRepository,
        ApplicationEventPublisher events,
        BusinessClock businessClock) {

    this.appointmentRepository = appointmentRepository;
    this.businessRepository = businessRepository;
    this.serviceOfferingRepository = serviceOfferingRepository;
    this.workingHoursRepository = workingHoursRepository;
    this.timeOffRepository = timeOffRepository;
    this.customerRepository = customerRepository;
    this.staffRepository = staffRepository;
    this.staffHoursRepository = staffHoursRepository;
    this.staffTimeOffRepository = staffTimeOffRepository;
    this.events = events;
    this.businessClock = businessClock;
}
    // Randevu yalnızca telefonu doğrulanmış müşteri adına oluşturulur.
    // Ad ve telefon istekten değil, müşteri kaydından alınır.
    // Çalışan belirtilmeden ("Fark etmez")
    @Transactional
    public Appointment createAppointment(
            UUID businessId,
            UUID serviceId,
            UUID customerId,
            LocalDateTime startTime,
            String notes) {

        return createAppointment(
                businessId, serviceId, customerId, startTime, notes, null);
    }

    // MÜŞTERİNİN ONLINE RANDEVUSU. Bütün müşteri kuralları uygulanır (O3):
    //  * en fazla N gün ileri (işletme ayarı, varsayılan 30)
    //  * aynı anda en fazla M aktif randevu (işletme ayarı, varsayılan 3)
    //  * aynı müşteri çakışan saate ikinci randevu alamaz (çalışan farklı olsa bile)
    //  * saat gerçekten boş bir slot olmalı (müşteri sayfasındaki listeyle aynı kural)
    // staffId boşsa: o saatte boş olan ve o gün en az randevusu olan
    // uygun çalışan seçilir. Doluysa: yalnızca o çalışana bakılır.
    @Transactional
    public Appointment createAppointment(
            UUID businessId,
            UUID serviceId,
            UUID customerId,
            LocalDateTime startTime,
            String notes,
            UUID staffId) {

        return create(businessId, serviceId, customerId, startTime, notes, staffId, true);
    }

    // İŞLETME PANELİNDEN ELLE RANDEVU (telefonla arayan / dükkâna gelen müşteri).
    // Yönetici ileri tarih, aktif randevu sayısı ve slot hizası sınırlarına
    // takılmaz; ama aynı müşteriye çakışan saatte ikinci randevu yazamaz.
    @Transactional
    public Appointment createAppointmentByBusiness(
            UUID businessId,
            UUID serviceId,
            UUID customerId,
            LocalDateTime startTime,
            String notes,
            UUID staffId) {

        return create(businessId, serviceId, customerId, startTime, notes, staffId, false);
    }

    private Appointment create(
            UUID businessId,
            UUID serviceId,
            UUID customerId,
            LocalDateTime startTime,
            String notes,
            UUID staffId,
            boolean byCustomer) {

        if (businessId == null || serviceId == null) {
            throw new IllegalArgumentException(
                    "İşletme ID ve hizmet ID zorunludur.");
        }

        if (customerId == null) {
            throw new IllegalArgumentException(
                    "Randevu almak için telefonunla giriş yapmalısın.");
        }

        if (startTime == null) {
            throw new IllegalArgumentException(
                    "Randevu başlangıç zamanı zorunludur.");
        }

        Business business = businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));

        // "Şu an" işletmenin saatiyle (sunucunun saat dilimi önemsiz)
        ZoneId zone = business.getZoneId();

        if (!startTime.isAfter(businessClock.now(zone))) {
            throw new IllegalArgumentException(
                    "Randevu başlangıç zamanı gelecekte olmalıdır.");
        }

        if (!"ACTIVE".equals(business.getStatus())) {
            throw new IllegalArgumentException(
                    "Bu işletme şu anda online randevu kabul etmiyor.");
        }

        // Müşteri bu işletmeye ait olmak zorunda
        Customer customer = customerRepository
                .findByIdAndBusiness_Id(customerId, businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Müşteri bulunamadı. Lütfen tekrar giriş yap."));

        if (customer.getFullName() == null
                || customer.getFullName().isBlank()) {
            throw new IllegalArgumentException(
                    "Randevu almadan önce adını kaydetmelisin.");
        }

        ServiceOffering service = serviceOfferingRepository
                .findByIdAndBusiness_Id(serviceId, businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu işletmede hizmet bulunamadı."));

        if (!"ACTIVE".equals(service.getStatus())) {
            throw new IllegalArgumentException(
                    "Pasif hizmet için randevu oluşturulamaz.");
        }

        LocalDateTime endTime = startTime.plusMinutes(
                service.getDurationMinutes());

        // Müşterinin bu işletmedeki randevuları (sınır ve çakışma kontrolleri)
        List<Appointment> customerAppointments = appointmentRepository
                .findByBusiness_IdAndCustomer_IdOrderByStartAtDesc(businessId, customerId);

        if (byCustomer) {
            LocalDateTime now = businessClock.now(zone);
            validateBookingHorizon(business, startTime, now);
            validateActiveLimit(business, customerAppointments, now);
        }

        validateCustomerOverlap(customerAppointments, startTime, endTime, null, byCustomer);

        validateWorkingHours(businessId, startTime, endTime);
        validateTimeOff(businessId, startTime, endTime);

        if (byCustomer) {
            validateFreeSlot(businessId, serviceId, startTime, staffId);
        }

        // Uygun çalışanlar ve o günün randevuları
        List<Staff> candidates =
                candidateStaff(businessId, serviceId, staffId);

        List<Appointment> dayAppointments = appointmentRepository
                .findForDay(businessId, startTime.toLocalDate(), zone);

        StaffDay staffDay =
                loadStaffDay(businessId, startTime.toLocalDate());

        if (staffId != null
                && !isStaffWorking(staffDay, staffId, startTime, endTime)) {
            throw new IllegalArgumentException(
                    "Seçtiğin çalışan bu saatte çalışmıyor ya da izinli.");
        }

        // O saatte çalışan ve boş olanlar arasından o gün en az randevusu
        // olan (eşitlikte sıralamada önce gelen) çalışan seçilir.
        Staff staff = candidates.stream()
                .filter(candidate -> isStaffWorking(
                        staffDay,
                        candidate.getId(),
                        startTime,
                        endTime))
                .filter(candidate -> isStaffFree(
                        dayAppointments,
                        candidate.getId(),
                        startTime,
                        endTime,
                        null))
                .min(Comparator.comparingLong(candidate ->
                        countActive(dayAppointments, candidate.getId())))
                .orElseThrow(() -> new IllegalArgumentException(
                        staffId != null
                                ? "Seçtiğin çalışanın bu saatte başka bir randevusu var."
                                : "Bu saat aralığında başka bir randevu bulunmaktadır."));

        Appointment appointment = new Appointment();
        appointment.setBusiness(business);
        appointment.setService(service);
        appointment.setStaff(staff);
        appointment.setCustomer(customer);
        appointment.setCustomerName(customer.getFullName());
        appointment.setCustomerPhone(customer.getPhone());
        appointment.setStartTime(startTime);
        appointment.setEndTime(endTime);
        appointment.setStatus("BOOKED");
        appointment.setNotes(
                notes == null || notes.isBlank()
                        ? null : notes.trim());

        return appointmentRepository.save(appointment);
    }

    // -----------------------------------------------------------------
    // O3: müşteri kuralları
    // -----------------------------------------------------------------

    // En fazla N gün sonrasına (bugün + N dahil)
    private static void validateBookingHorizon(
            Business business,
            LocalDateTime startTime,
            LocalDateTime now) {

        int maxDays = business.getMaxBookingDaysAhead();
        LocalDate lastDay = now.toLocalDate().plusDays(maxDays);

        if (startTime.toLocalDate().isAfter(lastDay)) {
            throw new IllegalArgumentException(
                    "En fazla " + maxDays + " gün sonrasına randevu alabilirsin. "
                            + "Lütfen " + lastDay.format(DAY_MONTH) + " veya daha önce bir gün seç.");
        }
    }

    // Aynı anda en fazla M aktif (gelecekteki, iptal edilmemiş) randevu
    private static void validateActiveLimit(
            Business business,
            List<Appointment> customerAppointments,
            LocalDateTime now) {

        int max = business.getMaxActiveAppointmentsPerCustomer();

        long active = customerAppointments.stream()
                .filter(a -> "BOOKED".equals(a.getStatus()))
                .filter(a -> a.getStartTime().isAfter(now))
                .count();

        if (active >= max) {
            throw new IllegalArgumentException(
                    "Aynı anda en fazla " + max + " aktif randevun olabilir. "
                            + "Yeni randevu almak için önce birini iptal et.");
        }
    }

    // Aynı müşterinin iptal edilmemiş başka bir randevusuyla çakışma
    // (çalışan farklı olsa bile). Veritabanında da aynı kural var (V21).
    private static void validateCustomerOverlap(
            List<Appointment> customerAppointments,
            LocalDateTime startTime,
            LocalDateTime endTime,
            UUID ignoreId,
            boolean byCustomer) {

        boolean overlaps = customerAppointments.stream()
                .filter(a -> !"CANCELLED".equals(a.getStatus()))
                .filter(a -> ignoreId == null || !a.getId().equals(ignoreId))
                .anyMatch(a -> startTime.isBefore(a.getEndTime())
                        && endTime.isAfter(a.getStartTime()));

        if (overlaps) {
            throw new IllegalArgumentException(byCustomer
                    ? "Bu saatte zaten bir randevun var. Lütfen başka bir saat seç."
                    : "Bu müşterinin bu saatte zaten bir randevusu var.");
        }
    }

    // Gönderilen saat, müşteri sayfasının gösterdiği listede ALINABİLİR olmalı
    private void validateFreeSlot(
            UUID businessId,
            UUID serviceId,
            LocalDateTime startTime,
            UUID staffId) {

        String status = getDaySchedule(businessId, serviceId, startTime.toLocalDate(), staffId)
                .stream()
                .filter(slot -> slot.time().equals(startTime))
                .map(SlotStatus::status)
                .findFirst()
                .orElse(null);

        if (status == null) {
            throw new IllegalArgumentException(
                    "Seçtiğin saat randevu için uygun bir başlangıç saati değil. "
                            + "Lütfen listeden bir saat seç.");
        }

        switch (status) {
            case "AVAILABLE" -> { }
            case "BUSY" -> throw new IllegalArgumentException(staffId != null
                    ? "Seçtiğin çalışan bu saatte dolu. Lütfen başka bir saat seç."
                    : "Bu saat dolu. Lütfen başka bir saat seç.");
            case "CLOSED" -> throw new IllegalArgumentException(
                    "Bu saat randevuya kapalı. Lütfen başka bir saat seç.");
            default -> throw new IllegalArgumentException(
                    "Randevu başlangıç zamanı gelecekte olmalıdır.");
        }
    }

    private static final java.time.format.DateTimeFormatter DAY_MONTH =
            java.time.format.DateTimeFormatter.ofPattern(
                    "d MMMM", java.util.Locale.forLanguageTag("tr-TR"));

    // ÇALIŞMA SAATLERİNİ KONTROL ETME
    private void validateWorkingHours(
            UUID businessId,
            LocalDateTime startTime,
            LocalDateTime endTime) {

        if (!startTime.toLocalDate().equals(endTime.toLocalDate())) {
            throw new IllegalArgumentException(
                    "Randevu aynı gün içinde tamamlanmalıdır.");
        }

        int dayOfWeek = startTime.getDayOfWeek().getValue();

        BusinessWorkingHours hours = workingHoursRepository
                .findByBusiness_IdAndDayOfWeek(businessId, dayOfWeek)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu gün için çalışma saatleri tanımlanmamış."));

        if (hours.isClosed()) {
            throw new IllegalArgumentException(
                    "İşletme bu gün kapalıdır.");
        }

        LocalTime openTime = hours.getOpenTime();
        LocalTime closeTime = hours.getCloseTime();

        if (openTime == null || closeTime == null) {
            throw new IllegalArgumentException(
                    "İşletmenin çalışma saatleri eksik tanımlanmış.");
        }

        if (startTime.toLocalTime().isBefore(openTime)
                || endTime.toLocalTime().isAfter(closeTime)) {
            throw new IllegalArgumentException(
                    "Randevu işletmenin çalışma saatleri içinde olmalıdır: "
                            + openTime + " - " + closeTime);
        }
    }


// İŞLETMEYE ÖZEL KAPALI ZAMANLARI KONTROL ETME
private void validateTimeOff(
        UUID businessId,
        LocalDateTime startTime,
        LocalDateTime endTime) {

    List<BusinessTimeOff> timeOffs =
            timeOffRepository.findByBusiness_IdAndDateOrderByStartTimeAsc(
                    businessId,
                    startTime.toLocalDate());

    for (BusinessTimeOff timeOff : timeOffs) {

        // İşletme tüm gün kapalıysa
        if (timeOff.isAllDay()) {
            throw new IllegalArgumentException(
                    "İşletme bu tarihte tüm gün kapalıdır.");
        }

        LocalDateTime blockedStart =
                timeOff.getDate().atTime(timeOff.getStartTime());

        LocalDateTime blockedEnd =
                timeOff.getDate().atTime(timeOff.getEndTime());

        // Randevu kapalı saat aralığıyla çakışıyor mu?
        boolean conflict =
                startTime.isBefore(blockedEnd)
                && endTime.isAfter(blockedStart);

        if (conflict) {
            throw new IllegalArgumentException(
                    "Seçilen saat işletmenin kapalı olduğu zaman aralığındadır: "
                            + timeOff.getStartTime()
                            + " - "
                            + timeOff.getEndTime());
        }
    }
}


    // TÜM RANDEVULARI LİSTELEME
    @Transactional(readOnly = true)
    public List<Appointment> getAppointments(UUID businessId) {

        if (businessId == null
                || !businessRepository.existsById(businessId)) {
            throw new IllegalArgumentException(
                    "İşletme bulunamadı.");
        }

        return appointmentRepository
                .findByBusiness_IdOrderByStartAtAsc(businessId);
    }

    // DURUMA GÖRE RANDEVULARI LİSTELEME
    @Transactional(readOnly = true)
    public List<Appointment> getAppointmentsByStatus(
            UUID businessId,
            String status) {

        if (businessId == null
                || !businessRepository.existsById(businessId)) {
            throw new IllegalArgumentException(
                    "İşletme bulunamadı.");
        }

        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException(
                    "Randevu durumu zorunludur.");
        }

        String normalizedStatus =
                status.trim().toUpperCase(Locale.ROOT);

        if (!normalizedStatus.equals("BOOKED")
                && !normalizedStatus.equals("CANCELLED")) {
            throw new IllegalArgumentException(
                    "Geçersiz randevu durumu. BOOKED veya CANCELLED kullanın.");
        }

        return appointmentRepository
                .findByBusiness_IdAndStatusOrderByStartAtAsc(
                        businessId,
                        normalizedStatus);
    }

    // BELİRLİ BİR TARİHTEKİ RANDEVULARI LİSTELEME
    @Transactional(readOnly = true)
    public List<Appointment> getAppointmentsByDate(
            UUID businessId,
            LocalDate date) {

        if (businessId == null
                || !businessRepository.existsById(businessId)) {
            throw new IllegalArgumentException(
                    "İşletme bulunamadı.");
        }

        if (date == null) {
            throw new IllegalArgumentException(
                    "Randevu tarihi zorunludur.");
        }

        return appointmentRepository.findForDay(
                businessId, date, businessClock.zoneOf(businessId));
    }

    // RANDEVU İPTAL ETME
    @Transactional
    public Appointment cancelAppointment(
            UUID businessId,
            UUID appointmentId) {

        Appointment appointment = appointmentRepository
                .findById(appointmentId)
                .filter(a -> a.getBusiness().getId().equals(businessId))
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu işletmede randevu bulunamadı."));

        if ("CANCELLED".equals(appointment.getStatus())) {
            throw new IllegalArgumentException(
                    "Bu randevu zaten iptal edilmiş.");
        }

        // Başlangıç saati geçmiş (ya da başlamış) randevunun iptali, yanlış
        // girilmiş bir kaydın düzeltilmesidir: kimseye bildirim gitmez (O4).
        boolean alreadyStarted = !appointment.getStartTime()
                .isAfter(businessClock.now(appointment.getBusiness().getZoneId()));

        appointment.setStatus("CANCELLED");

        Appointment saved = appointmentRepository.save(appointment);

        // Müşteriye iptal SMS'i (işlem kaydedildikten sonra gider)
        if (!alreadyStarted) {
            events.publishEvent(new AppointmentEvent(
                    saved.getId(),
                    AppointmentEvent.Kind.CANCELLED_BY_BUSINESS));
        }

        return saved;
    }

    // RANDEVU TARİHİNİ VE SAATİNİ DEĞİŞTİRME
    @Transactional
    public Appointment rescheduleAppointment(
            UUID businessId,
            UUID appointmentId,
            LocalDateTime newStartTime) {

        if (businessId == null
                || !businessRepository.existsById(businessId)) {
            throw new IllegalArgumentException(
                    "İşletme bulunamadı.");
        }

        if (newStartTime == null) {
            throw new IllegalArgumentException(
                    "Yeni randevu zamanı zorunludur.");
        }

        Appointment appointment = appointmentRepository
                .findById(appointmentId)
                .filter(a -> a.getBusiness().getId().equals(businessId))
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu işletmede randevu bulunamadı."));

        ZoneId zone = appointment.getBusiness().getZoneId();
        LocalDateTime now = businessClock.now(zone);

        if ("CANCELLED".equals(appointment.getStatus())) {
            throw new IllegalArgumentException(
                    "İptal edilmiş randevu yeniden planlanamaz.");
        }

        // Başlangıç saati geçmiş (ya da başlamış) randevu ertelenemez (O4)
        if (!appointment.getStartTime().isAfter(now)) {
            throw new IllegalArgumentException(
                    "Geçmiş bir randevu ertelenemez. "
                            + "Müşteri için yeni bir randevu oluşturabilirsin.");
        }

        if (!newStartTime.isAfter(now)) {
            throw new IllegalArgumentException(
                    "Yeni randevu zamanı gelecekte olmalıdır.");
        }

        ServiceOffering service = appointment.getService();

        if (!"ACTIVE".equals(service.getStatus())) {
            throw new IllegalArgumentException(
                    "Pasif hizmet için randevu planlanamaz.");
        }

        LocalDateTime newEndTime = newStartTime.plusMinutes(
                service.getDurationMinutes());

        validateWorkingHours(businessId, newStartTime, newEndTime);
        validateTimeOff(businessId, newStartTime, newEndTime);

        // Aynı müşterinin başka randevusuyla çakışmasın (O3; eski, müşteri
        // kaydına bağlı olmayan randevularda müşteri bilinmediği için atlanır)
        if (appointment.getCustomer() != null) {
            validateCustomerOverlap(
                    appointmentRepository.findByBusiness_IdAndCustomer_IdOrderByStartAtDesc(
                            businessId, appointment.getCustomer().getId()),
                    newStartTime,
                    newEndTime,
                    appointmentId,
                    false);
        }

        // Randevu aynı çalışanda kalır; çakışma yalnızca onun takviminde aranır
        List<Appointment> dayAppointments = appointmentRepository
                .findForDay(businessId, newStartTime.toLocalDate(), zone);

        if (!isStaffWorking(
                loadStaffDay(businessId, newStartTime.toLocalDate()),
                appointment.getStaff().getId(),
                newStartTime,
                newEndTime)) {
            throw new IllegalArgumentException(
                    "Çalışan bu saatte çalışmıyor ya da izinli.");
        }

        if (!isStaffFree(
                dayAppointments,
                appointment.getStaff().getId(),
                newStartTime,
                newEndTime,
                appointmentId)) {
            throw new IllegalArgumentException(
                    "Yeni saat aralığında başka bir randevu bulunmaktadır.");
        }

        appointment.setStartTime(newStartTime);
        appointment.setEndTime(newEndTime);

        Appointment saved = appointmentRepository.save(appointment);

        // Müşteriye değişiklik SMS'i (işlem kaydedildikten sonra gider)
        events.publishEvent(new AppointmentEvent(
                saved.getId(),
                AppointmentEvent.Kind.RESCHEDULED_BY_BUSINESS));

        return saved;
    }

    
    // BELİRLİ BİR GÜNDEKİ MÜSAİT RANDEVU SAATLERİ
    @Transactional(readOnly = true)
    public List<LocalDateTime> getAvailableSlots(
            UUID businessId,
            UUID serviceId,
            LocalDate date) {

        return getAvailableSlots(businessId, serviceId, date, null);
    }

    // staffId boşsa: en az bir uygun çalışanın boş olduğu saatler.
    // Doluysa: yalnızca o çalışanın boş olduğu saatler.
    @Transactional(readOnly = true)
    public List<LocalDateTime> getAvailableSlots(
            UUID businessId,
            UUID serviceId,
            LocalDate date,
            UUID staffId) {

        if (businessId == null) {
            throw new IllegalArgumentException("İşletme bulunamadı.");
        }

        Business business = businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));

        if (!"ACTIVE".equals(business.getStatus())) {
            throw new IllegalArgumentException(
                    "Bu işletme şu anda online randevu kabul etmiyor.");
        }

        if (date == null) {
            throw new IllegalArgumentException("Randevu tarihi zorunludur.");
        }

        ServiceOffering service = serviceOfferingRepository
                .findByIdAndBusiness_Id(serviceId, businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu işletmede hizmet bulunamadı."));

        if (!"ACTIVE".equals(service.getStatus())) {
            throw new IllegalArgumentException(
                    "Pasif hizmet için uygun saat listelenemez.");
        }

        int dayOfWeek = date.getDayOfWeek().getValue();

        BusinessWorkingHours hours = workingHoursRepository
                .findByBusiness_IdAndDayOfWeek(businessId, dayOfWeek)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu gün için çalışma saatleri tanımlanmamış."));

        if (hours.isClosed()) {
            return List.of();
        }

        LocalTime openTime = hours.getOpenTime();
        LocalTime closeTime = hours.getCloseTime();

        if (openTime == null || closeTime == null) {
            throw new IllegalArgumentException(
                    "İşletmenin çalışma saatleri eksik tanımlanmış.");
        }

        ZoneId zone = business.getZoneId();
        LocalDateTime now = businessClock.now(zone);
        LocalDateTime opening = date.atTime(openTime);
        LocalDateTime closing = date.atTime(closeTime);


List<Appointment> existingAppointments =
        appointmentRepository.findForDay(businessId, date, zone);

// Bu hizmeti verebilecek çalışanlar ve o günkü özel saat / izinleri
List<Staff> candidates = candidateStaff(businessId, serviceId, staffId);
StaffDay staffDay = loadStaffDay(businessId, date);

// İşletmenin o güne ait kapalı zamanlarını getir
List<BusinessTimeOff> timeOffs =
        timeOffRepository.findByBusiness_IdAndDateOrderByStartTimeAsc(
                businessId,
                date);

List<LocalDateTime> slots = new java.util.ArrayList<>();
int duration = service.getDurationMinutes();

for (LocalDateTime slot = opening;
     !slot.plusMinutes(duration).isAfter(closing);
     slot = slot.plusMinutes(duration)) {

    LocalDateTime slotEnd = slot.plusMinutes(duration);

    if (!slot.isAfter(now)) {
        continue;
    }

    LocalDateTime candidateStart = slot;

    // Uygun çalışanlardan hiçbiri o saatte çalışmıyor ya da boş değilse
    // saat doludur
    boolean appointmentConflict = candidates.stream()
            .noneMatch(candidate ->
                    isStaffWorking(
                            staffDay,
                            candidate.getId(),
                            candidateStart,
                            slotEnd)
                    && isStaffFree(
                            existingAppointments,
                            candidate.getId(),
                            candidateStart,
                            slotEnd,
                            null));

    // İşletmenin kapalı zamanlarıyla çakışma kontrolü
    boolean timeOffConflict = timeOffs.stream()
            .anyMatch(timeOff -> {

                if (timeOff.isAllDay()) {
                    return true;
                }

                LocalDateTime blockedStart =
                        timeOff.getDate().atTime(timeOff.getStartTime());

                LocalDateTime blockedEnd =
                        timeOff.getDate().atTime(timeOff.getEndTime());

                return candidateStart.isBefore(blockedEnd)
                        && slotEnd.isAfter(blockedStart);
            });

    boolean conflict = appointmentConflict || timeOffConflict;

    if (!conflict) {
        slots.add(slot);
    }
}

return slots;
}

    // -----------------------------------------------------------------
    // GÜNÜN BÜTÜN SAATLERİ (müşteri sayfasındaki saat çizelgesi için)
    // -----------------------------------------------------------------
    // Her saat için durum döner:
    //   AVAILABLE = alınabilir
    //   BUSY      = dolu (uygun çalışanların hepsinin randevusu var)
    //   CLOSED    = kapalı (işletme kapalı zamanı ya da kimse çalışmıyor)
    //   PAST      = saati geçmiş
    // Müşteri bilgisi ASLA dönmez. Alınabilir saatler getAvailableSlots ile
    // aynı kurallarla hesaplanır; randevu kaydı yine ayrıca kontrol edilir.
    public record SlotStatus(LocalDateTime time, String status) {}

    @Transactional(readOnly = true)
    public List<SlotStatus> getDaySchedule(
            UUID businessId,
            UUID serviceId,
            LocalDate date,
            UUID staffId) {

        if (businessId == null) {
            throw new IllegalArgumentException("İşletme bulunamadı.");
        }

        Business business = businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));

        if (!"ACTIVE".equals(business.getStatus())) {
            throw new IllegalArgumentException(
                    "Bu işletme şu anda online randevu kabul etmiyor.");
        }

        if (date == null) {
            throw new IllegalArgumentException("Randevu tarihi zorunludur.");
        }

        ServiceOffering service = serviceOfferingRepository
                .findByIdAndBusiness_Id(serviceId, businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu işletmede hizmet bulunamadı."));

        if (!"ACTIVE".equals(service.getStatus())) {
            throw new IllegalArgumentException(
                    "Pasif hizmet için uygun saat listelenemez.");
        }

        BusinessWorkingHours hours = workingHoursRepository
                .findByBusiness_IdAndDayOfWeek(businessId, date.getDayOfWeek().getValue())
                .orElse(null);

        // Çalışma saati yok ya da kapalı gün: boş liste (sayfa "kapalı" der)
        if (hours == null || hours.isClosed()
                || hours.getOpenTime() == null || hours.getCloseTime() == null) {
            return List.of();
        }

        ZoneId zone = business.getZoneId();
        LocalDateTime now = businessClock.now(zone);

        // İleri tarih sınırının ötesi: müşteri sayfası günü kapalı gösterir (O3)
        if (date.isAfter(now.toLocalDate().plusDays(business.getMaxBookingDaysAhead()))) {
            return List.of();
        }

        LocalDateTime opening = date.atTime(hours.getOpenTime());
        LocalDateTime closing = date.atTime(hours.getCloseTime());

        List<Appointment> existingAppointments =
                appointmentRepository.findForDay(businessId, date, zone);

        List<Staff> candidates = candidateStaff(businessId, serviceId, staffId);
        StaffDay staffDay = loadStaffDay(businessId, date);

        List<BusinessTimeOff> timeOffs =
                timeOffRepository.findByBusiness_IdAndDateOrderByStartTimeAsc(businessId, date);

        List<SlotStatus> result = new java.util.ArrayList<>();
        int duration = service.getDurationMinutes();

        for (LocalDateTime slot = opening;
             !slot.plusMinutes(duration).isAfter(closing);
             slot = slot.plusMinutes(duration)) {

            LocalDateTime slotStart = slot;
            LocalDateTime slotEnd = slot.plusMinutes(duration);

            if (!slotStart.isAfter(now)) {
                result.add(new SlotStatus(slotStart, "PAST"));
                continue;
            }

            boolean businessClosed = timeOffs.stream().anyMatch(timeOff -> {
                if (timeOff.isAllDay()) {
                    return true;
                }

                LocalDateTime blockedStart = timeOff.getDate().atTime(timeOff.getStartTime());
                LocalDateTime blockedEnd = timeOff.getDate().atTime(timeOff.getEndTime());

                return slotStart.isBefore(blockedEnd) && slotEnd.isAfter(blockedStart);
            });

            if (businessClosed) {
                result.add(new SlotStatus(slotStart, "CLOSED"));
                continue;
            }

            List<Staff> working = candidates.stream()
                    .filter(candidate -> isStaffWorking(
                            staffDay, candidate.getId(), slotStart, slotEnd))
                    .toList();

            if (working.isEmpty()) {
                result.add(new SlotStatus(slotStart, "CLOSED"));
                continue;
            }

            boolean anyFree = working.stream().anyMatch(candidate -> isStaffFree(
                    existingAppointments, candidate.getId(), slotStart, slotEnd, null));

            result.add(new SlotStatus(slotStart, anyFree ? "AVAILABLE" : "BUSY"));
        }

        return result;
    }

    // -----------------------------------------------------------------
    // Çalışan yardımcıları
    // -----------------------------------------------------------------

    // Bu hizmet için randevu yazılabilecek çalışanlar
    private List<Staff> candidateStaff(
            UUID businessId,
            UUID serviceId,
            UUID staffId) {

        List<Staff> eligible =
                staffRepository.findEligibleForService(businessId, serviceId);

        if (staffId == null) {
            if (eligible.isEmpty()) {
                throw new IllegalArgumentException(
                        "Bu hizmeti verebilecek aktif çalışan yok.");
            }

            return eligible;
        }

        return eligible.stream()
                .filter(candidate -> candidate.getId().equals(staffId))
                .findFirst()
                .map(candidate -> List.of(candidate))
                .orElseThrow(() -> new IllegalArgumentException(
                        "Seçilen çalışan bu hizmeti vermiyor ya da aktif değil."));
    }

    // Bir günün çalışan özel saatleri ve izinleri (tek sorguda)
    private record StaffDay(
            Map<UUID, StaffWorkingHours> hours,
            List<StaffTimeOff> timeOffs) {}

    private StaffDay loadStaffDay(UUID businessId, LocalDate date) {
        Map<UUID, StaffWorkingHours> hours = new HashMap<>();

        for (StaffWorkingHours row : staffHoursRepository
                .findByBusinessIdAndDayOfWeek(
                        businessId, date.getDayOfWeek().getValue())) {
            hours.put(row.getStaffId(), row);
        }

        return new StaffDay(
                hours,
                staffTimeOffRepository.findByBusinessIdAndDate(businessId, date));
    }

    // Çalışan bu aralıkta çalışıyor mu? (özel saat ve izin kontrolü;
    // işletmenin genel saatleri ayrıca kontrol edilir)
    private static boolean isStaffWorking(
            StaffDay day,
            UUID staffId,
            LocalDateTime start,
            LocalDateTime end) {

        StaffWorkingHours hours = day.hours().get(staffId);

        if (hours != null) {
            if (hours.isClosed()) {
                return false;
            }

            if (start.toLocalTime().isBefore(hours.getOpenTime())
                    || end.toLocalTime().isAfter(hours.getCloseTime())) {
                return false;
            }
        }

        for (StaffTimeOff timeOff : day.timeOffs()) {
            if (!timeOff.getStaffId().equals(staffId)) {
                continue;
            }

            if (timeOff.isAllDay()) {
                return false;
            }

            LocalDateTime blockedStart =
                    timeOff.getDate().atTime(timeOff.getStartTime());
            LocalDateTime blockedEnd =
                    timeOff.getDate().atTime(timeOff.getEndTime());

            if (start.isBefore(blockedEnd) && end.isAfter(blockedStart)) {
                return false;
            }
        }

        return true;
    }

    // Çalışan bu aralıkta boş mu? (iptal edilenler ve ignoreId sayılmaz)
    private static boolean isStaffFree(
            List<Appointment> appointments,
            UUID staffId,
            LocalDateTime start,
            LocalDateTime end,
            UUID ignoreId) {

        return appointments.stream()
                .noneMatch(existing ->
                        !"CANCELLED".equals(existing.getStatus())
                        && (ignoreId == null
                                || !existing.getId().equals(ignoreId))
                        && existing.getStaff().getId().equals(staffId)
                        && start.isBefore(existing.getEndTime())
                        && end.isAfter(existing.getStartTime()));
    }

    // Çalışanın listedeki aktif randevu sayısı
    private static long countActive(
            List<Appointment> appointments,
            UUID staffId) {

        return appointments.stream()
                .filter(existing -> !"CANCELLED".equals(existing.getStatus()))
                .filter(existing -> existing.getStaff().getId().equals(staffId))
                .count();
    }
}
