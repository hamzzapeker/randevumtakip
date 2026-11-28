package randevumonline_api.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

// Arka plan işleri: SMS bildirimlerinin beklemeden gönderilmesi (@Async)
// ve hatırlatma zamanlayıcısı (@Scheduled).
@Configuration
@EnableAsync
@EnableScheduling
public class AsyncSchedulingConfig {
}
