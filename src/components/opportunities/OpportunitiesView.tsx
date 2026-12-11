import { useEffect, useState } from 'react';
import { Box, Check, ExternalLink, FileUp, FolderOpen, Image, RefreshCw, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useStore } from '../../store/useStore';
import type { OpportunitiesApi, Opportunity, ResearchModel } from '../../shared/opportunities';
import type { Result } from '../../shared/types';

const button = 'inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const secondary = `${button} bg-surface-2 text-text hover:bg-surface-3`;
const primary = `${button} bg-accent text-accent-ink hover:bg-accent-strong`;
const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 2 });
const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });

function unwrap<T>(reply: Result<T>) {
  if (!reply.ok) throw new Error(reply.error);
  return reply.data;
}

function time(seconds: number | null) {
  if (seconds === null) return 'Pendiente';
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)} min ${total % 60} s`;
}

function Link({ url, label }: { url: string; label: string }) {
  return <a className="inline-flex items-center gap-1 text-accent-text hover:underline break-words" href={url} target="_blank"
    rel="noopener noreferrer">{label}<ExternalLink size={12} className="shrink-0" /></a>;
}

function Estimates({ card }: { card: Opportunity }) {
  const estimate = card.laminated?.estimates ?? card.estimates;
  return <>
    <dl className="grid grid-cols-3 gap-2">
      <div><dt className="text-xs text-muted">Precio objetivo</dt><dd className="font-semibold">{card.priceCop ? currency.format(card.priceCop) : 'Pendiente'}</dd></div>
      <div><dt className="text-xs text-muted">Costo estimado</dt><dd className="font-semibold">{estimate.costCop ? currency.format(estimate.costCop) : 'Pendiente'}</dd></div>
      <div><dt className="text-xs text-muted">Tiempo estimado</dt><dd className="font-semibold">{time(estimate.seconds)}</dd></div>
    </dl>
    {estimate.grams !== null && <p className="text-xs text-muted">{number.format(estimate.grams)} g · {card.laminated?.material ?? card.material ?? 'Material pendiente'}</p>}
    {estimate.basis && <p className="text-xs text-muted">{estimate.basis}</p>}
  </>;
}

function Cover({ card, opportunities }: { card: Opportunity; opportunities: OpportunitiesApi }) {
  const showRender = card.listing?.imageCount === 6;
  const hasLocalImage = showRender || Boolean(card.preparedStl);
  const [render, setRender] = useState<string | null>(null);
  const [badSource, setBadSource] = useState('');
  useEffect(() => {
    setRender(null);
    if (!hasLocalImage) return;
    let current = true;
    void opportunities.thumbnail(card.key).then((reply) => {
      if (current && reply.ok) setRender(reply.data);
    }).catch(() => {});
    return () => { current = false; };
  }, [card.key, hasLocalImage, opportunities, showRender]);
  const src = render ?? card.thumbnailUrl;
  return <div className="relative flex aspect-[2/1] max-h-40 w-full items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2">
    {src && src !== badSource
      ? <img className="h-full w-full object-contain bg-white" src={src} alt={card.title} loading="lazy" referrerPolicy="no-referrer" onError={() => setBadSource(src)} />
      : <Box size={42} className="text-faint" aria-hidden="true" />}
    {src && src !== badSource && <span className="absolute bottom-2 left-2 rounded bg-surface-1 px-2 py-1 text-[10px] text-muted">
      {render && showRender ? 'Render del STL' : 'Imagen de referencia'}
    </span>}
  </div>;
}

function ModelSources({ card }: { card: Opportunity }) {
  const query = encodeURIComponent(card.title);
  return <details className="text-xs text-muted">
    <summary className="cursor-pointer font-semibold text-text">Modelos reutilizables</summary>
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-3">
        <Link url={`https://makerworld.com/en/search/models?keyword=${query}`} label="Buscar en MakerWorld" />
        <Link url={`https://www.thingiverse.com/search?q=${query}&type=things`} label="Buscar en Thingiverse" />
      </div>
      {card.models.map((model) => <div key={model.url}>
        <Link url={model.url} label={model.name} />
        <p>{model.license ?? 'Licencia sin verificar'} · {
          { commercial: 'uso comercial indicado', conditional: 'requiere condiciones o permiso', noncommercial: 'solo uso no comercial', unknown: 'permiso sin verificar' }[model.permission]
        }</p>
      </div>)}
    </div>
  </details>;
}

function Card({ card, opportunities, update }: { card: Opportunity; opportunities: OpportunitiesApi; update: (card: Opportunity) => void }) {
  const setView = useStore((state) => state.setView);
  const setToolsTab = useStore((state) => state.setToolsTab);
  const setSliceSelection = useStore((state) => state.setSliceSelection);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [modelSource, setModelSource] = useState('');
  const [confirmed, confirm] = useState(false);
  const [manualAttribution, setManualAttribution] = useState('');
  const modelChoices = card.models.filter((model) => model.permission === 'commercial' || model.permission === 'conditional');

  async function run(message: string, action: () => Promise<void>) {
    setBusy(message);
    setError('');
    try { await action(); } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally { setBusy(''); }
  }

  async function render() {
    setBusy('Generando seis vistas…');
    const bytes = unwrap(await opportunities.readModel(card.key));
    const { renderListingImages } = await import('../../lib/listingImages');
    update(unwrap(await opportunities.saveImages(card.key, await renderListingImages(bytes))));
  }

  function attribution(selected: ResearchModel | undefined) {
    if (modelSource === 'own') return null;
    if (selected) return [selected.name, selected.author, selected.license, selected.url, manualAttribution.trim()].filter(Boolean).join(' · ');
    return manualAttribution.trim();
  }

  return <article className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface-1 p-4 text-text">
    <Cover card={card} opportunities={opportunities} />
    <div className="flex items-start justify-between gap-2">
      <h2 className="font-display text-lg font-bold leading-tight">{card.title}</h2>
      {card.review !== 'pending' && <span className="shrink-0 text-xs text-muted">{card.review === 'approved' ? 'Aprobada' : 'Descartada'}</span>}
    </div>
    {card.reason && <p className="text-sm text-muted">{card.reason}</p>}
    <Estimates card={card} />
    {card.sources.length > 0 && <details className="text-xs text-muted">
      <summary className="cursor-pointer font-semibold text-text">Referencias comerciales</summary>
      <ul className="mt-2 space-y-1">{card.sources.map((source) => <li key={source.url}>
        <Link url={source.url} label={source.label} />{source.observedCop !== null && ` · ${currency.format(source.observedCop)}`}
      </li>)}</ul>
    </details>}
    <ModelSources card={card} />
    {card.review !== 'approved' && card.preparedStl && <p className="text-xs text-muted">STL propio disponible para preparar la ficha al aprobar.</p>}
    <div className="flex flex-wrap gap-2">
      {card.review !== 'approved' && <button className={primary} disabled={!!busy} onClick={() => void run('Preparando ficha…', async () => {
        const updated = unwrap(await opportunities.review(card.key, 'approved'));
        update(updated);
        if (updated.model && updated.listing?.imageCount === 0) await render();
      })}><Check size={14} />Aprobar</button>}
      {card.review === 'pending' && <button className={secondary} disabled={!!busy} onClick={() => void run('Guardando…', async () => {
        update(unwrap(await opportunities.review(card.key, 'discarded')));
      })}>Descartar</button>}
    </div>
    {card.review === 'approved' && card.listing && <div className="space-y-3 rounded-xl border border-line bg-surface-2 p-3">
      <div>
        <h3 className="text-sm font-semibold">Borrador para MercadoLibre</h3>
        <p className="text-sm mt-1">{card.listing.title}</p>
      </div>
      <details className="text-sm"><summary className="cursor-pointer text-xs text-muted">Ver descripción</summary>
        <p className="mt-1 whitespace-pre-line">{card.listing.description}</p>
      </details>
      <p className="text-xs text-muted">{card.model
        ? `${card.model.filename} · ${card.listing.imageCount}/6 vistas`
        : 'Adjunta un STL propio o autorizado para generar las seis vistas.'}</p>
      <details open={!card.model || undefined} className="text-xs text-muted">
        <summary className="cursor-pointer text-text font-semibold">{card.model ? 'Cambiar STL' : 'Adjuntar STL'}</summary>
        <label className="block my-2">Origen del modelo
          <select className="mt-1 block w-full rounded-lg border border-line bg-surface-1 p-2 text-text" value={modelSource}
            onChange={(e) => { setModelSource(e.target.value); confirm(false); }}>
            <option value="">Seleccionar</option><option value="own">Diseño propio de Termuxx</option>
            {modelChoices.map((model) => <option value={model.url} key={model.url}>{model.name}</option>)}
            <option value="licensed">Otro diseño con autorización comercial</option>
          </select>
        </label>
        {modelSource && modelSource !== 'own' && <>
          <label className="block mb-2">
            {modelSource === 'licensed' ? 'Autor, enlace y permiso o licencia' : 'Crédito adicional o permiso (opcional)'}
            <input className="mt-1 block w-full rounded-lg border border-line bg-surface-1 p-2 text-text"
              value={manualAttribution} onChange={(e) => setManualAttribution(e.target.value)} maxLength={700} />
          </label>
          <label className="flex gap-2 mb-2"><input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
            Verifiqué el permiso para vender las impresiones y las condiciones de atribución.
          </label>
        </>}
        <button className={secondary} disabled={!!busy || !modelSource || (modelSource !== 'own' && !confirmed)
          || (modelSource === 'licensed' && !manualAttribution.trim())}
          onClick={() => void run('Copiando STL…', async () => {
            const next = unwrap(await opportunities.selectModel(card.key, attribution(modelChoices.find((model) => model.url === modelSource))));
            if (!next) return;
            update(next);
            await render();
          })}><FileUp size={14} />Elegir archivo</button>
      </details>
      <div className="flex flex-wrap gap-2">
        {card.model && card.listing.imageCount !== 6 && <button className={secondary} disabled={!!busy}
          onClick={() => void run('Generando vistas…', render)}><Image size={14} />Generar seis vistas</button>}
        {card.model && <button className={secondary} disabled={!!busy} onClick={() => void run('Abriendo laminado…', async () => {
          setSliceSelection(unwrap(await opportunities.prepareSlice(card.key)));
          setToolsTab('slice');
          setView('tools');
        })}>Laminar STL</button>}
        {card.model && <button className={secondary} disabled={!!busy} onClick={() => void run('Buscando laminado…', async () => {
          update(unwrap(await opportunities.review(card.key, 'approved')));
        })}>Actualizar costo y tiempo</button>}
        <button className={secondary} disabled={!!busy} onClick={() => void run('Abriendo carpeta…', async () => {
          unwrap(await opportunities.reveal(card.key));
        })}><FolderOpen size={14} />Abrir ficha</button>
      </div>
    </div>}
    {busy && <p role="status" className="text-xs text-muted">{busy}</p>}
    {error && <p role="alert" className="break-words text-xs text-crit-text">{error}</p>}
  </article>;
}

export function OpportunitiesView() {
  const opportunities = api.opportunities!;
  const [items, setItems] = useState<Opportunity[]>([]);
  const [folder, setFolder] = useState('');
  const [week, setWeek] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const data = unwrap(await opportunities.list());
    setItems(data.items);
    setWarnings(data.importWarnings);
    setFolder(data.folder);
  }

  useEffect(() => {
    let alive = true;
    const scan = async () => {
      try {
        const data = unwrap(await opportunities.list());
        if (alive) { setItems(data.items); setWarnings(data.importWarnings); setFolder(data.folder); }
      } catch (reason) { if (alive) setError(String(reason)); }
    };
    void scan();
    const timer = setInterval(() => void scan(), 60_000);
    return () => { alive = false; clearInterval(timer); };
  }, [opportunities]);

  async function action(run: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await run(); } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(false); }
  }
  const weeks = Array.from(new Set(items.map((item) => item.week)));
  const selectedWeek = weeks.includes(week) ? week : weeks[0];
  const displayed = items.filter((item) => item.week === selectedWeek)
    .sort((a, b) => Number(Boolean(b.preparedStl)) - Number(Boolean(a.preparedStl)));
  const update = (card: Opportunity) => setItems((existing) => existing.map((item) => item.key === card.key ? card : item));

  return <section className="h-full overflow-auto px-5 py-5">
    <div className="mx-auto max-w-[1440px] space-y-4">
      <header className="flex flex-wrap justify-between gap-3">
        <div><h1 className="font-display text-2xl font-bold text-text">Oportunidades semanales</h1>
          <p className="text-sm text-muted">Termuxx · MercadoLibre Colombia</p></div>
        <div className="flex flex-wrap items-center gap-2">
          {weeks.length > 0 && <label className="text-xs text-muted">Informe
            <select className="ml-2 rounded-lg border border-line bg-surface-1 p-2 text-text" value={selectedWeek} onChange={(e) => setWeek(e.target.value)}>
              {weeks.map((date) => <option value={date} key={date}>{date}</option>)}
            </select>
          </label>}
          <button className={secondary} disabled={busy} onClick={() => void action(refresh)}><RefreshCw size={14} />Actualizar</button>
          <button className={secondary} disabled={busy} onClick={() => void action(async () => {
            unwrap(await opportunities.importReport()); await refresh();
          })}><FileUp size={14} />Importar JSON</button>
          <button className={secondary} title={folder} disabled={busy} onClick={() => void action(async () => {
            if (unwrap(await opportunities.chooseFolder())) await refresh();
          })}><FolderOpen size={14} />Carpeta semanal</button>
        </div>
      </header>
      {error && <p role="alert" className="text-crit-text text-sm">{error}</p>}
      {warnings.map((warning) => <p key={warning} className="text-warn-text text-xs">{warning}</p>)}
      {!selectedWeek ? <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface-1 p-5 text-sm text-muted">
        <Search size={18} />Aún no hay informes. La sección importa el informe semanal cuando aparece en la carpeta configurada.
      </div> : <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {displayed.map((item) => <Card key={item.key} card={item} opportunities={opportunities} update={update} />)}
      </div>}
    </div>
  </section>;
}
