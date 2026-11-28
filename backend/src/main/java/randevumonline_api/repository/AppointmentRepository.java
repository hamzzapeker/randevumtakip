package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import randevumonline_api.entity.Appointment;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public interface AppointmentRepository
        extends JpaRepository<Appointment, UUID> {

    List<Appointment> findByBusiness_IdOrderByStartTimeAsc(
            UUID businessId);

    List<Appointment> findByBusiness_IdAndStatusOrderByStartTimeAsc(
            UUID businessId,
            String status);

    List<Appointment> findByBusiness_IdAndStartTimeBetweenOrderByStartTimeAsc(
            UUID businessId,
            LocalDateTime start,
            LocalDateTime end);

    // Müşterinin bu işletmedeki randevuları (en yeni en üstte).
    // Her zaman işletme ile birlikte aranır.
    List<Appointment> findByBusiness_IdAndCustomer_IdOrderByStartTimeDesc(
            UUID businessId,
            UUID customerId);
}
