package randevumonline_api.billing;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

// Saatte bir: ödeme günü + bekleme süresi (varsayılan 7 gün) geçmiş
// işletmelerin randevu sayfasını askıya alır.
// Ödeme kaydedilince işletme kendiliğinden tekrar açılır.
@Component
public class BillingSuspensionJob {

    private static final Logger log =
            LoggerFactory.getLogger(BillingSuspensionJob.class);

    private final PlatformBillingService billingService;

    public BillingSuspensionJob(PlatformBillingService billingService) {
        this.billingService = billingService;
    }

    // İlk çalışma: uygulama açıldıktan 1 dakika sonra, sonra saatte bir
    @Scheduled(initialDelay = 60_000, fixedDelay = 3_600_000)
    public void run() {
        try {
            int count = billingService.suspendOverdue();

            if (count > 0) {
                log.info("Ödemesi geciken {} işletme askıya alındı.", count);
            }
        } catch (RuntimeException exception) {
            log.error("Ödeme kontrolü yapılamadı", exception);
        }
    }
}
