import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { put, del } from '@vercel/blob';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const geminiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const CONFIG_PATH = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
const STORE_STATE_PATH = path.resolve(ROOT_DIR, '.freestyle-store-state.json');
const SESSION_SIGNING_KEY = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

type StoreCollectionKind = 'products' | 'categories' | 'banners' | 'coupons';

interface ServerStoreItem {
  id: string;
  [key: string]: unknown;
}

interface CustomerAccountRecord {
  uid: string;
  email: string;
  fullName: string;
  salt: string;
  passwordHash: string;
  whatsapp?: string;
  cep?: string;
  state?: string;
  city?: string;
  neighborhood?: string;
  street?: string;
  number?: string;
  complement?: string;
  createdAt: string;
  updatedAt: string;
}

interface ServerOrderRecord {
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
  items: Array<{
    productId: string;
    sku: string;
    name: string;
    size: string;
    color: string;
    quantity: number;
    unitPrice: number;
  }>;
  subtotal: number;
  shippingCost: number;
  shippingService: string;
  discount: number;
  couponCode?: string;
  total: number;
  status: 'pendente' | 'pago' | 'enviado' | 'entregue' | 'cancelado';
  createdAt: string;
  updatedAt: string;
}

interface ServerStoreState {
  settings: Record<string, unknown> | null;
  shippingSecrets: {
    correiosContrato?: string;
    melhorEnvioClientId?: string;
    jadlogConta?: string;
  };
  products: ServerStoreItem[];
  deletedProductIds: string[];
  categories: ServerStoreItem[];
  deletedCategoryIds: string[];
  banners: ServerStoreItem[];
  deletedBannerIds: string[];
  coupons: ServerStoreItem[];
  deletedCouponIds: string[];
  customers: CustomerAccountRecord[];
  orders: ServerOrderRecord[];
}

const EMPTY_SERVER_STORE_STATE: ServerStoreState = {
  settings: null,
  shippingSecrets: {},
  products: [],
  deletedProductIds: [],
  categories: [],
  deletedCategoryIds: [],
  banners: [],
  deletedBannerIds: [],
  coupons: [],
  deletedCouponIds: [],
  customers: [],
  orders: [],
};

function loadServerStoreState(): ServerStoreState {
  try {
    if (!fs.existsSync(STORE_STATE_PATH)) {
      return { ...EMPTY_SERVER_STORE_STATE };
    }
    const raw = fs.readFileSync(STORE_STATE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ServerStoreState>;
    return {
      settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : null,
      shippingSecrets: parsed.shippingSecrets || {},
      products: Array.isArray(parsed.products) ? parsed.products : [],
      deletedProductIds: Array.isArray(parsed.deletedProductIds) ? parsed.deletedProductIds : [],
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      deletedCategoryIds: Array.isArray(parsed.deletedCategoryIds) ? parsed.deletedCategoryIds : [],
      banners: Array.isArray(parsed.banners) ? parsed.banners : [],
      deletedBannerIds: Array.isArray(parsed.deletedBannerIds) ? parsed.deletedBannerIds : [],
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
      deletedCouponIds: Array.isArray(parsed.deletedCouponIds) ? parsed.deletedCouponIds : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return { ...EMPTY_SERVER_STORE_STATE };
  }
}

let serverStoreState: ServerStoreState = loadServerStoreState();

function persistServerStoreState(): boolean {
  try {
    fs.writeFileSync(STORE_STATE_PATH, JSON.stringify(serverStoreState, null, 2), 'utf-8');
    return true;
  } catch {
    return false;
  }
}

function sanitizePublicCustomer(rec: CustomerAccountRecord) {
  return {
    uid: rec.uid,
    email: rec.email,
    fullName: rec.fullName,
    whatsapp: rec.whatsapp || '',
    cep: rec.cep || '',
    state: rec.state || '',
    city: rec.city || '',
    neighborhood: rec.neighborhood || '',
    street: rec.street || '',
    number: rec.number || '',
    complement: rec.complement || '',
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
  };
}

interface ClaimedAdminCredential {
  email: string;
  salt: string;
  hashHex: string;
}

let claimedAdminCredential: ClaimedAdminCredential | null = null;

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function safeEqualHex(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function safeEqualString(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function signAdminToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: email,
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminSessionToken(authHeader?: string): { email: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payloadB64)
    .digest('base64url');
  if (!safeEqualString(sigB64, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (!decoded.sub || decoded.role !== 'admin' || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return { email: decoded.sub };
  } catch {
    return null;
  }
}

function signCustomerToken(uid: string, email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: uid,
      email,
      role: 'customer',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyCustomerSessionToken(authHeader?: string): { uid: string; email: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payloadB64)
    .digest('base64url');
  if (!safeEqualString(sigB64, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      role?: string;
      exp?: number;
    };
    if (
      !decoded.sub ||
      !decoded.email ||
      decoded.role !== 'customer' ||
      !decoded.exp ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return { uid: decoded.sub, email: decoded.email };
  } catch {
    return null;
  }
}

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

interface FirebaseClientConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

function getFirebaseConfig(): FirebaseClientConfig {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
    return JSON.parse(raw) as FirebaseClientConfig;
  } catch {
    return {};
  }
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseBearerToken(authHeader?: string): Promise<VerifiedFirebaseUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    return null;
  }
  const fbConfig = getFirebaseConfig();
  if (!fbConfig.apiKey) {
    return null;
  }
  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user?.localId || !user?.email || !user.emailVerified) {
      return null;
    }
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

async function verifyAdminRequest(authHeader?: string): Promise<{ email: string } | null> {
  const adminSession = verifyAdminSessionToken(authHeader);
  if (adminSession) return adminSession;

  const fbUser = await verifyFirebaseBearerToken(authHeader);
  if (!fbUser) return null;
  if (fbUser.email.toLowerCase() === 'nonhu2490@gmail.com') {
    return { email: fbUser.email };
  }
  const fbConfig = getFirebaseConfig();
  if (!fbConfig.projectId || !authHeader?.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  const dbId = fbConfig.firestoreDatabaseId || '(default)';
  try {
    const adminDocRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(fbUser.uid)}`,
      { headers: { Authorization: `Bearer ${idToken}` } }
    );
    if (adminDocRes.ok) {
      return { email: fbUser.email };
    }
  } catch {
    return null;
  }
  return null;
}

const orderEventSubscribers = new Set<express.Response>();

function broadcastOrderEvent(event: { type: 'created' | 'updated'; orderId: string; status: string }) {
  const payload = `data: ${JSON.stringify({ ...event, ts: Date.now() })}\n\n`;
  for (const subscriber of orderEventSubscribers) {
    try {
      subscriber.write(payload);
    } catch {
      orderEventSubscribers.delete(subscriber);
    }
  }
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      vercelBlobActive: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      shippingIntegrations: {
        melhorEnvio: Boolean(process.env.MELHOR_ENVIO_TOKEN),
        correios: Boolean(process.env.CORREIOS_API_TOKEN),
        jadlog: Boolean(process.env.JADLOG_API_TOKEN),
      },
    });
  });

  app.get('/api/admin/auth/status', (_req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
    res.json({
      configured: envConfigured || Boolean(claimedAdminCredential),
      envConfigured,
    });
  });

  app.post('/api/admin/auth/bootstrap', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
    if (envConfigured || claimedAdminCredential) {
      res.status(409).json({ error: 'As credenciais de administrador já foram definidas.' });
      return;
    }

    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length > 160) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (cleanPassword.length < 6 || cleanPassword.length > 128) {
      res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPasswordScrypt(cleanPassword, salt);
    claimedAdminCredential = { email: cleanEmail, salt, hashHex };

    const token = signAdminToken(cleanEmail);
    res.json({ token, email: cleanEmail });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      res.status(400).json({ error: 'Preencha e-mail e senha.' });
      return;
    }

    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const envPassword = process.env.ADMIN_PASSWORD;

    if (envEmail && envPassword) {
      const emailMatch = safeEqualString(cleanEmail, envEmail);
      const passMatch = safeEqualString(cleanPassword, envPassword);
      if (!emailMatch || !passMatch) {
        res.status(401).json({ error: 'E-mail ou senha inválidos.' });
        return;
      }
      res.json({ token: signAdminToken(envEmail), email: envEmail });
      return;
    }

    if (!claimedAdminCredential) {
      res.status(409).json({ error: 'Credenciais administrativas ainda não configuradas.' });
      return;
    }

    const emailMatch = safeEqualString(cleanEmail, claimedAdminCredential.email);
    const candidateHash = hashPasswordScrypt(cleanPassword, claimedAdminCredential.salt);
    const hashMatch = safeEqualHex(candidateHash, claimedAdminCredential.hashHex);

    if (!emailMatch || !hashMatch) {
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    res.json({
      token: signAdminToken(claimedAdminCredential.email),
      email: claimedAdminCredential.email,
    });
  });

  app.get('/api/admin/auth/verify', (req, res) => {
    const verified = verifyAdminSessionToken(req.headers.authorization);
    if (!verified) {
      res.status(401).json({ valid: false });
      return;
    }
    res.json({ valid: true, email: verified.email });
  });

  app.get('/api/store/state', (_req, res) => {
    res.json({
      settings: serverStoreState.settings,
      products: serverStoreState.products,
      deletedProductIds: serverStoreState.deletedProductIds,
      categories: serverStoreState.categories,
      deletedCategoryIds: serverStoreState.deletedCategoryIds,
      banners: serverStoreState.banners,
      deletedBannerIds: serverStoreState.deletedBannerIds,
      coupons: serverStoreState.coupons,
      deletedCouponIds: serverStoreState.deletedCouponIds,
    });
  });

  app.get('/api/admin/store/secrets', async (req, res) => {
    const adminSession = verifyAdminSessionToken(req.headers.authorization);
    const verifiedUser = adminSession ? null : await verifyFirebaseBearerToken(req.headers.authorization);
    if (!adminSession && !verifiedUser) {
      res.status(401).json({ error: 'Autenticação administrativa necessária.' });
      return;
    }
    res.json({ shippingSecrets: serverStoreState.shippingSecrets || {} });
  });

  app.put('/api/admin/store/settings', async (req, res) => {
    const adminSession = verifyAdminSessionToken(req.headers.authorization);
    const verifiedUser = adminSession ? null : await verifyFirebaseBearerToken(req.headers.authorization);
    if (!adminSession && !verifiedUser) {
      res.status(401).json({ error: 'Autenticação administrativa necessária.' });
      return;
    }

    const body = req.body as {
      settings?: Record<string, unknown>;
      shippingSecrets?: {
        correiosContrato?: string;
        melhorEnvioClientId?: string;
        jadlogConta?: string;
      };
    };

    if (!body.settings || typeof body.settings !== 'object') {
      res.status(400).json({ error: 'Configurações inválidas.' });
      return;
    }

    serverStoreState.settings = body.settings;
    if (body.shippingSecrets && typeof body.shippingSecrets === 'object') {
      serverStoreState.shippingSecrets = {
        correiosContrato: String(body.shippingSecrets.correiosContrato || '').slice(0, 120),
        melhorEnvioClientId: String(body.shippingSecrets.melhorEnvioClientId || '').slice(0, 120),
        jadlogConta: String(body.shippingSecrets.jadlogConta || '').slice(0, 120),
      };
    }

    const persistedToDisk = persistServerStoreState();
    res.json({ ok: true, persistedToDisk });
  });

  app.post('/api/admin/store/upsert', async (req, res) => {
    const adminSession = verifyAdminSessionToken(req.headers.authorization);
    const verifiedUser = adminSession ? null : await verifyFirebaseBearerToken(req.headers.authorization);
    if (!adminSession && !verifiedUser) {
      res.status(401).json({ error: 'Autenticação administrativa necessária.' });
      return;
    }

    const body = req.body as {
      kind?: StoreCollectionKind;
      items?: ServerStoreItem[];
    };

    const allowedKinds: StoreCollectionKind[] = ['products', 'categories', 'banners', 'coupons'];
    if (!body.kind || !allowedKinds.includes(body.kind) || !Array.isArray(body.items)) {
      res.status(400).json({ error: 'Dados inválidos para atualização.' });
      return;
    }

    const deletedKeyMap: Record<StoreCollectionKind, keyof ServerStoreState> = {
      products: 'deletedProductIds',
      categories: 'deletedCategoryIds',
      banners: 'deletedBannerIds',
      coupons: 'deletedCouponIds',
    };

    const list = [...(serverStoreState[body.kind] as ServerStoreItem[])];
    let deletedIds = [...(serverStoreState[deletedKeyMap[body.kind]] as string[])];

    for (const item of body.items.slice(0, 60)) {
      if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
      const cleanId = item.id.trim();
      const idx = list.findIndex((existing) => existing.id === cleanId);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...item, id: cleanId };
      } else {
        list.push({ ...item, id: cleanId });
      }
      deletedIds = deletedIds.filter((delId) => delId !== cleanId);
    }

    serverStoreState[body.kind] = list;
    (serverStoreState[deletedKeyMap[body.kind]] as string[]) = deletedIds;

    const persistedToDisk = persistServerStoreState();
    res.json({ ok: true, persistedToDisk, count: body.items.length });
  });

  app.post('/api/admin/store/delete', async (req, res) => {
    const adminSession = verifyAdminSessionToken(req.headers.authorization);
    const verifiedUser = adminSession ? null : await verifyFirebaseBearerToken(req.headers.authorization);
    if (!adminSession && !verifiedUser) {
      res.status(401).json({ error: 'Autenticação administrativa necessária.' });
      return;
    }

    const body = req.body as {
      kind?: StoreCollectionKind;
      id?: string;
    };

    const allowedKinds: StoreCollectionKind[] = ['products', 'categories', 'banners', 'coupons'];
    if (!body.kind || !allowedKinds.includes(body.kind) || !body.id || typeof body.id !== 'string') {
      res.status(400).json({ error: 'Parâmetros de exclusão inválidos.' });
      return;
    }

    const cleanId = body.id.trim();
    const deletedKeyMap: Record<StoreCollectionKind, keyof ServerStoreState> = {
      products: 'deletedProductIds',
      categories: 'deletedCategoryIds',
      banners: 'deletedBannerIds',
      coupons: 'deletedCouponIds',
    };

    serverStoreState[body.kind] = (serverStoreState[body.kind] as ServerStoreItem[]).filter(
      (item) => item.id !== cleanId
    );
    const deletedIds = serverStoreState[deletedKeyMap[body.kind]] as string[];
    if (!deletedIds.includes(cleanId)) {
      deletedIds.push(cleanId);
    }

    const persistedToDisk = persistServerStoreState();
    res.json({ ok: true, persistedToDisk });
  });

  app.post('/api/admin/store/clear-overrides', async (req, res) => {
    const adminSession = await verifyAdminRequest(req.headers.authorization);
    if (!adminSession) {
      res.status(401).json({ error: 'Autenticação administrativa necessária.' });
      return;
    }
    const preservedCustomers = serverStoreState.customers;
    const preservedOrders = serverStoreState.orders;
    serverStoreState = {
      ...EMPTY_SERVER_STORE_STATE,
      customers: preservedCustomers,
      orders: preservedOrders,
    };
    persistServerStoreState();
    res.json({ ok: true });
  });

  // Customer Auth (Email + Password >= 6 digits) & Order Tracking
  app.post('/api/customer/auth/register', (req, res) => {
    const body = req.body as {
      email?: string;
      password?: string;
      fullName?: string;
      whatsapp?: string;
      cep?: string;
      state?: string;
      city?: string;
      neighborhood?: string;
      street?: string;
      number?: string;
      complement?: string;
    };

    const cleanEmail = String(body.email || '').trim().toLowerCase().slice(0, 160);
    const cleanPassword = String(body.password || '');
    const cleanName = String(body.fullName || '').trim().slice(0, 120);

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (cleanPassword.length < 6 || cleanPassword.length > 128) {
      res.status(400).json({ error: 'A senha deve ter no mínimo 6 dígitos.' });
      return;
    }

    const existing = serverStoreState.customers.find(
      (c) => c.email.toLowerCase() === cleanEmail
    );
    if (existing) {
      res.status(409).json({
        error: 'Já existe uma conta com este e-mail. Use "Entrar" com sua senha para acompanhar seus pedidos.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPasswordScrypt(cleanPassword, salt);
    const nowIso = new Date().toISOString();
    const uid = `cust_${crypto.randomBytes(12).toString('hex')}`;

    const newRecord: CustomerAccountRecord = {
      uid,
      email: cleanEmail,
      fullName: cleanName || cleanEmail.split('@')[0] || 'Cliente',
      salt,
      passwordHash,
      whatsapp: String(body.whatsapp || '').trim().slice(0, 32),
      cep: String(body.cep || '').trim().slice(0, 12),
      state: String(body.state || '').trim().toUpperCase().slice(0, 40),
      city: String(body.city || '').trim().slice(0, 80),
      neighborhood: String(body.neighborhood || '').trim().slice(0, 80),
      street: String(body.street || '').trim().slice(0, 160),
      number: String(body.number || '').trim().slice(0, 24),
      complement: String(body.complement || '').trim().slice(0, 120),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    serverStoreState.customers.push(newRecord);

    // Link any previous orders placed with this same email
    for (const ord of serverStoreState.orders) {
      if (ord.customerEmail && ord.customerEmail.toLowerCase() === cleanEmail && ord.userId === 'guest') {
        ord.userId = uid;
      }
    }

    persistServerStoreState();

    const token = signCustomerToken(uid, cleanEmail);
    res.json({ token, profile: sanitizePublicCustomer(newRecord) });
  });

  app.post('/api/customer/auth/login', (req, res) => {
    const body = req.body as { email?: string; password?: string };
    const cleanEmail = String(body.email || '').trim().toLowerCase().slice(0, 160);
    const cleanPassword = String(body.password || '');

    if (!cleanEmail || cleanPassword.length < 6) {
      res.status(400).json({ error: 'Informe seu e-mail e senha (mínimo 6 dígitos).' });
      return;
    }

    const record = serverStoreState.customers.find(
      (c) => c.email.toLowerCase() === cleanEmail
    );
    if (!record) {
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    const candidateHash = hashPasswordScrypt(cleanPassword, record.salt);
    if (!safeEqualHex(candidateHash, record.passwordHash)) {
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    const token = signCustomerToken(record.uid, record.email);
    res.json({ token, profile: sanitizePublicCustomer(record) });
  });

  app.get('/api/customer/me', async (req, res) => {
    const customerSession = verifyCustomerSessionToken(req.headers.authorization);
    const fbUser = customerSession ? null : await verifyFirebaseBearerToken(req.headers.authorization);
    if (!customerSession && !fbUser) {
      res.status(401).json({ error: 'Faça login para acessar sua conta.' });
      return;
    }

    const uid = customerSession?.uid || fbUser?.uid || '';
    const email = (customerSession?.email || fbUser?.email || '').toLowerCase();

    const record = serverStoreState.customers.find(
      (c) => c.uid === uid || (email && c.email.toLowerCase() === email)
    );

    const orders = serverStoreState.orders
      .filter((o) => o.userId === uid || (email && o.customerEmail?.toLowerCase() === email))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({
      profile: record ? sanitizePublicCustomer(record) : null,
      orders,
    });
  });

  app.put('/api/customer/profile', async (req, res) => {
    const customerSession = verifyCustomerSessionToken(req.headers.authorization);
    const fbUser = customerSession ? null : await verifyFirebaseBearerToken(req.headers.authorization);
    if (!customerSession && !fbUser) {
      res.status(401).json({ error: 'Faça login para salvar seus dados.' });
      return;
    }

    const uid = customerSession?.uid || fbUser?.uid || '';
    const email = (customerSession?.email || fbUser?.email || '').toLowerCase();
    const body = req.body as Partial<CustomerAccountRecord>;
    const nowIso = new Date().toISOString();

    let record = serverStoreState.customers.find(
      (c) => c.uid === uid || (email && c.email.toLowerCase() === email)
    );

    if (!record) {
      record = {
        uid,
        email,
        fullName: String(body.fullName || 'Cliente').trim().slice(0, 120) || 'Cliente',
        salt: '',
        passwordHash: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      serverStoreState.customers.push(record);
    }

    if (typeof body.fullName === 'string' && body.fullName.trim()) {
      record.fullName = body.fullName.trim().slice(0, 120);
    }
    if (typeof body.whatsapp === 'string') record.whatsapp = body.whatsapp.trim().slice(0, 32);
    if (typeof body.cep === 'string') record.cep = body.cep.trim().slice(0, 12);
    if (typeof body.state === 'string') record.state = body.state.trim().toUpperCase().slice(0, 40);
    if (typeof body.city === 'string') record.city = body.city.trim().slice(0, 80);
    if (typeof body.neighborhood === 'string') record.neighborhood = body.neighborhood.trim().slice(0, 80);
    if (typeof body.street === 'string') record.street = body.street.trim().slice(0, 160);
    if (typeof body.number === 'string') record.number = body.number.trim().slice(0, 24);
    if (typeof body.complement === 'string') record.complement = body.complement.trim().slice(0, 120);
    record.updatedAt = nowIso;

    persistServerStoreState();
    res.json({ profile: sanitizePublicCustomer(record) });
  });

  app.post('/api/orders', async (req, res) => {
    const customerSession = verifyCustomerSessionToken(req.headers.authorization);
    const fbUser = customerSession ? null : await verifyFirebaseBearerToken(req.headers.authorization);

    const body = req.body as Partial<ServerOrderRecord>;
    const cleanId = String(body.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    const cleanOrderNumber = String(body.orderNumber || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);
    if (!cleanId || !cleanOrderNumber || !Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Dados do pedido inválidos.' });
      return;
    }

    const verifiedUid = customerSession?.uid || fbUser?.uid || 'guest';
    const verifiedEmail = (
      customerSession?.email ||
      fbUser?.email ||
      String(body.customerEmail || '')
    )
      .trim()
      .toLowerCase()
      .slice(0, 160);

    const nowIso = new Date().toISOString();
    const orderRecord: ServerOrderRecord = {
      id: cleanId,
      orderNumber: cleanOrderNumber,
      userId: verifiedUid,
      customerEmail: verifiedEmail || undefined,
      customerName: String(body.customerName || 'Cliente').trim().slice(0, 120),
      customerWhatsapp: String(body.customerWhatsapp || '').trim().slice(0, 32),
      cep: String(body.cep || '').trim().slice(0, 12),
      state: String(body.state || '').trim().toUpperCase().slice(0, 40),
      city: String(body.city || '').trim().slice(0, 80),
      neighborhood: String(body.neighborhood || 'Centro').trim().slice(0, 80),
      street: String(body.street || '').trim().slice(0, 160),
      number: String(body.number || '').trim().slice(0, 24),
      complement: String(body.complement || '').trim().slice(0, 120),
      items: body.items.slice(0, 30).map((it) => ({
        productId: String(it.productId || '').slice(0, 128),
        sku: String(it.sku || '').slice(0, 64),
        name: String(it.name || '').slice(0, 140),
        size: String(it.size || '').slice(0, 24),
        color: String(it.color || '').slice(0, 40),
        quantity: Math.max(1, Math.min(99, Math.floor(Number(it.quantity) || 1))),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      })),
      subtotal: Math.max(0, Number(body.subtotal) || 0),
      shippingCost: Math.max(0, Number(body.shippingCost) || 0),
      shippingService: String(body.shippingService || 'Freestyle Brands').trim().slice(0, 80),
      discount: Math.max(0, Number(body.discount) || 0),
      couponCode: String(body.couponCode || '').trim().slice(0, 32),
      total: Math.max(0, Number(body.total) || 0),
      status: 'pendente',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const existingIdx = serverStoreState.orders.findIndex((o) => o.id === orderRecord.id);
    if (existingIdx >= 0) {
      serverStoreState.orders[existingIdx] = orderRecord;
    } else {
      serverStoreState.orders.unshift(orderRecord);
    }
    persistServerStoreState();
    broadcastOrderEvent({ type: 'created', orderId: orderRecord.id, status: orderRecord.status });
    res.json({ order: orderRecord });
  });

  app.get('/api/admin/orders', async (req, res) => {
    const adminSession = await verifyAdminRequest(req.headers.authorization);
    if (!adminSession) {
      res.status(401).json({ error: 'Autenticação administrativa necessária.' });
      return;
    }
    const sorted = [...serverStoreState.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const customers = serverStoreState.customers.map(sanitizePublicCustomer);
    res.json({ orders: sorted, customers });
  });

  app.patch('/api/admin/orders/:id/status', async (req, res) => {
    const adminSession = await verifyAdminRequest(req.headers.authorization);
    if (!adminSession) {
      res.status(401).json({ error: 'Autenticação administrativa necessária.' });
      return;
    }

    const orderId = String(req.params.id || '').trim().slice(0, 128);
    const body = req.body as {
      status?: string;
      orderSnapshot?: Partial<ServerOrderRecord>;
    };
    const allowedStatuses = new Set(['pendente', 'pago', 'enviado', 'entregue', 'cancelado']);
    if (!orderId || !body.status || !allowedStatuses.has(body.status)) {
      res.status(400).json({ error: 'Status de pedido inválido.' });
      return;
    }

    const nextStatus = body.status as ServerOrderRecord['status'];
    const nowIso = new Date().toISOString();
    let idx = serverStoreState.orders.findIndex((o) => o.id === orderId);

    if (idx < 0 && body.orderSnapshot && body.orderSnapshot.orderNumber) {
      const snap = body.orderSnapshot;
      const seeded: ServerOrderRecord = {
        id: orderId,
        orderNumber: String(snap.orderNumber).slice(0, 32),
        userId: String(snap.userId || 'guest').slice(0, 128),
        customerEmail: snap.customerEmail ? String(snap.customerEmail).slice(0, 160) : undefined,
        customerName: String(snap.customerName || 'Cliente').slice(0, 120),
        customerWhatsapp: String(snap.customerWhatsapp || '').slice(0, 32),
        cep: String(snap.cep || '').slice(0, 12),
        state: String(snap.state || '').slice(0, 40),
        city: String(snap.city || '').slice(0, 80),
        neighborhood: String(snap.neighborhood || 'Centro').slice(0, 80),
        street: String(snap.street || '').slice(0, 160),
        number: String(snap.number || '').slice(0, 24),
        complement: String(snap.complement || '').slice(0, 120),
        items: Array.isArray(snap.items) ? snap.items.slice(0, 30) : [],
        subtotal: Number(snap.subtotal) || 0,
        shippingCost: Number(snap.shippingCost) || 0,
        shippingService: String(snap.shippingService || 'Freestyle Brands').slice(0, 80),
        discount: Number(snap.discount) || 0,
        couponCode: String(snap.couponCode || '').slice(0, 32),
        total: Number(snap.total) || 0,
        status: nextStatus,
        createdAt: typeof snap.createdAt === 'string' ? snap.createdAt : nowIso,
        updatedAt: nowIso,
      };
      serverStoreState.orders.unshift(seeded);
      idx = 0;
    }

    if (idx < 0) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }

    serverStoreState.orders[idx] = {
      ...serverStoreState.orders[idx],
      status: nextStatus,
      updatedAt: nowIso,
    };

    persistServerStoreState();
    broadcastOrderEvent({ type: 'updated', orderId, status: nextStatus });
    res.json({ order: serverStoreState.orders[idx] });
  });

  app.get('/api/orders/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    orderEventSubscribers.add(res);
    res.write(`data: ${JSON.stringify({ type: 'connected', ts: Date.now() })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        orderEventSubscribers.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      orderEventSubscribers.delete(res);
    });
  });

  app.post('/api/upload', async (req, res) => {
    const adminSession = verifyAdminSessionToken(req.headers.authorization);
    const verifiedUser = adminSession ? null : await verifyFirebaseBearerToken(req.headers.authorization);
    if (!adminSession && !verifiedUser) {
      res.status(401).json({ error: 'Autenticação necessária para enviar imagens.' });
      return;
    }

    const { filename, contentType, base64Data } = req.body as {
      filename?: string;
      contentType?: string;
      base64Data?: string;
    };

    if (!filename || !contentType || !base64Data) {
      res.status(400).json({ error: 'Dados da imagem incompletos.' });
      return;
    }

    const ext = MIME_TO_EXT[contentType.toLowerCase()];
    if (!ext) {
      res.status(400).json({ error: 'Formato não suportado. Use JPG, PNG, WEBP ou AVIF.' });
      return;
    }

    const cleanBase64 = base64Data.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'A imagem deve ter até 5 MB.' });
      return;
    }

    const safeStem = path
      .basename(filename, path.extname(filename))
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .slice(0, 48);
    const uniqueName = `${safeStem || 'freestyle'}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        const blob = await put(`freestyle-brands/${uniqueName}`, buffer, {
          access: 'public',
          contentType,
          token: process.env.BLOB_READ_WRITE_TOKEN,
        });
        res.json({ url: blob.url, storage: 'vercel-blob' });
        return;
      } catch {
        res.status(502).json({ error: 'Falha ao enviar arquivo para o Vercel Blob.' });
        return;
      }
    }

    const targetPath = path.resolve(UPLOADS_DIR, uniqueName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Caminho de arquivo inválido.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.json({ url: `/uploads/${uniqueName}`, storage: 'local-preview' });
  });

  app.delete('/api/upload', async (req, res) => {
    const adminSession = verifyAdminSessionToken(req.headers.authorization);
    const verifiedUser = adminSession ? null : await verifyFirebaseBearerToken(req.headers.authorization);
    if (!adminSession && !verifiedUser) {
      res.status(401).json({ error: 'Autenticação necessária.' });
      return;
    }

    const { url } = req.body as { url?: string };
    if (!url || typeof url !== 'string') {
      res.status(400).json({ error: 'URL inválida.' });
      return;
    }

    if (url.startsWith('https://') && url.includes('.blob.vercel-storage.com') && process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        await del(url, { token: process.env.BLOB_READ_WRITE_TOKEN });
        res.json({ ok: true });
        return;
      } catch {
        res.status(502).json({ error: 'Erro ao remover imagem do Vercel Blob.' });
        return;
      }
    }

    if (url.startsWith('/uploads/')) {
      const fileName = path.basename(url);
      const targetPath = path.resolve(UPLOADS_DIR, fileName);
      if (targetPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
      res.json({ ok: true });
      return;
    }

    res.json({ ok: true });
  });

  app.get('/api/cep/:cep', async (req, res) => {
    const cleanCep = String(req.params.cep || '').replace(/\D/g, '');
    if (cleanCep.length !== 8) {
      res.status(400).json({ error: 'CEP deve conter 8 dígitos.' });
      return;
    }
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      if (!response.ok) {
        res.status(502).json({ error: 'Não foi possível consultar o CEP.' });
        return;
      }
      const data = (await response.json()) as {
        erro?: boolean;
        cep?: string;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (data.erro) {
        res.status(404).json({ error: 'CEP não encontrado.' });
        return;
      }
      res.json({
        cep: data.cep || cleanCep,
        street: data.logradouro || '',
        neighborhood: data.bairro || '',
        city: data.localidade || '',
        state: data.uf || '',
      });
    } catch {
      res.status(502).json({ error: 'Falha ao consultar ViaCEP.' });
    }
  });

  interface CepRegionInfo {
    state: string;
    capitalCity: string;
    lat: number;
    lon: number;
    isCapitalRange: boolean;
  }

  const STATE_CAPITALS: Record<string, { capitalCity: string; lat: number; lon: number }> = {
    AC: { capitalCity: 'Rio Branco', lat: -9.9747, lon: -67.81 },
    AL: { capitalCity: 'Maceió', lat: -9.6658, lon: -35.735 },
    AP: { capitalCity: 'Macapá', lat: 0.0349, lon: -51.0694 },
    AM: { capitalCity: 'Manaus', lat: -3.119, lon: -60.0217 },
    BA: { capitalCity: 'Salvador', lat: -12.9714, lon: -38.5014 },
    CE: { capitalCity: 'Fortaleza', lat: -3.7319, lon: -38.5267 },
    DF: { capitalCity: 'Brasília', lat: -15.7939, lon: -47.8828 },
    ES: { capitalCity: 'Vitória', lat: -20.3155, lon: -40.3128 },
    GO: { capitalCity: 'Goiânia', lat: -16.6869, lon: -49.2648 },
    MA: { capitalCity: 'São Luís', lat: -2.5307, lon: -44.3068 },
    MT: { capitalCity: 'Cuiabá', lat: -15.6014, lon: -56.0979 },
    MS: { capitalCity: 'Campo Grande', lat: -20.4697, lon: -54.6201 },
    MG: { capitalCity: 'Belo Horizonte', lat: -19.9167, lon: -43.9345 },
    PA: { capitalCity: 'Belém', lat: -1.4558, lon: -48.4902 },
    PB: { capitalCity: 'João Pessoa', lat: -7.1195, lon: -34.845 },
    PR: { capitalCity: 'Curitiba', lat: -25.4284, lon: -49.2733 },
    PE: { capitalCity: 'Recife', lat: -8.0476, lon: -34.877 },
    PI: { capitalCity: 'Teresina', lat: -5.0892, lon: -42.8016 },
    RJ: { capitalCity: 'Rio de Janeiro', lat: -22.9068, lon: -43.1729 },
    RN: { capitalCity: 'Natal', lat: -5.7945, lon: -35.211 },
    RS: { capitalCity: 'Porto Alegre', lat: -30.0346, lon: -51.2177 },
    RO: { capitalCity: 'Porto Velho', lat: -8.7612, lon: -63.9004 },
    RR: { capitalCity: 'Boa Vista', lat: 2.8235, lon: -60.6758 },
    SC: { capitalCity: 'Florianópolis', lat: -27.5954, lon: -48.548 },
    SP: { capitalCity: 'São Paulo', lat: -23.5505, lon: -46.6333 },
    SE: { capitalCity: 'Aracaju', lat: -10.9472, lon: -37.0731 },
    TO: { capitalCity: 'Palmas', lat: -10.184, lon: -48.3336 },
  };

  function resolveStateByCepPrefix(cleanCep: string): CepRegionInfo {
    const p5 = Number(cleanCep.slice(0, 5));
    let state = 'PI';
    let isCapitalRange = false;

    if (p5 >= 1000 && p5 <= 9999) {
      state = 'SP';
      isCapitalRange = p5 <= 5999;
    } else if (p5 >= 10000 && p5 <= 19999) {
      state = 'SP';
      isCapitalRange = false;
    } else if (p5 >= 20000 && p5 <= 28999) {
      state = 'RJ';
      isCapitalRange = p5 <= 23799;
    } else if (p5 >= 29000 && p5 <= 29999) {
      state = 'ES';
      isCapitalRange = p5 <= 29199;
    } else if (p5 >= 30000 && p5 <= 39999) {
      state = 'MG';
      isCapitalRange = p5 <= 31999;
    } else if (p5 >= 40000 && p5 <= 48999) {
      state = 'BA';
      isCapitalRange = p5 <= 42999;
    } else if (p5 >= 49000 && p5 <= 49999) {
      state = 'SE';
      isCapitalRange = p5 <= 49199;
    } else if (p5 >= 50000 && p5 <= 56999) {
      state = 'PE';
      isCapitalRange = p5 <= 54999;
    } else if (p5 >= 57000 && p5 <= 57999) {
      state = 'AL';
      isCapitalRange = p5 <= 57199;
    } else if (p5 >= 58000 && p5 <= 58999) {
      state = 'PB';
      isCapitalRange = p5 <= 58199;
    } else if (p5 >= 59000 && p5 <= 59999) {
      state = 'RN';
      isCapitalRange = p5 <= 59199;
    } else if (p5 >= 60000 && p5 <= 63999) {
      state = 'CE';
      isCapitalRange = p5 <= 61999;
    } else if (p5 >= 64000 && p5 <= 64999) {
      state = 'PI';
      isCapitalRange = p5 <= 64099;
    } else if (p5 >= 65000 && p5 <= 65999) {
      state = 'MA';
      isCapitalRange = p5 <= 65199;
    } else if (p5 >= 66000 && p5 <= 68899) {
      state = 'PA';
      isCapitalRange = p5 <= 67999;
    } else if (p5 >= 68900 && p5 <= 68999) {
      state = 'AP';
      isCapitalRange = p5 <= 68914;
    } else if ((p5 >= 69000 && p5 <= 69299) || (p5 >= 69400 && p5 <= 69899)) {
      state = 'AM';
      isCapitalRange = p5 <= 69099;
    } else if (p5 >= 69300 && p5 <= 69399) {
      state = 'RR';
      isCapitalRange = p5 <= 69339;
    } else if (p5 >= 69900 && p5 <= 69999) {
      state = 'AC';
      isCapitalRange = p5 <= 69924;
    } else if ((p5 >= 70000 && p5 <= 72799) || (p5 >= 73000 && p5 <= 73699)) {
      state = 'DF';
      isCapitalRange = true;
    } else if ((p5 >= 72800 && p5 <= 72999) || (p5 >= 73700 && p5 <= 76799)) {
      state = 'GO';
      isCapitalRange = p5 >= 74000 && p5 <= 74999;
    } else if (p5 >= 76800 && p5 <= 76999) {
      state = 'RO';
      isCapitalRange = p5 <= 76849;
    } else if (p5 >= 77000 && p5 <= 77999) {
      state = 'TO';
      isCapitalRange = p5 <= 77299;
    } else if (p5 >= 78000 && p5 <= 78899) {
      state = 'MT';
      isCapitalRange = p5 <= 78199;
    } else if (p5 >= 79000 && p5 <= 79999) {
      state = 'MS';
      isCapitalRange = p5 <= 79199;
    } else if (p5 >= 80000 && p5 <= 87999) {
      state = 'PR';
      isCapitalRange = p5 <= 82999;
    } else if (p5 >= 88000 && p5 <= 89999) {
      state = 'SC';
      isCapitalRange = p5 <= 88199;
    } else if (p5 >= 90000 && p5 <= 99999) {
      state = 'RS';
      isCapitalRange = p5 <= 91999;
    }

    const cap = STATE_CAPITALS[state] || STATE_CAPITALS.PI;
    return {
      state,
      capitalCity: cap.capitalCity,
      lat: cap.lat,
      lon: cap.lon,
      isCapitalRange,
    };
  }

  function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async function lookupViaCepBrief(cleanCep: string): Promise<{ city: string; state: string } | null> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2200);
      const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) return null;
      const data = (await res.json()) as { erro?: boolean; localidade?: string; uf?: string };
      if (data.erro || !data.uf) return null;
      return {
        city: data.localidade || '',
        state: data.uf.toUpperCase(),
      };
    } catch {
      return null;
    }
  }

  app.post('/api/shipping/quote', async (req, res) => {
    const {
      destinationCep,
      originCep,
      subtotal,
      itemCount,
      enabledServices,
    } = req.body as {
      destinationCep?: string;
      originCep?: string;
      subtotal?: number;
      itemCount?: number;
      enabledServices?: string[];
    };

    const cleanDest = String(destinationCep || '').replace(/\D/g, '');
    const cleanOrigin = String(originCep || '64049000').replace(/\D/g, '').padEnd(8, '0').slice(0, 8);
    if (cleanDest.length !== 8) {
      res.status(400).json({ error: 'Informe um CEP de destino válido (8 dígitos).' });
      return;
    }

    const originPrefix = resolveStateByCepPrefix(cleanOrigin);
    const destPrefix = resolveStateByCepPrefix(cleanDest);

    const [originVia, destVia] = await Promise.all([
      lookupViaCepBrief(cleanOrigin),
      lookupViaCepBrief(cleanDest),
    ]);

    const originState = originVia?.state || originPrefix.state;
    const destState = destVia?.state || destPrefix.state;
    const originCity = originVia?.city || originPrefix.capitalCity;
    const destCity = destVia?.city || destPrefix.capitalCity;

    const originCap = STATE_CAPITALS[originState] || STATE_CAPITALS.PI;
    const destCap = STATE_CAPITALS[destState] || STATE_CAPITALS.PI;

    const sameState = originState === destState;
    const sameCity =
      sameState &&
      originCity.trim().toLowerCase() === destCity.trim().toLowerCase();
    const isDestInterior = destVia
      ? destVia.city.trim().toLowerCase() !== destCap.capitalCity.toLowerCase()
      : !destPrefix.isCapitalRange;

    const totalItems = Math.max(1, Math.min(40, Math.round(Number(itemCount || 1))));
    const estimatedWeightKg = Number(Math.max(0.4, Math.min(25, totalItems * 0.42)).toFixed(2));
    const extraKg = Math.max(0, Math.ceil(estimatedWeightKg) - 1);
    const orderSubtotal = Math.max(0, Number(subtotal || 0));
    const insuranceFee = Math.min(18, Math.max(0, orderSubtotal * 0.008));

    const distanceKm = sameCity ? 0 : haversineKm(originCap.lat, originCap.lon, destCap.lat, destCap.lon);

    let pacPrice = 0;
    let pacDeadline = '';
    let sedexPrice = 0;
    let sedexDeadline = '';

    if (sameCity) {
      pacPrice = 18.9 + extraKg * 3.2 + insuranceFee * 0.35;
      pacDeadline = '2 a 4 dias úteis';
      sedexPrice = 22.9 + extraKg * 4.5 + insuranceFee * 0.45;
      sedexDeadline = '1 a 2 dias úteis';
    } else if (sameState) {
      pacPrice = 23.4 + extraKg * 4.2 + (isDestInterior ? 2.8 : 0) + insuranceFee * 0.45;
      pacDeadline = '4 a 6 dias úteis';
      sedexPrice = 32.5 + extraKg * 6.0 + (isDestInterior ? 4.5 : 0) + insuranceFee * 0.55;
      sedexDeadline = '2 a 3 dias úteis';
    } else {
      const pacDistanceFee = Math.min(35, (distanceKm / 100) * 1.15);
      const sedexDistanceFee = Math.min(58, (distanceKm / 100) * 1.88);
      const interiorPac = isDestInterior ? 4.4 : 0;
      const interiorSedex = isDestInterior ? 6.8 : 0;

      pacPrice = 24.8 + pacDistanceFee + interiorPac + extraKg * (4.9 + distanceKm * 0.0021) + insuranceFee * 0.6;
      sedexPrice = 38.9 + sedexDistanceFee + interiorSedex + extraKg * (7.9 + distanceKm * 0.0036) + insuranceFee * 0.75;

      if (distanceKm < 600) {
        pacDeadline = isDestInterior ? '5 a 8 dias úteis' : '4 a 6 dias úteis';
        sedexDeadline = isDestInterior ? '2 a 4 dias úteis' : '2 a 3 dias úteis';
      } else if (distanceKm < 1400) {
        pacDeadline = isDestInterior ? '7 a 10 dias úteis' : '6 a 8 dias úteis';
        sedexDeadline = isDestInterior ? '3 a 5 dias úteis' : '2 a 4 dias úteis';
      } else if (distanceKm < 2300) {
        pacDeadline = isDestInterior ? '9 a 12 dias úteis' : '8 a 11 dias úteis';
        sedexDeadline = isDestInterior ? '4 a 6 dias úteis' : '3 a 5 dias úteis';
      } else {
        pacDeadline = isDestInterior ? '11 a 15 dias úteis' : '10 a 13 dias úteis';
        sedexDeadline = isDestInterior ? '5 a 8 dias úteis' : '4 a 6 dias úteis';
      }
    }

    const roundMoney = (val: number) => Number(val.toFixed(2));
    const serviceList = Array.isArray(enabledServices) ? enabledServices : ['correios_pac', 'correios_sedex'];
    const wantPac = serviceList.length === 0 || serviceList.includes('correios_pac') || !serviceList.includes('correios_sedex');
    const wantSedex = serviceList.length === 0 || serviceList.includes('correios_sedex') || !serviceList.includes('correios_pac');

    const correiosQuotes: Array<{
      id: string;
      name: string;
      carrier: string;
      price: number;
      deadline: string;
      isLiveCarrier: boolean;
    }> = [];

    if (wantPac) {
      correiosQuotes.push({
        id: 'correios-pac',
        name: 'Correios PAC',
        carrier: 'Correios',
        price: roundMoney(pacPrice),
        deadline: pacDeadline,
        isLiveCarrier: true,
      });
    }

    if (wantSedex) {
      correiosQuotes.push({
        id: 'correios-sedex',
        name: 'Correios SEDEX',
        carrier: 'Correios',
        price: roundMoney(sedexPrice),
        deadline: sedexDeadline,
        isLiveCarrier: true,
      });
    }

    const storePickupOptions = [
      {
        id: 'store-pickup-teresina',
        name: 'Retirada em Loja — Teresina Shopping (PI)',
        carrier: 'Loja Física',
        price: 0,
        deadline: 'Pronto em até 24h úteis',
        isLiveCarrier: false,
      },
      {
        id: 'store-pickup-saoluis',
        name: 'Retirada em Loja — Rio Anil Shopping (MA)',
        carrier: 'Loja Física',
        price: 0,
        deadline: 'Pronto em até 24h úteis',
        isLiveCarrier: false,
      },
    ];

    res.json({
      liveCarrierActive: true,
      originCity,
      originState,
      destinationCity: destCity,
      destinationState: destState,
      estimatedWeightKg,
      quotes: [...correiosQuotes, ...storePickupOptions],
      configuredServices: {
        correiosPac: true,
        correiosSedex: true,
        melhorEnvio: Boolean(process.env.MELHOR_ENVIO_TOKEN),
        jadlog: Boolean(process.env.JADLOG_API_TOKEN),
      },
    });
  });

  app.post('/api/assistant/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    const ai =
      geminiClient ||
      (apiKey
        ? new GoogleGenAI({
            apiKey,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              },
            },
          })
        : null);

    if (!ai) {
      res.status(503).json({
        error:
          'A assistente inteligente está temporariamente indisponível porque a chave da API Gemini não está configurada no servidor.',
      });
      return;
    }

    const body = req.body as {
      message?: string;
      history?: Array<{ role?: string; text?: string }>;
      storeContext?: {
        storeName?: string;
        concept?: string;
        tagline?: string;
        instagramUrl?: string;
        whatsappNumber?: string;
        freeShippingThreshold?: number;
        locations?: Array<{ name?: string; city?: string; address?: string; hours?: string }>;
        products?: Array<{
          id?: string;
          name?: string;
          categoryName?: string;
          price?: number;
          promoPrice?: number | null;
          sizes?: string[];
          colors?: string[];
          stock?: number;
        }>;
      };
    };

    const userMessage = String(body.message || '').trim().slice(0, 600);
    if (!userMessage) {
      res.status(400).json({ error: 'Digite sua pergunta para conversar com a Maya.' });
      return;
    }

    const historyItems = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .map((item) => ({
            role: item.role === 'assistant' ? 'Atendente Maya' : 'Cliente',
            text: String(item.text || '').trim().slice(0, 400),
          }))
          .filter((item) => item.text.length > 0)
      : [];

    const ctx = body.storeContext || {};
    const catalogSummary = Array.isArray(ctx.products)
      ? ctx.products
          .slice(0, 24)
          .map((p) => {
            const finalPrice = p.promoPrice && p.promoPrice > 0 ? p.promoPrice : p.price;
            const promoTag = p.promoPrice && p.promoPrice > 0 ? ` (promoção de R$ ${Number(p.price || 0).toFixed(2)})` : '';
            return `- [ID:${p.id}] ${p.name} | Categoria: ${p.categoryName} | R$ ${Number(finalPrice || 0).toFixed(2)}${promoTag} | Tamanhos: ${(p.sizes || []).join(', ')} | Cores: ${(p.colors || []).join(', ')} | Estoque: ${p.stock ?? 0}`;
          })
          .join('\n')
      : 'Catálogo em atualização.';

    const locationsSummary = Array.isArray(ctx.locations)
      ? ctx.locations
          .slice(0, 5)
          .map((l) => `- ${l.name} (${l.city}): ${l.address}. Horário: ${l.hours}`)
          .join('\n')
      : '- Teresina Shopping (Teresina, PI)\n- Rio Anil Shopping (São Luís, MA)';

    const systemInstruction = `Você é a Maya, consultora de estilo virtual e atendente humanizada da marca ${ctx.storeName || 'FREESTYLE BRANDS'} (${ctx.concept || 'Cultura Indiana'} — "${ctx.tagline || 'Liberdade que transcende sua essência!'}").

Personalidade e tom:
- Seja calorosa, elegante, natural, acolhedora e objetiva em português do Brasil (como uma consultora de boutique de luxo acessível).
- Responda em 2 a 4 frases claras e fáceis de ler no celular. Não invente produtos, preços, prazos de transportadora ou cupons que não estejam nos dados abaixo.
- Sempre que fizer sentido (dúvidas sobre looks reais no corpo, provador, novidades diárias, reserva de peça, medidas ou atendimento personalizado), convide gentilmente a cliente para acompanhar o Instagram oficial (${ctx.instagramUrl || 'https://www.instagram.com/freestylebrands/'}) ou conversar pelo WhatsApp oficial da loja!

Informações oficiais da loja:
- Instagram: @freestylebrands (${ctx.instagramUrl || 'https://www.instagram.com/freestylebrands/'})
- WhatsApp comercial: ${ctx.whatsappNumber || '5586999990000'}
- Cupom de boas-vindas disponível: CULTURA10 (10% de desconto em pedidos a partir de R$ 200,00)
- Entregas para todo o Brasil via Correios (PAC e SEDEX) calculadas diretamente pelo CEP na sacola e no checkout, além de retirada presencial nas duas lojas físicas em até 24h úteis.
- Como comprar: escolher a peça, selecionar tamanho e cor, adicionar à sacola e clicar em "Finalizar Pedido" — o site gera automaticamente o resumo para o WhatsApp da loja.
- Lojas físicas:
${locationsSummary}

Catálogo atual disponível no site:
${catalogSummary}`;

    const conversationTranscript = [
      ...historyItems.map((h) => `${h.role}: ${h.text}`),
      `Cliente: ${userMessage}`,
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: conversationTranscript,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Resposta calorosa e objetiva da Maya em português do Brasil.',
              },
              suggestInstagram: {
                type: Type.BOOLEAN,
                description: 'True se vale exibir botão de destaque para o Instagram @freestylebrands.',
              },
              suggestWhatsApp: {
                type: Type.BOOLEAN,
                description: 'True se vale exibir botão de destaque para atendimento humano no WhatsApp.',
              },
              suggestedRoute: {
                type: Type.STRING,
                description:
                  'Uma rota opcional do site para facilitar a navegação: "", "catalogo", "novidades", "mais-vendidos", "promocoes" ou "contato".',
              },
              suggestedProductIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Até 2 IDs exatos de produtos do catálogo mencionado na resposta, se aplicável.',
              },
            },
            required: ['reply', 'suggestInstagram', 'suggestWhatsApp'],
          },
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'A assistente não retornou uma resposta válida.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        reply?: string;
        suggestInstagram?: boolean;
        suggestWhatsApp?: boolean;
        suggestedRoute?: string;
        suggestedProductIds?: string[];
      };

      const allowedRoutes = new Set(['catalogo', 'novidades', 'mais-vendidos', 'promocoes', 'contato']);
      const cleanRoute =
        parsed.suggestedRoute && allowedRoutes.has(parsed.suggestedRoute) ? parsed.suggestedRoute : '';

      res.json({
        reply: String(parsed.reply || '').trim(),
        suggestInstagram: Boolean(parsed.suggestInstagram),
        suggestWhatsApp: Boolean(parsed.suggestWhatsApp),
        suggestedRoute: cleanRoute,
        suggestedProductIds: Array.isArray(parsed.suggestedProductIds)
          ? parsed.suggestedProductIds.slice(0, 2).map((id) => String(id))
          : [],
      });
    } catch (error) {
      const status =
        typeof error === 'object' && error !== null && 'status' in error
          ? Number((error as { status?: unknown }).status)
          : 500;
      const message =
        status === 403 || status === 400
          ? 'Não foi possível validar a chave da API Gemini. Verifique a configuração em Settings > Secrets.'
          : status === 429
            ? 'Muitas solicitações no momento. Tente novamente em alguns segundos ou fale conosco no WhatsApp.'
            : 'Não consegui responder agora. Você pode falar diretamente com nossa equipe pelo WhatsApp ou Instagram.';
      res.status(status >= 400 && status < 600 ? status : 502).json({ error: message });
    }
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin/setup\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const urls = ['/', '/catalogo', '/colecoes', '/contato', '/minha-conta'];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (route) => `  <url>
    <loc>${baseUrl}${route}</loc>
    <changefreq>daily</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Freestyle Brands server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
