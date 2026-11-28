
package randevumonline_api;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.BusinessAdmin;
import randevumonline_api.repository.BusinessAdminRepository;
import randevumonline_api.repository.BusinessRepository;

import java.util.UUID;

@Component
public class BusinessAdminBootstrap implements ApplicationRunner {

    private final BusinessAdminRepository adminRepository;
    private final BusinessRepository businessRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.username:admin}")
    private String adminUsername;

    @Value("${app.admin.password:}")
    private String adminPassword;

    @Value("${app.admin.business-id:}")
    private String adminBusinessId;

    public BusinessAdminBootstrap(
            BusinessAdminRepository adminRepository,
            BusinessRepository businessRepository,
            PasswordEncoder passwordEncoder) {
        this.adminRepository = adminRepository;
        this.businessRepository = businessRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {

        if (adminUsername == null || adminUsername.isBlank()
                || adminPassword == null || adminPassword.isBlank()
                || adminBusinessId == null || adminBusinessId.isBlank()) {
            return;
        }

        // Aynı kullanıcı varsa hesabı değiştirme.
        if (adminRepository.existsByUsername(adminUsername)) {
            return;
        }

        UUID businessId;

        try {
            businessId = UUID.fromString(adminBusinessId);
        } catch (IllegalArgumentException exception) {
            return;
        }

        Business business = businessRepository.findById(businessId)
                .orElse(null);

        if (business == null) {
            return;
        }

        BusinessAdmin admin = new BusinessAdmin();
        admin.setBusiness(business);
        admin.setUsername(adminUsername);
        admin.setPasswordHash(
                passwordEncoder.encode(adminPassword)
        );
        admin.setActive(true);

        adminRepository.save(admin);
    }
}
