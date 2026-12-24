export type UserRole = 'CUSTOMER' | 'DELIVERY_PARTNER' | 'STORE_PARTNER' | 'ADMIN';

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';

export type OrderStatus =
  | 'PLACED'
  | 'STORE_ACCEPTED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'PARTNER_ASSIGNED'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type PaymentMethod = 'UPI' | 'CARD' | 'WALLET' | 'COD';

export type AppSurface = 'customer' | 'delivery' | 'store' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerProfile {
  userId: string;
  loyaltyPoints: number;
  wishlistProductIds: string[];
  wishlistStoreIds: string[];
  defaultAddressId?: string;
}

export interface DeliveryPartnerProfile {
  userId: string;
  name: string;
  phone: string;
  vehicleType: 'EV_BIKE' | 'SCOOTER' | 'BICYCLE' | 'MINI_VAN';
  vehicleNumber: string;
  licenseNumber: string;
  verificationStatus: VerificationStatus;
  isOnline: boolean;
  rating: number;
  completedDeliveries: number;
  todayEarnings: number;
  monthEarnings: number;
  currentLat: number;
  currentLng: number;
  lastUpdatedAt: string;
}

export interface StoreProfile {
  id: string;
  ownerUserId: string;
  name: string;
  slug: string;
  categoryId: string;
  tagline: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  imageKey: 'food' | 'grocery' | 'produce' | 'pharmacy' | 'electronics' | 'beauty' | 'fashion' | 'parcel' | 'shopping' | 'home' | 'pets' | 'gifts' | 'books' | 'hero';
  rating: number;
  reviewCount: number;
  deliveryTimeMin: number;
  deliveryFee: number;
  minOrder: number;
  isOpen: boolean;
  verificationStatus: VerificationStatus;
  commissionRate: number;
  createdAt: string;
}

export interface Address {
  id: string;
  userId: string;
  label: string; // Home, Work, Studio
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  postalCode: string;
  lat: number;
  lng: number;
  isDefault: boolean;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageKey: 'food' | 'grocery' | 'produce' | 'pharmacy' | 'electronics' | 'beauty' | 'fashion' | 'parcel' | 'shopping' | 'home' | 'pets' | 'gifts' | 'books';
  deliveryEta: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductImage {
  id: string;
  productId: string;
  imageKey: 'food' | 'grocery' | 'produce' | 'pharmacy' | 'electronics' | 'beauty' | 'fashion' | 'parcel' | 'shopping' | 'home' | 'pets' | 'gifts' | 'books' | 'hero';
  altText: string;
  isPrimary: boolean;
}

export interface Product {
  id: string;
  storeId: string;
  categoryId: string;
  name: string;
  description: string;
  unitLabel: string;
  price: number;
  mrp: number;
  stockQty: number;
  inStock: boolean;
  isVeg?: boolean;
  isFeatured?: boolean;
  tags: string[];
  rating: number;
  imageKey: 'food' | 'grocery' | 'produce' | 'pharmacy' | 'electronics' | 'beauty' | 'fashion' | 'parcel' | 'shopping' | 'home' | 'pets' | 'gifts' | 'books' | 'hero';
  variants?: { label: string; priceDelta: number }[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  unitLabel: string;
  variantLabel?: string;
  unitPrice: number;
  quantity: number;
  imageKey: Product['imageKey'];
}

export interface Cart {
  userId: string;
  storeId: string | null;
  storeName: string | null;
  items: CartItem[];
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  unitLabel: string;
  variantLabel?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusHistoryEntry {
  id: string;
  orderId: string;
  status: OrderStatus;
  note: string;
  actorRole: UserRole | 'SYSTEM';
  createdAt: string;
}

export interface LocationUpdate {
  id: string;
  orderId: string;
  partnerUserId: string;
  lat: number;
  lng: number;
  progress: number; // 0..100 from store to customer
  etaMinutes: number;
  createdAt: string;
}

export interface Payment {
  id: string;
  orderId: string;
  orderNumber?: string;
  userId: string;
  customerName?: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  currency?: string;
  gatewayRef: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  idempotencyKey?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryAssignment {
  id: string;
  orderId: string;
  partnerUserId: string;
  partnerName: string;
  partnerPhone: string;
  vehicleLabel: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'PICKED_UP' | 'COMPLETED';
  payoutAmount: number;
  distanceKm: number;
  assignedAt: string;
  acceptedAt?: string;
  pickedUpAt?: string;
  completedAt?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  orderType: 'STANDARD' | 'PARCEL';
  customerId: string;
  customerName: string;
  customerPhone: string;
  storeId: string;
  storeName: string;
  storeAddress: string;
  storeLat: number;
  storeLng: number;
  deliveryAddress: {
    label: string;
    line1: string;
    city: string;
    postalCode: string;
    lat: number;
    lng: number;
  };
  parcelMeta?: {
    packageType: 'DOCUMENT' | 'PARCEL' | 'FRAGILE' | 'ELECTRONICS';
    weightKg: number;
    pickupContact: string;
    pickupAddress: string;
    notes: string;
  };
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  couponCode?: string;
  platformFee: number;
  taxAmount: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  deliveryOtp: string;
  instructions?: string;
  estimatedMinutes: number;
  partnerId?: string;
  partnerName?: string;
  partnerPhone?: string;
  partnerVehicle?: string;
  partnerLat?: number;
  partnerLng?: number;
  routeProgress: number; // 0..100
  createdAt: string;
  updatedAt: string;
  ratingSubmitted?: boolean;
  history: OrderStatusHistoryEntry[];
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrder: number;
  maxDiscount: number;
  isActive: boolean;
  usageCount: number;
  expiresAt: string;
}

export interface Review {
  id: string;
  orderId: string;
  storeId: string;
  storeName: string;
  partnerId?: string;
  customerId: string;
  customerName: string;
  storeRating: number;
  deliveryRating: number;
  comment: string;
  createdAt: string;
}

export interface Refund {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  reason: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'PROCESSED';
  createdAt: string;
  resolvedAt?: string;
}

export interface AppNotification {
  id: string;
  userId: string; // specific user id or 'ALL' or role target
  roleTarget?: UserRole;
  title: string;
  message: string;
  type: 'ORDER' | 'DELIVERY' | 'PROMO' | 'SYSTEM';
  isRead: boolean;
  orderId?: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  subject: string;
  category: 'ORDER' | 'PAYMENT' | 'DELIVERY' | 'ACCOUNT' | 'EMERGENCY';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  messages: { sender: 'USER' | 'ADMIN'; text: string; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface Settlement {
  id: string;
  entityType: 'STORE' | 'PARTNER';
  entityId: string;
  entityName: string;
  periodLabel: string;
  grossAmount: number;
  commissionAmount: number;
  netPayout: number;
  status: 'PENDING' | 'PAID';
  paidAt?: string;
  createdAt: string;
}

export interface PlatformSettings {
  platformCommissionRate: number;
  baseDeliveryFee: number;
  freeDeliveryThreshold: number;
  taxRatePercent: number;
  platformFeeFlat: number;
  supportPhone: string;
  supportEmail: string;
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; step: number; tone: 'neutral' | 'accent' | 'success' | 'danger' }> = {
  PLACED: { label: 'Order placed', step: 1, tone: 'accent' },
  STORE_ACCEPTED: { label: 'Accepted by store', step: 2, tone: 'accent' },
  PREPARING: { label: 'Preparing order', step: 3, tone: 'accent' },
  READY_FOR_PICKUP: { label: 'Ready for pickup', step: 4, tone: 'accent' },
  PARTNER_ASSIGNED: { label: 'Partner assigned', step: 4, tone: 'accent' },
  PICKED_UP: { label: 'Picked up', step: 5, tone: 'accent' },
  OUT_FOR_DELIVERY: { label: 'On the way', step: 6, tone: 'accent' },
  DELIVERED: { label: 'Delivered', step: 7, tone: 'success' },
  REJECTED: { label: 'Rejected by store', step: 0, tone: 'danger' },
  CANCELLED: { label: 'Cancelled', step: 0, tone: 'danger' },
  REFUNDED: { label: 'Refunded', step: 0, tone: 'neutral' },
};

export function formatMoney(amount: number): string {
  const hasDecimals = Math.abs(amount % 1) > 0.004;
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })}`;
}
