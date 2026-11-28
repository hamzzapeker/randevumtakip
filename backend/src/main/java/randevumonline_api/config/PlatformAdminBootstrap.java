
package randevumonline_api.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.AppUser;
import randevumonline_api.repository.AppUserRepository;

@Component
public class PlatformAdminBootstrap implements CommandLineRunner {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.platform-admin.email:}")
    private String email;

    @Value("${app.platform-admin.password:}")
    private String password;

    @Value("${app.platform-admin.full-name:Platform Admin}")
    private String fullName;

    public PlatformAdminBootstrap(
            AppUserRepository appUserRepository,
            PasswordEncoder passwordEncoder) {
        this.appUserRepository = appUserRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (email == null || email.isBlank()
                || password == null || password.isBlank()) {
            System.out.println(
                    "Platform admin bootstrap skipped: credentials not configured."
            );
            return;
        }

        var existingUser =
                appUserRepository.findByEmailIgnoreCase(email.trim());

        if (existingUser.isPresent()) {
            System.out.println(
                    "Platform admin account already exists; no changes made."
            );
            return;
        }

        AppUser user = new AppUser();
        user.setEmail(email.trim());
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setFullName(fullName.trim());
        user.setActive(true);
        user.setPlatformRole("PLATFORM_ADMIN");

        appUserRepository.save(user);

        System.out.println("Platform admin account created.");
    }
}
