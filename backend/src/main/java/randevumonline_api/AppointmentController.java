
package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.context.ApplicationEventPublisher;
import randevumonline_api.entity.Appointment;
import randevumonline_api.notification.AppointmentEvent;
import randevumonline_api.service.AppointmentService;
import org.springframework.web.bind.annotation.CrossOrigin;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@CrossOrigin(origins = {"http://localhost:5173", "http://localhost:5174"})
@RestController
@RequestMapping("/api/businesses/{businessId}/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;
    private final ApplicationEventPublisher events;

    public AppointmentController(
            AppointmentService appointmentService,
            ApplicationEventPublisher events) {
        this.appointmentService = appointmentService;
        this.events = events;
    }

    // RANDEVU OLUŞTURMA
    // Yalnızca bu işletmede telefonunu doğrulamış müşteri randevu alabilir.
    // Ad ve telefon istekten değil, müşterinin kaydından alınır.
    @PostMapping
    public ResponseEntity<?> createAppointment(
            @PathVariable UUID businessId,
            @RequestBody CreateAppointmentRequest request,
            HttpServletRequest httpRequest) {

        UUID customerId = CustomerAuthController
                .currentCustomerId(httpRequest, businessId);

        if (customerId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "error",
                            "Randevu almak için telefonunla giriş yapmalısın."
                    ));
        }

        Appointment appointment =
                appointmentService.createAppointment(
                        businessId,
                        request.serviceId(),
                        customerId,
                        request.startTime(),
                        request.notes(),
                        request.staffId()
                );

        // Onay SMS'i (ve açıksa işletmeye bildirim) arka planda gider
        events.publishEvent(new AppointmentEvent(
                appointment.getId(),
                AppointmentEvent.Kind.CREATED_BY_CUSTOMER));

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(toResponse(appointment));
    }

    // TÜM RANDEVULARI VEYA DURUMA GÖRE RANDEVULARI LİSTELEME
    @GetMapping
    public List<AppointmentResponse> getAppointments(
            @PathVariable UUID businessId,
            @RequestParam(required = false) String status) {

        List<Appointment> appointments;

        if (status == null || status.isBlank()) {
            appointments =
                    appointmentService.getAppointments(businessId);
        } else {
            appointments =
                    appointmentService.getAppointmentsByStatus(
                            businessId, status);
        }

        return appointments.stream()
                .map(AppointmentController::toResponse)
                .toList();
    }


    
    // BELİRLİ BİR TARİHTEKİ MÜSAİT RANDEVU SAATLERİ
    @GetMapping("/available-slots")
    public List<LocalDateTime> getAvailableSlots(
            @PathVariable UUID businessId,
            @RequestParam UUID serviceId,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate date,
            @RequestParam(required = false) UUID staffId) {

        // staffId yoksa: herhangi bir uygun çalışanın boş olduğu saatler
        return appointmentService.getAvailableSlots(
                businessId,
                serviceId,
                date,
                staffId
        );
    }


    // MÜŞTERİ SAYFASI: günün bütün saatleri ve durumları (boş/dolu/kapalı/geçmiş)
    // Müşteri bilgisi içermez; yalnızca saat ve durum döner.
    @GetMapping("/day-schedule")
    public List<AppointmentService.SlotStatus> getDaySchedule(
            @PathVariable UUID businessId,
            @RequestParam UUID serviceId,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate date,
            @RequestParam(required = false) UUID staffId) {

        return appointmentService.getDaySchedule(businessId, serviceId, date, staffId);
    }


    // BELİRLİ BİR TARİHTEKİ RANDEVULARI LİSTELEME
    @GetMapping("/by-date")
    public List<AppointmentResponse> getAppointmentsByDate(
            @PathVariable UUID businessId,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate date) {

        return appointmentService
                .getAppointmentsByDate(businessId, date)
                .stream()
                .map(AppointmentController::toResponse)
                .toList();
    }

    // RANDEVU TARİHİNİ VE SAATİNİ DEĞİŞTİRME
    @PatchMapping("/{appointmentId}/reschedule")
    public AppointmentResponse rescheduleAppointment(
            @PathVariable UUID businessId,
            @PathVariable UUID appointmentId,
            @RequestBody RescheduleAppointmentRequest request) {

        Appointment appointment =
                appointmentService.rescheduleAppointment(
                        businessId,
                        appointmentId,
                        request.newStartTime()
                );

        return toResponse(appointment);
    }

    // RANDEVU İPTAL ETME
    @PatchMapping("/{appointmentId}/cancel")
    public AppointmentResponse cancelAppointment(
            @PathVariable UUID businessId,
            @PathVariable UUID appointmentId) {

        Appointment appointment =
                appointmentService.cancelAppointment(
                        businessId, appointmentId);

        return toResponse(appointment);
    }

    // APPOINTMENT NESNESİNİ API CEVABINA DÖNÜŞTÜRME
    static AppointmentResponse toResponse(
            Appointment appointment) {

        return new AppointmentResponse(
                appointment.getId(),
                appointment.getBusiness().getId(),
                appointment.getService().getId(),
                appointment.getCustomerName(),
                appointment.getCustomerPhone(),
                appointment.getStartTime(),
                appointment.getEndTime(),
                appointment.getStatus(),
                appointment.getNotes(),
                appointment.getStaff().getId(),
                appointment.getStaff().getName()
        );
    }

    // YENİ RANDEVU OLUŞTURMA İSTEK MODELİ
    // customerName ve customerPhone artık kullanılmıyor (eski istemciler
    // gönderebilir diye duruyor); bilgiler müşteri kaydından alınır.
    public record CreateAppointmentRequest(
            UUID serviceId,
            String customerName,
            String customerPhone,
            LocalDateTime startTime,
            String notes,
            // İsteğe bağlı: boşsa "Fark etmez"
            UUID staffId
    ) {}

    // RANDEVU TARİHİ DEĞİŞTİRME İSTEK MODELİ
    public record RescheduleAppointmentRequest(
            LocalDateTime newStartTime
    ) {}

    // API CEVAP MODELİ
    public record AppointmentResponse(
            UUID id,
            UUID businessId,
            UUID serviceId,
            String customerName,
            String customerPhone,
            LocalDateTime startTime,
            LocalDateTime endTime,
            String status,
            String notes,
            UUID staffId,
            String staffName
    ) {}
}
