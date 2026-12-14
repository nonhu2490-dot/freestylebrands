import { useState } from 'react';
import { Check, Download, FileSpreadsheet, Trash2, Upload } from 'lucide-react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { db } from '../lib/firebase';
import {
  type ImportedProductDraft,
  parseProductImportFile,
  sanitizeId,
  sanitizeProductPayload,
} from '../lib/validation';
import type { Category } from '../types/store';

interface AdminBatchImporterProps {
  categories: Category[];
  onImported: (count: number) => void;
}

export function AdminBatchImporter({ categories, onImported }: AdminBatchImporterProps) {
  const { adminBearerToken, firebaseAdminVerified, refreshServerStoreState } = useStore();
  const [drafts, setDrafts] = useState<ImportedProductDraft[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const content = await file.text();
      const parsed = parseProductImportFile(content, file.name);
      if (parsed.length === 0) {
        setErrorMsg('Nenhum produto válido encontrado no arquivo.');
      } else {
        setDrafts(parsed);
      }
    } catch {
      setErrorMsg('Erro ao ler o arquivo JSON ou CSV. Verifique a formatação.');
    } finally {
      e.target.value = '';
    }
  };

  const updateDraft = (idx: number, patch: Partial<ImportedProductDraft>) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const downloadSampleCsv = () => {
    const csv = [
      'nome;sku;preco;preco_promocional;categoria;tamanhos;cores;estoque;descricao;fotografias',
      'Vestido Longo Jaipur Teste;FS-IMP-01;449.90;399.90;Vestidos Longos;P|M|G;Marfim & Ouro;12;Vestido em algodao indiano;https://exemplo.com/foto1.jpg',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-importacao-freestyle.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePublishAll = async () => {
    if (drafts.length === 0) return;
    setPublishing(true);
    setErrorMsg('');
    try {
      const batchDrafts = drafts.slice(0, 50).map((draft) => {
        const matchedCat =
          categories.find((c) => c.name.toLowerCase() === draft.categoryName.toLowerCase()) ||
          categories[0];

        const payload = sanitizeProductPayload({
          name: draft.name,
          sku: draft.sku,
          price: draft.price,
          promoPrice: draft.promoPrice,
          description: draft.description,
          categoryId: matchedCat?.id || sanitizeId(draft.categoryName || 'cultura-indiana'),
          categoryName: matchedCat?.name || draft.categoryName || 'Cultura Indiana',
          images: draft.images,
          sizes: draft.sizes,
          colors: draft.colors,
          stock: draft.stock,
          active: true,
          featured: false,
          bestseller: false,
          isNew: true,
        });

        const docId = sanitizeId(`${payload.slug}-${payload.sku}`);
        return { id: docId, ...payload };
      });

      if (firebaseAdminVerified) {
        const batch = writeBatch(db);
        const now = serverTimestamp();
        for (const item of batchDrafts) {
          const { id, ...rest } = item;
          batch.set(doc(db, 'products', id), {
            ...rest,
            createdAt: now,
            updatedAt: now,
          });
        }
        await batch.commit();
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
          body: JSON.stringify({ kind: 'products', items: batchDrafts }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || 'Erro ao publicar importação.');
        }
        await refreshServerStoreState();
      }

      const count = batchDrafts.length;
      setDrafts([]);
      onImported(count);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível publicar os produtos importados.'
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="bg-white border border-[#EDE8E2] rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EDE8E2] pb-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
            Importação em Lote (JSON & CSV)
          </h2>
          <p className="text-xs text-[#2C2B29]/70 mt-1">
            Importe seus arquivos de produtos, revise e edite cada campo antes de publicar na loja.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={downloadSampleCsv}
            className="btn-fs-secondary inline-flex items-center gap-2 px-5 py-2.5 border border-[#EDE8E2] rounded-full text-xs font-medium text-[#1A2A4A] hover:border-[#C5A15A] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Baixar Modelo CSV</span>
          </button>

          <label className="btn-fs-primary inline-flex items-center gap-2 px-5 py-2.5 bg-[#1A2A4A] text-white rounded-full text-xs font-medium hover:bg-[#C5A15A] cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Selecionar JSON ou CSV</span>
            <input
              type="file"
              accept=".json,.csv,application/json,text/csv"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
          {errorMsg}
        </div>
      )}

      {drafts.length === 0 ? (
        <div className="py-12 text-center space-y-2 border border-dashed border-[#EDE8E2] rounded-xl bg-[#FBF7F2]">
          <FileSpreadsheet className="w-8 h-8 text-[#C5A15A] mx-auto" />
          <p className="text-sm font-medium text-[#1A2A4A]">
            Nenhum arquivo carregado para revisão
          </p>
          <p className="text-xs text-[#2C2B29]/65 max-w-md mx-auto">
            Colunas aceitas: nome, sku, preco, preco_promocional, categoria, tamanhos, cores, estoque, descricao, fotografias.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#1A2A4A]">
              {drafts.length} produto(s) prontos para revisão e edição:
            </p>
            <button
              type="button"
              disabled={publishing}
              onClick={() => void handlePublishAll()}
              className="btn-fs-primary inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 text-white text-xs font-medium rounded-full hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{publishing ? 'Publicando...' : 'Publicar Produtos na Loja'}</span>
            </button>
          </div>

          <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
            {drafts.map((item, idx) => (
              <div
                key={`${item.sku}-${idx}`}
                className="p-4 bg-[#FBF7F2] border border-[#EDE8E2] rounded-xl grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
              >
                <div className="md:col-span-3">
                  <label className="block text-[11px] text-[#9C7935] mb-1">Nome</label>
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateDraft(idx, { name: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#EDE8E2] rounded text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] text-[#9C7935] mb-1">SKU</label>
                  <input
                    type="text"
                    value={item.sku}
                    onChange={(e) => updateDraft(idx, { sku: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#EDE8E2] rounded text-xs font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] text-[#9C7935] mb-1">Preço (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={item.price}
                    onChange={(e) => updateDraft(idx, { price: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#EDE8E2] rounded text-xs tabular-nums"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] text-[#9C7935] mb-1">Promoção</label>
                  <input
                    type="number"
                    step="0.01"
                    value={item.promoPrice ?? ''}
                    onChange={(e) =>
                      updateDraft(idx, {
                        promoPrice: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-white border border-[#EDE8E2] rounded text-xs tabular-nums"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] text-[#9C7935] mb-1">Estoque</label>
                  <input
                    type="number"
                    value={item.stock}
                    onChange={(e) => updateDraft(idx, { stock: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#EDE8E2] rounded text-xs tabular-nums"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== idx))}
                    className="btn-fs-icon p-2 text-red-600 hover:bg-red-50 rounded-full cursor-pointer"
                    aria-label="Remover item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
