import React, { useEffect, useRef, useState } from 'react';
import {
  Layers,
  BarChart3,
  ShoppingCart,
  Settings as SettingsIcon,
  Plus,
  Search,
  Sparkles,
  Truck,
  Inbox,
  Wrench,
} from 'lucide-react';
import { useStore, useUnreviewedGcodeCount, type View } from '../../store/useStore';
import { api, isDesktop } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

// El overlay nativo no participa en el layout del renderer. Reservar ambos
// lados a partir de su área útil (en DIP/CSS px), también al maximizar.
function fallbackInsets() {
  if (!isDesktop) return { left: 0, right: 0 };
  return api.platform === 'darwin' ? { left: 90, right: 0 } : { left: 0, right: 180 };
}

function useTitleBarInsets() {
  const [insets, setInsets] = useState(fallbackInsets);
  useEffect(() => {
    if (!isDesktop) return;
    const overlay = (navigator as Navigator & {
      windowControlsOverlay?: EventTarget & {
        visible: boolean;
        getTitlebarAreaRect(): DOMRect;
      };
    }).windowControlsOverlay;
    if (!overlay || typeof overlay.getTitlebarAreaRect !== 'function') return;
    const update = () => {
      const rect = overlay.getTitlebarAreaRect();
      const width = document.documentElement.clientWidth;
      if (!overlay.visible || !Number.isFinite(rect.x) || !Number.isFinite(rect.right)
          || !Number.isFinite(rect.width) || rect.width <= 0 || rect.x < 0 || rect.right > width + 1) {
        setInsets(fallbackInsets());
        return;
      }
      setInsets({ left: Math.ceil(rect.x), right: Math.max(0, Math.ceil(width - rect.right)) });
    };
    update();
    overlay.addEventListener('geometrychange', update);
    window.addEventListener('resize', update);
    return () => {
      overlay.removeEventListener('geometrychange', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return insets;
}

export function TitleBar() {
  const { t } = useI18n();
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const query = useStore((s) => s.query);
  const setQuery = useStore((s) => s.setQuery);
  const openEditor = useStore((s) => s.openEditor);
  const searchFocusTick = useStore((s) => s.searchFocusTick);
  const unreviewedCount = useUnreviewedGcodeCount();

  const insets = useTitleBarInsets();
  const modifier = api.platform === 'darwin' ? 'Cmd' : 'Ctrl';
  const ariaModifier = api.platform === 'darwin' ? 'Meta' : 'Control';
  const searchInputRef = useRef<HTMLInputElement>(null);
  const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '';
  const isPreview = appVersion.toLowerCase().includes('preview');
  const isExperimental = appVersion.toLowerCase().includes('experimental');
  const brandBadge = isPreview ? 'Preview' : isExperimental ? 'Experimental' : '3D';
  // En anchuras reducidas se conserva la etiqueta activa; el resto mantiene
  // icono, nombre accesible y tooltip. El umbral usa el área útil, no la ventana.
  const navLabelClass = (tab: View) => view === tab ? 'inline'
    : view === 'shelf' ? 'hidden @[1320px]:inline' : 'hidden @[1080px]:inline';

  useEffect(() => {
    if (searchFocusTick > 0 && searchInputRef.current) {
      searchInputRef.current.focus();
      searchInputRef.current.select();
    }
  }, [searchFocusTick]);

  return (
    <header
      className="h-12 bg-surface-1/80 backdrop-blur-md border-b border-line shrink-0 drag select-none z-30"
      style={{ paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }}
    >
      <div className="@container h-full min-w-0">
        <div className="flex h-full min-w-0 items-center gap-2">
          {/* Marca y logotipo */}
          <div className="flex shrink-0 items-center gap-2 no-drag" title={`Filoteca ${brandBadge}`}>
            {/* Icono de Filoteca */}
            <div className="w-7 h-7 rounded-lg bg-surface-2 border border-line flex items-center justify-center shadow-xs overflow-hidden shrink-0">
              <img
                src="./icon.png"
                alt=""
                width={28}
                height={28}
                className="w-full h-full object-cover"
                draggable={false}
              />
            </div>

            <div className="hidden @[900px]:flex flex-col">
              <span className="font-display font-extrabold text-sm tracking-tight text-text leading-none">
                Filoteca
              </span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-faint leading-none mt-0.5">
                {brandBadge}
              </span>
            </div>
          </div>

          {/* Pestañas de navegación */}
          <nav className="flex shrink-0 items-center gap-1 no-drag bg-surface-2/80 p-0.5 rounded-xl border border-line">
            {isExperimental && api.opportunities && <button
              type="button" title="Oportunidades semanales" aria-label="Oportunidades semanales" data-testid="tab-opportunities"
              aria-current={view === 'opportunities' ? 'page' : undefined}
              onClick={() => setView('opportunities')}
              className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${view === 'opportunities'
                ? 'bg-elevated text-text shadow-xs font-semibold' : 'text-muted hover:text-text'}`}
            ><Sparkles size={13} /><span className={navLabelClass('opportunities')}>Oportunidades</span></button>}
            <button
              type="button"
              data-testid="tab-shelf"
              title={t('tabShelf')}
              aria-label={t('tabShelf')}
              aria-current={view === 'shelf' ? 'page' : undefined}
              onClick={() => setView('shelf')}
              className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                view === 'shelf'
                  ? 'bg-elevated text-text shadow-xs font-semibold'
                  : 'text-muted hover:text-text'
              }`}
            >
              <Layers size={13} />
              <span className={navLabelClass('shelf')}>{t('tabShelf')}</span>
            </button>

            <button
              type="button"
              data-testid="tab-stats"
              title={t('tabStats')}
              aria-label={t('tabStats')}
              aria-current={view === 'stats' ? 'page' : undefined}
              onClick={() => setView('stats')}
              className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                view === 'stats'
                  ? 'bg-elevated text-text shadow-xs font-semibold'
                  : 'text-muted hover:text-text'
              }`}
            >
              <BarChart3 size={13} />
              <span className={navLabelClass('stats')}>{t('tabStats')}</span>
            </button>

            <button
              type="button"
              data-testid="tab-replenish"
              title={t('tabReplenish')}
              aria-label={t('tabReplenish')}
              aria-current={view === 'replenish' ? 'page' : undefined}
              onClick={() => setView('replenish')}
              className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                view === 'replenish'
                  ? 'bg-elevated text-text shadow-xs font-semibold'
                  : 'text-muted hover:text-text'
              }`}
            >
              <Truck size={13} />
              <span className={navLabelClass('replenish')}>{t('tabReplenish')}</span>
            </button>

            <button
              type="button"
              data-testid="tab-shopping"
              title={t('tabShopping')}
              aria-label={t('tabShopping')}
              aria-current={view === 'shopping' ? 'page' : undefined}
              onClick={() => setView('shopping')}
              className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                view === 'shopping'
                  ? 'bg-elevated text-text shadow-xs font-semibold'
                  : 'text-muted hover:text-text'
              }`}
            >
              <ShoppingCart size={13} />
              <span className={navLabelClass('shopping')}>{t('tabShopping')}</span>
            </button>

            <button
              type="button"
              data-testid="tab-inbox"
              title={t('tabInbox')}
              aria-label={t('tabInbox') + (unreviewedCount > 0 ? ` (${unreviewedCount})` : '')}
              aria-current={view === 'inbox' ? 'page' : undefined}
              onClick={() => setView('inbox')}
              className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer relative ${
                view === 'inbox'
                  ? 'bg-elevated text-text shadow-xs font-semibold'
                  : 'text-muted hover:text-text'
              }`}
            >
              <Inbox size={13} />
              <span className={navLabelClass('inbox')}>{t('tabInbox')}</span>
              {unreviewedCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-accent text-accent-ink shadow-xs">
                  {unreviewedCount}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="tab-tools"
                title={t('tabTools')}
              aria-label={t('tabTools')}
              aria-current={view === 'tools' ? 'page' : undefined}
              onClick={() => setView('tools')}
              className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                view === 'tools'
                  ? 'bg-elevated text-text shadow-xs font-semibold'
                  : 'text-muted hover:text-text'
              }`}
            >
              <Wrench size={13} />
              <span className={navLabelClass('tools')}>{t('tabTools')}</span>
            </button>

            <button
              type="button"
              data-testid="tab-settings"
              title={t('tabSettings')}
              aria-label={t('tabSettings')}
              aria-current={view === 'settings' ? 'page' : undefined}
              onClick={() => setView('settings')}
              className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                view === 'settings'
                  ? 'bg-elevated text-text shadow-xs font-semibold'
                  : 'text-muted hover:text-text'
              }`}
            >
              <SettingsIcon size={13} />
              <span className={navLabelClass('settings')}>{t('tabSettings')}</span>
            </button>
          </nav>

          {/* Centro y derecha: búsqueda rápida, nuevo rollo y espacio para TitleBarOverlay */}
          <div className="flex min-w-0 items-center gap-2 no-drag ml-auto">
            {/* Campo de búsqueda visible en la estantería */}
            {view === 'shelf' && (
              <div className="relative min-w-[7rem] w-44 @[1100px]:w-48">
                <Search
                  size={13}
                  className="absolute left-2.5 top-2.5 text-faint pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  aria-label={t('searchPlaceholder')}
                    title={t('searchPlaceholder')}
                  aria-keyshortcuts={`${ariaModifier}+F`}
                  className="h-7 w-full pl-7 pr-14 text-xs rounded-lg bg-surface-2 border border-line text-text placeholder:text-faint focus:border-accent-text focus:ring-1 focus:ring-accent outline-none transition-all"
                />
                <kbd className="absolute right-1.5 top-1.5 font-mono text-[9px] px-1 py-0.2 rounded bg-surface-1 border border-line text-faint pointer-events-none">
                  {modifier}+F
                </kbd>
              </div>
            )}

            {/* Botón de nuevo rollo */}
            <button
              type="button"
              onClick={() => openEditor({ mode: 'new' })}
              className="h-7 shrink-0 whitespace-nowrap px-2.5 rounded-lg bg-accent text-accent-ink hover:bg-accent-strong text-xs font-semibold flex items-center gap-1 shadow-xs transition-all active:scale-95 cursor-pointer"
              title={`${t('newRoll')} (${modifier}+N)`}
              aria-label={t('newRoll')}
              aria-keyshortcuts={`${ariaModifier}+N`}
            >
              <Plus size={14} />
              <span className="inline">{t('newRoll')}</span>
              <kbd className="text-[9px] font-mono opacity-60 ml-0.5">
                {modifier}+N
              </kbd>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
