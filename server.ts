import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  checkPhoneOtp,
  generateOtp,
  hashPassword,
  issuePhoneOtp,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
  type TokenPayload,
} from './server/auth.ts';
import { getDb, interpolateCoord, sanitizeUser, saveDb } from './server/store.ts';
import {
  createRazorpayOrder,
  createRazorpayRefund,
  getRazorpayConfig,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './server/razorpay.ts';
import { runShoppingAssistant, runVisualProductSearch } from './server/gemini.ts';
import type {
  AppNotification,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  UserRole,
} from './src/shared/types.ts';

declare global {
  namespace Express {
    interface Request {
      authUser?: TokenPayload;
      rawBody?: Buffer;
    }
  }
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      (req as Request).rawBody = Buffer.from(buf);
    },
  }),
);

const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: true,
    credentials: true,
  },
  path: '/socket.io',
});

io.on('connection', (socket) => {
  socket.emit('connected', { timestamp: new Date().toISOString() });
});

function broadcast(event: string, payload: unknown): void {
  io.emit(event, payload);
}

function pushNotification(params: {
  userId: string;
  roleTarget?: UserRole;
  title: string;
  message: string;
  type: AppNotification['type'];
  orderId?: string;
}) {
  const db = getDb();
  const notif: AppNotification = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    userId: params.userId,
    roleTarget: params.roleTarget,
    title: params.title,
    message: params.message,
    type: params.type,
    isRead: false,
    orderId: params.orderId,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notif);
  if (db.notifications.length > 200) db.notifications.length = 200;
  saveDb();
  broadcast('notification:new', notif);
}

function parseBearer(req: Request): TokenPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  return verifyAuthToken(token);
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const verified = parseBearer(req);
  if (!verified) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  req.authUser = verified;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const verified = parseBearer(req);
    if (!verified) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }
    if (!roles.includes(verified.role)) {
      res.status(403).json({ error: 'You do not have permission for this action.' });
      return;
    }
    req.authUser = verified;
    next();
  };
}

function appendOrderHistory(order: Order, status: OrderStatus, note: string, actorRole: UserRole | 'SYSTEM') {
  order.status = status;
  order.updatedAt = new Date().toISOString();
  order.history.push({
    id: `h-${crypto.randomUUID().slice(0, 8)}`,
    orderId: order.id,
    status,
    note,
    actorRole,
    createdAt: order.updatedAt,
  });
}

function computeCouponDiscount(subtotal: number, deliveryFee: number, code?: string) {
  if (!code) return { discount: 0, appliedCode: undefined as string | undefined, error: undefined as string | undefined };
  const db = getDb();
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === code.trim().toUpperCase() && c.isActive);
  if (!coupon) return { discount: 0, appliedCode: undefined, error: 'Coupon code is invalid or inactive.' };
  if (subtotal < coupon.minOrder) {
    return { discount: 0, appliedCode: undefined, error: `Minimum order of ₹${coupon.minOrder.toFixed(0)} required for ${coupon.code}.` };
  }
  if (coupon.code === 'FREEDEL') {
    const discount = Math.min(deliveryFee, coupon.maxDiscount);
    return { discount: Number(discount.toFixed(2)), appliedCode: coupon.code, error: undefined };
  }
  const raw = coupon.discountType === 'PERCENT' ? (subtotal * coupon.discountValue) / 100 : coupon.discountValue;
  return {
    discount: Number(Math.min(raw, coupon.maxDiscount, subtotal).toFixed(2)),
    appliedCode: coupon.code,
    error: undefined,
  };
}

// ---------- Health ----------
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'kiko-platform', time: new Date().toISOString() });
});

// ---------- Authentication ----------
const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(120),
  phone: z.string().min(7).max(24),
  password: z.string().min(6).max(100),
  role: z.enum(['CUSTOMER', 'DELIVERY_PARTNER', 'STORE_PARTNER']),
  storeName: z.string().min(2).max(80).optional(),
  categoryId: z.string().optional(),
  vehicleType: z.enum(['EV_BIKE', 'SCOOTER', 'BICYCLE', 'MINI_VAN']).optional(),
  vehicleNumber: z.string().max(30).optional(),
});

app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
    return;
  }
  const db = getDb();
  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const now = new Date().toISOString();
  const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
  const newUser = {
    id: userId,
    name: parsed.data.name.trim(),
    email: normalizedEmail,
    phone: parsed.data.phone.trim(),
    role: parsed.data.role,
    passwordHash: hashPassword(parsed.data.password),
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(newUser);

  if (parsed.data.role === 'CUSTOMER') {
    db.customerProfiles.push({
      userId,
      loyaltyPoints: 50,
      wishlistProductIds: [],
      wishlistStoreIds: [],
    });
  } else if (parsed.data.role === 'DELIVERY_PARTNER') {
    db.deliveryPartnerProfiles.push({
      userId,
      name: newUser.name,
      phone: newUser.phone,
      vehicleType: parsed.data.vehicleType || 'EV_BIKE',
      vehicleNumber: parsed.data.vehicleNumber || 'EV-NEW-CA',
      licenseNumber: `PENDING-${userId.slice(-4).toUpperCase()}`,
      verificationStatus: 'PENDING',
      isOnline: false,
      rating: 5.0,
      completedDeliveries: 0,
      todayEarnings: 0,
      monthEarnings: 0,
      currentLat: 37.7785,
      currentLng: -122.4165,
      lastUpdatedAt: now,
    });
  } else if (parsed.data.role === 'STORE_PARTNER') {
    const storeName = parsed.data.storeName?.trim() || `${newUser.name}'s Store`;
    const categoryId = parsed.data.categoryId || 'cat-food';
    const cat = db.categories.find((c) => c.id === categoryId);
    db.storeProfiles.push({
      id: `store-${crypto.randomUUID().slice(0, 6)}`,
      ownerUserId: userId,
      name: storeName,
      slug: storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      categoryId,
      tagline: 'Fresh local partner store',
      description: 'Newly registered KIKO partner store awaiting verification.',
      address: 'Anna Salai, T. Nagar, Chennai, Tamil Nadu',
      lat: 37.7798,
      lng: -122.4148,
      imageKey: cat?.imageKey || 'shopping',
      rating: 5.0,
      reviewCount: 0,
      deliveryTimeMin: 28,
      deliveryFee: 29,
      minOrder: 149,
      isOpen: true,
      verificationStatus: 'PENDING',
      commissionRate: db.settings.platformCommissionRate,
      createdAt: now,
    });
  }

  saveDb();
  const token = signAuthToken(newUser);
  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email and password.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === parsed.data.email.trim().toLowerCase());
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = signAuthToken(user);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/otp/request', (req, res) => {
  const parsed = z.object({
    phone: z.string().min(7).max(24),
    role: z.enum(['CUSTOMER', 'DELIVERY_PARTNER', 'STORE_PARTNER']).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid phone number.' });
    return;
  }
  const code = issuePhoneOtp(parsed.data.phone, parsed.data.role);
  res.json({
    sent: true,
    expiresInSeconds: 300,
    previewCode: code, // Exposed solely for in-app OTP sandbox testing
  });
});

app.post('/api/auth/otp/verify', (req, res) => {
  const parsed = z.object({
    phone: z.string().min(7).max(24),
    code: z.string().min(4).max(8),
    name: z.string().min(2).max(80).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter your phone number and OTP code.' });
    return;
  }
  const result = checkPhoneOtp(parsed.data.phone, parsed.data.code);
  if (!result.valid) {
    res.status(401).json({ error: 'Invalid or expired OTP code.' });
    return;
  }
  const db = getDb();
  const cleanPhone = parsed.data.phone.replace(/\s+/g, '');
  let user = db.users.find((u) => u.phone.replace(/\s+/g, '') === cleanPhone);
  if (!user) {
    const now = new Date().toISOString();
    const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    user = {
      id: userId,
      name: parsed.data.name?.trim() || 'KIKO Member',
      email: `phone-${userId.slice(-5)}@kiko.app`,
      phone: parsed.data.phone.trim(),
      role: result.role || 'CUSTOMER',
      passwordHash: hashPassword(crypto.randomBytes(18).toString('hex')),
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(user);
    if (user.role === 'CUSTOMER') {
      db.customerProfiles.push({
        userId,
        loyaltyPoints: 50,
        wishlistProductIds: [],
        wishlistStoreIds: [],
      });
    }
    saveDb();
  }
  const token = signAuthToken(user);
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.authUser!.sub);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const customerProfile = db.customerProfiles.find((p) => p.userId === user.id);
  const partnerProfile = db.deliveryPartnerProfiles.find((p) => p.userId === user.id);
  const stores = db.storeProfiles.filter((s) => s.ownerUserId === user.id);
  res.json({
    user: sanitizeUser(user),
    customerProfile,
    partnerProfile,
    stores,
  });
});

// ---------- Public Catalog ----------
app.get('/api/catalog', (_req, res) => {
  const db = getDb();
  res.json({
    categories: db.categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    stores: db.storeProfiles,
    products: db.products,
    coupons: db.coupons.filter((c) => c.isActive),
    reviews: db.reviews.slice(0, 40),
    settings: {
      baseDeliveryFee: db.settings.baseDeliveryFee,
      freeDeliveryThreshold: db.settings.freeDeliveryThreshold,
      platformFeeFlat: db.settings.platformFeeFlat,
      taxRatePercent: db.settings.taxRatePercent,
      supportPhone: db.settings.supportPhone,
      supportEmail: db.settings.supportEmail,
    },
  });
});

app.get('/api/stores/:id', (req, res) => {
  const db = getDb();
  const store = db.storeProfiles.find((s) => s.id === req.params.id);
  if (!store) {
    res.status(404).json({ error: 'Store not found.' });
    return;
  }
  const products = db.products.filter((p) => p.storeId === store.id);
  const reviews = db.reviews.filter((r) => r.storeId === store.id);
  res.json({ store, products, reviews });
});

// ---------- Customer Addresses ----------
app.get('/api/addresses', requireAuth, (req, res) => {
  const db = getDb();
  const items = db.addresses.filter((a) => a.userId === req.authUser!.sub);
  res.json({ addresses: items });
});

const addressSchema = z.object({
  label: z.string().min(1).max(32),
  recipientName: z.string().min(2).max(80),
  phone: z.string().min(6).max(24),
  line1: z.string().min(4).max(160),
  line2: z.string().max(120).optional(),
  city: z.string().min(2).max(60),
  postalCode: z.string().min(3).max(16),
  lat: z.number().optional(),
  lng: z.number().optional(),
  isDefault: z.boolean().optional(),
});

app.post('/api/addresses', requireAuth, (req, res) => {
  const parsed = addressSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid address.' });
    return;
  }
  const db = getDb();
  if (parsed.data.isDefault) {
    db.addresses
      .filter((a) => a.userId === req.authUser!.sub)
      .forEach((a) => {
        a.isDefault = false;
      });
  }
  const addr = {
    id: `addr-${crypto.randomUUID().slice(0, 8)}`,
    userId: req.authUser!.sub,
    label: parsed.data.label.trim(),
    recipientName: parsed.data.recipientName.trim(),
    phone: parsed.data.phone.trim(),
    line1: parsed.data.line1.trim(),
    line2: parsed.data.line2?.trim(),
    city: parsed.data.city.trim(),
    postalCode: parsed.data.postalCode.trim(),
    lat: parsed.data.lat ?? Number((37.774 + Math.random() * 0.02).toFixed(5)),
    lng: parsed.data.lng ?? Number((-122.42 + Math.random() * 0.02).toFixed(5)),
    isDefault: Boolean(parsed.data.isDefault) || !db.addresses.some((a) => a.userId === req.authUser!.sub),
  };
  db.addresses.push(addr);
  saveDb();
  res.status(201).json({ address: addr });
});

app.delete('/api/addresses/:id', requireAuth, (req, res) => {
  const db = getDb();
  const idx = db.addresses.findIndex((a) => a.id === req.params.id && a.userId === req.authUser!.sub);
  if (idx === -1) {
    res.status(404).json({ error: 'Address not found.' });
    return;
  }
  db.addresses.splice(idx, 1);
  saveDb();
  res.json({ deleted: true });
});

// ---------- Wishlist ----------
app.post('/api/wishlist/toggle', requireAuth, (req, res) => {
  const parsed = z.object({
    type: z.enum(['product', 'store']),
    id: z.string().min(1),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid wishlist request.' });
    return;
  }
  const db = getDb();
  let profile = db.customerProfiles.find((p) => p.userId === req.authUser!.sub);
  if (!profile) {
    profile = { userId: req.authUser!.sub, loyaltyPoints: 0, wishlistProductIds: [], wishlistStoreIds: [] };
    db.customerProfiles.push(profile);
  }
  const list = parsed.data.type === 'product' ? profile.wishlistProductIds : profile.wishlistStoreIds;
  const idx = list.indexOf(parsed.data.id);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(parsed.data.id);
  saveDb();
  res.json({ wishlistProductIds: profile.wishlistProductIds, wishlistStoreIds: profile.wishlistStoreIds });
});

// ---------- Coupons Validation ----------
app.post('/api/coupons/validate', (req, res) => {
  const parsed = z.object({
    code: z.string().min(1).max(30),
    subtotal: z.number().nonnegative(),
    deliveryFee: z.number().nonnegative().default(2.99),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coupon check request.' });
    return;
  }
  const check = computeCouponDiscount(parsed.data.subtotal, parsed.data.deliveryFee, parsed.data.code);
  if (check.error) {
    res.status(400).json({ error: check.error });
    return;
  }
  res.json({ valid: true, code: check.appliedCode, discountAmount: check.discount });
});

// ---------- Orders ----------
app.get('/api/orders', requireAuth, (req, res) => {
  const db = getDb();
  const role = req.authUser!.role;
  const userId = req.authUser!.sub;
  let orders = db.orders;
  if (role === 'CUSTOMER') {
    orders = orders.filter((o) => o.customerId === userId);
  } else if (role === 'STORE_PARTNER') {
    const myStoreIds = new Set(db.storeProfiles.filter((s) => s.ownerUserId === userId).map((s) => s.id));
    orders = orders.filter((o) => myStoreIds.has(o.storeId));
  } else if (role === 'DELIVERY_PARTNER') {
    orders = orders.filter(
      (o) =>
        o.partnerId === userId ||
        o.status === 'READY_FOR_PICKUP' ||
        (o.orderType === 'PARCEL' && o.status === 'PLACED'),
    );
  }
  const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders: sorted });
});

app.get('/api/orders/:id', requireAuth, (req, res) => {
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const role = req.authUser!.role;
  const userId = req.authUser!.sub;
  const myStoreIds = new Set(db.storeProfiles.filter((s) => s.ownerUserId === userId).map((s) => s.id));
  const allowed =
    role === 'ADMIN' ||
    order.customerId === userId ||
    order.partnerId === userId ||
    (role === 'STORE_PARTNER' && myStoreIds.has(order.storeId)) ||
    (role === 'DELIVERY_PARTNER' && order.status === 'READY_FOR_PICKUP');
  if (!allowed) {
    res.status(403).json({ error: 'Not authorized to view this order.' });
    return;
  }
  const locationHistory = db.locationUpdates.filter((l) => l.orderId === order.id).slice(-25);
  const payment = db.payments.find((p) => p.orderId === order.id);
  res.json({ order, locationHistory, payment });
});

const createOrderSchema = z.object({
  storeId: z.string().min(1),
  items: z.array(
    z.object({
      productId: z.string().min(1),
      quantity: z.number().int().min(1).max(30),
      variantLabel: z.string().max(60).optional(),
    }),
  ).min(1),
  addressId: z.string().optional(),
  customAddress: z.object({
    label: z.string().min(1),
    line1: z.string().min(3),
    city: z.string().min(2),
    postalCode: z.string().min(3),
    lat: z.number().optional(),
    lng: z.number().optional(),
  }).optional(),
  paymentMethod: z.enum(['UPI', 'CARD', 'WALLET', 'COD']),
  couponCode: z.string().max(30).optional(),
  instructions: z.string().max(300).optional(),
});

app.post('/api/orders', requireAuth, (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order details.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === req.authUser!.sub);
  const store = db.storeProfiles.find((s) => s.id === parsed.data.storeId);
  if (!user || !store) {
    res.status(404).json({ error: 'Store or account not found.' });
    return;
  }

  // Enforce single store per order & calculate prices server-side
  const orderItems: Order['items'] = [];
  let subtotal = 0;
  for (const itemReq of parsed.data.items) {
    const product = db.products.find((p) => p.id === itemReq.productId && p.storeId === store.id);
    if (!product) {
      res.status(400).json({ error: 'All items in an order must belong to the selected store.' });
      return;
    }
    if (!product.inStock || product.stockQty < itemReq.quantity) {
      res.status(400).json({ error: `${product.name} is currently out of stock or has insufficient quantity.` });
      return;
    }
    const variant = itemReq.variantLabel
      ? product.variants?.find((v) => v.label === itemReq.variantLabel)
      : undefined;
    const unitPrice = Number((product.price + (variant?.priceDelta ?? 0)).toFixed(2));
    const lineTotal = Number((unitPrice * itemReq.quantity).toFixed(2));
    subtotal += lineTotal;
    product.stockQty = Math.max(0, product.stockQty - itemReq.quantity);
    if (product.stockQty === 0) product.inStock = false;
    orderItems.push({
      id: `oi-${crypto.randomUUID().slice(0, 8)}`,
      orderId: '',
      productId: product.id,
      productName: product.name,
      unitLabel: product.unitLabel,
      variantLabel: variant?.label,
      unitPrice,
      quantity: itemReq.quantity,
      lineTotal,
    });
  }

  subtotal = Number(subtotal.toFixed(2));
  const deliveryFee = subtotal >= db.settings.freeDeliveryThreshold ? 0 : store.deliveryFee;
  const couponRes = computeCouponDiscount(subtotal, deliveryFee, parsed.data.couponCode);
  const discountAmount = couponRes.discount;
  if (couponRes.appliedCode) {
    const c = db.coupons.find((cp) => cp.code === couponRes.appliedCode);
    if (c) c.usageCount += 1;
  }
  const platformFee = db.settings.platformFeeFlat;
  const taxAmount = Number(((Math.max(0, subtotal - discountAmount) * db.settings.taxRatePercent) / 100).toFixed(2));
  const totalAmount = Number((subtotal + deliveryFee - discountAmount + platformFee + taxAmount).toFixed(2));

  const savedAddr = parsed.data.addressId
    ? db.addresses.find((a) => a.id === parsed.data.addressId && a.userId === user.id)
    : db.addresses.find((a) => a.userId === user.id && a.isDefault);

  const deliveryAddress = parsed.data.customAddress
    ? {
        label: parsed.data.customAddress.label,
        line1: parsed.data.customAddress.line1,
        city: parsed.data.customAddress.city,
        postalCode: parsed.data.customAddress.postalCode,
        lat: parsed.data.customAddress.lat ?? 37.7892,
        lng: parsed.data.customAddress.lng ?? -122.4112,
      }
    : savedAddr
      ? {
          label: savedAddr.label,
          line1: savedAddr.line1,
          city: savedAddr.city,
          postalCode: savedAddr.postalCode,
          lat: savedAddr.lat,
          lng: savedAddr.lng,
        }
      : {
          label: 'Home',
          line1: '42 Usman Road, T. Nagar',
          city: 'Chennai, Tamil Nadu',
          postalCode: '600017',
          lat: 37.7892,
          lng: -122.4112,
        };

  const now = new Date().toISOString();
  const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
  const orderNumber = `KIKO-${crypto.randomInt(8500, 9999)}`;
  orderItems.forEach((oi) => {
    oi.orderId = orderId;
  });

  const paymentMethod: PaymentMethod = parsed.data.paymentMethod;
  const paymentStatus = paymentMethod === 'COD' ? 'PENDING' : 'PAID';

  const order: Order = {
    id: orderId,
    orderNumber,
    orderType: 'STANDARD',
    customerId: user.id,
    customerName: user.name,
    customerPhone: user.phone,
    storeId: store.id,
    storeName: store.name,
    storeAddress: store.address,
    storeLat: store.lat,
    storeLng: store.lng,
    deliveryAddress,
    items: orderItems,
    subtotal,
    deliveryFee,
    discountAmount,
    couponCode: couponRes.appliedCode,
    platformFee,
    taxAmount,
    totalAmount,
    status: 'PLACED',
    paymentStatus,
    paymentMethod,
    deliveryOtp: generateOtp(4),
    instructions: parsed.data.instructions?.trim(),
    estimatedMinutes: store.deliveryTimeMin + 6,
    routeProgress: 0,
    createdAt: now,
    updatedAt: now,
    history: [
      {
        id: `h-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        status: 'PLACED',
        note: `Order placed via ${paymentMethod} · awaiting store acceptance`,
        actorRole: 'CUSTOMER',
        createdAt: now,
      },
    ],
  };

  db.orders.unshift(order);
  db.payments.unshift({
    id: `pay-${crypto.randomUUID().slice(0, 8)}`,
    orderId,
    userId: user.id,
    method: paymentMethod,
    status: paymentStatus,
    amount: totalAmount,
    gatewayRef: paymentMethod === 'COD' ? `COD_${orderNumber}` : `RZP_${orderNumber}_${crypto.randomInt(100, 999)}`,
    createdAt: now,
    updatedAt: now,
  });

  const customerProfile = db.customerProfiles.find((p) => p.userId === user.id);
  if (customerProfile) customerProfile.loyaltyPoints += Math.floor(totalAmount);

  saveDb();
  broadcast('order:created', order);
  pushNotification({
    userId: store.ownerUserId,
    roleTarget: 'STORE_PARTNER',
    title: `New order ${order.orderNumber}`,
    message: `${user.name} ordered ${orderItems.length} item(s) worth $${totalAmount.toFixed(2)}.`,
    type: 'ORDER',
    orderId,
  });
  pushNotification({
    userId: user.id,
    roleTarget: 'CUSTOMER',
    title: `Order ${order.orderNumber} confirmed`,
    message: `Sent to ${store.name}. Delivery OTP: ${order.deliveryOtp}.`,
    type: 'ORDER',
    orderId,
  });

  res.status(201).json({ order });
});

// ---------- Razorpay Payment Gateway Integration ----------
app.get('/api/payments/config', (_req, res) => {
  const cfg = getRazorpayConfig();
  res.json({
    configured: cfg.configured,
    mode: cfg.mode,
    keyId: cfg.keyId,
    webhookConfigured: cfg.webhookConfigured,
  });
});

app.post('/api/payments/create-order', requireAuth, async (req, res) => {
  const parsed = createOrderSchema.extend({
    idempotencyKey: z.string().min(8).max(80).optional(),
    currency: z.enum(['INR', 'USD']).default('INR'),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment order request.' });
    return;
  }

  const cfg = getRazorpayConfig();
  if (!cfg.configured || !cfg.keyId) {
    res.status(503).json({
      configured: false,
      error: 'Razorpay credentials are not configured on the server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets, or select Cash on Delivery.',
    });
    return;
  }

  const db = getDb();
  const user = db.users.find((u) => u.id === req.authUser!.sub);
  const store = db.storeProfiles.find((s) => s.id === parsed.data.storeId);
  if (!user || !store) {
    res.status(404).json({ error: 'Store or account not found.' });
    return;
  }

  // Idempotency check to prevent duplicate orders/payment attempts
  if (parsed.data.idempotencyKey) {
    const existingPayment = db.payments.find(
      (p) => p.idempotencyKey === parsed.data.idempotencyKey && p.userId === user.id,
    );
    if (existingPayment && existingPayment.razorpayOrderId) {
      const existingOrder = db.orders.find((o) => o.id === existingPayment.orderId);
      res.json({
        reused: true,
        keyId: cfg.keyId,
        mode: cfg.mode,
        orderId: existingPayment.orderId,
        orderNumber: existingOrder?.orderNumber,
        paymentId: existingPayment.id,
        razorpayOrderId: existingPayment.razorpayOrderId,
        amount: existingPayment.amount,
        amountSubunits: Math.round(existingPayment.amount * 100),
        currency: existingPayment.currency || parsed.data.currency,
      });
      return;
    }
  }

  // Authoritative server-side total calculation (never trust client amount)
  const orderItems: Order['items'] = [];
  let subtotal = 0;
  for (const itemReq of parsed.data.items) {
    const product = db.products.find((p) => p.id === itemReq.productId && p.storeId === store.id);
    if (!product) {
      res.status(400).json({ error: 'All items in an order must belong to the selected store.' });
      return;
    }
    if (!product.inStock || product.stockQty < itemReq.quantity) {
      res.status(400).json({ error: `${product.name} is out of stock or has insufficient quantity.` });
      return;
    }
    const variant = itemReq.variantLabel
      ? product.variants?.find((v) => v.label === itemReq.variantLabel)
      : undefined;
    const unitPrice = Number((product.price + (variant?.priceDelta ?? 0)).toFixed(2));
    const lineTotal = Number((unitPrice * itemReq.quantity).toFixed(2));
    subtotal += lineTotal;
    orderItems.push({
      id: `oi-${crypto.randomUUID().slice(0, 8)}`,
      orderId: '',
      productId: product.id,
      productName: product.name,
      unitLabel: product.unitLabel,
      variantLabel: variant?.label,
      unitPrice,
      quantity: itemReq.quantity,
      lineTotal,
    });
  }

  subtotal = Number(subtotal.toFixed(2));
  const deliveryFee = subtotal >= db.settings.freeDeliveryThreshold ? 0 : store.deliveryFee;
  const couponRes = computeCouponDiscount(subtotal, deliveryFee, parsed.data.couponCode);
  const discountAmount = couponRes.discount;
  const platformFee = db.settings.platformFeeFlat;
  const taxAmount = Number(((Math.max(0, subtotal - discountAmount) * db.settings.taxRatePercent) / 100).toFixed(2));
  const totalAmount = Number((subtotal + deliveryFee - discountAmount + platformFee + taxAmount).toFixed(2));
  const amountSubunits = Math.round(totalAmount * 100);

  const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
  const orderNumber = `KIKO-${crypto.randomInt(8500, 9999)}`;
  const paymentId = `pay-${crypto.randomUUID().slice(0, 8)}`;

  try {
    const rzpOrder = await createRazorpayOrder({
      amountSubunits,
      currency: parsed.data.currency,
      receipt: orderNumber,
      notes: { orderId, userId: user.id, storeId: store.id },
    });

    const savedAddr = parsed.data.addressId
      ? db.addresses.find((a) => a.id === parsed.data.addressId && a.userId === user.id)
      : db.addresses.find((a) => a.userId === user.id && a.isDefault);

    const deliveryAddress = parsed.data.customAddress
      ? {
          label: parsed.data.customAddress.label,
          line1: parsed.data.customAddress.line1,
          city: parsed.data.customAddress.city,
          postalCode: parsed.data.customAddress.postalCode,
          lat: parsed.data.customAddress.lat ?? 37.7892,
          lng: parsed.data.customAddress.lng ?? -122.4112,
        }
      : savedAddr
        ? {
            label: savedAddr.label,
            line1: savedAddr.line1,
            city: savedAddr.city,
            postalCode: savedAddr.postalCode,
            lat: savedAddr.lat,
            lng: savedAddr.lng,
          }
        : {
            label: 'Home',
            line1: '42 Usman Road, T. Nagar',
            city: 'Chennai, Tamil Nadu',
            postalCode: '600017',
            lat: 37.7892,
            lng: -122.4112,
          };

    orderItems.forEach((oi) => {
      oi.orderId = orderId;
    });
    const now = new Date().toISOString();

    const order: Order = {
      id: orderId,
      orderNumber,
      orderType: 'STANDARD',
      customerId: user.id,
      customerName: user.name,
      customerPhone: user.phone,
      storeId: store.id,
      storeName: store.name,
      storeAddress: store.address,
      storeLat: store.lat,
      storeLng: store.lng,
      deliveryAddress,
      items: orderItems,
      subtotal,
      deliveryFee,
      discountAmount,
      couponCode: couponRes.appliedCode,
      platformFee,
      taxAmount,
      totalAmount,
      status: 'PLACED',
      paymentStatus: 'PENDING',
      paymentMethod: parsed.data.paymentMethod,
      deliveryOtp: generateOtp(4),
      instructions: parsed.data.instructions?.trim(),
      estimatedMinutes: store.deliveryTimeMin + 6,
      routeProgress: 0,
      createdAt: now,
      updatedAt: now,
      history: [
        {
          id: `h-${crypto.randomUUID().slice(0, 8)}`,
          orderId,
          status: 'PLACED',
          note: `Awaiting Razorpay payment verification (${rzpOrder.id})`,
          actorRole: 'SYSTEM',
          createdAt: now,
        },
      ],
    };

    db.orders.unshift(order);
    db.payments.unshift({
      id: paymentId,
      orderId,
      orderNumber,
      userId: user.id,
      customerName: user.name,
      method: parsed.data.paymentMethod,
      status: 'PENDING',
      amount: totalAmount,
      currency: rzpOrder.currency,
      gatewayRef: rzpOrder.id,
      razorpayOrderId: rzpOrder.id,
      idempotencyKey: parsed.data.idempotencyKey,
      createdAt: now,
      updatedAt: now,
    });
    saveDb();

    res.status(201).json({
      configured: true,
      mode: cfg.mode,
      keyId: cfg.keyId,
      orderId,
      orderNumber,
      paymentId,
      razorpayOrderId: rzpOrder.id,
      amount: totalAmount,
      amountSubunits: rzpOrder.amount,
      currency: rzpOrder.currency,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Could not initiate Razorpay order.',
    });
  }
});

app.post('/api/payments/verify', requireAuth, (req, res) => {
  const parsed = z.object({
    orderId: z.string().min(1),
    razorpay_order_id: z.string().min(4),
    razorpay_payment_id: z.string().min(4),
    razorpay_signature: z.string().min(8),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Missing required Razorpay verification fields.' });
    return;
  }

  const db = getDb();
  const order = db.orders.find((o) => o.id === parsed.data.orderId);
  const payment = db.payments.find(
    (p) =>
      p.orderId === parsed.data.orderId &&
      p.razorpayOrderId === parsed.data.razorpay_order_id,
  );
  if (!order || !payment) {
    res.status(404).json({ error: 'Order or payment record not found.' });
    return;
  }
  if (order.customerId !== req.authUser!.sub && req.authUser!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Not authorized to verify this payment.' });
    return;
  }

  // Idempotent replay protection
  if (payment.status === 'PAID' && payment.razorpayPaymentId === parsed.data.razorpay_payment_id) {
    res.json({ verified: true, alreadyVerified: true, order, payment });
    return;
  }

  const valid = verifyRazorpayPaymentSignature({
    razorpayOrderId: parsed.data.razorpay_order_id,
    razorpayPaymentId: parsed.data.razorpay_payment_id,
    razorpaySignature: parsed.data.razorpay_signature,
  });

  if (!valid) {
    payment.status = 'FAILED';
    payment.failureReason = 'Signature verification failed';
    payment.updatedAt = new Date().toISOString();
    order.paymentStatus = 'FAILED';
    order.updatedAt = payment.updatedAt;
    saveDb();
    res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
    return;
  }

  const now = new Date().toISOString();
  payment.status = 'PAID';
  payment.razorpayPaymentId = parsed.data.razorpay_payment_id;
  payment.gatewayRef = parsed.data.razorpay_payment_id;
  payment.failureReason = undefined;
  payment.updatedAt = now;

  order.paymentStatus = 'PAID';
  order.updatedAt = now;
  order.history.push({
    id: `h-${crypto.randomUUID().slice(0, 8)}`,
    orderId: order.id,
    status: 'PLACED',
    note: `Razorpay payment verified (${parsed.data.razorpay_payment_id})`,
    actorRole: 'SYSTEM',
    createdAt: now,
  });

  // Deduct stock atomically once payment is verified
  order.items.forEach((item) => {
    const product = db.products.find((p) => p.id === item.productId);
    if (product) {
      product.stockQty = Math.max(0, product.stockQty - item.quantity);
      if (product.stockQty === 0) product.inStock = false;
    }
  });
  if (order.couponCode) {
    const c = db.coupons.find((cp) => cp.code === order.couponCode);
    if (c) c.usageCount += 1;
  }
  const customerProfile = db.customerProfiles.find((p) => p.userId === order.customerId);
  if (customerProfile) customerProfile.loyaltyPoints += Math.floor(order.totalAmount);

  saveDb();
  broadcast('order:created', order);
  broadcast('order:updated', order);
  const store = db.storeProfiles.find((s) => s.id === order.storeId);
  if (store) {
    pushNotification({
      userId: store.ownerUserId,
      roleTarget: 'STORE_PARTNER',
      title: `Paid order ${order.orderNumber}`,
      message: `${order.customerName} completed Razorpay payment of $${order.totalAmount.toFixed(2)}.`,
      type: 'ORDER',
      orderId: order.id,
    });
  }
  pushNotification({
    userId: order.customerId,
    roleTarget: 'CUSTOMER',
    title: `Payment verified for ${order.orderNumber}`,
    message: `Delivery OTP: ${order.deliveryOtp}. ${order.storeName} is preparing your order.`,
    type: 'ORDER',
    orderId: order.id,
  });

  res.json({ verified: true, order, payment });
});

app.post('/api/payments/webhook', (req, res) => {
  const sig = req.headers['x-razorpay-signature'];
  const signatureHeader = Array.isArray(sig) ? sig[0] : sig;
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}), 'utf8');

  if (!verifyRazorpayWebhookSignature(rawBody, signatureHeader)) {
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }

  const event = req.body as {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          status?: string;
          error_description?: string;
        };
      };
      refund?: {
        entity?: {
          payment_id?: string;
          status?: string;
        };
      };
    };
  };

  const db = getDb();
  const now = new Date().toISOString();

  if (event.event === 'payment.captured') {
    const entity = event.payload?.payment?.entity;
    const payment = db.payments.find(
      (p) => entity?.order_id && p.razorpayOrderId === entity.order_id,
    );
    if (payment && payment.status !== 'PAID') {
      payment.status = 'PAID';
      payment.razorpayPaymentId = entity?.id || payment.razorpayPaymentId;
      payment.gatewayRef = entity?.id || payment.gatewayRef;
      payment.updatedAt = now;
      const order = db.orders.find((o) => o.id === payment.orderId);
      if (order) {
        order.paymentStatus = 'PAID';
        order.updatedAt = now;
        broadcast('order:updated', order);
      }
      saveDb();
    }
  } else if (event.event === 'payment.failed') {
    const entity = event.payload?.payment?.entity;
    const payment = db.payments.find(
      (p) => entity?.order_id && p.razorpayOrderId === entity.order_id,
    );
    if (payment && payment.status !== 'PAID') {
      payment.status = 'FAILED';
      payment.failureReason = entity?.error_description || 'Payment declined by issuer';
      payment.updatedAt = now;
      const order = db.orders.find((o) => o.id === payment.orderId);
      if (order) {
        order.paymentStatus = 'FAILED';
        order.updatedAt = now;
        broadcast('order:updated', order);
      }
      saveDb();
    }
  } else if (event.event === 'refund.processed') {
    const entity = event.payload?.refund?.entity;
    const payment = db.payments.find(
      (p) => entity?.payment_id && p.razorpayPaymentId === entity.payment_id,
    );
    if (payment && payment.status !== 'REFUNDED') {
      payment.status = 'REFUNDED';
      payment.updatedAt = now;
      const order = db.orders.find((o) => o.id === payment.orderId);
      if (order) {
        order.paymentStatus = 'REFUNDED';
        order.updatedAt = now;
        broadcast('order:updated', order);
      }
      saveDb();
    }
  }

  res.json({ received: true });
});

app.get('/api/payments/:orderId/status', requireAuth, (req, res) => {
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.orderId);
  const payment = db.payments.find((p) => p.orderId === req.params.orderId);
  if (!order || !payment) {
    res.status(404).json({ error: 'Payment record not found.' });
    return;
  }
  if (order.customerId !== req.authUser!.sub && req.authUser!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Not authorized to view this payment.' });
    return;
  }
  res.json({
    orderId: order.id,
    orderNumber: order.orderNumber,
    payment,
    paymentStatus: order.paymentStatus,
  });
});

app.get('/api/admin/payments', requireRole('ADMIN'), (req, res) => {
  const db = getDb();
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  const enriched = db.payments.map((p) => {
    const order = db.orders.find((o) => o.id === p.orderId);
    const usr = db.users.find((u) => u.id === p.userId);
    return {
      ...p,
      orderNumber: p.orderNumber || order?.orderNumber || p.orderId,
      customerName: p.customerName || order?.customerName || usr?.name || 'Customer',
    };
  });

  const filtered = enriched.filter((p) => {
    if (statusFilter && statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (!search) return true;
    return (
      (p.orderNumber || '').toLowerCase().includes(search) ||
      (p.gatewayRef || '').toLowerCase().includes(search) ||
      (p.razorpayOrderId || '').toLowerCase().includes(search) ||
      (p.razorpayPaymentId || '').toLowerCase().includes(search) ||
      (p.customerName || '').toLowerCase().includes(search)
    );
  });

  res.json({
    razorpay: {
      configured: getRazorpayConfig().configured,
      mode: getRazorpayConfig().mode,
      webhookConfigured: getRazorpayConfig().webhookConfigured,
    },
    summary: {
      totalCount: enriched.length,
      paidCount: enriched.filter((p) => p.status === 'PAID').length,
      pendingCount: enriched.filter((p) => p.status === 'PENDING').length,
      failedCount: enriched.filter((p) => p.status === 'FAILED').length,
      refundedCount: enriched.filter((p) => p.status === 'REFUNDED').length,
      totalVolume: Number(enriched.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0).toFixed(2)),
    },
    payments: filtered,
  });
});

app.post('/api/admin/payments/:paymentId/refund', requireRole('ADMIN'), async (req, res) => {
  const db = getDb();
  const payment = db.payments.find((p) => p.id === req.params.paymentId);
  if (!payment) {
    res.status(404).json({ error: 'Payment not found.' });
    return;
  }
  if (payment.status !== 'PAID') {
    res.status(400).json({ error: 'Only paid transactions can be refunded.' });
    return;
  }

  try {
    const cfg = getRazorpayConfig();
    if (cfg.configured && payment.razorpayPaymentId) {
      await createRazorpayRefund({
        paymentId: payment.razorpayPaymentId,
        amountSubunits: Math.round(payment.amount * 100),
        notes: { orderId: payment.orderId, initiatedBy: req.authUser!.sub },
      });
    }
    const now = new Date().toISOString();
    payment.status = 'REFUNDED';
    payment.updatedAt = now;
    const order = db.orders.find((o) => o.id === payment.orderId);
    if (order) {
      order.paymentStatus = 'REFUNDED';
      order.updatedAt = now;
      broadcast('order:updated', order);
    }
    db.refunds.unshift({
      id: `ref-${crypto.randomUUID().slice(0, 6)}`,
      orderId: payment.orderId,
      orderNumber: payment.orderNumber || order?.orderNumber || payment.orderId,
      customerId: payment.userId,
      customerName: payment.customerName || order?.customerName || 'Customer',
      amount: payment.amount,
      reason: 'Admin-initiated refund',
      status: 'PROCESSED',
      createdAt: now,
    });
    saveDb();
    res.json({ refunded: true, payment });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Refund failed.' });
  }
});

// ---------- Parcel & Document Express Booking ----------
app.post('/api/parcels', requireAuth, (req, res) => {
  const parsed = z.object({
    packageType: z.enum(['DOCUMENT', 'PARCEL', 'FRAGILE', 'ELECTRONICS']),
    weightKg: z.number().positive().max(25),
    pickupAddress: z.string().min(4).max(160),
    pickupContact: z.string().min(4).max(80),
    dropAddress: z.string().min(4).max(160),
    dropCity: z.string().min(2).max(60).default('Chennai, Tamil Nadu'),
    notes: z.string().max(240).optional(),
    paymentMethod: z.enum(['UPI', 'CARD', 'WALLET', 'COD']),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid parcel booking.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === req.authUser!.sub)!;
  const baseRate = parsed.data.packageType === 'DOCUMENT' ? 49 : parsed.data.packageType === 'FRAGILE' ? 89 : 69;
  const weightFee = Math.round(parsed.data.weightKg * 15);
  const totalAmount = baseRate + weightFee;
  const now = new Date().toISOString();
  const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
  const orderNumber = `KIKO-P${crypto.randomInt(100, 999)}`;

  const order: Order = {
    id: orderId,
    orderNumber,
    orderType: 'PARCEL',
    customerId: user.id,
    customerName: user.name,
    customerPhone: user.phone,
    storeId: 'store-5',
    storeName: 'KIKO Express Hub',
    storeAddress: parsed.data.pickupAddress,
    storeLat: 37.7725,
    storeLng: -122.419,
    deliveryAddress: {
      label: 'Recipient Drop',
      line1: parsed.data.dropAddress,
      city: parsed.data.dropCity,
      postalCode: '94107',
      lat: 37.7915,
      lng: -122.402,
    },
    parcelMeta: {
      packageType: parsed.data.packageType,
      weightKg: parsed.data.weightKg,
      pickupContact: parsed.data.pickupContact,
      pickupAddress: parsed.data.pickupAddress,
      notes: parsed.data.notes || '',
    },
    items: [
      {
        id: `oi-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        productId: 'parcel-service',
        productName: `${parsed.data.packageType} Express Courier (${parsed.data.weightKg}kg)`,
        unitLabel: 'Door-to-door',
        unitPrice: totalAmount,
        quantity: 1,
        lineTotal: totalAmount,
      },
    ],
    subtotal: totalAmount,
    deliveryFee: 0,
    discountAmount: 0,
    platformFee: 0,
    taxAmount: 0,
    totalAmount,
    status: 'READY_FOR_PICKUP',
    paymentStatus: parsed.data.paymentMethod === 'COD' ? 'PENDING' : 'PAID',
    paymentMethod: parsed.data.paymentMethod,
    deliveryOtp: generateOtp(4),
    instructions: parsed.data.notes,
    estimatedMinutes: 28,
    routeProgress: 0,
    createdAt: now,
    updatedAt: now,
    history: [
      {
        id: `h-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        status: 'READY_FOR_PICKUP',
        note: 'Parcel booked and broadcasted to nearby verified riders',
        actorRole: 'CUSTOMER',
        createdAt: now,
      },
    ],
  };
  db.orders.unshift(order);
  db.payments.unshift({
    id: `pay-${crypto.randomUUID().slice(0, 8)}`,
    orderId,
    userId: user.id,
    method: parsed.data.paymentMethod,
    status: order.paymentStatus,
    amount: totalAmount,
    gatewayRef: `RZP_${orderNumber}`,
    createdAt: now,
    updatedAt: now,
  });
  saveDb();
  broadcast('order:created', order);
  broadcast('delivery:request', order);
  res.status(201).json({ order });
});

// ---------- Store Partner Order Actions ----------
app.post('/api/orders/:id/store-action', requireRole('STORE_PARTNER', 'ADMIN'), (req, res) => {
  const parsed = z.object({
    action: z.enum(['ACCEPT', 'REJECT', 'START_PREP', 'MARK_READY']),
    reason: z.string().max(200).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid store action.' });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (req.authUser!.role === 'STORE_PARTNER') {
    const store = db.storeProfiles.find((s) => s.id === order.storeId);
    if (!store || store.ownerUserId !== req.authUser!.sub) {
      res.status(403).json({ error: 'You do not manage this store.' });
      return;
    }
  }

  switch (parsed.data.action) {
    case 'ACCEPT':
      appendOrderHistory(order, 'STORE_ACCEPTED', `${order.storeName} accepted your order`, req.authUser!.role);
      break;
    case 'REJECT':
      appendOrderHistory(order, 'REJECTED', parsed.data.reason || 'Store unable to fulfill right now', req.authUser!.role);
      if (order.paymentStatus === 'PAID') {
        order.paymentStatus = 'REFUNDED';
        const p = db.payments.find((pay) => pay.orderId === order.id);
        if (p) p.status = 'REFUNDED';
      }
      break;
    case 'START_PREP':
      if (order.status === 'PLACED') {
        res.status(400).json({ error: 'Store must accept the order before preparation.' });
        return;
      }
      appendOrderHistory(order, 'PREPARING', 'Kitchen/staff actively preparing items', req.authUser!.role);
      break;
    case 'MARK_READY':
      appendOrderHistory(order, 'READY_FOR_PICKUP', 'Packed and ready for delivery partner pickup', req.authUser!.role);
      broadcast('delivery:request', order);
      pushNotification({
        userId: 'ALL',
        roleTarget: 'DELIVERY_PARTNER',
        title: `Pickup ready: ${order.orderNumber}`,
        message: `${order.storeName} is ready for pickup (₹${Math.round(30 + order.deliveryFee)} est. payout).`,
        type: 'DELIVERY',
        orderId: order.id,
      });
      break;
  }

  saveDb();
  broadcast('order:updated', order);
  pushNotification({
    userId: order.customerId,
    roleTarget: 'CUSTOMER',
    title: `Order ${order.orderNumber} updated`,
    message: order.history[order.history.length - 1]?.note || 'Status updated.',
    type: 'ORDER',
    orderId: order.id,
  });
  res.json({ order });
});

// ---------- Delivery Partner Order Actions ----------
app.post('/api/orders/:id/partner-action', requireRole('DELIVERY_PARTNER', 'ADMIN'), (req, res) => {
  const parsed = z.object({
    action: z.enum(['ACCEPT', 'REJECT', 'PICKUP', 'OUT_FOR_DELIVERY', 'COMPLETE']),
    otp: z.string().max(6).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid delivery action.' });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const partner =
    db.deliveryPartnerProfiles.find((p) => p.userId === req.authUser!.sub) ||
    db.deliveryPartnerProfiles.find((p) => p.userId === order.partnerId) ||
    db.deliveryPartnerProfiles[0];

  if (parsed.data.action === 'REJECT') {
    res.json({ rejected: true, orderId: order.id });
    return;
  }

  if (parsed.data.action === 'ACCEPT') {
    order.partnerId = partner.userId;
    order.partnerName = partner.name;
    order.partnerPhone = partner.phone;
    order.partnerVehicle = `${partner.vehicleType.replace('_', ' ')} · ${partner.vehicleNumber}`;
    order.partnerLat = order.storeLat;
    order.partnerLng = order.storeLng;
    order.routeProgress = 5;
    appendOrderHistory(order, 'PARTNER_ASSIGNED', `${partner.name} accepted delivery and is heading to pickup`, req.authUser!.role);
    db.deliveryAssignments.unshift({
      id: `asn-${crypto.randomUUID().slice(0, 8)}`,
      orderId: order.id,
      partnerUserId: partner.userId,
      partnerName: partner.name,
      partnerPhone: partner.phone,
      vehicleLabel: order.partnerVehicle,
      status: 'ACCEPTED',
      payoutAmount: Math.round(35 + order.deliveryFee * 0.85),
      distanceKm: Number((1.6 + Math.random() * 2.4).toFixed(1)),
      assignedAt: new Date().toISOString(),
      acceptedAt: new Date().toISOString(),
    });
    broadcast('delivery:assigned', order);
  } else if (parsed.data.action === 'PICKUP') {
    order.routeProgress = 18;
    const coord = interpolateCoord(order.storeLat, order.storeLng, order.deliveryAddress.lat, order.deliveryAddress.lng, 18);
    order.partnerLat = coord.lat;
    order.partnerLng = coord.lng;
    order.estimatedMinutes = Math.max(4, Math.round(order.estimatedMinutes * 0.75));
    appendOrderHistory(order, 'PICKED_UP', `${partner.name} picked up order from ${order.storeName}`, req.authUser!.role);
  } else if (parsed.data.action === 'OUT_FOR_DELIVERY') {
    order.routeProgress = Math.max(order.routeProgress, 35);
    const coord = interpolateCoord(order.storeLat, order.storeLng, order.deliveryAddress.lat, order.deliveryAddress.lng, order.routeProgress);
    order.partnerLat = coord.lat;
    order.partnerLng = coord.lng;
    appendOrderHistory(order, 'OUT_FOR_DELIVERY', `${partner.name} is on the way to ${order.deliveryAddress.line1}`, req.authUser!.role);
  } else if (parsed.data.action === 'COMPLETE') {
    if (!parsed.data.otp || parsed.data.otp.trim() !== order.deliveryOtp) {
      res.status(400).json({ error: 'Incorrect customer OTP. Ask the customer for their 4-digit delivery code.' });
      return;
    }
    order.routeProgress = 100;
    order.partnerLat = order.deliveryAddress.lat;
    order.partnerLng = order.deliveryAddress.lng;
    order.estimatedMinutes = 0;
    if (order.paymentStatus === 'PENDING' && order.paymentMethod === 'COD') {
      order.paymentStatus = 'PAID';
      const pay = db.payments.find((p) => p.orderId === order.id);
      if (pay) pay.status = 'PAID';
    }
    appendOrderHistory(order, 'DELIVERED', `Delivered and verified with customer OTP`, req.authUser!.role);
    const asn = db.deliveryAssignments.find((a) => a.orderId === order.id && a.partnerUserId === partner.userId);
    const payout = asn?.payoutAmount ?? 49;
    if (asn) {
      asn.status = 'COMPLETED';
      asn.completedAt = new Date().toISOString();
    }
    partner.completedDeliveries += 1;
    partner.todayEarnings = Number((partner.todayEarnings + payout).toFixed(2));
    partner.monthEarnings = Number((partner.monthEarnings + payout).toFixed(2));
    broadcast('partner:status', partner);
  }

  saveDb();
  broadcast('order:updated', order);
  broadcast('delivery:location', {
    orderId: order.id,
    partnerUserId: partner.userId,
    lat: order.partnerLat,
    lng: order.partnerLng,
    progress: order.routeProgress,
    etaMinutes: order.estimatedMinutes,
    status: order.status,
  });
  pushNotification({
    userId: order.customerId,
    roleTarget: 'CUSTOMER',
    title: `${order.orderNumber}: ${order.status.replace(/_/g, ' ')}`,
    message: order.history[order.history.length - 1]?.note || 'Delivery status updated.',
    type: 'DELIVERY',
    orderId: order.id,
  });
  res.json({ order });
});

app.post('/api/orders/:id/location', requireRole('DELIVERY_PARTNER', 'ADMIN'), (req, res) => {
  const parsed = z.object({
    progress: z.number().min(0).max(100),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid location progress.' });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const progress = Math.round(parsed.data.progress);
  const coord = interpolateCoord(order.storeLat, order.storeLng, order.deliveryAddress.lat, order.deliveryAddress.lng, progress);
  order.routeProgress = progress;
  order.partnerLat = coord.lat;
  order.partnerLng = coord.lng;
  order.estimatedMinutes = Math.max(1, Math.round(((100 - progress) / 100) * 20));
  if (progress >= 20 && order.status === 'PICKED_UP') {
    appendOrderHistory(order, 'OUT_FOR_DELIVERY', 'En route to customer address', req.authUser!.role);
  }
  const partner = db.deliveryPartnerProfiles.find((p) => p.userId === (order.partnerId || req.authUser!.sub));
  if (partner) {
    partner.currentLat = coord.lat;
    partner.currentLng = coord.lng;
    partner.lastUpdatedAt = new Date().toISOString();
  }
  const loc = {
    id: `loc-${crypto.randomUUID().slice(0, 8)}`,
    orderId: order.id,
    partnerUserId: order.partnerId || req.authUser!.sub,
    lat: coord.lat,
    lng: coord.lng,
    progress,
    etaMinutes: order.estimatedMinutes,
    createdAt: new Date().toISOString(),
  };
  db.locationUpdates.push(loc);
  if (db.locationUpdates.length > 300) db.locationUpdates.shift();
  saveDb();
  broadcast('delivery:location', { ...loc, status: order.status });
  broadcast('order:updated', order);
  res.json({ location: loc, order });
});

app.post('/api/orders/:id/cancel', requireAuth, (req, res) => {
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (req.authUser!.role !== 'ADMIN' && order.customerId !== req.authUser!.sub) {
    res.status(403).json({ error: 'Cannot cancel this order.' });
    return;
  }
  if (['PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(order.status)) {
    res.status(400).json({ error: 'Orders already out for delivery cannot be cancelled directly.' });
    return;
  }
  appendOrderHistory(order, 'CANCELLED', 'Cancelled by customer before dispatch', req.authUser!.role);
  if (order.paymentStatus === 'PAID') {
    db.refunds.unshift({
      id: `ref-${crypto.randomUUID().slice(0, 8)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      customerName: order.customerName,
      amount: order.totalAmount,
      reason: 'Automatic refund request from cancelled paid order',
      status: 'REQUESTED',
      createdAt: new Date().toISOString(),
    });
  }
  saveDb();
  broadcast('order:updated', order);
  res.json({ order });
});

// ---------- Reviews ----------
app.post('/api/reviews', requireAuth, (req, res) => {
  const parsed = z.object({
    orderId: z.string().min(1),
    storeRating: z.number().min(1).max(5),
    deliveryRating: z.number().min(1).max(5),
    comment: z.string().max(400).default(''),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please rate both store and delivery (1–5).' });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === parsed.data.orderId);
  if (!order || order.customerId !== req.authUser!.sub) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const review = {
    id: `rev-${crypto.randomUUID().slice(0, 8)}`,
    orderId: order.id,
    storeId: order.storeId,
    storeName: order.storeName,
    partnerId: order.partnerId,
    customerId: order.customerId,
    customerName: order.customerName,
    storeRating: parsed.data.storeRating,
    deliveryRating: parsed.data.deliveryRating,
    comment: parsed.data.comment.trim() || 'Great delivery experience.',
    createdAt: new Date().toISOString(),
  };
  db.reviews.unshift(review);
  order.ratingSubmitted = true;
  const store = db.storeProfiles.find((s) => s.id === order.storeId);
  if (store) {
    const storeReviews = db.reviews.filter((r) => r.storeId === store.id);
    const avg = storeReviews.reduce((acc, r) => acc + r.storeRating, 0) / storeReviews.length;
    store.rating = Number(avg.toFixed(2));
    store.reviewCount = Math.max(store.reviewCount + 1, storeReviews.length);
  }
  saveDb();
  res.status(201).json({ review });
});

// ---------- Store Partner Management ----------
app.patch('/api/stores/:id/profile', requireRole('STORE_PARTNER', 'ADMIN'), (req, res) => {
  const parsed = z.object({
    name: z.string().min(2).max(80).optional(),
    tagline: z.string().max(140).optional(),
    address: z.string().max(180).optional(),
    deliveryFee: z.number().min(0).max(25).optional(),
    deliveryTimeMin: z.number().int().min(10).max(120).optional(),
    isOpen: z.boolean().optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid store profile update.' });
    return;
  }
  const db = getDb();
  const store = db.storeProfiles.find((s) => s.id === req.params.id);
  if (!store) {
    res.status(404).json({ error: 'Store not found.' });
    return;
  }
  if (req.authUser!.role === 'STORE_PARTNER' && store.ownerUserId !== req.authUser!.sub) {
    res.status(403).json({ error: 'Not authorized to edit this store.' });
    return;
  }
  Object.assign(store, parsed.data);
  saveDb();
  broadcast('store:updated', store);
  res.json({ store });
});

const productUpsertSchema = z.object({
  storeId: z.string().min(1),
  name: z.string().min(2).max(100),
  description: z.string().min(4).max(360),
  unitLabel: z.string().min(1).max(40),
  price: z.number().positive().max(10000),
  mrp: z.number().positive().max(10000).optional(),
  stockQty: z.number().int().min(0).max(5000),
  inStock: z.boolean().default(true),
  isVeg: z.boolean().optional(),
  imageKey: z.enum(['food', 'grocery', 'produce', 'pharmacy', 'electronics', 'beauty', 'fashion', 'parcel', 'shopping']).default('food'),
});

app.post('/api/products', requireRole('STORE_PARTNER', 'ADMIN'), (req, res) => {
  const parsed = productUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product.' });
    return;
  }
  const db = getDb();
  const store = db.storeProfiles.find((s) => s.id === parsed.data.storeId);
  if (!store) {
    res.status(404).json({ error: 'Store not found.' });
    return;
  }
  if (req.authUser!.role === 'STORE_PARTNER' && store.ownerUserId !== req.authUser!.sub) {
    res.status(403).json({ error: 'Not authorized for this store.' });
    return;
  }
  const now = new Date().toISOString();
  const product: Product = {
    id: `prod-${crypto.randomUUID().slice(0, 8)}`,
    storeId: store.id,
    categoryId: store.categoryId,
    name: parsed.data.name.trim(),
    description: parsed.data.description.trim(),
    unitLabel: parsed.data.unitLabel.trim(),
    price: Number(parsed.data.price.toFixed(2)),
    mrp: Number((parsed.data.mrp ?? parsed.data.price).toFixed(2)),
    stockQty: parsed.data.stockQty,
    inStock: parsed.data.inStock && parsed.data.stockQty > 0,
    isVeg: parsed.data.isVeg,
    tags: [],
    rating: 5.0,
    imageKey: parsed.data.imageKey,
    createdAt: now,
    updatedAt: now,
  };
  db.products.unshift(product);
  saveDb();
  broadcast('catalog:updated', { type: 'product:created', product });
  res.status(201).json({ product });
});

app.patch('/api/products/:id', requireRole('STORE_PARTNER', 'ADMIN'), (req, res) => {
  const parsed = z.object({
    name: z.string().min(2).max(100).optional(),
    price: z.number().positive().max(10000).optional(),
    stockQty: z.number().int().min(0).max(5000).optional(),
    inStock: z.boolean().optional(),
    description: z.string().max(360).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid product update.' });
    return;
  }
  const db = getDb();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (req.authUser!.role === 'STORE_PARTNER') {
    const store = db.storeProfiles.find((s) => s.id === product.storeId);
    if (!store || store.ownerUserId !== req.authUser!.sub) {
      res.status(403).json({ error: 'Not authorized to modify this product.' });
      return;
    }
  }
  Object.assign(product, parsed.data);
  if (parsed.data.stockQty === 0) product.inStock = false;
  product.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ product });
});

app.delete('/api/products/:id', requireRole('STORE_PARTNER', 'ADMIN'), (req, res) => {
  const db = getDb();
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (req.authUser!.role === 'STORE_PARTNER') {
    const store = db.storeProfiles.find((s) => s.id === db.products[idx].storeId);
    if (!store || store.ownerUserId !== req.authUser!.sub) {
      res.status(403).json({ error: 'Not authorized to delete this product.' });
      return;
    }
  }
  db.products.splice(idx, 1);
  saveDb();
  res.json({ deleted: true });
});

app.get('/api/store/analytics', requireRole('STORE_PARTNER', 'ADMIN'), (req, res) => {
  const db = getDb();
  const myStores =
    req.authUser!.role === 'ADMIN'
      ? db.storeProfiles
      : db.storeProfiles.filter((s) => s.ownerUserId === req.authUser!.sub);
  const storeIds = new Set(myStores.map((s) => s.id));
  const storeOrders = db.orders.filter((o) => storeIds.has(o.storeId));
  const revenue = storeOrders.filter((o) => o.status !== 'REJECTED' && o.status !== 'CANCELLED').reduce((sum, o) => sum + o.subtotal, 0);
  const settlements = db.settlements.filter((s) => s.entityType === 'STORE' && storeIds.has(s.entityId));
  const reviews = db.reviews.filter((r) => storeIds.has(r.storeId));
  res.json({
    stores: myStores,
    totalRevenue: Number(revenue.toFixed(2)),
    totalOrders: storeOrders.length,
    settlements,
    reviews,
    dailySeries: [
      { day: 'Mon', revenue: 420, orders: 14 },
      { day: 'Tue', revenue: 510, orders: 17 },
      { day: 'Wed', revenue: 480, orders: 16 },
      { day: 'Thu', revenue: 640, orders: 21 },
      { day: 'Fri', revenue: 890, orders: 28 },
      { day: 'Sat', revenue: 1020, orders: 32 },
      { day: 'Sun', revenue: Math.round(760 + revenue * 0.2), orders: 24 + storeOrders.length },
    ],
  });
});

// ---------- Delivery Partner Dashboard ----------
app.get('/api/partner/dashboard', requireRole('DELIVERY_PARTNER', 'ADMIN'), (req, res) => {
  const db = getDb();
  const profile =
    db.deliveryPartnerProfiles.find((p) => p.userId === req.authUser!.sub) || db.deliveryPartnerProfiles[0];
  const assignments = db.deliveryAssignments.filter((a) => a.partnerUserId === profile.userId);
  const availableOrders = db.orders.filter((o) => o.status === 'READY_FOR_PICKUP' && !o.partnerId);
  const activeOrders = db.orders.filter(
    (o) =>
      o.partnerId === profile.userId &&
      ['PARTNER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(o.status),
  );
  const history = db.orders.filter((o) => o.partnerId === profile.userId && o.status === 'DELIVERED');
  res.json({
    profile,
    assignments,
    availableOrders,
    activeOrders,
    history,
    earningsSeries: [
      { day: 'Mon', amount: 64 },
      { day: 'Tue', amount: 72 },
      { day: 'Wed', amount: 58 },
      { day: 'Thu', amount: 91 },
      { day: 'Fri', amount: 112 },
      { day: 'Sat', amount: 124 },
      { day: 'Sun', amount: Math.round(profile.todayEarnings) },
    ],
  });
});

app.patch('/api/partner/status', requireRole('DELIVERY_PARTNER', 'ADMIN'), (req, res) => {
  const parsed = z.object({
    isOnline: z.boolean().optional(),
    vehicleType: z.enum(['EV_BIKE', 'SCOOTER', 'BICYCLE', 'MINI_VAN']).optional(),
    vehicleNumber: z.string().min(3).max(24).optional(),
    licenseNumber: z.string().min(4).max(32).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid partner update.' });
    return;
  }
  const db = getDb();
  const profile = db.deliveryPartnerProfiles.find((p) => p.userId === req.authUser!.sub);
  if (!profile) {
    res.status(404).json({ error: 'Partner profile not found.' });
    return;
  }
  Object.assign(profile, parsed.data, { lastUpdatedAt: new Date().toISOString() });
  saveDb();
  broadcast('partner:status', profile);
  res.json({ profile });
});

// ---------- Notifications & Support Tickets ----------
app.get('/api/notifications', requireAuth, (req, res) => {
  const db = getDb();
  const items = db.notifications.filter(
    (n) =>
      n.userId === req.authUser!.sub ||
      n.userId === 'ALL' ||
      (n.roleTarget && n.roleTarget === req.authUser!.role && n.userId === 'ALL'),
  );
  res.json({ notifications: items.slice(0, 40) });
});

app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
  const db = getDb();
  const notif = db.notifications.find((n) => n.id === req.params.id);
  if (notif) {
    notif.isRead = true;
    saveDb();
  }
  res.json({ ok: true });
});

app.get('/api/support-tickets', requireAuth, (req, res) => {
  const db = getDb();
  const tickets =
    req.authUser!.role === 'ADMIN'
      ? db.supportTickets
      : db.supportTickets.filter((t) => t.userId === req.authUser!.sub);
  res.json({ tickets });
});

app.post('/api/support-tickets', requireAuth, (req, res) => {
  const parsed = z.object({
    subject: z.string().min(4).max(120),
    category: z.enum(['ORDER', 'PAYMENT', 'DELIVERY', 'ACCOUNT', 'EMERGENCY']),
    message: z.string().min(4).max(500),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid support message.' });
    return;
  }
  const db = getDb();
  const now = new Date().toISOString();
  const ticket = {
    id: `tkt-${crypto.randomUUID().slice(0, 8)}`,
    ticketNumber: `SUP-${crypto.randomInt(2100, 9999)}`,
    userId: req.authUser!.sub,
    userName: req.authUser!.name,
    userRole: req.authUser!.role,
    subject: parsed.data.subject.trim(),
    category: parsed.data.category,
    status: 'OPEN' as const,
    messages: [{ sender: 'USER' as const, text: parsed.data.message.trim(), createdAt: now }],
    createdAt: now,
    updatedAt: now,
  };
  db.supportTickets.unshift(ticket);
  saveDb();
  res.status(201).json({ ticket });
});

app.post('/api/support-tickets/:id/reply', requireRole('ADMIN'), (req, res) => {
  const parsed = z.object({
    text: z.string().min(2).max(500),
    status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Reply text required.' });
    return;
  }
  const db = getDb();
  const ticket = db.supportTickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  ticket.messages.push({ sender: 'ADMIN', text: parsed.data.text.trim(), createdAt: new Date().toISOString() });
  if (parsed.data.status) ticket.status = parsed.data.status;
  ticket.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ ticket });
});

// ---------- Admin Dashboard APIs ----------
app.get('/api/admin/overview', requireRole('ADMIN'), (_req, res) => {
  const db = getDb();
  const gmv = db.orders
    .filter((o) => !['REJECTED', 'CANCELLED'].includes(o.status))
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const commissionRevenue = Number(((gmv * db.settings.platformCommissionRate) / 100).toFixed(2));
  const activeDeliveries = db.orders.filter((o) =>
    ['PARTNER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(o.status),
  );
  res.json({
    kpis: {
      totalGmv: Number(gmv.toFixed(2)),
      commissionRevenue,
      totalOrders: db.orders.length,
      activeOrders: db.orders.filter((o) => !['DELIVERED', 'REJECTED', 'CANCELLED', 'REFUNDED'].includes(o.status)).length,
      totalCustomers: db.users.filter((u) => u.role === 'CUSTOMER').length,
      verifiedStores: db.storeProfiles.filter((s) => s.verificationStatus === 'VERIFIED').length,
      pendingVerifications:
        db.storeProfiles.filter((s) => s.verificationStatus === 'PENDING').length +
        db.deliveryPartnerProfiles.filter((p) => p.verificationStatus === 'PENDING').length,
      onlinePartners: db.deliveryPartnerProfiles.filter((p) => p.isOnline).length,
    },
    customers: db.users.filter((u) => u.role === 'CUSTOMER').map(sanitizeUser),
    stores: db.storeProfiles,
    partners: db.deliveryPartnerProfiles,
    categories: db.categories,
    products: db.products,
    orders: db.orders,
    activeDeliveries,
    payments: db.payments,
    coupons: db.coupons,
    refunds: db.refunds,
    tickets: db.supportTickets,
    settlements: db.settlements,
    settings: db.settings,
    revenueSeries: [
      { label: 'Jul', gmv: 12400, commission: 1612 },
      { label: 'Aug', gmv: 15800, commission: 2054 },
      { label: 'Sep', gmv: 19200, commission: 2496 },
      { label: 'Oct', gmv: 22900, commission: 2977 },
      { label: 'Nov', gmv: 28400, commission: 3692 },
      { label: 'Dec', gmv: Math.round(31200 + gmv), commission: Math.round(4056 + commissionRevenue) },
    ],
    categoryMix: db.categories.map((c) => ({
      name: c.name,
      stores: db.storeProfiles.filter((s) => s.categoryId === c.id).length,
      products: db.products.filter((p) => p.categoryId === c.id).length,
    })),
  });
});

app.patch('/api/admin/stores/:id/verify', requireRole('ADMIN'), (req, res) => {
  const parsed = z.object({ status: z.enum(['VERIFIED', 'PENDING', 'SUSPENDED', 'REJECTED']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification status.' });
    return;
  }
  const db = getDb();
  const store = db.storeProfiles.find((s) => s.id === req.params.id);
  if (!store) {
    res.status(404).json({ error: 'Store not found.' });
    return;
  }
  store.verificationStatus = parsed.data.status;
  saveDb();
  broadcast('store:updated', store);
  res.json({ store });
});

app.patch('/api/admin/partners/:id/verify', requireRole('ADMIN'), (req, res) => {
  const parsed = z.object({ status: z.enum(['VERIFIED', 'PENDING', 'SUSPENDED', 'REJECTED']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  const db = getDb();
  const partner = db.deliveryPartnerProfiles.find((p) => p.userId === req.params.id);
  if (!partner) {
    res.status(404).json({ error: 'Partner not found.' });
    return;
  }
  partner.verificationStatus = parsed.data.status;
  saveDb();
  broadcast('partner:status', partner);
  res.json({ partner });
});

app.post('/api/admin/coupons', requireRole('ADMIN'), (req, res) => {
  const parsed = z.object({
    code: z.string().min(3).max(20),
    title: z.string().min(3).max(80),
    description: z.string().max(160),
    discountType: z.enum(['PERCENT', 'FLAT']),
    discountValue: z.number().positive().max(5000),
    minOrder: z.number().min(0).max(25000),
    maxDiscount: z.number().positive().max(10000),
    expiresAt: z.string().min(4),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid coupon.' });
    return;
  }
  const db = getDb();
  const code = parsed.data.code.trim().toUpperCase();
  if (db.coupons.some((c) => c.code === code)) {
    res.status(409).json({ error: 'Coupon code already exists.' });
    return;
  }
  const coupon = {
    id: `cpn-${crypto.randomUUID().slice(0, 6)}`,
    ...parsed.data,
    code,
    isActive: true,
    usageCount: 0,
  };
  db.coupons.unshift(coupon);
  saveDb();
  res.status(201).json({ coupon });
});

app.patch('/api/admin/coupons/:id', requireRole('ADMIN'), (req, res) => {
  const db = getDb();
  const coupon = db.coupons.find((c) => c.id === req.params.id);
  if (!coupon) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  coupon.isActive = !coupon.isActive;
  saveDb();
  res.json({ coupon });
});

app.patch('/api/admin/refunds/:id', requireRole('ADMIN'), (req, res) => {
  const parsed = z.object({ status: z.enum(['APPROVED', 'REJECTED', 'PROCESSED']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid refund status.' });
    return;
  }
  const db = getDb();
  const refund = db.refunds.find((r) => r.id === req.params.id);
  if (!refund) {
    res.status(404).json({ error: 'Refund not found.' });
    return;
  }
  refund.status = parsed.data.status;
  refund.resolvedAt = new Date().toISOString();
  if (parsed.data.status === 'PROCESSED' || parsed.data.status === 'APPROVED') {
    const order = db.orders.find((o) => o.id === refund.orderId);
    if (order) {
      order.paymentStatus = 'REFUNDED';
      const pay = db.payments.find((p) => p.orderId === order.id);
      if (pay) pay.status = 'REFUNDED';
      broadcast('order:updated', order);
    }
  }
  saveDb();
  res.json({ refund });
});

app.patch('/api/admin/settings', requireRole('ADMIN'), (req, res) => {
  const parsed = z.object({
    platformCommissionRate: z.number().min(1).max(40).optional(),
    baseDeliveryFee: z.number().min(0).max(500).optional(),
    freeDeliveryThreshold: z.number().min(0).max(5000).optional(),
    taxRatePercent: z.number().min(0).max(30).optional(),
    platformFeeFlat: z.number().min(0).max(200).optional(),
    supportPhone: z.string().min(4).max(30).optional(),
    supportEmail: z.string().email().optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid platform settings.' });
    return;
  }
  const db = getDb();
  Object.assign(db.settings, parsed.data);
  saveDb();
  res.json({ settings: db.settings });
});

app.post('/api/admin/notifications/broadcast', requireRole('ADMIN'), (req, res) => {
  const parsed = z.object({
    title: z.string().min(3).max(80),
    message: z.string().min(4).max(240),
    roleTarget: z.enum(['CUSTOMER', 'DELIVERY_PARTNER', 'STORE_PARTNER']).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a title and message.' });
    return;
  }
  pushNotification({
    userId: 'ALL',
    roleTarget: parsed.data.roleTarget,
    title: parsed.data.title.trim(),
    message: parsed.data.message.trim(),
    type: 'PROMO',
  });
  res.status(201).json({ sent: true });
});

// ---------- Customer AI & Smart Features ----------
const aiAssistantSchema = z.object({
  message: z.string().min(1).max(600),
  lang: z.enum(['en', 'ta']).default('en'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(600),
      }),
    )
    .max(8)
    .optional(),
});

app.post('/api/ai/assistant', async (req, res) => {
  const parsed = aiAssistantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a short shopping question.' });
    return;
  }
  try {
    const db = getDb();
    const result = await runShoppingAssistant({
      message: parsed.data.message.trim(),
      lang: parsed.data.lang,
      history: parsed.data.history,
      products: db.products,
      categories: db.categories,
      stores: db.storeProfiles,
    });
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach KIKO AI right now.';
    const status = msg.includes('not configured') ? 503 : 502;
    res.status(status).json({ error: msg });
  }
});

const visualSearchSchema = z.object({
  imageBase64: z.string().min(100).max(4_500_000),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

app.post('/api/ai/visual-search', express.json({ limit: '5mb' }), async (req, res) => {
  const parsed = visualSearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please upload a valid JPG, PNG, or WebP photo under 3MB.' });
    return;
  }
  try {
    const db = getDb();
    const result = await runVisualProductSearch({
      imageBase64: parsed.data.imageBase64,
      mimeType: parsed.data.mimeType,
      products: db.products,
      categories: db.categories,
      stores: db.storeProfiles,
    });
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to analyze this image right now.';
    const status = msg.includes('not configured') ? 503 : 502;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/orders/:id/refund', requireAuth, (req, res) => {
  const parsed = z.object({
    reason: z.string().min(5).max(300),
    amount: z.number().positive().optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please describe the reason for your return or refund request.' });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.customerId !== req.authUser!.sub && req.authUser!.role !== 'ADMIN') {
    res.status(403).json({ error: 'You can only request refunds for your own orders.' });
    return;
  }
  const existing = db.refunds.find((r) => r.orderId === order.id && r.status === 'REQUESTED');
  if (existing) {
    res.status(409).json({ error: 'A return/refund request is already open for this order.' });
    return;
  }
  const reqAmount = parsed.data.amount ? Math.min(parsed.data.amount, order.totalAmount) : order.totalAmount;
  const refund = {
    id: `ref-${crypto.randomUUID().slice(0, 8)}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerId: order.customerId,
    customerName: order.customerName,
    amount: Number(reqAmount.toFixed(2)),
    reason: parsed.data.reason.trim(),
    status: 'REQUESTED' as const,
    createdAt: new Date().toISOString(),
  };
  db.refunds.unshift(refund);
  saveDb();
  pushNotification({
    userId: order.customerId,
    roleTarget: 'CUSTOMER',
    title: `Return requested · ${order.orderNumber}`,
    message: `Your refund request of ₹${refund.amount} is under review.`,
    type: 'ORDER',
    orderId: order.id,
  });
  res.status(201).json({ refund });
});

app.get('/api/customer/rewards', requireAuth, (req, res) => {
  const db = getDb();
  const userId = req.authUser!.sub;
  let profile = db.customerProfiles.find((c) => c.userId === userId);
  if (!profile) {
    profile = { userId, loyaltyPoints: 50, wishlistProductIds: [], wishlistStoreIds: [] };
    db.customerProfiles.push(profile);
    saveDb();
  }
  const user = db.users.find((u) => u.id === userId);
  const points = profile.loyaltyPoints;
  const tier = points >= 1000 ? 'Gold' : points >= 400 ? 'Silver' : 'Purple';
  const nextTierPoints = points >= 1000 ? 1500 : points >= 400 ? 1000 : 400;
  const baseName = (user?.name || 'KIKO').replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || 'KIKO';
  const referralCode = `KIKO-${baseName}${userId.slice(-2).toUpperCase()}`;
  res.json({ points, tier, nextTierPoints, referralCode });
});

const REWARD_TIERS = [
  { costPoints: 100, discountValue: 50, minOrder: 249 },
  { costPoints: 250, discountValue: 150, minOrder: 499 },
] as const;

app.post('/api/customer/rewards/redeem', requireAuth, (req, res) => {
  const parsed = z.object({
    costPoints: z.number().int(),
    discountValue: z.number().int(),
    minOrder: z.number().int(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reward selection.' });
    return;
  }
  const tier = REWARD_TIERS.find(
    (t) =>
      t.costPoints === parsed.data.costPoints &&
      t.discountValue === parsed.data.discountValue &&
      t.minOrder === parsed.data.minOrder,
  );
  if (!tier) {
    res.status(400).json({ error: 'Selected reward perk is not available.' });
    return;
  }
  const db = getDb();
  const profile = db.customerProfiles.find((c) => c.userId === req.authUser!.sub);
  if (!profile || profile.loyaltyPoints < tier.costPoints) {
    res.status(400).json({ error: 'Not enough KIKO Rewards points for this perk.' });
    return;
  }
  profile.loyaltyPoints -= tier.costPoints;
  const code = `RWD${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const coupon = {
    id: `cpn-${crypto.randomUUID().slice(0, 8)}`,
    code,
    title: `₹${tier.discountValue} Reward Coupon`,
    description: `Unlocked with ${tier.costPoints} KIKO points. Valid on orders above ₹${tier.minOrder}.`,
    discountType: 'FLAT' as const,
    discountValue: tier.discountValue,
    minOrder: tier.minOrder,
    maxDiscount: tier.discountValue,
    isActive: true,
    usageCount: 0,
    expiresAt: '2027-12-31',
  };
  db.coupons.push(coupon);
  saveDb();
  res.status(201).json({ coupon, remainingPoints: profile.loyaltyPoints });
});

// Unknown API routes return clean JSON 404
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

// ---------- Technical SEO: robots.txt, dynamic sitemap.xml & 301 redirects ----------
function getPublicSiteOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  return `${proto.split(',')[0].trim()}://${host.split(',')[0].trim()}`;
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function seoSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const SEO_REDIRECTS: Record<string, string> = {
  '/home': '/',
  '/grocery': '/groceries',
  '/fruits': '/categories/produce',
  '/local': '/local-shopping',
  '/shop': '/stores',
};

app.use((req, res, next) => {
  if (req.method !== 'GET') {
    next();
    return;
  }
  const target = SEO_REDIRECTS[req.path];
  if (target) {
    res.redirect(301, target);
    return;
  }
  if (req.path.length > 1 && req.path.endsWith('/') && !req.path.startsWith('/api/')) {
    res.redirect(301, req.path.replace(/\/+$/, ''));
    return;
  }
  next();
});

app.get('/robots.txt', (req, res) => {
  const origin = getPublicSiteOrigin(req);
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /checkout/',
    'Disallow: /account/',
    'Disallow: /orders/',
    'Disallow: /login',
    'Disallow: /signup',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
  res.type('text/plain').send(body);
});

app.get('/sitemap.xml', (req, res) => {
  const origin = getPublicSiteOrigin(req);
  const db = getDb();
  const today = new Date().toISOString().split('T')[0];

  const entries: { loc: string; changefreq: string; priority: string; lastmod?: string }[] = [
    { loc: `${origin}/`, changefreq: 'daily', priority: '1.0', lastmod: today },
    { loc: `${origin}/food`, changefreq: 'daily', priority: '0.9', lastmod: today },
    { loc: `${origin}/groceries`, changefreq: 'daily', priority: '0.9', lastmod: today },
    { loc: `${origin}/pharmacy`, changefreq: 'daily', priority: '0.8', lastmod: today },
    { loc: `${origin}/electronics`, changefreq: 'weekly', priority: '0.8', lastmod: today },
    { loc: `${origin}/local-shopping`, changefreq: 'weekly', priority: '0.8', lastmod: today },
    { loc: `${origin}/stores`, changefreq: 'daily', priority: '0.8', lastmod: today },
    { loc: `${origin}/about`, changefreq: 'monthly', priority: '0.6', lastmod: today },
    { loc: `${origin}/contact`, changefreq: 'monthly', priority: '0.6', lastmod: today },
  ];

  const seen = new Set(entries.map((e) => e.loc));
  const addUnique = (loc: string, changefreq: string, priority: string) => {
    if (!seen.has(loc)) {
      seen.add(loc);
      entries.push({ loc, changefreq, priority, lastmod: today });
    }
  };

  db.categories
    .filter((c) => c.isActive && c.slug !== 'parcel')
    .forEach((c) => {
      if (['food', 'grocery', 'pharmacy', 'electronics', 'shopping'].includes(c.slug)) return;
      addUnique(`${origin}/categories/${seoSlug(c.slug || c.name)}`, 'weekly', '0.8');
    });

  db.storeProfiles
    .filter((s) => s.slug !== 'kiko-express-hub')
    .forEach((s) => {
      addUnique(`${origin}/stores/${seoSlug(s.slug || s.name)}`, 'weekly', '0.7');
    });

  db.products.forEach((p) => {
    addUnique(`${origin}/products/${seoSlug(p.name)}`, 'weekly', '0.7');
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (e) =>
        `  <url><loc>${escapeXml(e.loc)}</loc><lastmod>${e.lastmod || today}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`,
    ),
    '</urlset>',
  ].join('\n');

  res.type('application/xml').send(xml);
});

async function start() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(503).send('Application build missing.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KIKO platform listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start KIKO server:', err);
  process.exit(1);
});
