import QRCode from 'qrcode';

/**
 * Generate clean standard UPI URI without unsigned merchant flags (mode=02 / orgid=000000),
 * which otherwise cause Google Pay to fail banking-name lookup or reject P2P intent links.
 */
export function buildDynamicUpiUrl({ upiId, upiName, amount, orderId }) {
  const formattedAmount = Number(amount).toFixed(2);
  const cleanId = String(orderId || '').replace(/[^a-zA-Z0-9]/g, '');
  const cleanUpiId = String(upiId || '').trim();
  const cleanName = String(upiName || 'Cafe Seven').trim();

  return `upi://pay?pa=${encodeURIComponent(cleanUpiId)}&pn=${encodeURIComponent(cleanName)}&am=${formattedAmount}&cu=INR&tn=${encodeURIComponent(`Order ${cleanId}`)}`;
}

/**
 * Generate Base64 Data URL for QR Code
 */
export async function generateQrDataUrl(text) {
  try {
    return await QRCode.toDataURL(text, {
      width: 320,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'H',
    });
  } catch (err) {
    console.error('QR Generation failed:', err);
    return null;
  }
}

/**
 * Validate 12-digit Indian Bank UPI Reference / UTR
 */
export function isValidUtr(utr) {
  if (!utr) return false;
  const clean = utr.trim();
  return /^\d{12}$/.test(clean);
}
