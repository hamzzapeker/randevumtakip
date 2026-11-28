package randevumonline_api.sms;

// Bir SMS gönderiminin sonucu.
// provider: hangi firma ile gönderildi (console, netgsm, ...)
// providerMessageId: firmanın verdiği takip numarası (yoksa null)
public record SmsSendResult(String provider, String providerMessageId) {
}
