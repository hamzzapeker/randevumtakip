package randevumonline_api.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import randevumonline_api.entity.CustomerOtp;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface CustomerOtpRepository
        extends JpaRepository<CustomerOtp, UUID> {

    // Bu numaraya gönderilen en son kod
    Optional<CustomerOtp> findFirstByBusiness_IdAndPhoneOrderByCreatedAtDesc(
            UUID businessId,
            String phone
    );

    // Doğrulama sırasında satırı kilitler; aynı anda gelen
    // iki deneme deneme sayacını atlatamaz.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<CustomerOtp> findTopByBusiness_IdAndPhoneOrderByCreatedAtDesc(
            UUID businessId,
            String phone
    );

    // Son bir saatte bu numaraya kaç kod gitti?
    long countByBusiness_IdAndPhoneAndCreatedAtAfter(
            UUID businessId,
            String phone,
            Instant since
    );

    // Son bir saatte bu adresten kaç kod istendi?
    long countByRequestIpAndCreatedAtAfter(
            String requestIp,
            Instant since
    );
}
