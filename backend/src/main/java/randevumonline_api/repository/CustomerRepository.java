package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import randevumonline_api.entity.Customer;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CustomerRepository
        extends JpaRepository<Customer, UUID> {

    // Telefonla müşteri arama: her zaman işletme ile birlikte
    Optional<Customer> findByBusiness_IdAndPhone(
            UUID businessId,
            String phone
    );

    // İşletmenin tüm müşterileri (en yeni kayıt en üstte)
    List<Customer> findByBusiness_IdOrderByCreatedAtDesc(UUID businessId);

    // ID ile müşteri arama: başka işletmenin müşterisi asla dönmez
    Optional<Customer> findByIdAndBusiness_Id(
            UUID id,
            UUID businessId
    );
}
