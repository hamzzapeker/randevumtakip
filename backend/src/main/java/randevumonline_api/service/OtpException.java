package randevumonline_api.service;

// Doğrulama kodu işlemlerinde müşteriye gösterilecek hatalar.
// status: HTTP durum kodu (400, 401, 429)
// retryAfterSeconds: "şu kadar saniye sonra tekrar dene" (yoksa null)
public class OtpException extends RuntimeException {

    private final int status;
    private final Integer retryAfterSeconds;

    public OtpException(int status, String message) {
        this(status, message, null);
    }

    public OtpException(
            int status,
            String message,
            Integer retryAfterSeconds) {
        super(message);
        this.status = status;
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public int getStatus() {
        return status;
    }

    public Integer getRetryAfterSeconds() {
        return retryAfterSeconds;
    }
}
