package randevumonline_api.firebase;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;

// Firebase telefon doğrulaması açık mı, belgeyi doğrula.
// Proje kimliği yalnızca çevre değişkeninden gelir (FIREBASE_PROJECT_ID).
// Boşsa Firebase kapalıdır ve eski (konsol) kod akışı çalışır.
@Service
public class FirebaseAuthService {

    private final String projectId;
    private final FirebaseTokenVerifier verifier;

    public FirebaseAuthService(
            @Value("${app.firebase.project-id:}") String projectId,
            @Value("${app.firebase.max-auth-age-seconds:600}") long maxAuthAgeSeconds) {

        this.projectId = projectId == null ? "" : projectId.trim();
        this.verifier = this.projectId.isEmpty()
                ? null
                : new FirebaseTokenVerifier(
                        this.projectId,
                        maxAuthAgeSeconds,
                        Instant::now,
                        new FirebaseTokenVerifier.GoogleCertificateSource());
    }

    public boolean isEnabled() {
        return verifier != null;
    }

    public FirebaseTokenVerifier.VerifiedPhone verify(String idToken) {
        if (verifier == null) {
            throw new IllegalStateException("Firebase yapılandırılmamış.");
        }

        return verifier.verify(idToken);
    }
}
