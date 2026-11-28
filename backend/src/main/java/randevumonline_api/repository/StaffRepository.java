package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import randevumonline_api.entity.Staff;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StaffRepository extends JpaRepository<Staff, UUID> {

    // İşletmenin tüm çalışanları (sıralı)
    List<Staff> findByBusiness_IdOrderBySortOrderAscCreatedAtAsc(
            UUID businessId);

    // İşletmenin aktif çalışanları (sıralı)
    List<Staff> findByBusiness_IdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(
            UUID businessId);

    // Bu hizmeti verebilen aktif çalışanlar (sıralı):
    // "tüm hizmetler" işaretli olanlar + bu hizmet kendisine atanmış olanlar
    @Query(
            value = "SELECT s.* FROM staff s "
                    + "WHERE s.business_id = :businessId "
                    + "AND s.active = TRUE "
                    + "AND (s.all_services = TRUE OR EXISTS ("
                    + "  SELECT 1 FROM staff_service ss "
                    + "  WHERE ss.staff_id = s.id AND ss.service_id = :serviceId)) "
                    + "ORDER BY s.sort_order, s.created_at",
            nativeQuery = true)
    List<Staff> findEligibleForService(
            @Param("businessId") UUID businessId,
            @Param("serviceId") UUID serviceId);

    // ID ile çalışan: başka işletmenin çalışanı asla dönmez
    Optional<Staff> findByIdAndBusiness_Id(UUID id, UUID businessId);
}
