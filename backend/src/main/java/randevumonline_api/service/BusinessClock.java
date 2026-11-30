package randevumonline_api.service;

import org.springframework.stereotype.Service;
import randevumonline_api.entity.Business;
import randevumonline_api.repository.BusinessRepository;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.UUID;

// İşletmenin saatine göre "şu an" ve "bugün" (K3).
//
// Randevu saatleri, çalışma saatleri ve kapalı zamanlar işletmenin duvar
// saatiyle düşünülür ("09:00'da açılır"). Bu sınıf ortak saatten (Clock)
// gelen zaman anını işletmenin saat dilimine çevirir.
@Service
public class BusinessClock {

    private final Clock clock;
    private final BusinessRepository businessRepository;

    public BusinessClock(Clock clock, BusinessRepository businessRepository) {
        this.clock = clock;
        this.businessRepository = businessRepository;
    }

    public Instant instant() {
        return clock.instant();
    }

    public ZoneId zoneOf(Business business) {
        return business == null ? Business.DEFAULT_ZONE : business.getZoneId();
    }

    public ZoneId zoneOf(UUID businessId) {
        if (businessId == null) {
            return Business.DEFAULT_ZONE;
        }

        return businessRepository.findById(businessId)
                .map(Business::getZoneId)
                .orElse(Business.DEFAULT_ZONE);
    }

    // İşletmenin duvar saatiyle şu an
    public LocalDateTime now(ZoneId zone) {
        return LocalDateTime.ofInstant(clock.instant(), zone);
    }

    // İşletmenin duvar saatiyle bugün
    public LocalDate today(ZoneId zone) {
        return LocalDate.ofInstant(clock.instant(), zone);
    }
}
