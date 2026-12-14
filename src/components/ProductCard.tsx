import { useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBRL } from '../lib/validation';
import type { Product } from '../types/store';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { setSelectedProduct, addToCart } = useStore();
  const [imgError, setImgError] = useState(false);
  const [hovered, setHovered] = useState(false);

  const primaryImage = product.images[0] || '';
  const secondaryImage = product.images[1] || primaryImage;
  const activeImage = hovered && secondaryImage ? secondaryImage : primaryImage;

  const hasPromo = Boolean(product.promoPrice && product.promoPrice < product.price);
  const displayPrice = hasPromo && product.promoPrice ? product.promoPrice : product.price;
  const outOfStock = product.stock <= 0;

  return (
    <article
      className="group bg-white border border-[#EDE8E2] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="relative aspect-[3/4] w-full bg-[#F5E9DD]/45 overflow-hidden">
        <button
          type="button"
          onClick={() => setSelectedProduct(product)}
          className="w-full h-full text-left cursor-pointer block"
          aria-label={`Ver detalhes de ${product.name}`}
        >
          {!imgError && activeImage ? (
            <img
              src={activeImage}
              alt={product.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#FBF7F2] to-[#F5E9DD]">
              <span className="font-display text-2xl text-[#1A2A4A] mb-1">FREESTYLE</span>
              <span className="text-xs text-[#9C7935]">{product.name}</span>
            </div>
          )}
        </button>

        {/* International boutique hover quick-size bar */}
        {!outOfStock && product.sizes.length > 0 && (
          <div className="hidden sm:flex absolute inset-x-3 bottom-3 bg-[#FBF7F2]/95 backdrop-blur-sm border border-[#EDE8E2] rounded-full px-3 py-1.5 items-center justify-between gap-2 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 shadow-md">
            <span className="text-[11px] font-medium text-[#9C7935] pl-1 shrink-0">
              Compra rápida
            </span>
            <div className="flex items-center gap-1 overflow-x-auto">
              {product.sizes.slice(0, 5).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    addToCart(product, size, product.colors[0] || 'Natural', 1);
                  }}
                  className="btn-fs-chip px-2.5 py-1 text-[11px] font-medium text-[#1A2A4A] bg-white border border-[#EDE8E2] rounded-full hover:bg-[#1A2A4A] hover:text-white hover:border-[#1A2A4A] cursor-pointer whitespace-nowrap"
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          {/* Clean unboxed metadata with typographic separator */}
          <div className="flex items-center gap-2 text-xs text-[#9C7935]">
            <span>{product.categoryName}</span>
            {hasPromo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#1A2A4A]">Oferta</span>
              </>
            )}
            {!hasPromo && product.isNew && (
              <>
                <span aria-hidden="true">·</span>
                <span>Lançamento</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSelectedProduct(product)}
            className="text-left block w-full cursor-pointer"
          >
            <h3 className="font-display text-xl font-semibold text-[#1A2A4A] leading-snug group-hover:text-[#9C7935] transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="text-xs text-[#2C2B29]/60">
            {product.colors.join(' · ')}
          </p>
        </div>

        <div className="pt-3 border-t border-[#EDE8E2] flex items-center justify-between gap-3">
          <div className="tabular-nums">
            {hasPromo ? (
              <div className="flex flex-col">
                <span className="text-xs text-[#2C2B29]/45 line-through">
                  {formatBRL(product.price)}
                </span>
                <span className="text-base font-semibold text-[#1A2A4A]">
                  {formatBRL(displayPrice)}
                </span>
              </div>
            ) : (
              <span className="text-base font-semibold text-[#1A2A4A]">
                {formatBRL(displayPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() =>
              addToCart(product, product.sizes[0] || 'Único', product.colors[0] || 'Natural', 1)
            }
            className="btn-fs-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full bg-[#1A2A4A] text-white hover:bg-[#C5A15A] hover:text-[#1A2A4A] disabled:bg-[#EDE8E2] disabled:text-[#2C2B29]/45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'Esgotado' : 'Adicionar'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
