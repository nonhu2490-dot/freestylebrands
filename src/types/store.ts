export enum OrderStatus {
  PENDENTE = 'pendente',
  PAGO = 'pago',
  ENVIADO = 'enviado',
  ENTREGUE = 'entregue',
  CANCELADO = 'cancelado',
}

export enum DiscountType {
  PERCENTAGE = 'percentage',
  FIXED = 'fixed',
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  price: number;
  promoPrice: number | null;
  description: string;
  categoryId: string;
  categoryName: string;
  images: string[];
  sizes: string[];
  colors: string[];
  stock: number;
  active: boolean;
  featured: boolean;
  bestseller: boolean;
  isNew: boolean;
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  order: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  imageUrl: string;
  active: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: DiscountType | 'percentage' | 'fixed';
  discountValue: number;
  minOrderValue: number;
  active: boolean;
  expiresAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  image: string;
  price: number;
  size: string;
  color: string;
  quantity: number;
  maxStock: number;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail?: string;
  customerName: string;
  customerWhatsapp: string;
  cep: string;
  state: string;
  city: string;
  neighborhood: string;
  street: string;
  number: string;
  complement?: string;
  items: OrderItem[];
  subtotal: number;
  shippingCost: number;
  shippingService: string;
  discount: number;
  couponCode?: string;
  total: number;
  status: OrderStatus | 'pendente' | 'pago' | 'enviado' | 'entregue' | 'cancelado';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerProfile {
  uid: string;
  fullName: string;
  email: string;
  whatsapp?: string;
  cep?: string;
  state?: string;
  city?: string;
  neighborhood?: string;
  street?: string;
  number?: string;
  complement?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreLocation {
  name: string;
  city: string;
  address: string;
  hours: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  concept: string;
  storyText: string;
  whatsappNumber: string;
  instagramUrl: string;
  contactEmail: string;
  locations: StoreLocation[];
  shippingOriginCep: string;
  shippingEnabledServices: string[];
  freeShippingThreshold: number;
  defaultFlatShipping: number;
  correiosConfigured: boolean;
  melhorenvioConfigured: boolean;
  jadlogConfigured: boolean;
  seoTitle?: string;
  seoDescription?: string;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  name: string;
  role: 'owner' | 'admin';
  createdAt?: unknown;
}

export interface AdminSecrets {
  correiosContrato?: string;
  melhorEnvioClientId?: string;
  jadlogConta?: string;
  updatedAt?: unknown;
}

export interface ShippingQuote {
  id: string;
  name: string;
  carrier: string;
  price: number;
  deadline: string;
  isLiveCarrier: boolean;
}

export type AppRoute =
  | 'home'
  | 'catalogo'
  | 'novidades'
  | 'mais-vendidos'
  | 'promocoes'
  | 'checkout'
  | 'minha-conta'
  | 'contato'
  | 'admin'
  | 'admin-setup';
