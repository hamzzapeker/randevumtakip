
package randevumonline_api.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.AppUser;
import randevumonline_api.repository.AppUserRepository;

import java.util.Optional;

@Service
public class PlatformAdminService {

    private static final String PLATFORM_ADMIN = "PLATFORM_ADMIN";

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;

    public PlatformAdminService(
            AppUserRepository appUserRepository,
            PasswordEncoder passwordEncoder) {
        this.appUserRepository = appUserRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public Optional<AppUser> findActivePlatformAdmin(String email) {
        if (email == null || email.isBlank()) {
            return Optional.empty();
        }

        return appUserRepository.findByEmailIgnoreCase(email.trim())
                .filter(AppUser::isActive)
                .filter(user -> PLATFORM_ADMIN.equals(
                        user.getPlatformRole()
                ));
    }

    public boolean verifyPassword(
            String rawPassword,
            String passwordHash) {

        return rawPassword != null
                && passwordHash != null
                && passwordEncoder.matches(rawPassword, passwordHash);
    }
}
