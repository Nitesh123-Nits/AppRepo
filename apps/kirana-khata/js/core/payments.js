// Payment details the shop can choose to put on bills: several UPI IDs and QR code images.
// Nothing is shared unless the shopkeeper picks a method. Pure.

/** name@bank, letters/digits/._- before @, letters after (e.g. sharma.kirana@okhdfcbank). */
export function isValidUpiId(s) {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/.test(String(s ?? '').trim());
}

/** Validate one method; returns a message or ''. */
export function validateMethod(m) {
  if (!String(m.label ?? '').trim()) return 'Give it a name, e.g. PhonePe or Shop UPI';
  if (!m.upiId && !m.qr) return 'Add a UPI ID or a QR code image (or both)';
  if (m.upiId && !isValidUpiId(m.upiId)) return 'UPI ID looks wrong. It should look like name@bank';
  if (m.qr && !/^data:image\/(png|jpeg|webp);base64,/.test(m.qr)) return 'QR image is not a picture';
  return '';
}

/**
 * Move the old single "upiId" setting into the payment methods list (once).
 * @returns {{methods: object[], migrated: boolean}}
 */
export function migrateMethods(settings) {
  const methods = Array.isArray(settings.paymentMethods) ? settings.paymentMethods : [];
  if (!methods.length && settings.upiId && isValidUpiId(settings.upiId)) {
    return { methods: [{ id: 'upi1', label: 'UPI', upiId: settings.upiId.trim(), qr: null }], migrated: true };
  }
  return { methods, migrated: false };
}

/**
 * What to put on a shared bill, from the remembered choice {methodId, upi, qr}.
 * Returns null when nothing should be shared (the default).
 */
export function resolvePayment(methods, choice) {
  if (!choice?.methodId) return null;
  const m = (methods ?? []).find((x) => x.id === choice.methodId);
  if (!m) return null;
  const upiId = choice.upi !== false && m.upiId ? m.upiId : null;
  const qr = choice.qr !== false && m.qr ? m.qr : null;
  if (!upiId && !qr) return null;
  return { label: m.label, upiId, qr };
}

/** Short label for the choice row: "None", "PhonePe · UPI + QR". */
export function describeChoice(pay) {
  if (!pay) return null;
  return [pay.upiId ? 'UPI' : null, pay.qr ? 'QR' : null].filter(Boolean).join(' + ');
}
