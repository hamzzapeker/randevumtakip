
package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import randevumonline_api.entity.BusinessWorkingHours;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BusinessWorkingHoursRepository
        extends JpaRepository<BusinessWorkingHours, UUID> {

    List<BusinessWorkingHours> findByBusiness_IdOrderByDayOfWeekAsc(
            UUID businessId);

    Optional<BusinessWorkingHours> findByBusiness_IdAndDayOfWeek(
            UUID businessId,
            Integer dayOfWeek);
}
