import React, { useMemo, useState } from 'react';
import {
  ShoppingCart,
  Plus,
  Check,
  Trash2,
  Sparkles,
  AlertTriangle,
  ArrowRight,
  PackageCheck,
  CheckCircle2,
  Truck,
  Copy,
  Clock,
  DollarSign,
  Palette,
  Minus,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import {
  MATERIALS,
  DEFAULT_CUSTOM_COLORS,
  type Material,
  type ShoppingItem,
  type ProductOrder,
} from '../../shared/types';
import { useStore } from '../../store/useStore';
import {
  stockLevel,
  uid,
  nowIso,
  todayIso,
  hasBackupStock,
  fmtMoney,
  fmtDate,
  parsePriceInput,
} from '../../lib/roll';

const QUICK_BRANDS = ['Anycubic', 'Sunlu', 'Bambu Lab', 'Elegoo', 'eSun', 'Creality'];

function getDaysUntil(isoString: string): number {
  const target = new Date(isoString).getTime();
  const now = new Date().getTime();
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

export function ShoppingView() {
  const rolls = useStore((s) => s.rolls);
  const shopping = useStore((s) => s.shopping);
  const orders = useStore((s) => s.orders);
  const settings = useStore((s) => s.settings);
  const upsertShopping = useStore((s) => s.upsertShopping);
  const deleteShopping = useStore((s) => s.deleteShopping);
  const convertShoppingToRoll = useStore((s) => s.convertShoppingToRoll);
  const upsertOrder = useStore((s) => s.upsertOrder);
  const deleteOrder = useStore((s) => s.deleteOrder);
  const markOrderReceived = useStore((s) => s.markOrderReceived);
  const toast = useStore((s) => s.toast);

  const [activeTab, setActiveTab] = useState<'pending' | 'orders' | 'history'>('pending');

  // Form state for adding custom items
  const [label, setLabel] = useState('');
  const [material, setMaterial] = useState<Material>('PLA');
  const [brand, setBrand] = useState('Anycubic');
  const [colorHex, setColorHex] = useState('#1f2023');
  const [colorName, setColorName] = useState('Negro carbón');
  const [qty, setQty] = useState(1);
  const [estimatedPrice, setEstimatedPrice] = useState<string>(
    settings.currency === 'COP' ? '68900' : '20'
  );
  const [showForm, setShowForm] = useState(false);

  const userPalette =
    settings.customColors && settings.customColors.length > 0
      ? settings.customColors
      : DEFAULT_CUSTOM_COLORS;

  // Auto-suggestions: rolls in low/critical/empty stock without backup
  const suggestions = useMemo(() => {
    const existingRollIds = new Set(shopping.map((s) => s.sourceRollId).filter(Boolean));
    return rolls.filter((r) => {
      const lvl = stockLevel(r, settings);
      const isLow = lvl === 'low' || lvl === 'critical' || lvl === 'empty';
      if (!isLow) return false;
      if (existingRollIds.has(r.id)) return false;
      if (hasBackupStock(r, rolls, settings)) return false;
      return true;
    });
  }, [rolls, shopping, settings]);

  const pendingItems = useMemo(() => shopping.filter((s) => !s.done), [shopping]);
  const historyItems = useMemo(() => shopping.filter((s) => s.done), [shopping]);
  const activeOrders = useMemo(() => orders.filter((o) => !o.received), [orders]);

  const totalPendingUnits = useMemo(
    () => pendingItems.reduce((acc, i) => acc + (i.qty || 1), 0),
    [pendingItems]
  );

  const totalEstimatedCost = useMemo(
    () => pendingItems.reduce((acc, i) => acc + (i.estimatedPrice || 0) * (i.qty || 1), 0),
    [pendingItems]
  );

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const finalLabel = label.trim() || `${colorName} (${material})`;
    const priceNum = parsePriceInput(estimatedPrice);

    const item: ShoppingItem = {
      id: uid(),
      label: finalLabel,
      material,
      brand: brand.trim() || 'Genérico',
      colorHex,
      qty: Math.max(1, qty),
      done: false,
      createdAt: nowIso(),
      sourceRollId: null,
      estimatedPrice: priceNum > 0 ? priceNum : undefined,
    };

    upsertShopping(item);
    toast({
      kind: 'success',
      title: 'Añadido a la lista de compras',
      body: `${item.label} (${item.brand}) guardado.`,
    });

    setLabel('');
    setShowForm(false);
  };

  const handleAddSuggestion = (r: (typeof rolls)[0]) => {
    const item: ShoppingItem = {
      id: uid(),
      label: `${r.colorName} (${r.material})`,
      material: r.material,
      brand: r.brand,
      colorHex: r.colorHex,
      qty: 1,
      done: false,
      createdAt: nowIso(),
      sourceRollId: r.id,
      estimatedPrice: r.price || undefined,
    };
    upsertShopping(item);
    toast({
      kind: 'success',
      title: 'Sugerencia añadida',
      body: `${r.brand} ${r.material} (${r.colorName}) añadido a compras.`,
    });
  };

  const handleToggleDone = (item: ShoppingItem) => {
    upsertShopping({ ...item, done: !item.done });
  };

  const handleQtyChange = (item: ShoppingItem, delta: number) => {
    const next = Math.max(1, (item.qty || 1) + delta);
    upsertShopping({ ...item, qty: next });
  };

  const handleMoveToOrder = async (item: ShoppingItem) => {
    const deliveryDays = settings.defaultDeliveryDays ?? 6;
    const now = new Date();
    const arrivalDate = new Date(now.getTime() + deliveryDays * 86400000);

    const order: ProductOrder = {
      id: uid(),
      productKey: `${item.brand}:::${item.material || 'PLA'}:::${item.label}`,
      brand: item.brand || 'Genérico',
      material: item.material || 'PLA',
      colorName: item.label,
      colorHex: item.colorHex || '#1f2023',
      orderedAt: nowIso(),
      expectedArrival: arrivalDate.toISOString(),
      received: false,
    };

    await upsertOrder(order);
    await deleteShopping(item.id);

    toast({
      kind: 'success',
      title: '¡Pedido en camino registrado!',
      body: `Movido a "Pedidos en camino". Fecha estimada: ${fmtDate(order.expectedArrival)}.`,
    });
  };

  const handleCopyList = async () => {
    if (pendingItems.length === 0) {
      toast({
        kind: 'info',
        title: 'Lista vacía',
        body: 'No hay elementos pendientes para copiar.',
      });
      return;
    }

    const lines = [
      `🛒 LISTA DE COMPRAS - FILOTECA`,
      `Fecha: ${todayIso()}`,
      `Total estimado: ${fmtMoney(totalEstimatedCost, settings.currency)} (${totalPendingUnits} bobinas)`,
      `----------------------------------------`,
      ...pendingItems.map((item, idx) => {
        const costStr = item.estimatedPrice
          ? ` - Est: ${fmtMoney(item.estimatedPrice * (item.qty || 1), settings.currency)}`
          : '';
        return `${idx + 1}. [ ] ${item.qty || 1}x ${item.brand} ${item.material || ''} - ${item.label}${costStr}`;
      }),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast({
        kind: 'success',
        title: '¡Lista copiada al portapapeles!',
        body: 'Puedes pegarla directamente en WhatsApp, notas o enviarla a tu proveedor.',
      });
    } catch {
      toast({
        kind: 'error',
        title: 'Error al copiar',
        body: 'No se pudo copiar la lista automáticamente.',
      });
    }
  };

  const handleClearHistory = () => {
    historyItems.forEach((item) => deleteShopping(item.id));
    toast({
      kind: 'info',
      title: 'Historial limpio',
      body: 'Se borraron los elementos completados.',
    });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 workbench-bg">
      {/* Header Info & KPIs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-3xl bg-surface-1 border border-line shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-accent/20 border border-accent/40 flex items-center justify-center text-accent-text">
              <ShoppingCart size={18} />
            </div>
            <div>
              <h1 className="font-display font-extrabold text-xl text-text leading-tight">
                Lista de Compras y Pedidos
              </h1>
              <p className="text-xs text-muted">
                Control de bobinas por adquirir, pedidos en tránsito y recepción directa a tu estantería.
              </p>
            </div>
          </div>
        </div>

        {/* Stats & Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 rounded-2xl bg-surface-2 border border-line flex items-center gap-2.5">
            <div className="text-left">
              <span className="text-[10px] uppercase font-mono text-faint block leading-none">
                Por Comprar
              </span>
              <span className="font-mono font-bold text-xs text-text">
                {totalPendingUnits} {totalPendingUnits === 1 ? 'bobina' : 'bobinas'}
              </span>
            </div>
          </div>

          {totalEstimatedCost > 0 && (
            <div className="px-3.5 py-2 rounded-2xl bg-surface-2 border border-line flex items-center gap-2.5">
              <div className="text-left">
                <span className="text-[10px] uppercase font-mono text-faint block leading-none">
                  Presupuesto Est.
                </span>
                <span className="font-mono font-bold text-xs text-accent-text">
                  {fmtMoney(totalEstimatedCost, settings.currency)}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleCopyList}
            className="px-3.5 py-2 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-xs font-semibold text-text flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
            title="Copiar lista de compras formateada para enviar a proveedores o WhatsApp"
          >
            <Copy size={14} className="text-accent-text" />
            <span>Copiar lista</span>
          </button>
        </div>
      </div>

      {/* Tabs navigation */}
      <div className="flex items-center justify-between border-b border-line pb-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'pending'
                ? 'bg-accent/15 border border-accent text-accent-text shadow-xs'
                : 'text-muted hover:text-text hover:bg-surface-2'
            }`}
          >
            <ShoppingCart size={15} />
            <span>Por comprar</span>
            <span
              className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] ${
                activeTab === 'pending' ? 'bg-accent text-accent-ink font-bold' : 'bg-surface-3 text-muted'
              }`}
            >
              {pendingItems.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-accent/15 border border-accent text-accent-text shadow-xs'
                : 'text-muted hover:text-text hover:bg-surface-2'
            }`}
          >
            <Truck size={15} />
            <span>Pedidos en camino</span>
            {activeOrders.length > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] ${
                  activeTab === 'orders' ? 'bg-accent text-accent-ink font-bold' : 'bg-surface-3 text-muted'
                }`}
              >
                {activeOrders.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'history'
                ? 'bg-accent/15 border border-accent text-accent-text shadow-xs'
                : 'text-muted hover:text-text hover:bg-surface-2'
            }`}
          >
            <CheckCircle2 size={15} />
            <span>Comprados / Historial</span>
            {historyItems.length > 0 && (
              <span className="text-[10px] font-mono text-faint">({historyItems.length})</span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="px-3.5 py-1.5 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
        >
          <Plus size={14} />
          <span>{showForm ? 'Cerrar formulario' : 'Añadir filamento'}</span>
        </button>
      </div>

      {/* Auto-suggestions banner (Only in pending tab) */}
      {activeTab === 'pending' && suggestions.length > 0 && (
        <div className="p-4 rounded-2xl bg-warn-soft border border-warn/30 space-y-3">
          <div className="flex items-center gap-2 text-warn-text">
            <Sparkles size={16} />
            <h3 className="font-display font-bold text-sm">
              Sugerencias automáticas por bajo stock ({suggestions.length})
            </h3>
          </div>
          <p className="text-xs text-warn-text/90">
            Estos carretes llegaron al umbral de reserva o están vacíos y no tienen respaldo. Agrégalos con un clic:
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {suggestions.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleAddSuggestion(r)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-1 border border-warn/40 text-text text-xs hover:border-warn hover:shadow-xs transition-all cursor-pointer"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-line"
                  style={{ backgroundColor: r.colorHex }}
                />
                <span className="font-medium">{r.colorName}</span>
                <span className="text-[10px] text-faint">
                  ({r.brand} {r.material})
                </span>
                {r.price ? (
                  <span className="font-mono text-[10px] text-accent-text">
                    {fmtMoney(r.price, settings.currency)}
                  </span>
                ) : null}
                <Plus size={13} className="text-warn ml-0.5" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* New Item Form */}
      {showForm && (
        <form
          onSubmit={handleAddCustom}
          className="p-5 rounded-2xl bg-surface-1 border border-accent/40 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between border-b border-line/60 pb-3">
            <span className="font-display font-bold text-sm text-text flex items-center gap-2">
              <Plus size={16} className="text-accent-text" />
              <span>Añadir filamento a la lista de compras</span>
            </span>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-muted hover:text-text cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="label">Descripción o color</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ej. PLA+ Blanco nieve, PETG Translúcido..."
                className="field"
                required
              />
            </div>

            <div>
              <label className="label">Material</label>
              <select
                value={material}
                onChange={(e) => setMaterial(e.target.value as Material)}
                className="field"
              >
                {MATERIALS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Marca</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ej. Anycubic, Sunlu..."
                className="field"
              />
            </div>
          </div>

          {/* Quick brand chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted mr-1">Marcas rápidas:</span>
            {QUICK_BRANDS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBrand(b)}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-md border transition-all cursor-pointer ${
                  brand === b
                    ? 'bg-accent/20 border-accent text-accent-text font-bold'
                    : 'bg-surface-2 border-line text-muted hover:text-text'
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          {/* Color & Palette Selection */}
          <div className="p-3 rounded-xl bg-surface-2/60 border border-line space-y-2">
            <div className="flex items-center justify-between">
              <label className="label mb-0">Color del filamento</label>
              <span className="text-[11px] text-muted font-mono">{colorName} ({colorHex})</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="swatch"
                  title="Elegir con selector"
                />
                <input
                  type="text"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="field font-mono text-xs uppercase w-24"
                  placeholder="#RRGGBB"
                />
              </div>

              {/* Palette swatches */}
              <div className="flex flex-wrap gap-1.5 items-center flex-1">
                {userPalette.map((p) => (
                  <button
                    key={p.id || p.hex}
                    type="button"
                    onClick={() => {
                      setColorHex(p.hex);
                      setColorName(p.name);
                      if (!label.trim()) setLabel(p.name);
                    }}
                    className={`w-6 h-6 rounded-md border transition-all hover:scale-110 cursor-pointer ${
                      colorHex.toLowerCase() === p.hex.toLowerCase()
                        ? 'border-accent ring-2 ring-accent/50 scale-105'
                        : 'border-line'
                    }`}
                    style={{ backgroundColor: p.hex }}
                    title={`${p.name} (${p.hex})`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Quantity & Estimated Price */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="label">Cantidad de bobinas</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-text cursor-pointer"
                >
                  <Minus size={14} />
                </button>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className="field text-center font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-text cursor-pointer"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div>
              <label className="label">Precio estimado unitario ({settings.currency})</label>
              <input
                type="text"
                value={estimatedPrice}
                onChange={(e) => setEstimatedPrice(e.target.value)}
                placeholder="Ej. 68900"
                className="field font-mono"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong font-semibold text-xs transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus size={16} />
                <span>Añadir a la lista</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 1: POR COMPRAR */}
      {activeTab === 'pending' && (
        <div className="space-y-2.5">
          {pendingItems.length === 0 ? (
            <div className="p-12 rounded-3xl bg-surface-1 border border-dashed border-line text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-2 flex items-center justify-center mx-auto text-muted">
                <ShoppingCart size={24} />
              </div>
              <div className="space-y-1">
                <p className="font-display font-bold text-sm text-text">No tienes filamentos por comprar</p>
                <p className="text-xs text-muted max-w-md mx-auto">
                  Agrega nuevos carretes con el botón superior o cuando una bobina baje del nivel mínimo recomendado aparecerá sugerida aquí.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="px-4 py-2 rounded-xl bg-accent text-accent-ink hover:bg-accent-strong text-xs font-semibold inline-flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              >
                <Plus size={14} />
                <span>Añadir primer filamento</span>
              </button>
            </div>
          ) : (
            pendingItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl bg-surface-1 border border-line hover:border-line-strong transition-all shadow-xs gap-3 group"
              >
                {/* Left: Swatch + Details */}
                <div className="flex items-center gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleDone(item)}
                    className="w-5 h-5 rounded-lg border border-line hover:border-accent flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                    title="Marcar como completado"
                  >
                    {item.done && <Check size={13} strokeWidth={3} className="text-accent-text" />}
                  </button>

                  <div className="relative shrink-0">
                    <span
                      className="w-6 h-6 rounded-lg border border-line block shadow-2xs"
                      style={{ backgroundColor: item.colorHex || '#1f2023' }}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-sm text-text truncate">
                        {item.label}
                      </span>
                      {item.material && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface-2 border border-line text-muted">
                          {item.material}
                        </span>
                      )}
                      {item.brand && (
                        <span className="text-[11px] font-medium text-faint">
                          {item.brand}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-muted mt-0.5">
                      {item.estimatedPrice ? (
                        <span className="font-mono text-accent-text font-medium">
                          {fmtMoney(item.estimatedPrice * (item.qty || 1), settings.currency)}
                          {(item.qty || 1) > 1 && (
                            <span className="text-faint text-[10px] ml-1">
                              ({fmtMoney(item.estimatedPrice, settings.currency)} c/u)
                            </span>
                          )}
                        </span>
                      ) : null}
                      <span className="text-[11px] text-faint">
                        Agregado {fmtDate(item.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Quantity Stepper + Convert to Roll + Order + Delete */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  {/* Quantity controls */}
                  <div className="flex items-center gap-1 bg-surface-2 p-0.5 rounded-xl border border-line">
                    <button
                      type="button"
                      onClick={() => handleQtyChange(item, -1)}
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-muted hover:text-text hover:bg-surface-3 transition-colors cursor-pointer"
                      title="Reducir cantidad"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="font-mono font-bold text-xs px-2 text-text">
                      {item.qty || 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQtyChange(item, 1)}
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-muted hover:text-text hover:bg-surface-3 transition-colors cursor-pointer"
                      title="Aumentar cantidad"
                    >
                      <Plus size={12} />
                    </button>
                  </div>

                  {/* Move to Orders */}
                  <button
                    type="button"
                    onClick={() => handleMoveToOrder(item)}
                    className="px-2.5 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-text text-xs font-medium border border-line flex items-center gap-1.5 transition-all cursor-pointer"
                    title="Pasar a 'Pedidos en camino' con fecha de llegada estimada"
                  >
                    <Truck size={13} className="text-accent-text" />
                    <span className="hidden sm:inline">Pedido en camino</span>
                  </button>

                  {/* Recibido en taller -> ALWAYS converts into sealed inventory roll */}
                  <button
                    type="button"
                    onClick={() => convertShoppingToRoll(item)}
                    className="px-3 py-1.5 rounded-xl bg-ok/15 hover:bg-ok/25 text-ok-text border border-ok/30 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                    title="¡Llegó al taller! Crea automáticamente una nueva bobina sellada en tu estantería"
                  >
                    <PackageCheck size={14} />
                    <span>Recibido en taller</span>
                  </button>

                  {/* Delete */}
                  <button
                    type="button"
                    onClick={() => deleteShopping(item.id)}
                    className="p-1.5 rounded-lg text-faint hover:text-crit-text hover:bg-surface-2 transition-colors cursor-pointer"
                    title="Eliminar de la lista"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: PEDIDOS EN CAMINO */}
      {activeTab === 'orders' && (
        <div className="space-y-3">
          {activeOrders.length === 0 ? (
            <div className="p-12 rounded-3xl bg-surface-1 border border-dashed border-line text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-2 flex items-center justify-center mx-auto text-muted">
                <Truck size={24} />
              </div>
              <div className="space-y-1">
                <p className="font-display font-bold text-sm text-text">No hay pedidos en tránsito</p>
                <p className="text-xs text-muted max-w-md mx-auto">
                  Cuando compres un carrete en tienda o por paquetería, márcalo como "Pedido en camino" para ver cuándo llegará al taller.
                </p>
              </div>
            </div>
          ) : (
            activeOrders.map((order) => {
              const daysLeft = getDaysUntil(order.expectedArrival);
              const isUrgent = daysLeft <= 1;

              return (
                <div
                  key={order.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl bg-surface-1 border border-line hover:border-line-strong transition-all shadow-xs gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className="w-7 h-7 rounded-lg border border-line shrink-0 shadow-2xs"
                      style={{ backgroundColor: order.colorHex || '#1f2023' }}
                    />

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-bold text-sm text-text truncate">
                          {order.colorName}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface-2 border border-line text-muted">
                          {order.material}
                        </span>
                        <span className="text-[11px] font-medium text-faint">
                          {order.brand}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-muted mt-1">
                        <span className="flex items-center gap-1">
                          <Clock size={12} className="text-faint" />
                          <span>Pedido el {fmtDate(order.orderedAt)}</span>
                        </span>
                        <span>·</span>
                        <span className="font-medium text-text">
                          Llegada est.: {fmtDate(order.expectedArrival)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                    {/* Countdown badge */}
                    <div
                      className={`px-3 py-1 rounded-xl font-mono text-xs font-bold border ${
                        daysLeft < 0
                          ? 'bg-crit/15 border-crit/30 text-crit-text'
                          : daysLeft === 0
                          ? 'bg-accent/20 border-accent/40 text-accent-text animate-pulse'
                          : 'bg-surface-2 border-line text-muted'
                      }`}
                    >
                      {daysLeft < 0
                        ? `Retrasado ${Math.abs(daysLeft)}d`
                        : daysLeft === 0
                        ? '¡Llega hoy!'
                        : `Llega en ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'}`}
                    </div>

                    {/* Recibido en taller */}
                    <button
                      type="button"
                      onClick={() => markOrderReceived(order)}
                      className="px-3.5 py-1.5 rounded-xl bg-ok/15 hover:bg-ok/25 text-ok-text border border-ok/30 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                      title="¡Llegó el paquete! Ingresa la nueva bobina a tu estantería"
                    >
                      <PackageCheck size={14} />
                      <span>Recibido en taller</span>
                    </button>

                    {/* Delete order */}
                    <button
                      type="button"
                      onClick={() => deleteOrder(order.id)}
                      className="p-1.5 rounded-lg text-faint hover:text-crit-text hover:bg-surface-2 transition-colors cursor-pointer"
                      title="Cancelar / eliminar pedido"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: COMPRADOS / HISTORIAL */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Historial de artículos finalizados o marcados</span>
            {historyItems.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="text-faint hover:text-crit-text flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Trash2 size={12} />
                <span>Limpiar historial</span>
              </button>
            )}
          </div>

          {historyItems.length === 0 ? (
            <div className="p-12 rounded-3xl bg-surface-1 border border-dashed border-line text-center text-xs text-faint">
              No hay elementos en el historial de compras.
            </div>
          ) : (
            historyItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-3.5 rounded-2xl bg-surface-2/40 border border-line text-faint gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleDone(item)}
                    className="w-5 h-5 rounded-lg bg-ok border border-ok text-white flex items-center justify-center shrink-0 cursor-pointer"
                    title="Desmarcar / volver a poner en compras"
                  >
                    <Check size={13} strokeWidth={3} />
                  </button>

                  <span
                    className="w-5 h-5 rounded-md border border-line opacity-60 shrink-0"
                    style={{ backgroundColor: item.colorHex || '#1f2023' }}
                  />

                  <div className="min-w-0">
                    <span className="text-xs line-through block truncate">
                      {item.qty || 1}x {item.brand} {item.material} · {item.label}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => convertShoppingToRoll(item)}
                    className="px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-surface-3 text-text text-xs font-medium border border-line flex items-center gap-1 transition-all cursor-pointer"
                    title="Ingresar como nueva bobina a la estantería"
                  >
                    <PackageCheck size={12} className="text-accent-text" />
                    <span>Ingresar a estantería</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteShopping(item.id)}
                    className="p-1 rounded-md text-faint hover:text-crit-text transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
