
package randevumonline_api.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.BusinessAdmin;
import randevumonline_api.repository.BusinessAdminRepository;
import randevumonline_api.repository.BusinessRepository;


import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.List;

@Service
public class BusinessAdminService {

    private final BusinessAdminRepository businessAdminRepository;
    private final BusinessRepository businessRepository;
    private final PasswordEncoder passwordEncoder;

    public BusinessAdminService(
            BusinessAdminRepository businessAdminRepository,
            BusinessRepository businessRepository,
            PasswordEncoder passwordEncoder) {
        this.businessAdminRepository = businessAdminRepository;
        this.businessRepository = businessRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public Optional<BusinessAdmin> findActiveByUsername(
            String username)
             {

        if (username == null || username.isBlank()) {
            return Optional.empty();
        }

        return businessAdminRepository
                .findByUsername(username.trim())
                .filter(BusinessAdmin::isActive);
    }
    public Optional<BusinessAdmin> findActiveById(UUID id) {
    return businessAdminRepository.findByIdAndActiveTrue(id);
}

    public boolean verifyPassword(
            String rawPassword,
            String passwordHash) {

        return rawPassword != null
                && passwordHash != null
                && passwordEncoder.matches(
                        rawPassword,
                        passwordHash
                );
    }

    public boolean usernameExists(String username) {
        return username != null
                && businessAdminRepository.existsByUsername(
                        username.trim()
                );
    }

    @Transactional
    public BusinessAdmin createForBusiness(
            UUID businessId,
            String username,
            String rawPassword) {

        if (businessId == null) {
            throw new IllegalArgumentException(
                    "İşletme seçilmelidir."
            );
        }

        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException(
                    "Kullanıcı adı boş olamaz."
            );
        }

        username = username.trim();

        if (username.length() > 100
                || !username.matches("[a-zA-Z0-9._-]+")) {
            throw new IllegalArgumentException(
                    "Kullanıcı adı 100 karakteri geçmemeli; "
                    + "harf, rakam, nokta, tire ve alt çizgi kullanmalıdır."
            );
        }

        if (rawPassword == null || rawPassword.length() < 8) {
            throw new IllegalArgumentException(
                    "Şifre en az 8 karakter olmalıdır."
            );
        }

        if (businessAdminRepository.existsByUsername(username)) {
            throw new IllegalArgumentException(
                    "Bu kullanıcı adı zaten kullanılıyor."
            );
        }

        Business business = businessRepository.findById(businessId)
                .orElseThrow(() ->
                        new java.util.NoSuchElementException(
                                "İşletme bulunamadı."
                        )
                );

        BusinessAdmin admin = new BusinessAdmin();
        admin.setBusiness(business);
        admin.setUsername(username);
        admin.setPasswordHash(passwordEncoder.encode(rawPassword));
        admin.setActive(true);

        return businessAdminRepository.save(admin);
    }

    @Transactional
public BusinessAdmin setActiveStatus(
        UUID adminId,
        boolean active) {

    if (adminId == null) {
        throw new IllegalArgumentException(
                "Yönetici hesabı seçilmelidir."
        );
    }

    BusinessAdmin admin = businessAdminRepository
            .findById(adminId)
            .orElseThrow(() ->
                    new java.util.NoSuchElementException(
                            "Yönetici hesabı bulunamadı."
                    )
            );

    admin.setActive(active);

    return businessAdminRepository.save(admin);
}

@Transactional(readOnly = true)
public List<BusinessAdmin> findByBusinessId(UUID businessId) {
    if (businessId == null) {
        throw new IllegalArgumentException(
                "İşletme seçilmelidir."
        );
    }

    return businessAdminRepository.findByBusiness_Id(businessId);
}

    // -----------------------------------------------------------------
    // Şifre değiştirme / sıfırlama
    // -----------------------------------------------------------------

    // Geçici şifre için karışmayan harfler (0/O, 1/l/I yok)
    private static final String TEMP_PASSWORD_CHARS =
            "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private static final java.security.SecureRandom PASSWORD_RANDOM =
            new java.security.SecureRandom();

    // İşletme yöneticisi kendi şifresini değiştirir
    @Transactional
    public void changePassword(
            UUID adminId,
            String currentPassword,
            String newPassword) {

        BusinessAdmin admin = businessAdminRepository
                .findByIdAndActiveTrue(adminId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Oturum geçersiz. Lütfen tekrar giriş yap."));

        if (!verifyPassword(currentPassword, admin.getPasswordHash())) {
            throw new WrongPasswordException();
        }

        validateNewPassword(newPassword);

        if (passwordEncoder.matches(newPassword, admin.getPasswordHash())) {
            throw new IllegalArgumentException(
                    "Yeni şifre eski şifrenle aynı olamaz.");
        }

        admin.setPasswordHash(passwordEncoder.encode(newPassword));
        businessAdminRepository.save(admin);
    }

    // Platform yöneticisi şifreyi sıfırlar; yeni geçici şifre döner
    @Transactional
    public String resetPassword(UUID adminId) {
        BusinessAdmin admin = businessAdminRepository.findById(adminId)
                .orElseThrow(() -> new java.util.NoSuchElementException(
                        "Yönetici hesabı bulunamadı."));

        StringBuilder builder = new StringBuilder();

        for (int i = 0; i < 10; i++) {
            builder.append(TEMP_PASSWORD_CHARS.charAt(
                    PASSWORD_RANDOM.nextInt(TEMP_PASSWORD_CHARS.length())));
        }

        String password = builder.toString();

        admin.setPasswordHash(passwordEncoder.encode(password));
        businessAdminRepository.save(admin);

        return password;
    }

    // En az 8 karakter, en az bir harf ve bir rakam
    private static void validateNewPassword(String password) {
        if (password == null || password.length() < 8) {
            throw new IllegalArgumentException(
                    "Yeni şifre en az 8 karakter olmalı.");
        }

        if (password.length() > 100) {
            throw new IllegalArgumentException(
                    "Yeni şifre en fazla 100 karakter olabilir.");
        }

        if (!password.matches(".*\\p{L}.*") || !password.matches(".*\\d.*")) {
            throw new IllegalArgumentException(
                    "Yeni şifrede en az bir harf ve bir rakam olmalı.");
        }
    }

    // Mevcut şifre yanlış girildiğinde
    public static class WrongPasswordException extends RuntimeException {
        public WrongPasswordException() {
            super("Mevcut şifren hatalı.");
        }
    }

    public String encodePassword(String rawPassword) {
        if (rawPassword == null || rawPassword.isBlank()) {
            throw new IllegalArgumentException(
                    "Şifre boş olamaz."
            );
        }

        return passwordEncoder.encode(rawPassword);
    }
}
