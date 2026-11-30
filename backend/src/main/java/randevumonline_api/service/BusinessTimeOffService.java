
package randevumonline_api.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import randevumonline_api.entity.Appointment;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.BusinessTimeOff;

import randevumonline_api.repository.AppointmentRepository;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.BusinessTimeOffRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

@Service
public class BusinessTimeOffService {

    private final BusinessTimeOffRepository timeOffRepository;
    private final BusinessRepository businessRepository;
    private final AppointmentRepository appointmentRepository;
    private final BusinessClock businessClock;

    public BusinessTimeOffService(
            BusinessTimeOffRepository timeOffRepository,
            BusinessRepository businessRepository,
            AppointmentRepository appointmentRepository,
            BusinessClock businessClock) {

        this.timeOffRepository = timeOffRepository;
        this.businessRepository = businessRepository;
        this.appointmentRepository = appointmentRepository;
        this.businessClock = businessClock;
    }

    // KAPALI ZAMANLARI LİSTELEME
    @Transactional(readOnly = true)
    public List<BusinessTimeOff> getTimeOffs(UUID businessId) {

        if (!businessRepository.existsById(businessId)) {
            throw new IllegalArgumentException(
                    "İşletme bulunamadı.");
        }

        LocalDate today = businessClock.today(businessClock.zoneOf(businessId));

        return timeOffRepository
                .findByBusiness_IdAndDateBetweenOrderByDateAscStartTimeAsc(
                        businessId,
                        today,
                        today.plusYears(2));
    }

    // YENİ KAPALI ZAMAN EKLEME
    @Transactional
    public BusinessTimeOff createTimeOff(
            UUID businessId,
            LocalDate date,
            LocalTime startTime,
            LocalTime endTime,
            boolean allDay,
            String reason) {

        if (date == null) {
            throw new IllegalArgumentException(
                    "Kapalı zaman tarihi zorunludur.");
        }

        Business business = businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));

        // Saatleri geçici değişkenlere aktarıyoruz.
        LocalTime finalStartTime;
        LocalTime finalEndTime;

        if (allDay) {
            finalStartTime = null;
            finalEndTime = null;
        } else {
            if (startTime == null || endTime == null) {
                throw new IllegalArgumentException(
                        "Başlangıç ve bitiş saati zorunludur.");
            }

            if (!endTime.isAfter(startTime)) {
                throw new IllegalArgumentException(
                        "Bitiş saati başlangıç saatinden sonra olmalıdır.");
            }

            finalStartTime = startTime;
            finalEndTime = endTime;
        }

        LocalDateTime blockedStart = allDay
                ? date.atStartOfDay()
                : date.atTime(finalStartTime);

        LocalDateTime blockedEnd = allDay
                ? date.plusDays(1).atStartOfDay()
                : date.atTime(finalEndTime);

        // MEVCUT KAPALI ZAMANLARLA ÇAKIŞMA KONTROLÜ
        List<BusinessTimeOff> existingTimeOffs =
                timeOffRepository
                        .findByBusiness_IdAndDateOrderByStartTimeAsc(
                                businessId,
                                date
                        );

        boolean timeOffConflict = existingTimeOffs.stream()
                .anyMatch(existing -> {

                    if (existing.isAllDay()) {
                        return true;
                    }

                    if (allDay) {
                        return true;
                    }

                    return finalStartTime.isBefore(existing.getEndTime())
                            && finalEndTime.isAfter(existing.getStartTime());
                });

        if (timeOffConflict) {
            throw new IllegalArgumentException(
                    "Bu tarihte başka bir kapalı zamanla çakışma var."
            );
        }

        // MEVCUT RANDEVULARLA ÇAKIŞMA KONTROLÜ (yalnızca o gün başlayanlar
        // çakışabilir; randevular aynı gün içinde biter)
        List<Appointment> appointments =
                appointmentRepository.findForDay(
                        businessId, date, business.getZoneId());

        boolean appointmentConflict = appointments.stream()
                .anyMatch(appointment ->
                        !"CANCELLED".equals(appointment.getStatus())
                        && appointment.getStartTime().isBefore(blockedEnd)
                        && appointment.getEndTime().isAfter(blockedStart));

        if (appointmentConflict) {
            throw new IllegalArgumentException(
                    "Bu zaman aralığında mevcut randevular var. "
                    + "Önce bu randevuları iptal edin veya başka zamana taşıyın.");
        }

        BusinessTimeOff timeOff = new BusinessTimeOff();

        timeOff.setBusiness(business);
        timeOff.setDate(date);
        timeOff.setStartTime(finalStartTime);
        timeOff.setEndTime(finalEndTime);
        timeOff.setAllDay(allDay);
        timeOff.setReason(
                reason == null || reason.isBlank()
                        ? null : reason.trim());

        return timeOffRepository.save(timeOff);
    }

    // KAPALI ZAMANI SİLME
    @Transactional
    public void deleteTimeOff(
            UUID businessId,
            UUID timeOffId) {

        BusinessTimeOff timeOff = timeOffRepository
                .findById(timeOffId)
                .filter(t -> t.getBusiness().getId().equals(businessId))
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu işletmeye ait kapalı zaman bulunamadı."));

        timeOffRepository.delete(timeOff);
    }
}
