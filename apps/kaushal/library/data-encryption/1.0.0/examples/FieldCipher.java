package com.example.encryption;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.function.Function;

/** Format: keyId.base64(nonce + ciphertext + tag). Keys come from a KMS, never from configuration files. */
public final class FieldCipher {
    private static final int NONCE_BYTES = 12;
    private static final int TAG_BITS = 128;
    private final SecureRandom random = new SecureRandom();
    private final String currentKeyId;
    private final Function<String, SecretKey> keys;

    public FieldCipher(String currentKeyId, Function<String, SecretKey> keys) {
        this.currentKeyId = currentKeyId;
        this.keys = keys;
    }

    /** @param context where the value lives, for example "customer.pan:4711"; the same context is needed to decrypt */
    public String encrypt(String plain, String context) {
        byte[] nonce = new byte[NONCE_BYTES];
        random.nextBytes(nonce);
        byte[] sealed = run(Cipher.ENCRYPT_MODE, currentKeyId, nonce, context, plain.getBytes(StandardCharsets.UTF_8), 0);
        byte[] out = new byte[NONCE_BYTES + sealed.length];
        System.arraycopy(nonce, 0, out, 0, NONCE_BYTES);
        System.arraycopy(sealed, 0, out, NONCE_BYTES, sealed.length);
        return currentKeyId + "." + Base64.getEncoder().encodeToString(out);
    }

    public String decrypt(String stored, String context) {
        int dot = stored.lastIndexOf('.');
        if (dot < 1) throw new IllegalArgumentException("Not an encrypted value");
        byte[] data = Base64.getDecoder().decode(stored.substring(dot + 1));
        byte[] nonce = java.util.Arrays.copyOf(data, NONCE_BYTES);
        return new String(run(Cipher.DECRYPT_MODE, stored.substring(0, dot), nonce, context, data, NONCE_BYTES), StandardCharsets.UTF_8);
    }

    private byte[] run(int mode, String keyId, byte[] nonce, String context, byte[] input, int offset) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(mode, keys.apply(keyId), new GCMParameterSpec(TAG_BITS, nonce));
            cipher.updateAAD((keyId + "|" + context).getBytes(StandardCharsets.UTF_8));
            return cipher.doFinal(input, offset, input.length - offset);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Encryption operation failed", e); // no detail for callers
        }
    }
}
