package randevumonline_api.service;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Appointment;
import randevumonline_api.entity.Business;
import randevumonline_api.notification.AppointmentEvent;
import randevumonline_api.entity.ServiceOffering;
import randevumonline_api.repository.AppointmentRepository;
import randevumonline_api.repository.BusinessRepository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

// Müşterinin kendi randevularını görmesi ve iptal etmesi.
// Müşteri yalnızca KENDİ randevularına, yalnızca BU işletmede erişebilir.
@Service
public class CustomerAppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final BusinessRepository businessRepository;
    private final ApplicationEventPublisher events;
    private final BusinessClock businessClock;

    public CustomerAppointmentService(
            AppointmentRepository appointmentRepository,
            BusinessRepository businessRepository,
            ApplicationEventPublisher events,
            BusinessClock businessClock) {
        this.appointmentRepository = appointmentRepository;
        this.businessRepository = businessRepository;
        this.events = events;
        this.businessClock = businessClock;
    }

    public record CustomerAppointmentView(
            UUID id,
            String serviceName,
            String staffName,
            Integer durationMinutes,
            BigDecimal price,
            LocalDateTime startTime,
            LocalDateTime endTime,
            String status,
            String notes,
            boolean upcoming,
            boolean canCancel
    ) {}

    // Randevuya bu kadar saatten az kaldıysa müşteri online iptal edemez.
    // Her işletme bu süreyi kendi ayarlarından belirler.
    @Transactional(readOnly = true)
    public int getCancelMinHours(UUID businessId) {
        return businessRepository.findById(businessId)
                .map(Business::getCustomerCancelMinHours)
                .orElse(2);
    }

    @Transactional(readOnly = true)
    public List<CustomerAppointmentView> listForCustomer(
            UUID businessId,
            UUID customerId) {

        LocalDateTime now = businessClock.now(businessClock.zoneOf(businessId));
        int cancelMinHours = getCancelMinHours(businessId);

        return appointmentRepository
                .findByBusiness_IdAndCustomer_IdOrderByStartAtDesc(
                        businessId, customerId)
                .stream()
                .map(appointment -> toView(appointment, now, cancelMinHours))
                .toList();
    }

    @Transactional
    public CustomerAppointmentView cancelByCustomer(
            UUID businessId,
            UUID customerId,
            UUID appointmentId) {

        Appointment appointment = appointmentRepository
                .findById(appointmentId)
                .filter(a -> a.getBusiness().getId().equals(businessId))
                .filter(a -> a.getCustomer() != null
                        && a.getCustomer().getId().equals(customerId))
                .orElseThrow(() -> new IllegalArgumentException(
                        "Randevu bulunamadı."));

        if (!"BOOKED".equals(appointment.getStatus())) {
            throw new IllegalArgumentException(
                    "Bu randevu artık iptal edilemez.");
        }

        LocalDateTime now = businessClock.now(appointment.getBusiness().getZoneId());
        int cancelMinHours = getCancelMinHours(businessId);

        if (!appointment.getStartTime().isAfter(now)) {
            throw new IllegalArgumentException(
                    "Zamanı geçmiş randevu iptal edilemez.");
        }

        if (appointment.getStartTime()
                .isBefore(now.plusHours(cancelMinHours))) {
            throw new IllegalArgumentException(
                    "Randevuna " + cancelMinHours
                            + " saatten az kaldığı için online iptal "
                            + "edilemiyor. Lütfen işletmeyle iletişime geç.");
        }

        appointment.setStatus("CANCELLED");

        Appointment saved = appointmentRepository.save(appointment);

        // Açıksa işletmeye "müşteri iptal etti" bildirimi
        events.publishEvent(new AppointmentEvent(
                saved.getId(),
                AppointmentEvent.Kind.CANCELLED_BY_CUSTOMER));

        return toView(saved, now, cancelMinHours);
    }

    private CustomerAppointmentView toView(
            Appointment appointment,
            LocalDateTime now,
            int cancelMinHours) {

        ServiceOffering service = appointment.getService();

        boolean booked = "BOOKED".equals(appointment.getStatus());
        boolean upcoming = booked && appointment.getStartTime().isAfter(now);
        boolean canCancel = upcoming && !appointment.getStartTime()
                .isBefore(now.plusHours(cancelMinHours));

        return new CustomerAppointmentView(
                appointment.getId(),
                service.getName(),
                appointment.getStaff().getName(),
                service.getDurationMinutes(),
                service.getPrice(),
                appointment.getStartTime(),
                appointment.getEndTime(),
                appointment.getStatus(),
                appointment.getNotes(),
                upcoming,
                canCancel);
    }
}
