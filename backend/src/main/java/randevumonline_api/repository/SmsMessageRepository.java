package randevumonline_api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import randevumonline_api.entity.SmsMessage;

import java.util.List;
import java.util.UUID;

public interface SmsMessageRepository extends JpaRepository<SmsMessage, UUID> {

    // İşletmenin son 100 SMS'i (panelde "SMS geçmişi")
    List<SmsMessage> findTop100ByBusinessIdOrderByCreatedAtDesc(UUID businessId);
}
