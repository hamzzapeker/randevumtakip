
package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import randevumonline_api.entity.BusinessTimeOff;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface BusinessTimeOffRepository
        extends JpaRepository<BusinessTimeOff, UUID> {

    List<BusinessTimeOff> findByBusiness_IdAndDateOrderByStartTimeAsc(
            UUID businessId,
            LocalDate date
    );

    List<BusinessTimeOff> findByBusiness_IdAndDateBetweenOrderByDateAscStartTimeAsc(
            UUID businessId,
            LocalDate startDate,
            LocalDate endDate
    );
}
