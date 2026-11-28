
package randevumonline_api.repository;

import randevumonline_api.entity.ServiceOffering;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceOfferingRepository
        extends JpaRepository<ServiceOffering, UUID> {

    List<ServiceOffering> findByBusiness_Id(UUID businessId);

    List<ServiceOffering> findByBusiness_IdAndStatus(
            UUID businessId,
            String status);

    Optional<ServiceOffering> findByIdAndBusiness_Id(
            UUID id,
            UUID businessId);
}
