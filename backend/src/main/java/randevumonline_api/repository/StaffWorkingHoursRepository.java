package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import randevumonline_api.entity.StaffWorkingHours;

import java.util.List;
import java.util.UUID;

public interface StaffWorkingHoursRepository
        extends JpaRepository<StaffWorkingHours, UUID> {

    List<StaffWorkingHours> findByBusinessIdAndStaffIdOrderByDayOfWeekAsc(
            UUID businessId,
            UUID staffId);

    // Belirli bir gün için işletmedeki tüm çalışanların özel saatleri
    List<StaffWorkingHours> findByBusinessIdAndDayOfWeek(
            UUID businessId,
            int dayOfWeek);

    void deleteByBusinessIdAndStaffId(UUID businessId, UUID staffId);
}
