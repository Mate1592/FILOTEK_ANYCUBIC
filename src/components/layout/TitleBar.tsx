import React, { useEffect, useRef } from 'react';
import {
  Layers,
  BarChart3,
  ShoppingCart,
  Settings as SettingsIcon,
  Plus,
  Search,
  Spool as SpoolIcon,
  Sparkles,
  Truck,
  Inbox,
  Wrench,
} from 'lucide-react';
import { useStore, useUnreviewedGcodeCount, type View } from '../../store/useStore';
import { api, isDesktop } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

export function TitleBar() {
  const { t } = useI18n();
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const query = useStore((s) => s.query);
  const setQuery = useStore((s) => s.setQuery);
  const openEditor = useStore((s) => s.openEditor);
  const searchFocusTick = useStore((s) => s.searchFocusTick);
  const unreviewedCount = useUnreviewedGcodeCount();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '';
  const isPreview = appVersion.toLowerCase().includes('preview');
  const isExperimental = appVersion.toLowerCase().includes('experimental');
  const brandBadge = isPreview ? 'Preview' : isExperimental ? 'Experimental' : '3D';

  useEffect(() => {
    if (searchFocusTick > 0 && searchInputRef.current) {
      searchInputRef.current.focus();
      searchInputRef.current.select();
    }
  }, [searchFocusTick]);

  return (
    <header className="h-12 bg-surface-1/80 backdrop-blur-md border-b border-line flex items-center justify-between px-3 shrink-0 drag select-none z-30">
      {/* Brand / Logo */}
      <div className="flex items-center gap-2.5 mr-4 no-drag">
        {/* Custom Filoteca App Icon */}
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

        <div className="flex flex-col">
          <span className="font-display font-extrabold text-sm tracking-tight text-text leading-none">
            Filoteca
          </span>
          <span className="font-mono text-[9px] uppercase tracking-widest text-faint leading-none mt-0.5">
            {brandBadge}
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex items-center gap-1 no-drag bg-surface-2/80 p-0.5 rounded-xl border border-line">
        {!isPreview && api.opportunities && <button
          type="button" title="Oportunidades semanales" aria-label="Oportunidades semanales" data-testid="tab-opportunities"
          onClick={() => setView('opportunities')}
          className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${view === 'opportunities'
            ? 'bg-elevated text-text shadow-xs font-semibold' : 'text-muted hover:text-text'}`}
        ><Sparkles size={13} /><span className="hidden xl:inline">Oportunidades</span></button>}
        <button
          type="button"
          onClick={() => setView('shelf')}
          className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
            view === 'shelf'
              ? 'bg-elevated text-text shadow-xs font-semibold'
              : 'text-muted hover:text-text'
          }`}
        >
          <Layers size={13} />
          <span>{t('tabShelf')}</span>
        </button>

        <button
          type="button"
          onClick={() => setView('stats')}
          className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
            view === 'stats'
              ? 'bg-elevated text-text shadow-xs font-semibold'
              : 'text-muted hover:text-text'
          }`}
        >
          <BarChart3 size={13} />
          <span>{t('tabStats')}</span>
        </button>

        <button
          type="button"
          onClick={() => setView('replenish')}
          className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
            view === 'replenish'
              ? 'bg-elevated text-text shadow-xs font-semibold'
              : 'text-muted hover:text-text'
          }`}
        >
          <Truck size={13} />
          <span>{t('tabReplenish')}</span>
        </button>

        <button
          type="button"
          onClick={() => setView('shopping')}
          className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
            view === 'shopping'
              ? 'bg-elevated text-text shadow-xs font-semibold'
              : 'text-muted hover:text-text'
          }`}
        >
          <ShoppingCart size={13} />
          <span>{t('tabShopping')}</span>
        </button>

        <button
          type="button"
          onClick={() => setView('inbox')}
          className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer relative ${
            view === 'inbox'
              ? 'bg-elevated text-text shadow-xs font-semibold'
              : 'text-muted hover:text-text'
          }`}
        >
          <Inbox size={13} />
          <span>{t('tabInbox')}</span>
          {unreviewedCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-accent text-accent-ink shadow-xs">
              {unreviewedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="tab-tools"
          onClick={() => setView('tools')}
          className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
            view === 'tools'
              ? 'bg-elevated text-text shadow-xs font-semibold'
              : 'text-muted hover:text-text'
          }`}
        >
          <Wrench size={13} />
          <span>{t('tabTools')}</span>
        </button>

        <button
          type="button"
          onClick={() => setView('settings')}
          className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
            view === 'settings'
              ? 'bg-elevated text-text shadow-xs font-semibold'
              : 'text-muted hover:text-text'
          }`}
        >
          <SettingsIcon size={13} />
          <span>{t('tabSettings')}</span>
        </button>
      </nav>

      {/* Center/Right: Quick Search + New Roll Button + TitleBarOverlay Gap */}
      <div className="flex items-center gap-2 no-drag ml-auto">
        {/* Search input (visible in shelf) */}
        {view === 'shelf' && (
          <div className="relative hidden sm:block">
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
              className="h-7 pl-7 pr-12 text-xs rounded-lg bg-surface-2 border border-line text-text placeholder:text-faint focus:border-accent-text focus:ring-1 focus:ring-accent outline-none w-36 lg:w-48 transition-all"
            />
            <kbd className="absolute right-1.5 top-1.5 font-mono text-[9px] px-1 py-0.2 rounded bg-surface-1 border border-line text-faint pointer-events-none">
              Ctrl+F
            </kbd>
          </div>
        )}

        {/* New Roll Button */}
        <button
          type="button"
          onClick={() => openEditor({ mode: 'new' })}
          className="h-7 px-2.5 rounded-lg bg-accent text-accent-ink hover:bg-accent-strong text-xs font-semibold flex items-center gap-1 shadow-xs transition-all active:scale-95 cursor-pointer"
          title={`${t('newRoll')} (Ctrl+N)`}
        >
          <Plus size={14} />
          <span className="hidden md:inline">{t('newRoll')}</span>
          <kbd className="hidden lg:inline text-[9px] font-mono opacity-60 ml-0.5">
            ^N
          </kbd>
        </button>

        {/* Windows overlay titlebar right space for min/max/close controls */}
        {isDesktop && <div className="w-32 shrink-0 h-full" />}
      </div>
    </header>
  );
}
