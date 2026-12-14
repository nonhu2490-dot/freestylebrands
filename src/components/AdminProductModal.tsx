import { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { auth, db } from '../lib/firebase';
import { sanitizeId, sanitizeProductPayload } from '../lib/validation';
import type { Category, Product } from '../types/store';

interface AdminProductModalProps {
  open: boolean;
  editingProduct: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export function AdminProductModal({
  open,
  editingProduct,
  categories,
  onClose,
  onSaved,
}: AdminProductModalProps) {
  const { adminBearerToken, firebaseAdminVerified, refreshServerStoreState } = useStore();
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [promoPrice, setPromoPrice] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sizesText, setSizesText] = useState('P, M, G, GG');
  const [colorsText, setColorsText] = useState('Marfim & Ouro');
  const [stock, setStock] = useState('10');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [manualUrl, setManualUrl] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [active, setActive] = useState(true);
  const [featured, setFeatured] = useState(true);
  const [bestseller, setBestseller] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setPrice(String(editingProduct.price));
      setPromoPrice(editingProduct.promoPrice ? String(editingProduct.promoPrice) : '');
      setCategoryId(editingProduct.categoryId);
      setSizesText(editingProduct.sizes.join(', '));
      setColorsText(editingProduct.colors.join(', '));
      setStock(String(editingProduct.stock));
      setDescription(editingProduct.description);
      setImages(editingProduct.images);
      setSeoTitle(editingProduct.seoTitle || '');
      setSeoDescription(editingProduct.seoDescription || '');
      setActive(editingProduct.active);
      setFeatured(editingProduct.featured);
      setBestseller(editingProduct.bestseller);
      setIsNew(editingProduct.isNew);
    } else {
      setName('');
      setSku(`FS-${Math.floor(1000 + Math.random() * 9000)}`);
      setPrice('');
      setPromoPrice('');
      setCategoryId(categories[0]?.id || 'vestidos-longos');
      setSizesText('P, M, G, GG');
      setColorsText('Marfim & Ouro');
      setStock('10');
      setDescription('');
      setImages([]);
      setSeoTitle('');
      setSeoDescription('');
      setActive(true);
      setFeatured(true);
      setBestseller(false);
      setIsNew(true);
    }
    setErrorMsg('');
  }, [open, editingProduct, categories]);

  if (!open) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const token = (await auth.currentUser?.getIdToken()) || adminBearerToken;
      if (!token) throw new Error('Sessão expirada');

      const uploadedUrls: string[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        const base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
          reader.readAsDataURL(file);
        });

        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            filename: file.name,
            contentType: file.type,
            base64Data,
          }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) {
          throw new Error(data.error || 'Erro ao enviar imagem.');
        }
        uploadedUrls.push(data.url);
      }

      setImages((prev) => [...prev, ...uploadedUrls].slice(0, 10));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha no upload.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = async (urlToRemove: string) => {
    setImages((prev) => prev.filter((u) => u !== urlToRemove));
    try {
      const token = (await auth.currentUser?.getIdToken()) || adminBearerToken;
      if (token && (urlToRemove.startsWith('/uploads/') || urlToRemove.includes('blob.vercel-storage.com'))) {
        await fetch('/api/upload', {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ url: urlToRemove }),
        });
      }
    } catch {
      // Non-blocking cleanup
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const cat = categories.find((c) => c.id === categoryId) || categories[0];
      const payload = sanitizeProductPayload({
        name,
        sku,
        price: Number(price),
        promoPrice: promoPrice ? Number(promoPrice) : null,
        description,
        categoryId: cat?.id || 'vestidos-longos',
        categoryName: cat?.name || 'Vestidos Longos',
        images,
        sizes: sizesText.split(',').map((s) => s.trim()).filter(Boolean),
        colors: colorsText.split(',').map((c) => c.trim()).filter(Boolean),
        stock: Number(stock),
        active,
        featured,
        bestseller,
        isNew,
        seoTitle: seoTitle || name,
        seoDescription: seoDescription || description,
      });

      const docId = editingProduct
        ? editingProduct.id
        : sanitizeId(`${payload.slug}-${Date.now().toString(36)}`);

      if (firebaseAdminVerified) {
        await setDoc(doc(db, 'products', docId), {
          ...payload,
          createdAt: editingProduct?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        if (!adminBearerToken) {
          throw new Error('Sessão expirada. Entre novamente no painel administrativo.');
        }
        const res = await fetch('/api/admin/store/upsert', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminBearerToken}`,
          },
          body: JSON.stringify({
            kind: 'products',
            items: [{ id: docId, ...payload }],
          }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || 'Erro ao salvar produto.');
        }
        await refreshServerStoreState();
      }

      onSaved(editingProduct ? 'Produto atualizado com sucesso!' : 'Produto cadastrado na loja!');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar o produto. Verifique suas permissões.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1A2A4A]/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#FBF7F2] border border-[#EDE8E2] rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 bg-white border-b border-[#EDE8E2] flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
            {editingProduct ? `Editar: ${editingProduct.name}` : 'Novo Produto'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-fs-icon p-2 rounded-full text-[#2C2B29]/70 hover:bg-[#F5E9DD] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Nome do produto *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-[#EDE8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Código SKU *</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-[#EDE8E2] rounded-lg text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Preço (R$) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-[#EDE8E2] rounded-lg text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Preço Promocional</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={promoPrice}
                onChange={(e) => setPromoPrice(e.target.value)}
                placeholder="Opcional"
                className="w-full px-3.5 py-2 bg-white border border-[#EDE8E2] rounded-lg text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Estoque *</label>
              <input
                type="number"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-[#EDE8E2] rounded-lg text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Categoria *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">
                Tamanhos (separados por vírgula)
              </label>
              <input
                type="text"
                value={sizesText}
                onChange={(e) => setSizesText(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-[#EDE8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">
                Cores (separadas por vírgula)
              </label>
              <input
                type="text"
                value={colorsText}
                onChange={(e) => setColorsText(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-[#EDE8E2] rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1A2A4A] mb-1">Descrição completa</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 bg-white border border-[#EDE8E2] rounded-lg text-sm"
            />
          </div>

          {/* Multi-image upload */}
          <div className="bg-white border border-[#EDE8E2] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1A2A4A]">
                Fotografias do Produto ({images.length}/10)
              </span>
              <label className="btn-fs-primary inline-flex items-center gap-2 px-4 py-2 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Enviando...' : 'Upload de Fotos (Vercel Blob)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder="Ou cole a URL de uma imagem (https://...)"
                className="flex-1 px-4 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-full text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (manualUrl.trim()) {
                    setImages((prev) => [...prev, manualUrl.trim()].slice(0, 10));
                    setManualUrl('');
                  }
                }}
                className="btn-fs-icon px-3.5 py-2 bg-[#F5E9DD] text-[#1A2A4A] text-xs font-medium rounded-full hover:bg-[#C5A15A] hover:text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 pt-2">
                {images.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative group rounded-lg overflow-hidden border border-[#EDE8E2] aspect-[3/4]">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => void handleRemoveImage(url)}
                      className="btn-fs-icon absolute top-1.5 right-1.5 p-1.5 bg-white/95 text-red-600 rounded-full shadow cursor-pointer"
                      aria-label="Remover foto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-[#1A2A4A]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-[#1A2A4A]" />
              <span>Ativo na loja</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="accent-[#1A2A4A]" />
              <span>Destaque</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={bestseller} onChange={(e) => setBestseller(e.target.checked)} className="accent-[#1A2A4A]" />
              <span>Mais vendido</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="accent-[#1A2A4A]" />
              <span>Novidade</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EDE8E2]">
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">SEO Title</label>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A2A4A] mb-1">SEO Meta Description</label>
              <input
                type="text"
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#EDE8E2] rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#EDE8E2]">
            <button
              type="button"
              onClick={onClose}
              className="btn-fs-secondary px-5 py-2.5 border border-[#EDE8E2] bg-white rounded-full text-xs font-medium text-[#1A2A4A] hover:border-[#C5A15A] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-fs-primary px-6 py-2.5 bg-[#1A2A4A] text-white rounded-full text-xs font-medium hover:bg-[#C5A15A] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Salvando...' : 'Salvar Produto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
