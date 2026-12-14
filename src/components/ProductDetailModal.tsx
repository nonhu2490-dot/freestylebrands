import { useEffect, useState } from 'react';
import { Check, Ruler, ShoppingBag, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { formatBRL } from '../lib/validation';

export function ProductDetailModal() {
  const { selectedProduct, setSelectedProduct, addToCart } = useStore();
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  useEffect(() => {
    if (selectedProduct) {
      setSelectedImage(0);
      setSelectedSize(selectedProduct.sizes[0] || 'Único');
      setSelectedColor(selectedProduct.colors[0] || 'Natural');
      setShowSizeGuide(false);
    }
  }, [selectedProduct]);

  if (!selectedProduct) return null;

  const hasPromo = Boolean(
    selectedProduct.promoPrice && selectedProduct.promoPrice < selectedProduct.price
  );
  const finalPrice =
    hasPromo && selectedProduct.promoPrice ? selectedProduct.promoPrice : selectedProduct.price;
  const outOfStock = selectedProduct.stock <= 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A2A4A]/55 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={selectedProduct.name}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="bg-[#FBF7F2] border border-[#EDE8E2] rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl my-auto"
      >
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#EDE8E2]">
          <div className="flex items-center gap-2 text-xs text-[#9C7935]">
            <span>{selectedProduct.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{selectedProduct.sku}</span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedProduct(null)}
            className="btn-fs-icon p-2 rounded-full text-[#2C2B29]/70 hover:text-[#1A2A4A] hover:bg-[#F5E9DD] cursor-pointer"
            aria-label="Fechar detalhes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Gallery left */}
          <div className="md:col-span-6 bg-white p-6 space-y-4">
            <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#F5E9DD]/40 group">
              <img
                src={selectedProduct.images[selectedImage] || selectedProduct.images[0]}
                alt={selectedProduct.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            {selectedProduct.images.length > 1 && (
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {selectedProduct.images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    className={`w-16 h-20 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                      selectedImage === idx ? 'border-[#C5A15A]' : 'border-[#EDE8E2]'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${selectedProduct.name} - foto ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous purchase module right */}
          <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-3xl font-semibold text-[#1A2A4A] leading-tight">
                  {selectedProduct.name}
                </h2>
                <div className="mt-3 flex items-baseline gap-3 tabular-nums">
                  <span className="text-2xl font-semibold text-[#1A2A4A]">
                    {formatBRL(finalPrice)}
                  </span>
                  {hasPromo && (
                    <span className="text-sm text-[#2C2B29]/45 line-through">
                      {formatBRL(selectedProduct.price)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#2C2B29]/60">
                  {outOfStock
                    ? 'Produto indisponível no momento'
                    : `${selectedProduct.stock} unidades disponíveis em estoque`}
                </p>
              </div>

              <p className="text-sm text-[#2C2B29]/80 leading-relaxed">
                {selectedProduct.description}
              </p>

              {/* Size selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#1A2A4A]">Tamanho</span>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs text-[#9C7935] hover:underline cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Guia de medidas</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedProduct.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`btn-fs-chip px-4 py-2 text-xs font-medium rounded-full border cursor-pointer ${
                        selectedSize === size
                          ? 'bg-[#1A2A4A] text-white border-[#1A2A4A]'
                          : 'bg-white text-[#2C2B29] border-[#EDE8E2] hover:border-[#C5A15A]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                {showSizeGuide && (
                  <div className="p-3 bg-white border border-[#EDE8E2] rounded-xl text-[11px] text-[#2C2B29]/80 space-y-1">
                    <p className="font-semibold text-[#1A2A4A]">Medidas Referência (cm)</p>
                    <p>P (38): Busto 88-92 · Cintura 68-74 · Quadril 94-98</p>
                    <p>M (40): Busto 93-98 · Cintura 75-80 · Quadril 99-104</p>
                    <p>G (42/44): Busto 99-106 · Cintura 81-88 · Quadril 105-112</p>
                  </div>
                )}
              </div>

              {/* Color selector */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-[#1A2A4A]">Cor / Estampa</span>
                <div className="flex flex-wrap gap-2">
                  {selectedProduct.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`btn-fs-chip inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full border cursor-pointer ${
                        selectedColor === color
                          ? 'bg-[#F5E9DD] text-[#1A2A4A] border-[#C5A15A]'
                          : 'bg-white text-[#2C2B29] border-[#EDE8E2] hover:border-[#C5A15A]'
                      }`}
                    >
                      {selectedColor === color && <Check className="w-3.5 h-3.5 text-[#9C7935]" />}
                      <span>{color}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#EDE8E2]">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  addToCart(selectedProduct, selectedSize, selectedColor, 1);
                  setSelectedProduct(null);
                }}
                className="btn-fs-primary w-full py-3.5 px-6 bg-[#1A2A4A] text-white text-sm font-medium rounded-full hover:bg-[#C5A15A] hover:text-[#1A2A4A] disabled:bg-[#EDE8E2] disabled:text-[#2C2B29]/45 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{outOfStock ? 'Produto Esgotado' : 'Adicionar ao Carrinho'}</span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
