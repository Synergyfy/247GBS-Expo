"use client";

import { useState } from "react";
import Image from "next/image";
import Modal from "../../../component/Modal";
import {
  Plus,
  RefreshCw,
  Search,
  ExternalLink,
  Trash2,
  Edit3,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import type { PlatformItem } from "@/lib/api";
import ResourceState, { recordText } from "../_components/resource-state";

interface ApiProduct {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  image?: string | null;
  status?: string;
  category?: string;
}

interface ExpoProduct {
  id: string;
  name: string;
  description: string;
  price: string;
  image: string;
  mcomUrl: string;
  buttonLabel: string;
  source: string;
}

export default function ProductsPage() {
  const productsResource = useApiResource<ApiProduct[]>("/dashboard/business/products");
  const linksResource = usePlatformResource<PlatformItem>("product_link");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpoProduct | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const links = linksResource.data ?? [];

  const products: ExpoProduct[] = (productsResource.data ?? []).map((product) => {
    const link = links.find((item) => recordText(item, ["productId"], "") === product.id);
    return {
      id: product.id,
      name: product.name,
      description: product.description || "Direct exhibition showcase item linked to product checkout.",
      price: recordText(product, ["price"], "0"),
      image: recordText(product, ["image"], "/hero.webp") || "/hero.webp",
      mcomUrl: recordText(link, ["mcomUrl"], ""),
      buttonLabel: recordText(link, ["buttonLabel"], "Buy Now"),
      source: recordText(product, ["source"], recordText(product, ["status"], "Active")),
    };
  });

  const [newProd, setNewProd] = useState({
    name: "",
    description: "",
    price: "",
    image: "/hero.webp",
    mcomUrl: "",
    buttonLabel: "Buy Now",
  });

  const resetForm = () => {
    setNewProd({
      name: "",
      description: "",
      price: "",
      image: "/hero.webp",
      mcomUrl: "",
      buttonLabel: "Buy Now",
    });
    setEditingProductId(null);
    setSaveError(null);
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProd.name.trim()) return;

    setIsSaving(true);
    setSaveError(null);
    try {
      const payload = {
        name: newProd.name.trim(),
        description: newProd.description.trim() || undefined,
        price: Number(newProd.price) || 0,
        image: /^https?:\/\//.test(newProd.image) ? newProd.image : undefined,
      };
      const saved = editingProductId
        ? await api.patch<ApiProduct>(`/dashboard/business/products/${editingProductId}`, payload)
        : await api.post<ApiProduct>("/dashboard/business/products", payload);

      const linkPayload = {
        productId: saved.id,
        mcomUrl: newProd.mcomUrl.trim(),
        buttonLabel: newProd.buttonLabel.trim() || "Buy Now",
      };
      const existingLink = links.find((item) => recordText(item, ["productId"], "") === saved.id);
      if (existingLink) {
        await linksResource.update(existingLink.id, linkPayload);
      } else {
        await linksResource.create(linkPayload);
      }

      await productsResource.reload();
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Unable to save product");
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenEdit = (item: ExpoProduct) => {
    setEditingProductId(item.id);
    setSaveError(null);
    setNewProd({
      name: item.name,
      description: item.description,
      price: item.price,
      image: item.image,
      mcomUrl: item.mcomUrl,
      buttonLabel: item.buttonLabel,
    });
    setIsModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const link = links.find((item) => recordText(item, ["productId"], "") === deleteTarget.id);
      if (link) await linksResource.remove(link.id);
      await api.delete(`/dashboard/business/products/${deleteTarget.id}`);
      await productsResource.reload();
      setDeleteTarget(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Unable to delete product");
    } finally {
      setIsSaving(false);
    }
  };

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.description.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5 relative">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            MCOM Mall Products &amp; Services
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Manage products linked to your booth and product checkout.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => void productsResource.reload()}
            className="bg-slate-900 text-white px-3.5 py-2 rounded-xl font-bold text-xs hover:bg-orange-600 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
          >
            <RefreshCw className="w-3.5 h-3.5 text-orange-400" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            className="bg-orange-600 text-white px-3.5 py-2 rounded-xl font-bold text-xs hover:bg-orange-700 shadow-xs flex items-center gap-1 transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {(saveError || productsResource.error || linksResource.error) && (
        <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
          {saveError || productsResource.error || linksResource.error}
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search products..."
          className="w-full bg-white border border-slate-200/80 rounded-xl pl-8 pr-7 py-2 text-xs font-medium outline-none focus:border-orange-500 shadow-2xs"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <ResourceState
          loading={productsResource.loading && !productsResource.data}
          error={null}
          empty={filteredProducts.length === 0 && !productsResource.loading}
          emptyText="No products recorded"
        >
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Product &amp; Description</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Action Link</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3 max-w-md">
                        <div className="w-11 h-11 bg-slate-100 rounded-xl overflow-hidden relative shrink-0 border border-slate-200/60">
                          <Image src={item.image} alt={item.name} fill className="object-cover" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500 line-clamp-1">
                            {item.description}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-extrabold text-slate-900 text-xs sm:text-sm">£{item.price}</td>
                    <td className="px-5 py-3.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 whitespace-nowrap shrink-0">
                        {item.source}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {item.mcomUrl ? (
                        <a
                          href={item.mcomUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-orange-600 font-bold text-xs hover:underline"
                        >
                          <span>{item.buttonLabel}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400">No link</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="p-1.5 text-slate-400 hover:text-orange-600 rounded-lg hover:bg-orange-50 cursor-pointer"
                          aria-label="Edit product"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
                          aria-label="Delete product"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-slate-100">
            {filteredProducts.map((item) => (
              <div key={item.id} className="p-3.5 space-y-2.5">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden relative shrink-0 bg-slate-100">
                    <Image src={item.image} alt={item.name} fill className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 whitespace-nowrap shrink-0">
                        {item.source}
                      </span>
                      <span className="font-extrabold text-xs text-slate-900">£{item.price}</span>
                    </div>
                    <h3 className="font-bold text-xs sm:text-sm text-slate-900 truncate mt-0.5">{item.name}</h3>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                  {item.mcomUrl ? (
                    <a
                      href={item.mcomUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-orange-600 inline-flex items-center gap-1 hover:underline"
                    >
                      <span>{item.buttonLabel}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-400">No link</span>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="text-slate-400 hover:text-orange-600 p-1"
                      aria-label="Edit product"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="text-slate-400 hover:text-red-600 p-1"
                      aria-label="Delete product"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ResourceState>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title={editingProductId ? "Edit Product" : "Add Product"}
      >
        <form className="space-y-3.5" onSubmit={handleAddProduct}>
          {saveError && <p className="text-xs font-medium text-red-600">{saveError}</p>}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Product Name</label>
            <input
              type="text"
              required
              value={newProd.name}
              onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-orange-500 outline-none text-xs font-bold"
              placeholder="Product name"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Description</label>
            <textarea
              rows={2}
              value={newProd.description}
              onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-orange-500 outline-none text-xs font-medium resize-none"
              placeholder="Concise description of the product..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Price (£)</label>
              <input
                type="number"
                min="0"
                required
                value={newProd.price}
                onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-orange-500 outline-none text-xs font-bold"
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Image URL</label>
              <input
                type="url"
                value={newProd.image}
                onChange={(e) => setNewProd({ ...newProd, image: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-orange-500 outline-none text-xs font-medium"
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Button Label</label>
              <input
                type="text"
                value={newProd.buttonLabel}
                onChange={(e) => setNewProd({ ...newProd, buttonLabel: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-orange-500 outline-none text-xs font-bold"
                placeholder="Buy Now"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Product Link</label>
              <input
                type="url"
                value={newProd.mcomUrl}
                onChange={(e) => setNewProd({ ...newProd, mcomUrl: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-orange-500 outline-none text-xs font-mono"
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                resetForm();
              }}
              className="flex-1 py-2 border border-slate-200 font-bold text-xs text-slate-600 hover:bg-slate-50 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer disabled:opacity-60"
            >
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete Product">
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Delete <strong className="text-slate-900">{deleteTarget.name}</strong> from your booth showcase?
            </p>
            {saveError && <p className="text-xs font-medium text-red-600">{saveError}</p>}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleDelete()}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-60"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
