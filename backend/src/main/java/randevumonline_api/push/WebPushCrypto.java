package randevumonline_api.push;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPrivateKeySpec;
import java.security.spec.ECPublicKeySpec;
import java.util.Arrays;
import java.util.Base64;

// Web Push için gereken şifreleme ve imza işlemleri.
// Yalnızca Java'nın kendi kütüphaneleri kullanılır (ek bağımlılık yok).
//
// - İçerik şifreleme: RFC 8291 (aes128gcm)
// - Sunucu kimliği (VAPID): RFC 8292, ES256 imzalı JWT
public final class WebPushCrypto {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final ECParameterSpec P256 = p256Params();

    private WebPushCrypto() {
    }

    // -----------------------------------------------------------------
    // Anahtarlar
    // -----------------------------------------------------------------

    public record VapidKeys(String publicKey, String privateKey) {}

    // Yeni VAPID anahtar çifti (base64url: açık anahtar 65 bayt, gizli 32 bayt)
    public static VapidKeys generateVapidKeys() {
        KeyPair pair = generateKeyPair();

        return new VapidKeys(
                b64(rawPublic((ECPublicKey) pair.getPublic())),
                b64(toFixed(((ECPrivateKey) pair.getPrivate()).getS(), 32)));
    }

    public static ECPublicKey publicKeyFromRaw(byte[] raw) throws GeneralSecurityException {
        if (raw.length != 65 || raw[0] != 0x04) {
            throw new GeneralSecurityException("Geçersiz açık anahtar.");
        }

        BigInteger x = new BigInteger(1, Arrays.copyOfRange(raw, 1, 33));
        BigInteger y = new BigInteger(1, Arrays.copyOfRange(raw, 33, 65));

        return (ECPublicKey) KeyFactory.getInstance("EC")
                .generatePublic(new ECPublicKeySpec(new ECPoint(x, y), P256));
    }

    public static ECPrivateKey privateKeyFromRaw(byte[] raw) throws GeneralSecurityException {
        if (raw.length != 32) {
            throw new GeneralSecurityException("Geçersiz gizli anahtar.");
        }

        return (ECPrivateKey) KeyFactory.getInstance("EC")
                .generatePrivate(new ECPrivateKeySpec(new BigInteger(1, raw), P256));
    }

    // -----------------------------------------------------------------
    // İçerik şifreleme (RFC 8291)
    // -----------------------------------------------------------------

    // Tarayıcıya gidecek gövdeyi üretir:
    // salt(16) | kayıt boyutu(4) | anahtar uzunluğu(1) | sunucu açık anahtarı(65) | şifreli veri
    public static byte[] encrypt(byte[] payload, String p256dh, String auth)
            throws GeneralSecurityException {

        byte[] uaPublicRaw = b64d(p256dh);
        byte[] authSecret = b64d(auth);

        if (authSecret.length != 16) {
            throw new GeneralSecurityException("Geçersiz auth değeri.");
        }

        ECPublicKey uaPublic = publicKeyFromRaw(uaPublicRaw);

        KeyPair asPair = generateKeyPair();
        byte[] asPublicRaw = rawPublic((ECPublicKey) asPair.getPublic());

        KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
        agreement.init(asPair.getPrivate());
        agreement.doPhase(uaPublic, true);
        byte[] ecdhSecret = agreement.generateSecret();

        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);

        byte[] ikm = hkdf(authSecret, ecdhSecret,
                concat("WebPush: info".getBytes(StandardCharsets.US_ASCII),
                        new byte[] {0}, uaPublicRaw, asPublicRaw),
                32);

        byte[] cek = hkdf(salt, ikm,
                concat("Content-Encoding: aes128gcm".getBytes(StandardCharsets.US_ASCII),
                        new byte[] {0}),
                16);

        byte[] nonce = hkdf(salt, ikm,
                concat("Content-Encoding: nonce".getBytes(StandardCharsets.US_ASCII),
                        new byte[] {0}),
                12);

        // Tek kayıt: içerik + 0x02 (son kayıt işareti)
        byte[] plain = concat(payload, new byte[] {2});

        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,
                new SecretKeySpec(cek, "AES"),
                new GCMParameterSpec(128, nonce));
        byte[] cipherText = cipher.doFinal(plain);

        ByteBuffer header = ByteBuffer.allocate(16 + 4 + 1 + asPublicRaw.length);
        header.put(salt);
        header.putInt(4096);
        header.put((byte) asPublicRaw.length);
        header.put(asPublicRaw);

        return concat(header.array(), cipherText);
    }

    // -----------------------------------------------------------------
    // VAPID (RFC 8292)
    // -----------------------------------------------------------------

    // "vapid t=<jwt>, k=<açık anahtar>" başlığını üretir
    public static String vapidAuthorization(
            String endpoint,
            String subject,
            VapidKeys keys,
            long nowEpochSeconds) throws GeneralSecurityException {

        java.net.URI uri = java.net.URI.create(endpoint);
        String audience = uri.getScheme() + "://" + uri.getHost()
                + (uri.getPort() > 0 ? ":" + uri.getPort() : "");

        String header = b64("{\"typ\":\"JWT\",\"alg\":\"ES256\"}"
                .getBytes(StandardCharsets.UTF_8));

        String claims = b64(("{\"aud\":\"" + audience + "\","
                + "\"exp\":" + (nowEpochSeconds + 12 * 3600) + ","
                + "\"sub\":\"" + subject.replace("\"", "") + "\"}")
                .getBytes(StandardCharsets.UTF_8));

        String signingInput = header + "." + claims;

        // P1363 biçimi: imza doğrudan R|S (64 bayt), JWT'nin istediği gibi
        Signature signer = Signature.getInstance("SHA256withECDSAinP1363Format");
        signer.initSign(privateKeyFromRaw(b64d(keys.privateKey())));
        signer.update(signingInput.getBytes(StandardCharsets.US_ASCII));

        String jwt = signingInput + "." + b64(signer.sign());

        return "vapid t=" + jwt + ", k=" + keys.publicKey();
    }

    // -----------------------------------------------------------------
    // Yardımcılar
    // -----------------------------------------------------------------

    // HKDF (RFC 5869): tek blok yeterli (en fazla 32 bayt)
    static byte[] hkdf(byte[] salt, byte[] ikm, byte[] info, int length)
            throws GeneralSecurityException {

        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(salt, "HmacSHA256"));
        byte[] prk = mac.doFinal(ikm);

        mac.init(new SecretKeySpec(prk, "HmacSHA256"));
        mac.update(info);
        mac.update((byte) 1);

        return Arrays.copyOf(mac.doFinal(), length);
    }

    static byte[] rawPublic(ECPublicKey key) {
        byte[] x = toFixed(key.getW().getAffineX(), 32);
        byte[] y = toFixed(key.getW().getAffineY(), 32);
        return concat(new byte[] {4}, x, y);
    }

    private static byte[] toFixed(BigInteger value, int size) {
        byte[] bytes = value.toByteArray();

        if (bytes.length == size) {
            return bytes;
        }

        byte[] out = new byte[size];

        if (bytes.length > size) {
            System.arraycopy(bytes, bytes.length - size, out, 0, size);
        } else {
            System.arraycopy(bytes, 0, out, size - bytes.length, bytes.length);
        }

        return out;
    }

    private static KeyPair generateKeyPair() {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
            generator.initialize(new ECGenParameterSpec("secp256r1"), RANDOM);
            return generator.generateKeyPair();
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private static ECParameterSpec p256Params() {
        return ((ECPublicKey) generateKeyPair().getPublic()).getParams();
    }

    static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();

        for (byte[] part : parts) {
            out.writeBytes(part);
        }

        return out.toByteArray();
    }

    static String b64(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static byte[] b64d(String value) {
        String clean = value.trim().replace('+', '-').replace('/', '_').replace("=", "");
        return Base64.getUrlDecoder().decode(clean);
    }
}
