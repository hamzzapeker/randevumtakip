
package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import randevumonline_api.entity.BusinessAdmin;

import java.util.Optional;
import java.util.UUID;

public interface BusinessAdminRepository
        extends JpaRepository<BusinessAdmin, UUID> {

    Optional<BusinessAdmin> findByUsername(String username);
    Optional<BusinessAdmin> findByIdAndActiveTrue(UUID id);

    boolean existsByUsername(String username);
    java.util.List<BusinessAdmin> findByBusiness_Id(UUID businessId);
}
