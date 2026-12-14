import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { Banner, Category, Coupon, Product, StoreSettings } from '../types/store';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'FREESTYLE BRANDS',
  tagline: 'Liberdade que transcende sua essência!',
  concept: 'Cultura Indiana',
  storyText:
    'Nascida do encontro entre a fluidez da cultura indiana e a elegância solar do Brasil, a FREESTYLE BRANDS celebra mulheres que vestem leveza, identidade e movimento em cada detalhe.',
  whatsappNumber: '5586999990000',
  instagramUrl: 'https://www.instagram.com/freestylebrands/',
  contactEmail: 'atendimento@freestylebrands.com.br',
  locations: [
    {
      name: 'Freestyle Brands — Teresina Shopping',
      city: 'Teresina, PI',
      address: 'Av. Raul Lopes, 1000 · Bairro dos Noivos · Teresina Shopping',
      hours: 'Seg a Sáb: 10h às 22h · Dom: 14h às 20h',
    },
    {
      name: 'Freestyle Brands — Rio Anil Shopping',
      city: 'São Luís, MA',
      address: 'Av. São Luís Rei de França, 8 · Turu · Rio Anil Shopping',
      hours: 'Seg a Sáb: 10h às 22h · Dom: 14h às 20h',
    },
  ],
  shippingOriginCep: '64049000',
  shippingEnabledServices: ['correios_pac', 'correios_sedex'],
  freeShippingThreshold: 0,
  defaultFlatShipping: 0,
  correiosConfigured: true,
  melhorenvioConfigured: false,
  jadlogConfigured: false,
  seoTitle: 'FREESTYLE BRANDS — Cultura Indiana | Moda Feminina',
  seoDescription:
    'Liberdade que transcende sua essência! Vestidos longos, kaftans e conjuntos exclusivos inspirados na Cultura Indiana.',
};

export const INITIAL_CATEGORIES: Category[] = [
  {
    id: 'vestidos-longos',
    name: 'Vestidos Longos',
    slug: 'vestidos-longos',
    description: 'Modelagens fluidas com estampas botânicas e block-print indiano.',
    order: 1,
    active: true,
  },
  {
    id: 'kaftans-tunicas',
    name: 'Kaftans & Túnicas',
    slug: 'kaftans-tunicas',
    description: 'Peças soltas em seda e viscose premium com bordados artesanais.',
    order: 2,
    active: true,
  },
  {
    id: 'conjuntos',
    name: 'Conjuntos',
    slug: 'conjuntos',
    description: 'Coordenações versáteis com acabamento em dourado sutil.',
    order: 3,
    active: true,
  },
  {
    id: 'vestidos-midi',
    name: 'Vestidos Midi',
    slug: 'vestidos-midi',
    description: 'Cortes contemporâneos que unem tradição artesanal e frescor.',
    order: 4,
    active: true,
  },
];

export const INITIAL_BANNERS: Banner[] = [
  {
    id: 'banner-cultura-indiana',
    title: 'Cultura Indiana em Movimento',
    subtitle: 'Liberdade que transcende sua essência! Coleção cápsula em algodão indiano e fios dourados.',
    ctaText: 'Explorar Coleção',
    ctaLink: '#catalogo',
    imageUrl: '/src/assets/images/hero_cultura_indiana_1797284847899.jpg',
    active: true,
    order: 1,
  },
  {
    id: 'banner-noite-indigo',
    title: 'Série Índigo & Ouro',
    subtitle: 'Kaftans e conjuntos fluidos desenhados para acompanhar do entardecer ao evento especial.',
    ctaText: 'Ver Novidades',
    ctaLink: '#novidades',
    imageUrl: '/src/assets/images/banner_colecao_indigo_1797284847271.jpg',
    active: true,
    order: 2,
  },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'vestido-longo-jaipur-ouro',
    name: 'Vestido Longo Jaipur Block-Print',
    slug: 'vestido-longo-jaipur-ouro',
    sku: 'FS-JPR-001',
    price: 459.9,
    promoPrice: 389.9,
    description:
      'Vestido longo confeccionado em algodão nobre indiano com estampa artesanal block-print dourada sobre fundo marfim. Decote em V delicado, mangas levemente evasê e caimento fluido que valoriza a leveza de cada passo.',
    categoryId: 'vestidos-longos',
    categoryName: 'Vestidos Longos',
    images: [
      '/src/assets/images/product_vestido_jaipur_1797284848399.jpg',
      '/src/assets/images/hero_cultura_indiana_1797284847899.jpg',
    ],
    sizes: ['P', 'M', 'G', 'GG'],
    colors: ['Marfim & Ouro', 'Areia'],
    stock: 14,
    active: true,
    featured: true,
    bestseller: true,
    isNew: true,
    seoTitle: 'Vestido Longo Jaipur Block-Print | FREESTYLE BRANDS',
    seoDescription: 'Vestido longo em algodão indiano marfim e dourado. Cultura Indiana Freestyle Brands.',
  },
  {
    id: 'kaftan-varanasi-champagne',
    name: 'Kaftan Varanasi Seda Champagne',
    slug: 'kaftan-varanasi-champagne',
    sku: 'FS-VRN-002',
    price: 529.9,
    promoPrice: null,
    description:
      'Kaftan fluido em blend de seda e viscose na tonalidade champagne, enriquecido com bordado paisley dourado no decote e na barra. Peça atemporal que traduz a essência da Cultura Indiana.',
    categoryId: 'kaftans-tunicas',
    categoryName: 'Kaftans & Túnicas',
    images: [
      '/src/assets/images/product_kaftan_varanasi_1797284846544.jpg',
    ],
    sizes: ['Único', 'P/M', 'G/GG'],
    colors: ['Champagne Dourado'],
    stock: 9,
    active: true,
    featured: true,
    bestseller: true,
    isNew: true,
    seoTitle: 'Kaftan Varanasi Seda Champagne | FREESTYLE BRANDS',
    seoDescription: 'Kaftan champagne bordado em dourado com inspiração artesanal indiana.',
  },
  {
    id: 'conjunto-udaipur-indigo',
    name: 'Conjunto Palazzo Udaipur Índigo',
    slug: 'conjunto-palazzo-udaipur-indigo',
    sku: 'FS-UDP-003',
    price: 489.9,
    promoPrice: 429.9,
    description:
      'Conjunto em linho e algodão no azul profundo da marca com acabamento em galão dourado. Composto por blusa transpassada estruturada e calça pantalona ampla de movimento leve.',
    categoryId: 'conjuntos',
    categoryName: 'Conjuntos',
    images: [
      '/src/assets/images/product_conjunto_udaipur_1797284848652.jpg',
      '/src/assets/images/banner_colecao_indigo_1797284847271.jpg',
    ],
    sizes: ['P', 'M', 'G'],
    colors: ['Azul Índigo & Ouro'],
    stock: 11,
    active: true,
    featured: true,
    bestseller: false,
    isNew: true,
    seoTitle: 'Conjunto Palazzo Udaipur Índigo | FREESTYLE BRANDS',
    seoDescription: 'Conjunto azul índigo com detalhes dourados e modelagem pantalona fluida.',
  },
  {
    id: 'vestido-midi-lotus-bordado',
    name: 'Vestido Midi Lótus Imperial',
    slug: 'vestido-midi-lotus-bordado',
    sku: 'FS-LTS-004',
    price: 549.9,
    promoPrice: null,
    description:
      'Vestido midi em tecido natural off-white com bordados geométricos inspirados na flor de lótus em fio dourado acetinado. Cintura marcada e saia evasê para ocasiões especiais.',
    categoryId: 'vestidos-midi',
    categoryName: 'Vestidos Midi',
    images: [
      '/src/assets/images/product_vestido_lotus_1797284849105.jpg',
    ],
    sizes: ['PP', 'P', 'M', 'G'],
    colors: ['Pérola & Dourado'],
    stock: 6,
    active: true,
    featured: true,
    bestseller: true,
    isNew: false,
    seoTitle: 'Vestido Midi Lótus Imperial | FREESTYLE BRANDS',
    seoDescription: 'Vestido midi bordado com motivos de lótus em dourado sobre pérola.',
  },
  {
    id: 'vestido-surya-ouro-solar',
    name: 'Vestido Longo Surya Três Marias',
    slug: 'vestido-longo-surya-tres-marias',
    sku: 'FS-SRY-005',
    price: 499.9,
    promoPrice: 419.9,
    description:
      'Vestido três marias em cambraia leve com estampa solar dourada e decote alongado. Mangas bufantes com punho delicado e saia ampla de alto giro.',
    categoryId: 'vestidos-longos',
    categoryName: 'Vestidos Longos',
    images: [
      '/src/assets/images/hero_cultura_indiana_1797284847899.jpg',
      '/src/assets/images/product_vestido_jaipur_1797284848399.jpg',
    ],
    sizes: ['P', 'M', 'G', 'GG'],
    colors: ['Creme Solar & Ouro'],
    stock: 4,
    active: true,
    featured: false,
    bestseller: true,
    isNew: false,
    seoTitle: 'Vestido Longo Surya Três Marias | FREESTYLE BRANDS',
    seoDescription: 'Vestido longo três marias fluido com estampa dourada indiana.',
  },
  {
    id: 'kaftan-safira-noite-indiana',
    name: 'Kaftan Safira Noite Indiana',
    slug: 'kaftan-safira-noite-indiana',
    sku: 'FS-SFR-006',
    price: 469.9,
    promoPrice: null,
    description:
      'Kaftan longo azul marinho safira com estamparia floral indiana em dourado antigo e tassels artesanais na barra. Toque macio e frescor natural.',
    categoryId: 'kaftans-tunicas',
    categoryName: 'Kaftans & Túnicas',
    images: [
      '/src/assets/images/banner_colecao_indigo_1797284847271.jpg',
      '/src/assets/images/product_conjunto_udaipur_1797284848652.jpg',
    ],
    sizes: ['Único', 'P/M', 'G/GG'],
    colors: ['Azul Safira & Ouro'],
    stock: 8,
    active: true,
    featured: false,
    bestseller: false,
    isNew: true,
    seoTitle: 'Kaftan Safira Noite Indiana | FREESTYLE BRANDS',
    seoDescription: 'Kaftan longo azul marinho com estampa dourada indiana.',
  },
];

export const INITIAL_COUPON: Coupon = {
  id: 'CULTURA10',
  code: 'CULTURA10',
  discountType: 'percentage',
  discountValue: 10,
  minOrderValue: 200,
  active: true,
  expiresAt: '2027-12-31',
};

export async function initializeFreestyleStoreInFirestore(adminUser: {
  uid: string;
  email: string;
  name: string;
  seedCatalog?: boolean;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'config', 'setupStatus'), {
      initialized: true,
      createdAt: now,
    });

    batch.set(doc(db, 'admins', adminUser.uid), {
      uid: adminUser.uid,
      email: adminUser.email,
      name: adminUser.name,
      role: 'owner',
      createdAt: now,
    });

    batch.set(doc(db, 'settings', 'store'), {
      ...DEFAULT_STORE_SETTINGS,
      updatedAt: now,
    });

    if (adminUser.seedCatalog) {
      for (const cat of INITIAL_CATEGORIES) {
        batch.set(doc(db, 'categories', cat.id), {
          name: cat.name,
          slug: cat.slug,
          description: cat.description || '',
          order: cat.order,
          active: cat.active,
          createdAt: now,
          updatedAt: now,
        });
      }

      for (const banner of INITIAL_BANNERS) {
        batch.set(doc(db, 'banners', banner.id), {
          title: banner.title,
          subtitle: banner.subtitle,
          ctaText: banner.ctaText,
          ctaLink: banner.ctaLink,
          imageUrl: banner.imageUrl,
          active: banner.active,
          order: banner.order,
          createdAt: now,
          updatedAt: now,
        });
      }

      for (const prod of INITIAL_PRODUCTS) {
        batch.set(doc(db, 'products', prod.id), {
          name: prod.name,
          slug: prod.slug,
          sku: prod.sku,
          price: prod.price,
          promoPrice: prod.promoPrice,
          description: prod.description,
          categoryId: prod.categoryId,
          categoryName: prod.categoryName,
          images: prod.images,
          sizes: prod.sizes,
          colors: prod.colors,
          stock: prod.stock,
          active: prod.active,
          featured: prod.featured,
          bestseller: prod.bestseller,
          isNew: prod.isNew,
          seoTitle: prod.seoTitle || prod.name,
          seoDescription: prod.seoDescription || prod.description.slice(0, 160),
          createdAt: now,
          updatedAt: now,
        });
      }

      batch.set(doc(db, 'coupons', INITIAL_COUPON.id), {
        code: INITIAL_COUPON.code,
        discountType: INITIAL_COUPON.discountType,
        discountValue: INITIAL_COUPON.discountValue,
        minOrderValue: INITIAL_COUPON.minOrderValue,
        active: INITIAL_COUPON.active,
        expiresAt: INITIAL_COUPON.expiresAt || '',
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/setupStatus');
  }
}
