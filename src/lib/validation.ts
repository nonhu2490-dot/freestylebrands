import type { Product } from '../types/store';

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SLUG_PATTERN: /^[a-z0-9-]+$/,
  COUPON_PATTERN: /^[A-Z0-9_-]+$/,
  WHATSAPP_PATTERN: /^[0-9]{10,15}$/,
  PRODUCT_NAME_MAX: 140,
  PRODUCT_DESC_MAX: 3000,
  SKU_MAX: 64,
  IMAGES_MAX: 10,
  SIZES_MAX: 15,
  COLORS_MAX: 15,
  ITEMS_MAX: 30,
};

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140) || 'peca-freestyle';
}

export function sanitizeId(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || `item-${Date.now()}`;
}

export function normalizeWhatsapp(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) {
    return digits.slice(0, 15);
  }
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits.slice(0, 15);
}

export function formatCep(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 8);
  if (digits.length > 5) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  return digits;
}

export function sanitizeProductPayload(
  raw: Partial<Product> & {
    name: string;
    price: number;
    categoryId: string;
    categoryName: string;
  }
): Omit<Product, 'id' | 'createdAt' | 'updatedAt'> {
  const name = String(raw.name || '').trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
  const slug = slugify(raw.slug || name);
  const sku = String(raw.sku || `FS-${Date.now().toString().slice(-5)}`)
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, BLUEPRINT_LIMITS.SKU_MAX) || 'FS-SKU';
  const price = Math.max(0, Math.min(1000000, Number(raw.price) || 0));
  const promoRaw = raw.promoPrice !== null && raw.promoPrice !== undefined && String(raw.promoPrice) !== ''
    ? Number(raw.promoPrice)
    : null;
  const promoPrice =
    promoRaw !== null && Number.isFinite(promoRaw) && promoRaw >= 0 && promoRaw < price
      ? promoRaw
      : null;

  const images = (Array.isArray(raw.images) ? raw.images : [])
    .map((url) => String(url).trim().slice(0, 600))
    .filter((url) => url.startsWith('https://') || url.startsWith('http://') || url.startsWith('/'))
    .slice(0, BLUEPRINT_LIMITS.IMAGES_MAX);

  if (images.length === 0) {
    images.push('/src/assets/images/product_vestido_jaipur_1797284848399.jpg');
  }

  const sizes = (Array.isArray(raw.sizes) ? raw.sizes : ['P', 'M', 'G'])
    .map((s) => String(s).trim().slice(0, 24))
    .filter(Boolean)
    .slice(0, BLUEPRINT_LIMITS.SIZES_MAX);

  const colors = (Array.isArray(raw.colors) ? raw.colors : ['Off-White & Dourado'])
    .map((c) => String(c).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, BLUEPRINT_LIMITS.COLORS_MAX);

  return {
    name: name.length >= 2 ? name : 'Peça Freestyle Brands',
    slug,
    sku,
    price,
    promoPrice,
    description: String(raw.description || '').trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_DESC_MAX),
    categoryId: sanitizeId(raw.categoryId || 'vestidos'),
    categoryName: String(raw.categoryName || 'Vestidos').trim().slice(0, 80),
    images,
    sizes: sizes.length > 0 ? sizes : ['Único'],
    colors: colors.length > 0 ? colors : ['Natural'],
    stock: Math.max(0, Math.min(1000000, Math.floor(Number(raw.stock) || 0))),
    active: raw.active !== undefined ? Boolean(raw.active) : true,
    featured: Boolean(raw.featured),
    bestseller: Boolean(raw.bestseller),
    isNew: raw.isNew !== undefined ? Boolean(raw.isNew) : true,
    seoTitle: String(raw.seoTitle || name).trim().slice(0, 120),
    seoDescription: String(raw.seoDescription || raw.description || name).trim().slice(0, 260),
  };
}

export interface ImportedProductDraft {
  name: string;
  sku: string;
  price: number;
  promoPrice: number | null;
  description: string;
  categoryName: string;
  images: string[];
  sizes: string[];
  colors: string[];
  stock: number;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseProductImportFile(content: string, filename: string): ImportedProductDraft[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json') || content.trim().startsWith('[') || content.trim().startsWith('{')) {
    const parsed = JSON.parse(content) as unknown;
    const rows = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { products?: unknown[] })?.products)
        ? (parsed as { products: unknown[] }).products
        : [];
    return rows.map((row) => {
      const r = row as Record<string, unknown>;
      const splitList = (val: unknown, fallback: string[]) =>
        Array.isArray(val)
          ? val.map((v) => String(v).trim()).filter(Boolean)
          : typeof val === 'string' && val.trim()
            ? val.split(/[;|,]/).map((s) => s.trim()).filter(Boolean)
            : fallback;
      return {
        name: String(r.name || r.nome || 'Peça Importada').trim(),
        sku: String(r.sku || r.codigo || `IMP-${Math.floor(Math.random() * 9000 + 1000)}`).trim(),
        price: Number(r.price ?? r.preco ?? 0) || 0,
        promoPrice:
          r.promoPrice !== undefined && r.promoPrice !== null && r.promoPrice !== ''
            ? Number(r.promoPrice)
            : r.preco_promocional !== undefined && r.preco_promocional !== ''
              ? Number(r.preco_promocional)
              : null,
        description: String(r.description || r.descricao || '').trim(),
        categoryName: String(r.categoryName || r.categoria || 'Cultura Indiana').trim(),
        images: splitList(r.images ?? r.fotos ?? r.fotografias, []),
        sizes: splitList(r.sizes ?? r.tamanhos, ['P', 'M', 'G']),
        colors: splitList(r.colors ?? r.cores, ['Natural']),
        stock: Number(r.stock ?? r.estoque ?? 0) || 0,
      };
    });
  }

  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return [];
  }
  const delimiter = lines[0].includes(';') ? ';' : ',';
  const headers = parseCsvLine(lines[0], delimiter).map((h) =>
    h
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
  );

  const findIndex = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));
  const idxName = findIndex(['name', 'nome', 'produto', 'nome do produto']);
  const idxSku = findIndex(['sku', 'codigo', 'codigo do produto']);
  const idxPrice = findIndex(['price', 'preco', 'valor']);
  const idxPromo = findIndex(['promoprice', 'preco_promocional', 'preco promocional', 'promocao']);
  const idxDesc = findIndex(['description', 'descricao']);
  const idxCat = findIndex(['category', 'categoryname', 'categoria']);
  const idxImages = findIndex(['images', 'fotos', 'fotografias', 'imagem']);
  const idxSizes = findIndex(['sizes', 'tamanhos', 'tamanho']);
  const idxColors = findIndex(['colors', 'cores', 'cor']);
  const idxStock = findIndex(['stock', 'estoque', 'quantidade']);

  const toNumber = (val?: string) => {
    if (!val) return 0;
    const normalized = val.replace(/[R$\s]/g, '').replace(',', '.');
    return Number(normalized) || 0;
  };

  const toList = (val: string | undefined, fallback: string[]) =>
    val && val.trim()
      ? val.split(/[|;]/).flatMap((v) => v.split(',')).map((s) => s.trim()).filter(Boolean)
      : fallback;

  return lines.slice(1).map((line, i) => {
    const cols = parseCsvLine(line, delimiter);
    const promoNum = idxPromo >= 0 && cols[idxPromo] ? toNumber(cols[idxPromo]) : null;
    return {
      name: (idxName >= 0 ? cols[idxName] : cols[0]) || `Peça Importada ${i + 1}`,
      sku: (idxSku >= 0 ? cols[idxSku] : '') || `CSV-${i + 101}`,
      price: toNumber(idxPrice >= 0 ? cols[idxPrice] : cols[1]),
      promoPrice: promoNum && promoNum > 0 ? promoNum : null,
      description: (idxDesc >= 0 ? cols[idxDesc] : '') || '',
      categoryName: (idxCat >= 0 ? cols[idxCat] : '') || 'Cultura Indiana',
      images: toList(idxImages >= 0 ? cols[idxImages] : undefined, []),
      sizes: toList(idxSizes >= 0 ? cols[idxSizes] : undefined, ['P', 'M', 'G']),
      colors: toList(idxColors >= 0 ? cols[idxColors] : undefined, ['Natural']),
      stock: Math.max(0, Math.floor(toNumber(idxStock >= 0 ? cols[idxStock] : undefined))),
    };
  });
}
