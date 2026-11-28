package randevumonline_api.sms;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

// GELİŞTİRME İÇİN: SMS göndermez, mesajı backend terminaline yazar.
// app.sms.provider ayarı yoksa ya da "console" ise kullanılır.
// Canlı sistemde kullanılmamalıdır.
@Component
@ConditionalOnProperty(
        name = "app.sms.provider",
        havingValue = "console",
        matchIfMissing = true)
public class ConsoleSmsSender implements SmsSender {

    private static final Logger log =
            LoggerFactory.getLogger(ConsoleSmsSender.class);

    @Override
    public SmsSendResult send(String phone, String message) {
        log.warn("========== SMS (TEST MODU, GERÇEKTE GÖNDERİLMEDİ) ==========");
        log.warn("Alıcı : {}", phone);
        log.warn("Mesaj : {}", message);
        log.warn("Uzunluk: {} karakter", message.length());
        log.warn("=============================================================");

        return new SmsSendResult("console", null);
    }
}
