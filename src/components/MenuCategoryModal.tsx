import { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, FolderPlus, Pencil, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Category } from '../types/store';

interface MenuCategoryModalProps {
  open: boolean;
  initialEditCategory?: Category | null;
  onClose: () => void;
}

export function MenuCategoryModal({
  open,
  initialEditCategory = null,
  onClose,
}: MenuCategoryModalProps) {
  const { allCategoriesAdmin, saveCategory, deleteCategory, notify } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [order, setOrder] = useState('1');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const resetForm = (nextOrder = allCategoriesAdmin.length + 1) => {
    setEditingId(null);
    setName('');
    setDescription('');
    setOrder(String(nextOrder));
    setActive(true);
  };

  useEffect(() => {
    if (!open) return;
    if (initialEditCategory) {
      setEditingId(initialEditCategory.id);
      setName(initialEditCategory.name);
      setDescription(initialEditCategory.description || '');
      setOrder(String(initialEditCategory.order ?? 1));
      setActive(initialEditCategory.active !== false);
    } else {
      resetForm(allCategoriesAdmin.length + 1);
    }
  }, [open, initialEditCategory]);

  if (!open) return null;

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description || '');
    setOrder(String(cat.order ?? 1));
    setActive(cat.active !== false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCategory({
        id: editingId || undefined,
        name,
        description,
        order: Number(order) || 1,
        active,
      });
      notify(
        editingId ? 'Categoria atualizada no menu e catálogo!' : 'Nova categoria adicionada ao menu!',
        'success'
      );
      resetForm(allCategoriesAdmin.length + (editingId ? 1 : 2));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao salvar categoria.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat: Category) => {
    try {
      await saveCategory({
        id: cat.id,
        name: cat.name,
        description: cat.description,
        order: cat.order,
        active: cat.active === false,
      });
      notify(
        `Categoria "${cat.name}" ${cat.active === false ? 'ativada' : 'ocultada'} no menu.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao atualizar status.', 'error');
    }
  };

  const handleDelete = async (cat: Category) => {
    try {
      await deleteCategory(cat);
      if (editingId === cat.id) {
        resetForm();
      }
      notify(`Categoria "${cat.name}" removida.`, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao remover categoria.', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A2A4A]/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Gerenciar categorias do site"
    >
      <div className="bg-[#FBF7F2] border border-[#EDE8E2] rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-white border-b border-[#EDE8E2] flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#9C7935]">
              Menu & Catálogo
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#1A2A4A]">
              Gerenciar Categorias do Site
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-fs-icon p-2 text-[#2C2B29]/70 hover:bg-[#F5E9DD] rounded-full cursor-pointer"
            aria-label="Fechar gerenciador de categorias"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Add / Edit form */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#EDE8E2] rounded-2xl p-5 space-y-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1A2A4A]">
                <FolderPlus className="w-4 h-4 text-[#C5A15A]" />
                <span>
                  {editingId ? 'Editando Categoria Selecionada' : 'Adicionar Nova Categoria'}
                </span>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={() => resetForm()}
                  className="btn-fs-secondary px-3 py-1 border border-[#EDE8E2] text-[11px] text-[#1A2A4A] rounded-full hover:border-[#C5A15A] cursor-pointer"
                >
                  Nova Categoria
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-medium text-[#1A2A4A] mb-1">
                  Nome da categoria *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Vestidos Bordados"
                  className="w-full px-3.5 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-[#1A2A4A] mb-1">
                  Ordem no menu
                </label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#C5A15A]"
                />
              </div>
              <div className="sm:col-span-3 flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1A2A4A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="accent-[#1A2A4A]"
                  />
                  <span>Visível no menu</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#1A2A4A] mb-1">
                Descrição curta (opcional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Peças fluidas em algodão indiano e seda leve"
                className="w-full px-3.5 py-2 bg-[#FBF7F2] border border-[#EDE8E2] rounded-lg text-xs focus:outline-none focus:border-[#C5A15A]"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              {editingId && (
                <button
                  type="button"
                  onClick={() => resetForm()}
                  className="btn-fs-secondary px-4 py-2 border border-[#EDE8E2] bg-white text-xs font-medium text-[#1A2A4A] rounded-full hover:border-[#C5A15A] cursor-pointer"
                >
                  Cancelar Edição
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="btn-fs-primary inline-flex items-center gap-1.5 px-5 py-2 bg-[#1A2A4A] text-white text-xs font-medium rounded-full hover:bg-[#C5A15A] disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {saving
                    ? 'Salvando...'
                    : editingId
                      ? 'Salvar Alterações'
                      : 'Adicionar Categoria'}
                </span>
              </button>
            </div>
          </form>

          {/* Existing categories list */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9C7935]">
                Categorias Cadastradas ({allCategoriesAdmin.length})
              </h3>
            </div>

            {allCategoriesAdmin.length === 0 ? (
              <div className="bg-white border border-[#EDE8E2] rounded-xl p-6 text-center text-xs text-[#2C2B29]/65">
                Nenhuma categoria cadastrada. Adicione a primeira categoria acima.
              </div>
            ) : (
              <div className="space-y-2.5">
                {allCategoriesAdmin.map((cat) => {
                  const isEditingThis = editingId === cat.id;
                  const isActive = cat.active !== false;
                  return (
                    <div
                      key={cat.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors ${
                        isEditingThis
                          ? 'bg-[#F5E9DD]/65 border-[#C5A15A]'
                          : 'bg-white border-[#EDE8E2]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-[#9C7935] px-2 py-0.5 bg-[#FBF7F2] border border-[#EDE8E2] rounded-full">
                            #{cat.order}
                          </span>
                          <p className="text-sm font-semibold text-[#1A2A4A] truncate">
                            {cat.name}
                          </p>
                          {!isActive && (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                              Oculta
                            </span>
                          )}
                        </div>
                        {cat.description && (
                          <p className="text-[11px] text-[#2C2B29]/65 truncate mt-1">
                            {cat.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(cat)}
                          className={`btn-fs-chip inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium rounded-full cursor-pointer ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                          title={isActive ? 'Ocultar do menu público' : 'Exibir no menu público'}
                        >
                          {isActive ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                          <span>{isActive ? 'Visível' : 'Oculta'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          className="btn-fs-secondary inline-flex items-center gap-1 px-3 py-1.5 border border-[#EDE8E2] bg-white text-[11px] font-medium text-[#1A2A4A] rounded-full hover:border-[#C5A15A] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3 text-[#9C7935]" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDelete(cat)}
                          className="btn-fs-icon p-1.5 text-red-600 hover:bg-red-50 rounded-full cursor-pointer"
                          aria-label={`Remover categoria ${cat.name}`}
                          title="Remover categoria"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
