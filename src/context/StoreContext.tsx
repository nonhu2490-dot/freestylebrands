import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeId, slugify } from '../lib/validation';
import {
  DEFAULT_STORE_SETTINGS,
  INITIAL_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_COUPON,
  INITIAL_PRODUCTS,
  initializeFreestyleStoreInFirestore,
} from '../lib/defaultData';
import type {
  AppRoute,
  Banner,
  CartItem,
  Category,
  Coupon,
  CustomerProfile,
  Order,
  Product,
  ShippingQuote,
  StoreSettings,
} from '../types/store';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export interface ServerStoreOverrides {
  settings: Partial<StoreSettings> | null;
  products: Product[];
  deletedProductIds: string[];
  categories: Category[];
  deletedCategoryIds: string[];
  banners: Banner[];
  deletedBannerIds: string[];
  coupons: Coupon[];
  deletedCouponIds: string[];
}

const EMPTY_SERVER_OVERRIDES: ServerStoreOverrides = {
  settings: null,
  products: [],
  deletedProductIds: [],
  categories: [],
  deletedCategoryIds: [],
  banners: [],
  deletedBannerIds: [],
  coupons: [],
  deletedCouponIds: [],
};

export interface CustomerSessionInfo {
  token: string;
  uid: string;
  email: string;
  fullName: string;
}

interface StoreContextValue {
  route: AppRoute;
  navigate: (to: AppRoute) => void;
  authReady: boolean;
  user: User | null;
  customerSession: CustomerSessionInfo | null;
  isCustomerLoggedIn: boolean;
  customerEmail: string;
  customerDisplayName: string;
  isAdmin: boolean;
  firebaseAdminVerified: boolean;
  adminBearerToken: string | null;
  adminSessionEmail: string | null;
  adminAuthConfigured: boolean | null;
  setupInitialized: boolean | null;
  hasPendingServerOverrides: boolean;
  refreshAdminStatus: () => Promise<void>;
  refreshServerStoreState: () => Promise<void>;
  signInWithGoogle: () => Promise<User | null>;
  registerCustomerWithEmail: (input: {
    email: string;
    password: string;
    fullName?: string;
    whatsapp?: string;
    cep?: string;
    state?: string;
    city?: string;
    neighborhood?: string;
    street?: string;
    number?: string;
    complement?: string;
  }) => Promise<{ ok: boolean; message?: string; profile?: CustomerProfile }>;
  loginCustomerWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; message?: string; profile?: CustomerProfile }>;
  saveCustomerProfile: (
    patch: Partial<CustomerProfile>
  ) => Promise<{ ok: boolean; message?: string }>;
  refreshCustomerData: () => Promise<void>;
  refreshAdminOrders: () => Promise<void>;
  createOrder: (
    orderPayload: Order,
    firestoreDoc: Record<string, unknown>
  ) => Promise<void>;
  updateOrderStatus: (order: Order, nextStatus: Order['status']) => Promise<void>;
  loginAdminWithCredentials: (email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  bootstrapAdminCredentials: (email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  logoutAdminSession: () => void;
  logout: () => Promise<void>;
  settings: StoreSettings;
  banners: Banner[];
  categories: Category[];
  products: Product[];
  allProductsAdmin: Product[];
  allCategoriesAdmin: Category[];
  allBannersAdmin: Banner[];
  ordersAdmin: Order[];
  customerOrders: Order[];
  couponsAdmin: Coupon[];
  customersAdmin: CustomerProfile[];
  customerProfile: CustomerProfile | null;
  usingStarterShowcase: boolean;
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: Product, size: string, color: string, quantity?: number) => void;
  updateCartQuantity: (sku: string, size: string, color: string, quantity: number) => void;
  removeFromCart: (sku: string, size: string, color: string) => void;
  clearCart: () => void;
  cartSubtotal: number;
  cartCount: number;
  appliedCoupon: Coupon | null;
  applyCouponCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  removeCoupon: () => void;
  discountAmount: number;
  shippingCep: string;
  setShippingCep: (cep: string) => void;
  selectedShippingQuote: ShippingQuote | null;
  setSelectedShippingQuote: (quote: ShippingQuote | null) => void;
  selectedProduct: Product | null;
  setSelectedProduct: (product: Product | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategoryFilter: string;
  setSelectedCategoryFilter: (categoryId: string) => void;
  saveCategory: (input: {
    id?: string;
    name: string;
    description?: string;
    order?: number;
    active?: boolean;
  }) => Promise<void>;
  deleteCategory: (cat: Category) => Promise<void>;
  toasts: ToastMessage[];
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'freestyle_brands_cart_v1';
const BOOTSTRAPPED_ADMIN_EMAIL = 'nonhu2490@gmail.com';

function mergeById<T extends { id: string }>(
  baseList: T[],
  overrideList: T[],
  deletedIds: string[]
): T[] {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, T>();
  for (const item of baseList) {
    if (!deletedSet.has(item.id)) {
      map.set(item.id, item);
    }
  }
  for (const item of overrideList) {
    if (!deletedSet.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function pathToRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/catalogo':
      return 'catalogo';
    case '/novidades':
      return 'novidades';
    case '/mais-vendidos':
      return 'mais-vendidos';
    case '/promocoes':
      return 'promocoes';
    case '/checkout':
      return 'checkout';
    case '/minha-conta':
      return 'minha-conta';
    case '/contato':
      return 'contato';
    case '/admin':
      return 'admin';
    case '/admin/setup':
      return 'admin-setup';
    default:
      return 'home';
  }
}

function routeToPath(route: AppRoute): string {
  switch (route) {
    case 'catalogo':
      return '/catalogo';
    case 'novidades':
      return '/novidades';
    case 'mais-vendidos':
      return '/mais-vendidos';
    case 'promocoes':
      return '/promocoes';
    case 'checkout':
      return '/checkout';
    case 'minha-conta':
      return '/minha-conta';
    case 'contato':
      return '/contato';
    case 'admin':
      return '/admin';
    case 'admin-setup':
      return '/admin/setup';
    default:
      return '/';
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() => pathToRoute(window.location.pathname));
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [customerSession, setCustomerSession] = useState<CustomerSessionInfo | null>(null);
  const customerSessionRef = useRef<CustomerSessionInfo | null>(null);
  const [firebaseAdminVerified, setFirebaseAdminVerified] = useState(false);
  const [adminBearerToken, setAdminBearerToken] = useState<string | null>(null);
  const adminBearerTokenRef = useRef<string | null>(null);
  const [adminSessionEmail, setAdminSessionEmail] = useState<string | null>(null);
  const [adminAuthConfigured, setAdminAuthConfigured] = useState<boolean | null>(null);
  const [setupInitialized, setSetupInitialized] = useState<boolean | null>(null);

  useEffect(() => {
    customerSessionRef.current = customerSession;
  }, [customerSession]);

  useEffect(() => {
    adminBearerTokenRef.current = adminBearerToken;
  }, [adminBearerToken]);

  const [fsSettings, setFsSettings] = useState<Partial<StoreSettings>>({});
  const [fsBanners, setFsBanners] = useState<Banner[]>([]);
  const [fsCategories, setFsCategories] = useState<Category[]>([]);
  const [fsProducts, setFsProducts] = useState<Product[]>([]);
  const [fsProductsAdmin, setFsProductsAdmin] = useState<Product[]>([]);
  const [fsCategoriesAdmin, setFsCategoriesAdmin] = useState<Category[]>([]);
  const [fsBannersAdmin, setFsBannersAdmin] = useState<Banner[]>([]);
  const [fsOrdersAdmin, setFsOrdersAdmin] = useState<Order[]>([]);
  const [serverOrdersAdmin, setServerOrdersAdmin] = useState<Order[]>([]);
  const [fsCustomerOrders, setFsCustomerOrders] = useState<Order[]>([]);
  const [serverCustomerOrders, setServerCustomerOrders] = useState<Order[]>([]);
  const [fsCouponsAdmin, setFsCouponsAdmin] = useState<Coupon[]>([]);
  const [fsCustomersAdmin, setFsCustomersAdmin] = useState<CustomerProfile[]>([]);
  const [serverCustomersAdmin, setServerCustomersAdmin] = useState<CustomerProfile[]>([]);
  const [fsCustomerProfile, setFsCustomerProfile] = useState<CustomerProfile | null>(null);
  const [serverCustomerProfile, setServerCustomerProfile] = useState<CustomerProfile | null>(null);
  const [serverOverrides, setServerOverrides] = useState<ServerStoreOverrides>(EMPTY_SERVER_OVERRIDES);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [shippingCep, setShippingCep] = useState('');
  const [selectedShippingQuote, setSelectedShippingQuote] = useState<ShippingQuote | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const cartLoadedFromCloudRef = useRef(false);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const navigate = useCallback((to: AppRoute) => {
    const targetPath = routeToPath(to);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshServerStoreState = useCallback(async () => {
    try {
      const res = await fetch('/api/store/state');
      if (!res.ok) return;
      const data = (await res.json()) as Partial<ServerStoreOverrides>;
      setServerOverrides({
        settings: data.settings || null,
        products: Array.isArray(data.products) ? data.products : [],
        deletedProductIds: Array.isArray(data.deletedProductIds) ? data.deletedProductIds : [],
        categories: Array.isArray(data.categories) ? data.categories : [],
        deletedCategoryIds: Array.isArray(data.deletedCategoryIds) ? data.deletedCategoryIds : [],
        banners: Array.isArray(data.banners) ? data.banners : [],
        deletedBannerIds: Array.isArray(data.deletedBannerIds) ? data.deletedBannerIds : [],
        coupons: Array.isArray(data.coupons) ? data.coupons : [],
        deletedCouponIds: Array.isArray(data.deletedCouponIds) ? data.deletedCouponIds : [],
      });
    } catch {
      // Keep existing overrides if offline
    }
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setFirebaseAdminVerified(false);
      return;
    }
    try {
      if (currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL && currentUser.emailVerified) {
        setFirebaseAdminVerified(true);
      } else {
        const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
        setFirebaseAdminVerified(adminSnap.exists());
      }
      const setupSnap = await getDoc(doc(db, 'config', 'setupStatus'));
      setSetupInitialized(setupSnap.exists() && Boolean(setupSnap.data()?.initialized));
    } catch {
      setFirebaseAdminVerified(
        currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL && currentUser.emailVerified
      );
    }
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(pathToRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore quota issues in private browsing
    }
  }, [cart]);

  useEffect(() => {
    void refreshServerStoreState();
    void fetch('/api/admin/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (data && typeof data.configured === 'boolean') {
          setAdminAuthConfigured(data.configured);
        } else {
          setAdminAuthConfigured(false);
        }
      })
      .catch(() => setAdminAuthConfigured(false));
  }, [refreshServerStoreState]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setFirebaseAdminVerified(false);
        setFsCustomerProfile(null);
        cartLoadedFromCloudRef.current = false;
        setAuthReady(true);
        return;
      }

      try {
        if (currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL && currentUser.emailVerified) {
          setFirebaseAdminVerified(true);
        } else {
          const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
          setFirebaseAdminVerified(adminSnap.exists());
        }
      } catch {
        setFirebaseAdminVerified(
          currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL && currentUser.emailVerified
        );
      }

      try {
        const custSnap = await getDoc(doc(db, 'customers', currentUser.uid));
        if (custSnap.exists()) {
          setFsCustomerProfile(custSnap.data() as CustomerProfile);
        } else {
          setFsCustomerProfile(null);
        }
      } catch {
        setFsCustomerProfile(null);
      }

      if (currentUser.emailVerified) {
        try {
          const cloudCartSnap = await getDoc(doc(db, 'carts', currentUser.uid));
          if (cloudCartSnap.exists()) {
            const cloudItems = (cloudCartSnap.data()?.items || []) as CartItem[];
            if (cloudItems.length > 0) {
              setCart((localItems) => {
                if (localItems.length === 0) return cloudItems;
                const merged = [...localItems];
                for (const ci of cloudItems) {
                  const exists = merged.find(
                    (li) => li.productId === ci.productId && li.size === ci.size && li.color === ci.color
                  );
                  if (!exists) merged.push(ci);
                }
                return merged.slice(0, 30);
              });
            }
          }
        } catch {
          // Cart sync is best-effort
        }
      }
      cartLoadedFromCloudRef.current = true;
      setAuthReady(true);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !cartLoadedFromCloudRef.current) return;
    const timer = setTimeout(() => {
      void setDoc(doc(db, 'carts', user.uid), {
        userId: user.uid,
        items: cart.slice(0, 30),
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Ignore transient offline error during background bag sync
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [cart, authReady, user]);

  useEffect(() => {
    const unsubSetup = onSnapshot(
      doc(db, 'config', 'setupStatus'),
      (snap) => {
        setSetupInitialized(snap.exists() && Boolean(snap.data()?.initialized));
      },
      () => {
        setSetupInitialized(false);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'store'),
      (snap) => {
        if (snap.exists()) {
          setFsSettings(snap.data() as Partial<StoreSettings>);
        }
      },
      () => {
        // Keep defaults if settings doc is not initialized yet
      }
    );

    const unsubBanners = onSnapshot(
      query(collection(db, 'banners'), where('active', '==', true), limit(10)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Banner, 'id'>) }))
          .sort((a, b) => a.order - b.order);
        setFsBanners(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'banners')
    );

    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), where('active', '==', true), limit(25)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.order - b.order);
        setFsCategories(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'categories')
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), where('active', '==', true), limit(60)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
        setFsProducts(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'products')
    );

    return () => {
      unsubSetup();
      unsubSettings();
      unsubBanners();
      unsubCategories();
      unsubProducts();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setFsCustomerOrders([]);
      return;
    }

    const q = query(collection(db, 'orders'), where('userId', '==', user.uid), limit(30));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
        setFsCustomerOrders(list);
      },
      () => {
        setFsCustomerOrders([]);
      }
    );
    return unsub;
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !firebaseAdminVerified) {
      setFsProductsAdmin([]);
      setFsCategoriesAdmin([]);
      setFsBannersAdmin([]);
      setFsOrdersAdmin([]);
      setFsCouponsAdmin([]);
      setFsCustomersAdmin([]);
      return;
    }

    const unsubProd = onSnapshot(
      query(collection(db, 'products'), limit(100)),
      (snap) =>
        setFsProductsAdmin(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'products')
    );

    const unsubCat = onSnapshot(
      query(collection(db, 'categories'), limit(50)),
      (snap) =>
        setFsCategoriesAdmin(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
            .sort((a, b) => a.order - b.order)
        ),
      (error) => handleFirestoreError(error, OperationType.LIST, 'categories')
    );

    const unsubBan = onSnapshot(
      query(collection(db, 'banners'), limit(20)),
      (snap) =>
        setFsBannersAdmin(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Banner, 'id'>) }))
            .sort((a, b) => a.order - b.order)
        ),
      (error) => handleFirestoreError(error, OperationType.LIST, 'banners')
    );

    const unsubOrd = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(80)),
      (snap) => setFsOrdersAdmin(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
    );

    const unsubCoup = onSnapshot(
      query(collection(db, 'coupons'), limit(50)),
      (snap) =>
        setFsCouponsAdmin(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Coupon, 'id'>) }))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'coupons')
    );

    const unsubCust = onSnapshot(
      query(collection(db, 'customers'), limit(80)),
      (snap) =>
        setFsCustomersAdmin(snap.docs.map((d) => ({ ...(d.data() as CustomerProfile), uid: d.id }))),
      (error) => handleFirestoreError(error, OperationType.LIST, 'customers')
    );

    return () => {
      unsubProd();
      unsubCat();
      unsubBan();
      unsubOrd();
      unsubCoup();
      unsubCust();
    };
  }, [authReady, firebaseAdminVerified]);

  const settings = useMemo<StoreSettings>(
    () => ({
      ...DEFAULT_STORE_SETTINGS,
      ...fsSettings,
      ...(serverOverrides.settings || {}),
    }),
    [fsSettings, serverOverrides.settings]
  );

  const usingStarterShowcase = fsProducts.length === 0;

  const allProductsAdmin = useMemo(() => {
    const base = firebaseAdminVerified
      ? fsProductsAdmin
      : fsProducts.length > 0
        ? fsProducts
        : INITIAL_PRODUCTS;
    return mergeById(base, serverOverrides.products, serverOverrides.deletedProductIds);
  }, [firebaseAdminVerified, fsProductsAdmin, fsProducts, serverOverrides.products, serverOverrides.deletedProductIds]);

  const products = useMemo(
    () => allProductsAdmin.filter((p) => p.active !== false),
    [allProductsAdmin]
  );

  const allCategoriesAdmin = useMemo(() => {
    const base = firebaseAdminVerified
      ? fsCategoriesAdmin
      : fsCategories.length > 0
        ? fsCategories
        : INITIAL_CATEGORIES;
    return mergeById(base, serverOverrides.categories, serverOverrides.deletedCategoryIds).sort(
      (a, b) => a.order - b.order
    );
  }, [
    firebaseAdminVerified,
    fsCategoriesAdmin,
    fsCategories,
    serverOverrides.categories,
    serverOverrides.deletedCategoryIds,
  ]);

  const categories = useMemo(
    () => allCategoriesAdmin.filter((c) => c.active !== false),
    [allCategoriesAdmin]
  );

  const allBannersAdmin = useMemo(() => {
    const base = firebaseAdminVerified
      ? fsBannersAdmin
      : fsBanners.length > 0
        ? fsBanners
        : INITIAL_BANNERS;
    return mergeById(base, serverOverrides.banners, serverOverrides.deletedBannerIds).sort(
      (a, b) => a.order - b.order
    );
  }, [
    firebaseAdminVerified,
    fsBannersAdmin,
    fsBanners,
    serverOverrides.banners,
    serverOverrides.deletedBannerIds,
  ]);

  const banners = useMemo(
    () => allBannersAdmin.filter((b) => b.active !== false),
    [allBannersAdmin]
  );

  const couponsAdmin = useMemo(() => {
    const base = firebaseAdminVerified ? fsCouponsAdmin : [INITIAL_COUPON];
    return mergeById(base, serverOverrides.coupons, serverOverrides.deletedCouponIds);
  }, [firebaseAdminVerified, fsCouponsAdmin, serverOverrides.coupons, serverOverrides.deletedCouponIds]);

  const hasPendingServerOverrides = Boolean(
    serverOverrides.settings ||
      serverOverrides.products.length > 0 ||
      serverOverrides.deletedProductIds.length > 0 ||
      serverOverrides.categories.length > 0 ||
      serverOverrides.deletedCategoryIds.length > 0 ||
      serverOverrides.banners.length > 0 ||
      serverOverrides.deletedBannerIds.length > 0 ||
      serverOverrides.coupons.length > 0 ||
      serverOverrides.deletedCouponIds.length > 0
  );

  useEffect(() => {
    if (selectedProduct) {
      document.title = selectedProduct.seoTitle || `${selectedProduct.name} | FREESTYLE BRANDS`;
    } else {
      document.title = settings.seoTitle || 'FREESTYLE BRANDS — Cultura Indiana | Moda Feminina';
    }
  }, [selectedProduct, settings.seoTitle]);

  const trySyncFirebaseEmailAccount = useCallback(
    async (cleanEmail: string, password: string) => {
      try {
        let fbCred = await signInWithEmailAndPassword(auth, cleanEmail, password).catch(async () => {
          // Create user automatically if Email/Password is enabled in Firebase Auth
          return createUserWithEmailAndPassword(auth, cleanEmail, password);
        });
        if (fbCred?.user) {
          const setupSnap = await getDoc(doc(db, 'config', 'setupStatus')).catch(() => null);
          if (!setupSnap || !setupSnap.exists() || !setupSnap.data()?.initialized) {
            await initializeFreestyleStoreInFirestore({
              uid: fbCred.user.uid,
              email: fbCred.user.email || cleanEmail,
              name: 'Administrador',
              seedCatalog: true,
            }).catch(() => {});
          }
          await refreshAdminStatus();
        }
      } catch {
        // Email/Password provider disabled or existing unlinked account — server session remains fully functional
      }
    },
    [refreshAdminStatus]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await refreshAdminStatus();
      notify(`Bem-vinda, ${result.user.displayName || 'cliente'}!`, 'success');
      return result.user;
    } catch {
      notify('Não foi possível concluir o login com Google.', 'error');
      return null;
    }
  }, [notify, refreshAdminStatus]);

  const loginAdminWithCredentials = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; message?: string }> => {
      try {
        const res = await fetch('/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = (await res.json()) as { token?: string; email?: string; error?: string };
        if (!res.ok || !data.token) {
          return { ok: false, message: data.error || 'E-mail ou senha inválidos.' };
        }
        setAdminBearerToken(data.token);
        setAdminSessionEmail(data.email || email.trim().toLowerCase());
        setAdminAuthConfigured(true);

        await trySyncFirebaseEmailAccount(email.trim(), password);

        notify('Acesso administrativo liberado!', 'success');
        return { ok: true };
      } catch {
        return { ok: false, message: 'Falha ao validar credenciais no servidor.' };
      }
    },
    [notify, trySyncFirebaseEmailAccount]
  );

  const bootstrapAdminCredentials = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; message?: string }> => {
      try {
        const res = await fetch('/api/admin/auth/bootstrap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = (await res.json()) as { token?: string; email?: string; error?: string };
        if (!res.ok || !data.token) {
          return { ok: false, message: data.error || 'Não foi possível salvar as credenciais.' };
        }
        setAdminBearerToken(data.token);
        setAdminSessionEmail(data.email || email.trim().toLowerCase());
        setAdminAuthConfigured(true);

        await trySyncFirebaseEmailAccount(email.trim(), password);

        notify('Credenciais de administrador registradas com sucesso!', 'success');
        return { ok: true };
      } catch {
        return { ok: false, message: 'Erro ao registrar credenciais no servidor.' };
      }
    },
    [notify, trySyncFirebaseEmailAccount]
  );

  const logoutAdminSession = useCallback(() => {
    setAdminBearerToken(null);
    setAdminSessionEmail(null);
    setServerOrdersAdmin([]);
    setServerCustomersAdmin([]);
  }, []);

  const logout = useCallback(async () => {
    setAdminBearerToken(null);
    setAdminSessionEmail(null);
    setCustomerSession(null);
    setServerCustomerProfile(null);
    setServerCustomerOrders([]);
    setServerOrdersAdmin([]);
    setServerCustomersAdmin([]);
    await signOut(auth).catch(() => {});
    notify('Sessão encerrada com segurança.', 'info');
  }, [notify]);

  const refreshCustomerData = useCallback(async () => {
    try {
      const token = customerSessionRef.current?.token || (await auth.currentUser?.getIdToken());
      if (!token) {
        setServerCustomerProfile(null);
        setServerCustomerOrders([]);
        return;
      }
      const res = await fetch('/api/customer/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        profile?: CustomerProfile | null;
        orders?: Order[];
      };
      if (data.profile) setServerCustomerProfile(data.profile);
      if (Array.isArray(data.orders)) setServerCustomerOrders(data.orders);
    } catch {
      // Non-blocking refresh
    }
  }, []);

  const refreshAdminOrders = useCallback(async () => {
    try {
      const token =
        adminBearerTokenRef.current || (firebaseAdminVerified ? await auth.currentUser?.getIdToken() : null);
      if (!token) return;
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        orders?: Order[];
        customers?: CustomerProfile[];
      };
      if (Array.isArray(data.orders)) setServerOrdersAdmin(data.orders);
      if (Array.isArray(data.customers)) setServerCustomersAdmin(data.customers);
    } catch {
      // Non-blocking refresh
    }
  }, [firebaseAdminVerified]);

  const isCustomerLoggedIn = Boolean(user || customerSession);
  const isAdmin = firebaseAdminVerified || Boolean(adminBearerToken);

  useEffect(() => {
    if (isCustomerLoggedIn) {
      void refreshCustomerData();
    }
  }, [isCustomerLoggedIn, user?.uid, customerSession?.token, refreshCustomerData]);

  useEffect(() => {
    if (isAdmin) {
      void refreshAdminOrders();
    }
  }, [isAdmin, adminBearerToken, firebaseAdminVerified, refreshAdminOrders]);

  useEffect(() => {
    if (!isCustomerLoggedIn && !isAdmin) return;
    let source: EventSource | null = null;
    try {
      source = new EventSource('/api/orders/events');
      source.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data) as { type?: string };
          if (data.type === 'created' || data.type === 'updated') {
            if (isCustomerLoggedIn) void refreshCustomerData();
            if (isAdmin) void refreshAdminOrders();
          }
        } catch {
          // Ignore malformed ping
        }
      };
    } catch {
      // Ignore if SSE unavailable
    }
    return () => {
      source?.close();
    };
  }, [isCustomerLoggedIn, isAdmin, refreshCustomerData, refreshAdminOrders]);

  const registerCustomerWithEmail = useCallback(
    async (input: {
      email: string;
      password: string;
      fullName?: string;
      whatsapp?: string;
      cep?: string;
      state?: string;
      city?: string;
      neighborhood?: string;
      street?: string;
      number?: string;
      complement?: string;
    }): Promise<{ ok: boolean; message?: string; profile?: CustomerProfile }> => {
      try {
        const res = await fetch('/api/customer/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as {
          token?: string;
          profile?: CustomerProfile;
          error?: string;
        };
        if (!res.ok || !data.token || !data.profile) {
          return { ok: false, message: data.error || 'Não foi possível criar sua conta.' };
        }
        const sessionObj: CustomerSessionInfo = {
          token: data.token,
          uid: data.profile.uid,
          email: data.profile.email,
          fullName: data.profile.fullName,
        };
        customerSessionRef.current = sessionObj;
        setCustomerSession(sessionObj);
        setServerCustomerProfile(data.profile);
        await refreshCustomerData();
        notify('Conta criada com sucesso! Seus pedidos serão acompanhados por aqui.', 'success');
        return { ok: true, profile: data.profile };
      } catch {
        return { ok: false, message: 'Erro de conexão ao cadastrar conta.' };
      }
    },
    [notify, refreshCustomerData]
  );

  const loginCustomerWithEmail = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; message?: string; profile?: CustomerProfile }> => {
      try {
        const res = await fetch('/api/customer/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = (await res.json()) as {
          token?: string;
          profile?: CustomerProfile;
          error?: string;
        };
        if (!res.ok || !data.token || !data.profile) {
          return { ok: false, message: data.error || 'E-mail ou senha inválidos.' };
        }
        const sessionObj: CustomerSessionInfo = {
          token: data.token,
          uid: data.profile.uid,
          email: data.profile.email,
          fullName: data.profile.fullName,
        };
        customerSessionRef.current = sessionObj;
        setCustomerSession(sessionObj);
        setServerCustomerProfile(data.profile);
        await refreshCustomerData();
        notify(`Bem-vinda de volta, ${data.profile.fullName}!`, 'success');
        return { ok: true, profile: data.profile };
      } catch {
        return { ok: false, message: 'Erro de conexão ao entrar.' };
      }
    },
    [notify, refreshCustomerData]
  );

  const saveCustomerProfile = useCallback(
    async (patch: Partial<CustomerProfile>): Promise<{ ok: boolean; message?: string }> => {
      try {
        const token = customerSessionRef.current?.token || (await auth.currentUser?.getIdToken());
        if (!token) {
          return { ok: false, message: 'Faça login para salvar seus dados.' };
        }
        const res = await fetch('/api/customer/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(patch),
        });
        const data = (await res.json()) as { profile?: CustomerProfile; error?: string };
        if (res.ok && data.profile) {
          setServerCustomerProfile(data.profile);
        }

        if (auth.currentUser && auth.currentUser.emailVerified) {
          await setDoc(
            doc(db, 'customers', auth.currentUser.uid),
            {
              uid: auth.currentUser.uid,
              fullName: String(patch.fullName || auth.currentUser.displayName || 'Cliente').slice(0, 120),
              email: auth.currentUser.email || '',
              whatsapp: String(patch.whatsapp || '').slice(0, 32),
              cep: String(patch.cep || '').slice(0, 12),
              state: String(patch.state || '').toUpperCase().slice(0, 40),
              city: String(patch.city || '').slice(0, 80),
              neighborhood: String(patch.neighborhood || '').slice(0, 80),
              street: String(patch.street || '').slice(0, 160),
              number: String(patch.number || '').slice(0, 24),
              complement: String(patch.complement || '').slice(0, 120),
              createdAt: fsCustomerProfile?.createdAt || serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {});
        }

        return { ok: true };
      } catch {
        return { ok: false, message: 'Não foi possível salvar seus dados.' };
      }
    },
    [fsCustomerProfile?.createdAt]
  );

  const createOrder = useCallback(
    async (orderPayload: Order, firestoreDoc: Record<string, unknown>) => {
      const token =
        customerSessionRef.current?.token || (await auth.currentUser?.getIdToken().catch(() => null));
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const serverRes = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify(orderPayload),
      });
      if (!serverRes.ok) {
        const data = (await serverRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Erro ao registrar pedido.');
      }

      // Mirror to Firestore when possible (respecting security rules userId constraint)
      const fbUid = auth.currentUser?.uid || 'guest';
      await setDoc(doc(db, 'orders', orderPayload.id), {
        ...firestoreDoc,
        userId: fbUid,
      }).catch(() => {});

      if (token || auth.currentUser) {
        await refreshCustomerData();
      }
      if (adminBearerTokenRef.current || firebaseAdminVerified) {
        await refreshAdminOrders();
      }
    },
    [firebaseAdminVerified, refreshAdminOrders, refreshCustomerData]
  );

  const updateOrderStatus = useCallback(
    async (order: Order, nextStatus: Order['status']) => {
      const token =
        adminBearerTokenRef.current || (firebaseAdminVerified ? await auth.currentUser?.getIdToken() : null);
      if (!token) {
        throw new Error('Autenticação administrativa necessária.');
      }

      const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: nextStatus,
          orderSnapshot: order,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Falha ao atualizar status do pedido.');
      }

      if (firebaseAdminVerified) {
        await updateDoc(doc(db, 'orders', order.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      await refreshAdminOrders();
      if (customerSessionRef.current?.token || auth.currentUser) {
        await refreshCustomerData();
      }
    },
    [firebaseAdminVerified, refreshAdminOrders, refreshCustomerData]
  );

  const addToCart = useCallback(
    (product: Product, size: string, color: string, quantity = 1) => {
      if (product.stock <= 0) {
        notify('Esta peça está temporariamente esgotada.', 'error');
        return;
      }
      const unitPrice = product.promoPrice && product.promoPrice > 0 ? product.promoPrice : product.price;
      setCart((prev) => {
        const existingIdx = prev.findIndex(
          (item) => item.productId === product.id && item.size === size && item.color === color
        );
        if (existingIdx >= 0) {
          const updated = [...prev];
          const nextQty = Math.min(product.stock, updated[existingIdx].quantity + quantity);
          updated[existingIdx] = { ...updated[existingIdx], quantity: nextQty, price: unitPrice };
          return updated;
        }
        if (prev.length >= 30) {
          notify('Limite de 30 itens distintos na sacola atingido.', 'error');
          return prev;
        }
        return [
          ...prev,
          {
            productId: product.id,
            sku: product.sku,
            name: product.name,
            image: product.images[0] || '',
            price: unitPrice,
            size,
            color,
            quantity: Math.min(product.stock, quantity),
            maxStock: product.stock,
          },
        ];
      });
      setCartOpen(true);
      notify(`${product.name} adicionada à sacola.`, 'success');
    },
    [notify]
  );

  const updateCartQuantity = useCallback((sku: string, size: string, color: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => !(i.sku === sku && i.size === size && i.color === color)));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.sku === sku && item.size === size && item.color === color
          ? { ...item, quantity: Math.min(item.maxStock || 99, quantity) }
          : item
      )
    );
  }, []);

  const removeFromCart = useCallback((sku: string, size: string, color: string) => {
    setCart((prev) => prev.filter((i) => !(i.sku === sku && i.size === size && i.color === color)));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
    setSelectedShippingQuote(null);
  }, []);

  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cart]
  );

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);

  const applyCouponCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; message: string }> => {
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!code) {
        return { ok: false, message: 'Digite um código de cupom válido.' };
      }
      try {
        let coupon: Coupon | null = null;
        if (!serverOverrides.deletedCouponIds.includes(code)) {
          const overrideCoupon = serverOverrides.coupons.find((c) => c.code === code || c.id === code);
          if (overrideCoupon) coupon = overrideCoupon;
        }
        if (!coupon) {
          const snap = await getDoc(doc(db, 'coupons', code));
          if (snap.exists()) {
            coupon = { id: snap.id, ...(snap.data() as Omit<Coupon, 'id'>) };
          }
        }
        if (!coupon && usingStarterShowcase && code === INITIAL_COUPON.code && !serverOverrides.deletedCouponIds.includes(code)) {
          coupon = INITIAL_COUPON;
        }
        if (!coupon) {
          return { ok: false, message: 'Cupom não encontrado ou expirado.' };
        }
        if (!coupon.active) {
          return { ok: false, message: 'Este cupom está inativo no momento.' };
        }
        if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
          return { ok: false, message: 'Este cupom expirou.' };
        }
        if (cartSubtotal < coupon.minOrderValue) {
          return {
            ok: false,
            message: `Valor mínimo de R$ ${coupon.minOrderValue.toFixed(2).replace('.', ',')} para este cupom.`,
          };
        }
        setAppliedCoupon(coupon);
        return { ok: true, message: `Cupom ${coupon.code} aplicado com sucesso!` };
      } catch {
        return { ok: false, message: 'Não foi possível validar o cupom no momento.' };
      }
    },
    [cartSubtotal, serverOverrides.coupons, serverOverrides.deletedCouponIds, usingStarterShowcase]
  );

  const removeCoupon = useCallback(() => setAppliedCoupon(null), []);

  const discountAmount = useMemo(() => {
    if (!appliedCoupon || cartSubtotal < appliedCoupon.minOrderValue) return 0;
    if (appliedCoupon.discountType === 'percentage') {
      return Math.min(cartSubtotal, (cartSubtotal * appliedCoupon.discountValue) / 100);
    }
    return Math.min(cartSubtotal, appliedCoupon.discountValue);
  }, [appliedCoupon, cartSubtotal]);

  const customerProfile = useMemo<CustomerProfile | null>(
    () => serverCustomerProfile || fsCustomerProfile,
    [serverCustomerProfile, fsCustomerProfile]
  );

  const customerOrders = useMemo(
    () => mergeById(fsCustomerOrders, serverCustomerOrders, []),
    [fsCustomerOrders, serverCustomerOrders]
  );

  const ordersAdmin = useMemo(
    () => mergeById(fsOrdersAdmin, serverOrdersAdmin, []),
    [fsOrdersAdmin, serverOrdersAdmin]
  );

  const customersAdmin = useMemo(() => {
    const map = new Map<string, CustomerProfile>();
    for (const c of fsCustomersAdmin) map.set(c.uid, c);
    for (const c of serverCustomersAdmin) map.set(c.uid, c);
    return Array.from(map.values());
  }, [fsCustomersAdmin, serverCustomersAdmin]);

  const customerEmail = user?.email || customerProfile?.email || customerSession?.email || '';
  const customerDisplayName =
    user?.displayName || customerProfile?.fullName || customerSession?.fullName || customerEmail;

  const saveCategory = useCallback(
    async (input: {
      id?: string;
      name: string;
      description?: string;
      order?: number;
      active?: boolean;
    }) => {
      const cleanName = input.name.trim().slice(0, 80);
      if (cleanName.length < 2) {
        throw new Error('Informe um nome válido para a categoria (mínimo 2 caracteres).');
      }

      const existing = input.id ? allCategoriesAdmin.find((c) => c.id === input.id) : undefined;
      const categoryId = existing
        ? existing.id
        : sanitizeId(slugify(cleanName)) || `cat-${Date.now().toString(36)}`;
      const uniqueId =
        !existing && allCategoriesAdmin.some((c) => c.id === categoryId)
          ? sanitizeId(`${categoryId}-${Date.now().toString(36)}`)
          : categoryId;

      const catPayload = {
        name: cleanName,
        slug: slugify(cleanName),
        description: String(input.description ?? existing?.description ?? '').trim().slice(0, 240),
        order:
          typeof input.order === 'number' && Number.isFinite(input.order)
            ? Math.max(0, Math.round(input.order))
            : existing?.order ?? allCategoriesAdmin.length + 1,
        active: input.active !== undefined ? Boolean(input.active) : existing?.active ?? true,
      };

      const affectedProducts = allProductsAdmin.filter(
        (p) => p.categoryId === uniqueId && p.categoryName !== cleanName
      );

      if (firebaseAdminVerified) {
        const batch = writeBatch(db);
        const now = serverTimestamp();
        batch.set(doc(db, 'categories', uniqueId), {
          ...catPayload,
          createdAt: existing?.createdAt || now,
          updatedAt: now,
        });
        for (const prod of affectedProducts) {
          batch.update(doc(db, 'products', prod.id), {
            categoryName: cleanName,
            updatedAt: now,
          });
        }
        await batch.commit();
      } else {
        if (!adminBearerToken) {
          throw new Error('Sessão administrativa expirada. Entre novamente no painel.');
        }
        const catRes = await fetch('/api/admin/store/upsert', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminBearerToken}`,
          },
          body: JSON.stringify({
            kind: 'categories',
            items: [{ id: uniqueId, ...catPayload }],
          }),
        });
        if (!catRes.ok) {
          const data = (await catRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || 'Não foi possível salvar a categoria.');
        }

        if (affectedProducts.length > 0) {
          await fetch('/api/admin/store/upsert', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminBearerToken}`,
            },
            body: JSON.stringify({
              kind: 'products',
              items: affectedProducts.map((p) => ({ ...p, categoryName: cleanName })),
            }),
          });
        }

        await refreshServerStoreState();
      }
    },
    [adminBearerToken, allCategoriesAdmin, allProductsAdmin, firebaseAdminVerified, refreshServerStoreState]
  );

  const deleteCategory = useCallback(
    async (cat: Category) => {
      if (firebaseAdminVerified) {
        await deleteDoc(doc(db, 'categories', cat.id));
      } else {
        if (!adminBearerToken) {
          throw new Error('Sessão administrativa expirada. Entre novamente no painel.');
        }
        const res = await fetch('/api/admin/store/delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminBearerToken}`,
          },
          body: JSON.stringify({
            kind: 'categories',
            id: cat.id,
          }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || 'Não foi possível remover a categoria.');
        }
        await refreshServerStoreState();
      }

      if (selectedCategoryFilter === cat.id) {
        setSelectedCategoryFilter('all');
      }
    },
    [adminBearerToken, firebaseAdminVerified, refreshServerStoreState, selectedCategoryFilter]
  );

  const value: StoreContextValue = {
    route,
    navigate,
    authReady,
    user,
    customerSession,
    isCustomerLoggedIn,
    customerEmail,
    customerDisplayName,
    isAdmin,
    firebaseAdminVerified,
    adminBearerToken,
    adminSessionEmail,
    adminAuthConfigured,
    setupInitialized,
    hasPendingServerOverrides,
    refreshAdminStatus,
    refreshServerStoreState,
    signInWithGoogle,
    registerCustomerWithEmail,
    loginCustomerWithEmail,
    saveCustomerProfile,
    refreshCustomerData,
    refreshAdminOrders,
    createOrder,
    updateOrderStatus,
    loginAdminWithCredentials,
    bootstrapAdminCredentials,
    logoutAdminSession,
    logout,
    settings,
    banners,
    categories,
    products,
    allProductsAdmin,
    allCategoriesAdmin,
    allBannersAdmin,
    ordersAdmin,
    customerOrders,
    couponsAdmin,
    customersAdmin,
    customerProfile,
    usingStarterShowcase,
    cart,
    cartOpen,
    setCartOpen,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    cartSubtotal,
    cartCount,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
    discountAmount,
    shippingCep,
    setShippingCep,
    selectedShippingQuote,
    setSelectedShippingQuote,
    selectedProduct,
    setSelectedProduct,
    searchQuery,
    setSearchQuery,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    saveCategory,
    deleteCategory,
    toasts,
    notify,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider');
  return ctx;
}
