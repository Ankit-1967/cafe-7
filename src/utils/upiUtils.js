import QRCode from 'qrcode';

/**
 * Generate standard dynamic UPI URL with locked amount parameters
 */
export function buildDynamicUpiUrl({ upiId, upiName, amount, orderId }) {
  const formattedAmount = Number(amount).toFixed(2);
  const cleanId = orderId.replace(/[^a-zA-Z0-9-]/g, '');
  
  // Standard NPCI UPI URI with mode=02 (Invoice/Secure Pay) and orgid=000000
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&am=${formattedAmount}&cu=INR&tn=Order_${cleanId}&tr=${cleanId}&mode=02&orgid=000000`;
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
