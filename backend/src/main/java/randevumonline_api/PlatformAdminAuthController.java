
package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpSession;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import randevumonline_api.entity.AppUser;
import randevumonline_api.security.LoginAttemptService;
import randevumonline_api.service.PlatformAdminService;

import java.util.Map;

@RestController
@RequestMapping("/api/platform-admin")
public class PlatformAdminAuthController {

    private final PlatformAdminService platformAdminService;
    private final LoginAttemptService loginAttemptService;

    public PlatformAdminAuthController(
            PlatformAdminService platformAdminService,
            LoginAttemptService loginAttemptService) {
        this.platformAdminService = platformAdminService;
        this.loginAttemptService = loginAttemptService;
    }

    @PostMapping("/login")
public ResponseEntity<?> login(
        @RequestBody LoginRequest request,
        HttpServletRequest httpRequest) {

    if (request == null
            || request.email() == null
            || request.password() == null) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "E-posta ve şifre gerekli."));
    }

    String ip = httpRequest.getRemoteAddr();

    // Çok fazla hatalı deneme varsa şifreye hiç bakmadan reddet
    int waitMinutes = loginAttemptService.blockedMinutes(
            LoginAttemptService.PLATFORM_ADMIN, request.email(), ip);

    if (waitMinutes > 0) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(Map.of(
                        "message", LoginAttemptService.blockedMessage(waitMinutes)));
    }

    AppUser user = platformAdminService
            .findActivePlatformAdmin(request.email())
            .orElse(null);

    boolean ok = user != null && platformAdminService.verifyPassword(
            request.password(), user.getPasswordHash());

    loginAttemptService.record(
            LoginAttemptService.PLATFORM_ADMIN, request.email(), ip, ok);

    if (!ok) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", "E-posta veya şifre hatalı."));
    }

    HttpSession oldSession = httpRequest.getSession(false);

    if (oldSession != null) {
        oldSession.invalidate();
    }

    HttpSession newSession = httpRequest.getSession(true);
    newSession.setAttribute("platformAdminLoggedIn", true);
    newSession.setAttribute("platformAdminUserId", user.getId());

    return ResponseEntity.ok(Map.of(
            "message", "Platform yöneticisi girişi başarılı.",
            "fullName", user.getFullName()
    ));
}

    @PostMapping("/logout")
public ResponseEntity<?> logout(HttpSession session) {
    session.invalidate();

    return ResponseEntity.ok(
            Map.of("message", "Platform yoneticisi cikisi yapildi.")
    );
}

    public record LoginRequest(String email, String password) {
    }
}
