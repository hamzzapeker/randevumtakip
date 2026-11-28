package randevumonline_api.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.Customer;
import randevumonline_api.entity.CustomerOtp;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.CustomerOtpRepository;
import randevumonline_api.repository.CustomerRepository;
import randevumonline_api.sms.SmsService;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

// Müşterinin telefonla giriş yapması (SMS doğrulama kodu).
@Service
public class CustomerAuthService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final BusinessRepository businessRepository;
    private final CustomerRepository customerRepository;
    private final CustomerOtpRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final SmsService smsService;

    // Kodun geçerlilik süresi (saniye)
    @Value("${app.otp.ttl-seconds:180}")
    private int ttlSeconds;

    // Bir koda yapılabilecek en fazla yanlış deneme
    @Value("${app.otp.max-attempts:5}")
    private int maxAttempts;

    // Yeni kod istemek için beklenmesi gereken süre (saniye)
    @Value("${app.otp.resend-seconds:60}")
    private int resendSeconds;

    // Bir numaraya bir saatte gönderilebilecek en fazla kod
    @Value("${app.otp.max-per-phone-per-hour:5}")
    private int maxPerPhonePerHour;

    // Bir IP adresinden bir saatte istenebilecek en fazla kod
    @Value("${app.otp.max-per-ip-per-hour:20}")
    private int maxPerIpPerHour;

    public CustomerAuthService(
            BusinessRepository businessRepository,
            CustomerRepository customerRepository,
            CustomerOtpRepository otpRepository,
            PasswordEncoder passwordEncoder,
            SmsService smsService) {

        this.businessRepository = businessRepository;
        this.customerRepository = customerRepository;
        this.otpRepository = otpRepository;
        this.passwordEncoder = passwordEncoder;
        this.smsService = smsService;
    }

    // -----------------------------------------------------------------
    // Telefon numarası yardımcıları
    // -----------------------------------------------------------------

    // "0532 123 45 67", "5321234567", "+90 532..." -> "+905321234567"
    // Şimdilik yalnızca Türkiye cep telefonları kabul edilir.
    public static String normalizePhone(String raw) {
        if (raw == null) {
            throw new IllegalArgumentException(
                    "Telefon numarası zorunludur.");
        }

        String digits = raw.replaceAll("\\D", "");

        if (digits.length() > 10 && digits.startsWith("90")) {
            digits = digits.substring(2);
        }

        if (digits.startsWith("0")) {
            digits = digits.substring(1);
        }

        if (!digits.matches("^5\\d{9}$")) {
            throw new IllegalArgumentException(
                    "Lütfen 5 ile başlayan 10 haneli cep telefonu numaranı gir.");
        }

        return "+90" + digits;
    }

    // "+905321234567" -> "+90 532 *** ** 67"
    public static String maskPhone(String phone) {
        if (phone == null || phone.length() != 13) {
            return phone;
        }

        return "+90 " + phone.substring(3, 6) + " *** ** "
                + phone.substring(11);
    }

    // -----------------------------------------------------------------
    // 1) KOD GÖNDERME
    // -----------------------------------------------------------------

    public record RequestCodeResult(
            String phoneMasked,
            int expiresInSeconds,
            int resendInSeconds
    ) {}

    @Transactional
    public RequestCodeResult requestCode(
            UUID businessId,
            String rawPhone,
            String requestIp) {

        Business business = requireActiveBusiness(businessId);
        String phone = normalizePhone(rawPhone);
        Instant now = Instant.now();

        // a) Aynı numaraya çok sık kod istenmesin
        Optional<CustomerOtp> last = otpRepository
                .findFirstByBusiness_IdAndPhoneOrderByCreatedAtDesc(
                        businessId, phone);

        if (last.isPresent()) {
            Instant canResendAt = last.get().getCreatedAt()
                    .plusSeconds(resendSeconds);

            if (now.isBefore(canResendAt)) {
                int wait = (int) Math.max(1,
                        Duration.between(now, canResendAt).toSeconds());

                throw new OtpException(
                        429,
                        "Yeni kod istemek için " + wait
                                + " saniye beklemelisin.",
                        wait);
            }
        }

        Instant oneHourAgo = now.minus(Duration.ofHours(1));

        // b) Bir numaraya saatte en fazla N kod
        long phoneCount = otpRepository
                .countByBusiness_IdAndPhoneAndCreatedAtAfter(
                        businessId, phone, oneHourAgo);

        if (phoneCount >= maxPerPhonePerHour) {
            throw new OtpException(
                    429,
                    "Bu numara için çok fazla kod istendi. "
                            + "Lütfen bir süre sonra tekrar dene.");
        }

        // c) Aynı adresten saatte en fazla N kod
        if (requestIp != null) {
            long ipCount = otpRepository
                    .countByRequestIpAndCreatedAtAfter(
                            requestIp, oneHourAgo);

            if (ipCount >= maxPerIpPerHour) {
                throw new OtpException(
                        429,
                        "Çok fazla deneme yapıldı. "
                                + "Lütfen bir süre sonra tekrar dene.");
            }
        }

        // d) Kodu üret, şifreleyip kaydet, SMS gönder
        String code = generateCode();

        CustomerOtp otp = new CustomerOtp();
        otp.setBusiness(business);
        otp.setPhone(phone);
        otp.setCodeHash(passwordEncoder.encode(code));
        otp.setExpiresAt(now.plusSeconds(ttlSeconds));
        otp.setRequestIp(requestIp);

        otpRepository.save(otp);

        // Kısa tutuldu: OTP paketleri tek parça (yaklaşık 160 karakter) ister
        String prefix = business.getName() + " dogrulama kodunuz: ";
        String suffix = ". Kodu kimseyle paylasmayin.";

        boolean sent = smsService.send(
                businessId,
                null,
                "OTP",
                phone,
                prefix + code + suffix,
                // Kayıtta kod görünmez
                prefix + "******" + suffix);

        if (!sent) {
            throw new OtpException(
                    503,
                    "Doğrulama kodu şu anda gönderilemedi. "
                            + "Lütfen biraz sonra tekrar dene.");
        }

        return new RequestCodeResult(
                maskPhone(phone),
                ttlSeconds,
                resendSeconds);
    }

    // -----------------------------------------------------------------
    // 2) KOD DOĞRULAMA
    // -----------------------------------------------------------------

    // Yanlış denemede sayaç artar ve hata fırlatılır. noRollbackFor
    // sayesinde artan sayaç yine de veritabanına kaydedilir.
    @Transactional(noRollbackFor = OtpException.class)
    public Customer verifyCode(
            UUID businessId,
            String rawPhone,
            String rawCode) {

        Business business = requireActiveBusiness(businessId);
        String phone = normalizePhone(rawPhone);

        String code = rawCode == null ? "" : rawCode.replaceAll("\\s", "");

        if (!code.matches("^\\d{6}$")) {
            throw new OtpException(400, "Kod 6 haneli olmalı.");
        }

        CustomerOtp otp = otpRepository
                .findTopByBusiness_IdAndPhoneOrderByCreatedAtDesc(
                        businessId, phone)
                .orElseThrow(() -> new OtpException(
                        400,
                        "Geçerli bir kod bulunamadı. Lütfen yeni kod iste."));

        if (otp.getConsumedAt() != null) {
            throw new OtpException(
                    400,
                    "Bu kod zaten kullanıldı. Lütfen yeni kod iste.");
        }

        if (Instant.now().isAfter(otp.getExpiresAt())) {
            throw new OtpException(
                    400,
                    "Kodun süresi doldu. Lütfen yeni kod iste.");
        }

        if (otp.getAttemptCount() >= maxAttempts) {
            throw new OtpException(
                    400,
                    "Çok fazla hatalı deneme yapıldı. Lütfen yeni kod iste.");
        }

        if (!passwordEncoder.matches(code, otp.getCodeHash())) {
            otp.setAttemptCount(otp.getAttemptCount() + 1);
            otpRepository.save(otp);

            int remaining = maxAttempts - otp.getAttemptCount();

            throw new OtpException(
                    400,
                    remaining > 0
                            ? "Kod hatalı. Kalan deneme hakkın: " + remaining
                            : "Kod hatalı. Deneme hakkın bitti, "
                                    + "lütfen yeni kod iste.");
        }

        // Kod doğru: bir daha kullanılamasın
        otp.setConsumedAt(Instant.now());
        otpRepository.save(otp);

        // Müşteriyi bul ya da ilk kez geliyorsa oluştur
        Customer customer = customerRepository
                .findByBusiness_IdAndPhone(businessId, phone)
                .orElseGet(() -> {
                    Customer created = new Customer();
                    created.setBusiness(business);
                    created.setPhone(phone);
                    return created;
                });

        customer.setPhoneVerifiedAt(Instant.now());

        return customerRepository.save(customer);
    }

    // -----------------------------------------------------------------
    // 2b) FIREBASE İLE DOĞRULANMIŞ TELEFONLA GİRİŞ
    // -----------------------------------------------------------------

    // Telefonu Google (Firebase) doğruladı; burada yalnızca müşteri
    // bulunur ya da oluşturulur. Numara yine Türkiye cep telefonu olmalı.
    @Transactional
    public Customer loginVerifiedPhone(UUID businessId, String verifiedPhone) {
        Business business = requireActiveBusiness(businessId);
        String phone = normalizePhone(verifiedPhone);

        Customer customer = customerRepository
                .findByBusiness_IdAndPhone(businessId, phone)
                .orElseGet(() -> {
                    Customer created = new Customer();
                    created.setBusiness(business);
                    created.setPhone(phone);
                    return created;
                });

        customer.setPhoneVerifiedAt(Instant.now());

        return customerRepository.save(customer);
    }

    // -----------------------------------------------------------------
    // 3) MÜŞTERİ BİLGİLERİ
    // -----------------------------------------------------------------

    @Transactional(readOnly = true)
    public Optional<Customer> findCustomer(
            UUID businessId,
            UUID customerId) {

        return customerRepository.findByIdAndBusiness_Id(
                customerId, businessId);
    }

    @Transactional
    public Customer updateName(
            UUID businessId,
            UUID customerId,
            String fullName) {

        String name = fullName == null ? "" : fullName.trim()
                .replaceAll("\\s+", " ");

        if (name.length() < 2 || name.length() > 150) {
            throw new IllegalArgumentException(
                    "Lütfen adını ve soyadını yaz.");
        }

        Customer customer = customerRepository
                .findByIdAndBusiness_Id(customerId, businessId)
                .orElseThrow(() -> new OtpException(
                        401, "Oturumun sona erdi. Lütfen tekrar giriş yap."));

        customer.setFullName(name);

        return customerRepository.save(customer);
    }

    // -----------------------------------------------------------------
    // Yardımcılar
    // -----------------------------------------------------------------

    private Business requireActiveBusiness(UUID businessId) {
        if (businessId == null) {
            throw new IllegalArgumentException("İşletme bulunamadı.");
        }

        Business business = businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));

        if (!"ACTIVE".equals(business.getStatus())) {
            throw new IllegalArgumentException(
                    "Bu işletme şu anda online randevu kabul etmiyor.");
        }

        return business;
    }

    private static String generateCode() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }
}
