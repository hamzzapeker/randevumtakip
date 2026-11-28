package randevumonline_api.customer;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import randevumonline_api.CustomerAuthController;

import java.io.IOException;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Müşterinin oturumu yoksa (ör. tarayıcıyı kapatıp ertesi gün geldiyse)
// "Beni hatırla" çerezine bakar. Çerez geçerliyse müşteriyi sessizce
// tekrar giriş yapmış sayar. Böylece SMS kodu tekrar istenmez.
@Component
public class CustomerRememberFilter extends OncePerRequestFilter {

    private static final Logger log =
            LoggerFactory.getLogger(CustomerRememberFilter.class);

    private static final Pattern BUSINESS_PATH = Pattern.compile(
            "^/api/businesses/([0-9a-fA-F-]{36})/.*$");

    private final CustomerRememberService rememberService;

    public CustomerRememberFilter(CustomerRememberService rememberService) {
        this.rememberService = rememberService;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return "OPTIONS".equalsIgnoreCase(request.getMethod())
                || !BUSINESS_PATH.matcher(request.getRequestURI()).matches();
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {

        try {
            restoreIfNeeded(request, response);
        } catch (RuntimeException exception) {
            // Hatırlama çalışmazsa sayfa bozulmasın; müşteri kodla girer
            log.warn("Hatırlama çerezi işlenemedi: {}", exception.getMessage());
        }

        chain.doFilter(request, response);
    }

    private void restoreIfNeeded(
            HttpServletRequest request,
            HttpServletResponse response) {

        String token = CustomerRememberService.readCookie(request);

        if (token == null) {
            return;
        }

        Matcher matcher = BUSINESS_PATH.matcher(request.getRequestURI());

        if (!matcher.matches()) {
            return;
        }

        UUID businessId;

        try {
            businessId = UUID.fromString(matcher.group(1));
        } catch (IllegalArgumentException exception) {
            return;
        }

        // Zaten bu işletmede giriş yapmışsa bir şey yapma
        if (CustomerAuthController.currentCustomerId(request, businessId)
                != null) {
            return;
        }

        Optional<UUID> customerId =
                rememberService.resolve(businessId, token);

        if (customerId.isEmpty()) {
            // Süresi dolmuş ya da silinmiş anahtar: çerezi temizle
            rememberService.clearCookie(response, businessId);
            return;
        }

        // Var olan oturumun kimliğini yenile (oturum sabitleme saldırısına
        // karşı); oturum yoksa yenisini aç
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }

        HttpSession session = request.getSession(true);
        session.setAttribute(
                CustomerAuthController.SESSION_CUSTOMER_ID,
                customerId.get());
        session.setAttribute(
                CustomerAuthController.SESSION_CUSTOMER_BUSINESS_ID,
                businessId);

        // Çerezin süresini de ileri kaydır
        rememberService.writeCookie(response, businessId, token);
    }
}
