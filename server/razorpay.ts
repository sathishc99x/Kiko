import crypto from 'node:crypto';

export interface RazorpayConfigStatus {
  configured: boolean;
  webhookConfigured: boolean;
  keyId: string | null;
  mode: 'test' | 'live' | 'unconfigured';
  reason?: string;
}

const VALID_KEY_ID_RE = /^rzp_(test|live)_[A-Za-z0-9]{8,}$/;

export function getRazorpayConfig(): RazorpayConfigStatus {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';

  if (!keyId || !keySecret) {
    return {
      configured: false,
      webhookConfigured: Boolean(webhookSecret),
      keyId: null,
      mode: 'unconfigured',
    };
  }

  if (!VALID_KEY_ID_RE.test(keyId) || keySecret.length < 10) {
    return {
      configured: false,
      webhookConfigured: Boolean(webhookSecret),
      keyId: null,
      mode: 'unconfigured',
      reason: 'invalid_key_format',
    };
  }

  return {
    configured: true,
    webhookConfigured: Boolean(webhookSecret),
    keyId,
    mode: keyId.startsWith('rzp_live_') ? 'live' : 'test',
  };
}

function getBasicAuthHeader(): string {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const encoded = Buffer.from(`${keyId}:${keySecret}`, 'utf8').toString('base64');
  return `Basic ${encoded}`;
}

export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) return false;
  if (!params.razorpayOrderId || !params.razorpayPaymentId || !params.razorpaySignature) {
    return false;
  }

  const payload = `${params.razorpayOrderId}|${params.razorpayPaymentId}`;
  const expected = crypto.createHmac('sha256', keySecret).update(payload).digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(params.razorpaySignature, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret || !signatureHeader) return false;

  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signatureHeader.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

export async function createRazorpayOrder(params: {
  amountSubunits: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: getBasicAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: params.amountSubunits,
      currency: params.currency,
      receipt: params.receipt,
      notes: params.notes || {},
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => 'Razorpay order creation failed');
    throw new Error(`Razorpay API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  return (await res.json()) as RazorpayOrderResponse;
}

export async function createRazorpayRefund(params: {
  paymentId: string;
  amountSubunits?: number;
  notes?: Record<string, string>;
}): Promise<{ id: string; status: string }> {
  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.paymentId)}/refund`,
    {
      method: 'POST',
      headers: {
        Authorization: getBasicAuthHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...(params.amountSubunits ? { amount: params.amountSubunits } : {}),
        notes: params.notes || {},
      }),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => 'Razorpay refund failed');
    throw new Error(`Razorpay refund error (${res.status}): ${errText.slice(0, 180)}`);
  }

  return (await res.json()) as { id: string; status: string };
}
