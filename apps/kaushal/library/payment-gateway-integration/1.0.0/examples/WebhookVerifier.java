package com.example.payments;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;

/** For providers that sign the raw body with HMAC-SHA256 in hex. Check your provider's documentation for its exact scheme. */
public final class WebhookVerifier {
    private final List<String> secrets;

    /** @param secrets the current secret first, then the previous one while a rotation is in progress */
    public WebhookVerifier(List<String> secrets) {
        if (secrets.isEmpty() || secrets.stream().anyMatch(String::isBlank)) throw new IllegalArgumentException("A webhook secret is required");
        this.secrets = List.copyOf(secrets);
    }

    public boolean isAuthentic(byte[] rawBody, String signatureHex) {
        if (signatureHex == null) return false;
        byte[] given;
        try {
            given = HexFormat.of().parseHex(signatureHex.trim());
        } catch (IllegalArgumentException e) {
            return false;
        }
        boolean valid = false;
        for (String secret : secrets) valid |= MessageDigest.isEqual(hmac(secret, rawBody), given);
        return valid;
    }

    private static byte[] hmac(String secret, byte[] body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return mac.doFinal(body);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
