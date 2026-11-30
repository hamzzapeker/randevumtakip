package randevumonline_api.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.StaffTimeOff;
import randevumonline_api.entity.StaffWorkingHours;
import randevumonline_api.repository.AppointmentRepository;
import randevumonline_api.repository.StaffRepository;
import randevumonline_api.repository.StaffTimeOffRepository;
import randevumonline_api.repository.StaffWorkingHoursRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

// Çalışanın haftalık programı ve izinleri (işletme paneli).
@Service
public class StaffScheduleService {

    private final StaffRepository staffRepository;
    private final StaffWorkingHoursRepository hoursRepository;
    private final StaffTimeOffRepository timeOffRepository;
    private final AppointmentRepository appointmentRepository;
    private final BusinessClock businessClock;

    public StaffScheduleService(
            StaffRepository staffRepository,
            StaffWorkingHoursRepository hoursRepository,
            StaffTimeOffRepository timeOffRepository,
            AppointmentRepository appointmentRepository,
            BusinessClock businessClock) {

        this.staffRepository = staffRepository;
        this.hoursRepository = hoursRepository;
        this.timeOffRepository = timeOffRepository;
        this.appointmentRepository = appointmentRepository;
        this.businessClock = businessClock;
    }

    // mode: BUSINESS (işletme saatleri), CUSTOM (özel saat), OFF (çalışmıyor)
    public record DayInput(
            Integer dayOfWeek,
            String mode,
            LocalTime openTime,
            LocalTime closeTime
    ) {}

    public record DayView(
            int dayOfWeek,
            String mode,
            LocalTime openTime,
            LocalTime closeTime
    ) {}

    public record TimeOffInput(
            LocalDate date,
            Boolean allDay,
            LocalTime startTime,
            LocalTime endTime,
            String reason
    ) {}

    public record TimeOffView(
            UUID id,
            LocalDate date,
            boolean allDay,
            LocalTime startTime,
            LocalTime endTime,
            String reason
    ) {}

    public record Schedule(
            List<DayView> days,
            List<TimeOffView> timeOffs
    ) {}

    public record TimeOffResult(
            TimeOffView timeOff,
            int conflictingAppointments
    ) {}

    @Transactional(readOnly = true)
    public Schedule get(UUID businessId, UUID staffId) {
        requireStaff(businessId, staffId);

        List<StaffWorkingHours> rows = hoursRepository
                .findByBusinessIdAndStaffIdOrderByDayOfWeekAsc(
                        businessId, staffId);

        List<DayView> days = new java.util.ArrayList<>();

        for (int day = 1; day <= 7; day++) {
            int current = day;

            StaffWorkingHours row = rows.stream()
                    .filter(item -> item.getDayOfWeek() == current)
                    .findFirst()
                    .orElse(null);

            if (row == null) {
                days.add(new DayView(day, "BUSINESS", null, null));
            } else if (row.isClosed()) {
                days.add(new DayView(day, "OFF", null, null));
            } else {
                days.add(new DayView(
                        day, "CUSTOM", row.getOpenTime(), row.getCloseTime()));
            }
        }

        List<TimeOffView> timeOffs = timeOffRepository
                .findByBusinessIdAndStaffIdAndDateGreaterThanEqualOrderByDateAscStartTimeAsc(
                        businessId, staffId,
                        businessClock.today(businessClock.zoneOf(businessId)))
                .stream()
                .map(StaffScheduleService::toView)
                .toList();

        return new Schedule(days, timeOffs);
    }

    @Transactional
    public Schedule saveHours(
            UUID businessId,
            UUID staffId,
            List<DayInput> input) {

        requireStaff(businessId, staffId);

        if (input == null) {
            throw new IllegalArgumentException("Haftalık program boş olamaz.");
        }

        Set<Integer> seen = new HashSet<>();

        for (DayInput day : input) {
            if (day == null || day.dayOfWeek() == null
                    || day.dayOfWeek() < 1 || day.dayOfWeek() > 7
                    || !seen.add(day.dayOfWeek())) {
                throw new IllegalArgumentException("Geçersiz gün bilgisi.");
            }

            String mode = day.mode() == null ? "BUSINESS" : day.mode();

            if (!Set.of("BUSINESS", "CUSTOM", "OFF").contains(mode)) {
                throw new IllegalArgumentException("Geçersiz program seçimi.");
            }

            if ("CUSTOM".equals(mode)
                    && (day.openTime() == null
                            || day.closeTime() == null
                            || !day.openTime().isBefore(day.closeTime()))) {
                throw new IllegalArgumentException(
                        "Özel saatte başlangıç bitişten önce olmalı.");
            }
        }

        // Programı baştan yaz (yalnızca işletme saatinden farklı günler)
        hoursRepository.deleteByBusinessIdAndStaffId(businessId, staffId);
        hoursRepository.flush();

        for (DayInput day : input) {
            String mode = day.mode() == null ? "BUSINESS" : day.mode();

            if ("BUSINESS".equals(mode)) {
                continue;
            }

            StaffWorkingHours row = new StaffWorkingHours();
            row.setBusinessId(businessId);
            row.setStaffId(staffId);
            row.setDayOfWeek(day.dayOfWeek());
            row.setClosed("OFF".equals(mode));

            if ("CUSTOM".equals(mode)) {
                row.setOpenTime(day.openTime());
                row.setCloseTime(day.closeTime());
            }

            hoursRepository.save(row);
        }

        return get(businessId, staffId);
    }

    @Transactional
    public TimeOffResult addTimeOff(
            UUID businessId,
            UUID staffId,
            TimeOffInput input) {

        requireStaff(businessId, staffId);

        if (input == null || input.date() == null) {
            throw new IllegalArgumentException("İzin tarihi zorunludur.");
        }

        ZoneId zone = businessClock.zoneOf(businessId);

        if (input.date().isBefore(businessClock.today(zone))) {
            throw new IllegalArgumentException(
                    "Geçmiş bir tarihe izin eklenemez.");
        }

        boolean allDay = input.allDay() == null || input.allDay();

        if (!allDay && (input.startTime() == null
                || input.endTime() == null
                || !input.startTime().isBefore(input.endTime()))) {
            throw new IllegalArgumentException(
                    "İzin başlangıç saati bitişten önce olmalı.");
        }

        String reason = input.reason() == null ? "" : input.reason().trim();

        if (reason.length() > 200) {
            throw new IllegalArgumentException(
                    "Açıklama en fazla 200 karakter olabilir.");
        }

        StaffTimeOff timeOff = new StaffTimeOff();
        timeOff.setBusinessId(businessId);
        timeOff.setStaffId(staffId);
        timeOff.setDate(input.date());
        timeOff.setAllDay(allDay);
        timeOff.setStartTime(allDay ? null : input.startTime());
        timeOff.setEndTime(allDay ? null : input.endTime());
        timeOff.setReason(reason.isEmpty() ? null : reason);

        StaffTimeOff saved = timeOffRepository.save(timeOff);

        // Bu izinle çakışan aktif randevular (iptal edilmez, yalnızca uyarılır)
        LocalDateTime from = allDay
                ? input.date().atStartOfDay()
                : input.date().atTime(input.startTime());
        LocalDateTime to = allDay
                ? input.date().plusDays(1).atStartOfDay()
                : input.date().atTime(input.endTime());

        int conflicts = (int) appointmentRepository
                .findForDay(businessId, input.date(), zone)
                .stream()
                .filter(a -> !"CANCELLED".equals(a.getStatus()))
                .filter(a -> a.getStaff().getId().equals(staffId))
                .filter(a -> a.getStartTime().isBefore(to)
                        && a.getEndTime().isAfter(from))
                .count();

        return new TimeOffResult(toView(saved), conflicts);
    }

    @Transactional
    public void deleteTimeOff(UUID businessId, UUID staffId, UUID timeOffId) {
        StaffTimeOff timeOff = timeOffRepository
                .findByIdAndBusinessIdAndStaffId(timeOffId, businessId, staffId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İzin bulunamadı."));

        timeOffRepository.delete(timeOff);
    }

    // -----------------------------------------------------------------

    private void requireStaff(UUID businessId, UUID staffId) {
        staffRepository.findByIdAndBusiness_Id(staffId, businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Çalışan bulunamadı."));
    }

    private static TimeOffView toView(StaffTimeOff item) {
        return new TimeOffView(
                item.getId(),
                item.getDate(),
                item.isAllDay(),
                item.getStartTime(),
                item.getEndTime(),
                item.getReason());
    }
}
