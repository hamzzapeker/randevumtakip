package randevumonline_api.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

// Uygulamanın tek saati (K3).
//
// Kod "şu an"ı asla LocalDateTime.now() ile, yani sunucunun (JVM'in) saat
// dilimiyle almaz. Zaman anı bu saatten alınır, işletmenin saat dilimine
// (business.timezone) BusinessClock ile çevrilir. Böylece sunucu UTC'de de,
// İstanbul'da da çalışsa sonuç aynıdır. Testler sabit bir saat verebilir.
@Configuration
public class TimeConfig {

    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }
}
