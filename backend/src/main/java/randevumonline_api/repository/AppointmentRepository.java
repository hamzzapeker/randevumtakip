package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import randevumonline_api.entity.Appointment;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

public interface AppointmentRepository
        extends JpaRepository<Appointment, UUID> {

    List<Appointment> findByBusiness_IdOrderByStartAtAsc(
            UUID businessId);

    List<Appointment> findByBusiness_IdAndStatusOrderByStartAtAsc(
            UUID businessId,
            String status);

    // [from, to) aralığında BAŞLAYAN randevular
    List<Appointment> findByBusiness_IdAndStartAtGreaterThanEqualAndStartAtLessThanOrderByStartAtAsc(
            UUID businessId,
            Instant from,
            Instant to);

    // İşletmenin duvar saatiyle o gün (00:00 - ertesi gün 00:00) başlayan randevular
    default List<Appointment> findForDay(UUID businessId, LocalDate day, ZoneId zone) {
        return findByBusiness_IdAndStartAtGreaterThanEqualAndStartAtLessThanOrderByStartAtAsc(
                businessId,
                day.atStartOfDay(zone).toInstant(),
                day.plusDays(1).atStartOfDay(zone).toInstant());
    }

    // Müşterinin bu işletmedeki randevuları (en yeni en üstte).
    // Her zaman işletme ile birlikte aranır.
    List<Appointment> findByBusiness_IdAndCustomer_IdOrderByStartAtDesc(
            UUID businessId,
            UUID customerId);
}
