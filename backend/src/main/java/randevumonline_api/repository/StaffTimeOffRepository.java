package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import randevumonline_api.entity.StaffTimeOff;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StaffTimeOffRepository
        extends JpaRepository<StaffTimeOff, UUID> {

    // Belirli bir gün için işletmedeki tüm çalışan izinleri
    List<StaffTimeOff> findByBusinessIdAndDate(
            UUID businessId,
            LocalDate date);

    // Çalışanın bugünden itibaren izinleri
    List<StaffTimeOff> findByBusinessIdAndStaffIdAndDateGreaterThanEqualOrderByDateAscStartTimeAsc(
            UUID businessId,
            UUID staffId,
            LocalDate from);

    Optional<StaffTimeOff> findByIdAndBusinessIdAndStaffId(
            UUID id,
            UUID businessId,
            UUID staffId);
}
