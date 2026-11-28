package randevumonline_api.sms;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import randevumonline_api.entity.SmsMessage;
import randevumonline_api.repository.SmsMessageRepository;

import java.time.Instant;
import java.util.UUID;

// Tüm SMS'ler buradan gider: önce kaydedilir, sonra gönderilir,
// sonuç (gönderildi / hata) kayda yazılır.
// Kayıtlar ayrı bir işlemde (transaction) yazılır; böylece gönderim
// başarısız olup çağıran işlem geri alınsa bile kayıt kaybolmaz.
@Service
public class SmsService {

    private static final Logger log = LoggerFactory.getLogger(SmsService.class);

    private final SmsSender smsSender;
    private final SmsMessageRepository repository;
    private final TransactionTemplate newTransaction;

    // false (varsayılan): Türkçe karakterler Latin harflere çevrilir
    @Value("${app.sms.turkish-chars:false}")
    private boolean turkishChars;

    public SmsService(
            SmsSender smsSender,
            SmsMessageRepository repository,
            PlatformTransactionManager transactionManager) {

        this.smsSender = smsSender;
        this.repository = repository;
        this.newTransaction = new TransactionTemplate(transactionManager);
        this.newTransaction.setPropagationBehavior(
                TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    // Gönderir ve sonucu döndürür (true = gönderildi).
    // logBody: kayda yazılacak metin (doğrulama kodunu gizlemek için);
    // null ise gönderilen metnin aynısı yazılır.
    public boolean send(
            UUID businessId,
            UUID appointmentId,
            String type,
            String phone,
            String body,
            String logBody) {

        String text = turkishChars ? body : SmsText.toAscii(body);
        String stored = logBody == null
                ? text
                : (turkishChars ? logBody : SmsText.toAscii(logBody));

        SmsMessage message = new SmsMessage();
        message.setBusinessId(businessId);
        message.setAppointmentId(appointmentId);
        message.setType(type);
        message.setPhone(phone);
        message.setBody(stored.length() > 500 ? stored.substring(0, 500) : stored);

        SmsMessage saved = newTransaction.execute(status -> repository.save(message));

        try {
            SmsSendResult result = smsSender.send(phone, text);

            newTransaction.executeWithoutResult(status -> {
                SmsMessage row = repository.findById(saved.getId()).orElseThrow();
                row.setStatus("SENT");
                row.setProvider(result.provider());
                row.setProviderMessageId(result.providerMessageId());
                row.setSentAt(Instant.now());
                repository.save(row);
            });

            return true;
        } catch (RuntimeException exception) {
            log.error("SMS gönderilemedi ({}): {}", type, exception.getMessage());

            String error = exception.getMessage() == null
                    ? exception.getClass().getSimpleName()
                    : exception.getMessage();

            newTransaction.executeWithoutResult(status -> {
                SmsMessage row = repository.findById(saved.getId()).orElseThrow();
                row.setStatus("FAILED");
                row.setError(error.length() > 500 ? error.substring(0, 500) : error);
                repository.save(row);
            });

            return false;
        }
    }
}
