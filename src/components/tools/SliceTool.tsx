import { useEffect, useState, type ReactNode } from 'react';
import { Box, FolderOpen, LoaderCircle, Plug, X } from 'lucide-react';
import { formatPrintTime } from '../../lib/gcodeParser';
import { useStore } from '../../store/useStore';
import { isSliceProfileError, type SliceConnection, type SliceJob, type SlicingApi } from '../../shared/slicing';

const activeStatuses = ['queued', 'running', 'canceling'];
const button = 'inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-semibold cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const secondary = `${button} bg-surface-2 text-text hover:bg-surface-3`;
const primary = `${button} bg-accent text-accent-ink hover:bg-accent-strong`;
const select = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm text-text disabled:opacity-50';

const copy = {
  es: {
    title: 'Laminar STL', experiment: 'Experimental', connect: 'Conectar Anycubic MCP', reconnect: 'Actualizar perfiles',
    configure: 'Elegir ejecutable MCP', pick: 'Seleccionar STL', machine: 'Perfil de impresora', process: 'Perfil de proceso',
    filament: 'Perfil de filamento', spool: 'Bobina para el cálculo', noSpool: 'Sin bobina asignada', choose: 'Selecciona un perfil',
    start: 'Laminar', cancel: 'Cancelar', history: 'Historial de laminados', empty: 'Aún no hay laminados guardados.',
    preview: 'Vista previa de las trayectorias', folder: 'Abrir carpeta de archivos', time: 'Tiempo estimado',
    grams: 'Material estimado', cost: 'Material + energía', pending: 'Pendiente', dimensions: 'Dimensiones del STL',
    details: 'Perfiles y validación', checks: { mesh_closed: 'Malla cerrada', bed_fit: 'Cabe en la cama', physical_print: 'Impresión física' },
    checkResults: { passed: 'Correcto', failed: 'Falló', not_run: 'Sin verificar' },
    profileError: 'Slicer Next rechazó la combinación de perfiles. Puedes recuperar el STL y cargar el perfil base de la impresora para revisar el reintento.',
    baseProfile: 'Usar perfil base', technicalDetails: 'Detalle técnico', profileReady: 'Revisa los perfiles cargados y pulsa Laminar.',
    costHelp: 'Para calcular en COP, selecciona una bobina con costo y configura la potencia y la tarifa eléctrica en Ajustes.',
    state: { queued: 'En cola', running: 'En curso', succeeded: 'Completado', failed: 'Falló', canceled: 'Cancelado', canceling: 'Cancelando', interrupted: 'Interrumpido' },
    stage: { connect: 'Conectando', inspect: 'Revisando STL', slice: 'Laminando', preview: 'Generando vista previa' },
  },
  en: {
    title: 'Slice STL', experiment: 'Experimental', connect: 'Connect to Anycubic MCP', reconnect: 'Refresh presets',
    configure: 'Choose MCP executable', pick: 'Select STL', machine: 'Printer preset', process: 'Process preset',
    filament: 'Filament preset', spool: 'Spool for estimate', noSpool: 'No spool assigned', choose: 'Select a preset',
    start: 'Slice', cancel: 'Cancel', history: 'Slicing history', empty: 'No saved slicing jobs yet.',
    preview: 'Toolpath preview', folder: 'Open output folder', time: 'Estimated time',
    grams: 'Estimated material', cost: 'Material + electricity', pending: 'Pending', dimensions: 'STL dimensions',
    details: 'Presets and checks', checks: { mesh_closed: 'Closed mesh', bed_fit: 'Bed fit', physical_print: 'Physical print' },
    checkResults: { passed: 'Passed', failed: 'Failed', not_run: 'Not checked' },
    profileError: 'Slicer Next rejected these presets. Restore the saved STL and load the base printer preset to review the retry.',
    baseProfile: 'Use base preset', technicalDetails: 'Technical details', profileReady: 'Review the loaded presets and select Slice.',
    costHelp: 'For a COP estimate, select a spool with a cost and configure power and electricity rates in Settings.',
    state: { queued: 'Queued', running: 'Running', succeeded: 'Completed', failed: 'Failed', canceled: 'Canceled', canceling: 'Canceling', interrupted: 'Interrupted' },
    stage: { connect: 'Connecting', inspect: 'Checking STL', slice: 'Slicing', preview: 'Generating preview' },
  },
  pt: {
    title: 'Fatiar STL', experiment: 'Experimental', connect: 'Conectar Anycubic MCP', reconnect: 'Atualizar perfis',
    configure: 'Escolher executável MCP', pick: 'Selecionar STL', machine: 'Perfil de impressora', process: 'Perfil de processo',
    filament: 'Perfil de filamento', spool: 'Bobina para a estimativa', noSpool: 'Nenhuma bobina selecionada', choose: 'Selecione um perfil',
    start: 'Fatiar', cancel: 'Cancelar', history: 'Histórico de fatiamento', empty: 'Nenhum trabalho salvo.',
    preview: 'Prévia das trajetórias', folder: 'Abrir pasta de saída', time: 'Tempo estimado',
    grams: 'Material estimado', cost: 'Material + eletricidade', pending: 'Pendente', dimensions: 'Dimensões do STL',
    details: 'Perfis e validação', checks: { mesh_closed: 'Malha fechada', bed_fit: 'Cabe na mesa', physical_print: 'Impressão física' },
    checkResults: { passed: 'Aprovado', failed: 'Falhou', not_run: 'Sem verificação' },
    profileError: 'O Slicer Next rejeitou estes perfis. Recupere o STL e carregue o perfil base da impressora para revisar a tentativa.',
    baseProfile: 'Usar perfil base', technicalDetails: 'Detalhe técnico', profileReady: 'Revise os perfis carregados e selecione Fatiar.',
    costHelp: 'Para estimar em COP, selecione uma bobina com custo e configure a potência e a tarifa elétrica em Configurações.',
    state: { queued: 'Na fila', running: 'Em andamento', succeeded: 'Concluído', failed: 'Falhou', canceled: 'Cancelado', canceling: 'Cancelando', interrupted: 'Interrompido' },
    stage: { connect: 'Conectando', inspect: 'Verificando STL', slice: 'Fatiando', preview: 'Gerando prévia' },
  },
  it: {
    title: 'Affetta STL', experiment: 'Sperimentale', connect: 'Connetti Anycubic MCP', reconnect: 'Aggiorna profili',
    configure: 'Scegli eseguibile MCP', pick: 'Seleziona STL', machine: 'Profilo stampante', process: 'Profilo processo',
    filament: 'Profilo filamento', spool: 'Bobina per la stima', noSpool: 'Nessuna bobina selezionata', choose: 'Seleziona un profilo',
    start: 'Affetta', cancel: 'Annulla', history: 'Cronologia lavori', empty: 'Nessun lavoro salvato.',
    preview: 'Anteprima dei percorsi', folder: 'Apri cartella dei file', time: 'Tempo stimato',
    grams: 'Materiale stimato', cost: 'Materiale + elettricità', pending: 'In sospeso', dimensions: 'Dimensioni STL',
    details: 'Profili e verifiche', checks: { mesh_closed: 'Mesh chiusa', bed_fit: 'Compatibilità con il piano', physical_print: 'Stampa fisica' },
    checkResults: { passed: 'Superata', failed: 'Non riuscita', not_run: 'Non verificata' },
    profileError: 'Slicer Next ha rifiutato questi profili. Recupera il file STL e carica il profilo base della stampante per riprovare.',
    baseProfile: 'Usa il profilo base', technicalDetails: 'Dettaglio tecnico', profileReady: 'Controlla i profili caricati e seleziona Affetta.',
    costHelp: 'Per una stima in COP, seleziona una bobina con un costo e configura potenza e tariffa elettrica nelle Impostazioni.',
    state: { queued: 'In coda', running: 'In corso', succeeded: 'Completato', failed: 'Non riuscito', canceled: 'Annullato', canceling: 'Annullamento', interrupted: 'Interrotto' },
    stage: { connect: 'Connessione', inspect: 'Verifica STL', slice: 'Affettatura', preview: 'Generazione anteprima' },
  },
};

function ProfileField({ label, value, options, placeholder, disabled, onChange }: {
  label: string; value: string; options: string[]; placeholder: string; disabled: boolean; onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-0 space-y-1 text-xs text-muted">
      <span>{label}</span>
      <select className={select} value={value} title={value || undefined} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

function Metric({ label, children }: { label: string; children: ReactNode }) {
  return <div className="rounded-xl border border-line bg-surface-2 p-3">
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="mt-1 text-lg font-semibold tabular-nums text-text">{children}</dd>
  </div>;
}

export function SliceTool({ slicing }: { slicing: SlicingApi }) {
  const rolls = useStore((state) => state.rolls);
  const lang = useStore((state) => state.settings.language) ?? 'es';
  const t = copy[lang === 'de' || lang === 'fr' ? 'es' : lang];
  const [jobs, setJobs] = useState<SliceJob[]>([]);
  const [selectedJobId, selectJob] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const model = useStore((state) => state.sliceSelection);
  const setModel = useStore((state) => state.setSliceSelection);
  const [connection, setConnection] = useState<SliceConnection | null>(null);
  const [printer, setPrinter] = useState('');
  const [processes, setProcesses] = useState<string[]>([]);
  const [filaments, setFilaments] = useState<string[]>([]);
  const [profilesFor, setProfilesFor] = useState('');
  const [processPreset, setProcessPreset] = useState('');
  const [filamentPreset, setFilamentPreset] = useState('');
  const [rollId, setRollId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recoveryReady, setRecoveryReady] = useState(false);

  const active = jobs.find((job) => activeStatuses.includes(job.status));
  const selected = jobs.find((job) => job.jobId === selectedJobId) ?? jobs[0];
  const canRecover = selected?.status === 'failed'
    && (selected.failureCode === 'profile_compatibility' || isSliceProfileError(selected.error));
  const previewId = selected?.status === 'succeeded' && selected.artifacts.some(({ kind }) => kind === 'preview_png')
    ? selected.jobId : '';
  const result = selected?.estimates;
  const locale = { es: 'es-CO', en: 'en-US', pt: 'pt-BR', it: 'it-IT', de: 'de-DE', fr: 'fr-FR' }[lang];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const cop = new Intl.NumberFormat(locale, {
    style: 'currency', currency: 'COP', currencyDisplay: 'code', minimumFractionDigits: 2, maximumFractionDigits: 2,
  });

  useEffect(() => {
    let alive = true;
    void slicing.list().then((reply) => {
      if (alive && reply.ok) setJobs(reply.data);
    }).catch(() => {});
    return () => { alive = false; };
  }, [slicing]);

  const activeJobId = active?.jobId;
  useEffect(() => {
    if (!activeJobId) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const reply = await slicing.list();
        if (alive && reply.ok) setJobs(reply.data);
      } catch {
        // Al cerrarse el renderer puede perder la conexión IPC entre consultas.
      } finally {
        if (alive) timer = setTimeout(refresh, 700);
      }
    }
    timer = setTimeout(refresh, 400);
    return () => { alive = false; clearTimeout(timer); };
  }, [slicing, activeJobId]);

  useEffect(() => {
    setPreview(null);
    if (!previewId) return;
    let alive = true;
    void slicing.preview(previewId).then((reply) => {
      if (alive && reply.ok) setPreview(reply.data);
    });
    return () => { alive = false; };
  }, [slicing, previewId]);

  useEffect(() => {
    if (!printer || profilesFor === printer) return;
    let alive = true;
    void slicing.profiles(printer).then((reply) => {
      if (!alive) return;
      if (reply.ok) {
        setProcesses(reply.data.processes);
        setFilaments(reply.data.filaments);
        setProfilesFor(printer);
      } else setError(reply.error);
    });
    return () => { alive = false; };
  }, [slicing, printer, profilesFor]);

  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await fn(); } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally { setBusy(false); }
  }

  function changePrinter(value: string) {
    setRecoveryReady(false);
    setPrinter(value);
    setProfilesFor('');
    setProcesses([]);
    setFilaments([]);
    setProcessPreset('');
    setFilamentPreset('');
  }

  async function connect() {
    changePrinter('');
    setConnection(null);
    const reply = await slicing.connection();
    if (!reply.ok) throw new Error(reply.error);
    setConnection(reply.data);
  }

  async function recover(jobId: string) {
    const reply = await slicing.retryWithBaseProfile(jobId);
    if (!reply.ok) throw new Error(reply.error);
    const { selection, connection: catalog, profiles, request } = reply.data;
    setModel(selection);
    setConnection(catalog);
    setPrinter(request.printerPreset);
    setProfilesFor(request.printerPreset);
    setProcesses(profiles.processes);
    setFilaments(profiles.filaments);
    setProcessPreset(request.processPreset);
    setFilamentPreset(request.filamentPreset);
    setRollId(request.rollId ?? '');
    setRecoveryReady(true);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.82fr)]" role="tabpanel" aria-label={t.title}>
      <div className="space-y-4">
        <section className="rounded-2xl border border-line bg-surface-1 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-text">{t.title}</h2>
            <span className="text-xs text-muted">
              {connection
                ? `Anycubic MCP ${connection.version ?? ''}`
                : typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__.toLowerCase().includes('preview')
                  ? 'Preview'
                  : t.experiment}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button className={secondary} disabled={busy || !!active} onClick={() => void action(connect)}>
              <Plug size={15} />{connection ? t.reconnect : t.connect}
            </button>
            <button className={secondary} disabled={busy || !!active} onClick={() => void action(async () => {
              const reply = await slicing.chooseExecutable();
              if (!reply.ok) throw new Error(reply.error);
              if (reply.data) await connect();
            })}>{t.configure}</button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button className={secondary} disabled={busy || !!active} onClick={() => void action(async () => {
              const reply = await slicing.chooseModel();
              if (!reply.ok) throw new Error(reply.error);
              if (reply.data) setModel(reply.data);
            })}><Box size={15} />{t.pick}</button>
            {model && <span className="break-all text-xs text-text">{model.name}</span>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ProfileField label={t.machine} value={printer} options={connection?.printers ?? []} placeholder={t.choose}
              disabled={!connection || busy || !!active} onChange={changePrinter} />
            <ProfileField label={t.process} value={processPreset} options={processes} placeholder={t.choose}
              disabled={!profilesFor || busy || !!active} onChange={setProcessPreset} />
            <ProfileField label={t.filament} value={filamentPreset} options={filaments} placeholder={t.choose}
              disabled={!profilesFor || busy || !!active} onChange={setFilamentPreset} />
            <label className="min-w-0 space-y-1 text-xs text-muted">
              <span>{t.spool}</span>
              <select className={select} disabled={busy || !!active} value={rollId}
                onChange={(event) => setRollId(event.target.value)}>
                <option value="">{t.noSpool}</option>
                {rolls.map((roll) => <option key={roll.id} value={roll.id}>
                  {roll.brand} · {roll.material} · {roll.colorName}
                </option>)}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className={primary} disabled={busy || !!active || !model || !printer || !processPreset || !filamentPreset}
              onClick={() => void action(async () => {
                if (!model) return;
                setRecoveryReady(false);
                const reply = await slicing.start({ projectId: model.projectId, printerPreset: printer, processPreset,
                  filamentPreset, rollId: rollId || null });
                if (!reply.ok) throw new Error(reply.error);
                const updated = await slicing.list();
                if (updated.ok) setJobs(updated.data);
                selectJob(reply.data);
              })}>{t.start}</button>
            {active && <>
              <span role="status" className="inline-flex items-center gap-2 text-sm text-muted">
                <LoaderCircle size={15} className="animate-spin" />
                {active.status === 'running' && active.stage ? t.stage[active.stage] : t.state[active.status]}
              </span>
              <button className={secondary} disabled={active.status === 'canceling' || busy} onClick={() => void action(async () => {
                const reply = await slicing.cancel(active.jobId);
                if (!reply.ok) throw new Error(reply.error);
              })}><X size={14} />{t.cancel}</button>
            </>}
          </div>
          {recoveryReady && <p role="status" className="text-xs text-muted">{t.profileReady}</p>}
          {error && <p role="alert" className="break-words text-sm text-crit-text">{error}</p>}
        </section>

        <section className="rounded-2xl border border-line bg-surface-1 p-4">
          <h2 className="font-display font-bold text-text">{t.history}</h2>
          {!jobs.length && <p className="mt-2 text-sm text-muted">{t.empty}</p>}
          <ul className="mt-2 max-h-72 overflow-auto">
            {jobs.map((job) => <li key={job.jobId}>
              <button type="button" aria-pressed={job.jobId === selected?.jobId} onClick={() => selectJob(job.jobId)}
                className={`flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-surface-2 ${job.jobId === selected?.jobId ? 'bg-surface-2' : ''}`}>
                <span className="min-w-0">
                  <span className="block truncate text-sm text-text">{job.name}</span>
                  <span className="text-xs text-muted">{new Date(job.createdAt).toLocaleString(locale)}</span>
                </span>
                <span className="shrink-0 text-xs text-muted">{t.state[job.status]}</span>
              </button>
            </li>)}
          </ul>
        </section>
      </div>

      {selected && <section className="self-start rounded-2xl border border-line bg-surface-1 p-4 space-y-3">
        <h2 className="break-all font-display font-bold text-text">{selected.name}</h2>
        <p className="text-xs text-muted">{selected.request.printerPreset} · {selected.request.processPreset}</p>
        {canRecover ? <div className="space-y-2">
          <p className="text-sm text-crit-text">{t.profileError}</p>
          {selected.artifacts.some(({ kind }) => kind === 'stl') && <button className={secondary} disabled={busy || !!active}
            onClick={() => void action(() => recover(selected.jobId))}>{t.baseProfile}</button>}
          {selected.error && <details className="text-xs text-muted">
            <summary className="cursor-pointer">{t.technicalDetails}</summary>
            <p className="mt-1 break-words">{selected.error}</p>
          </details>}
        </div> : selected.error && <p className="break-words text-sm text-crit-text">{selected.error}</p>}
        {selected.cad.dimensionsMm && <p className="text-xs text-muted">
          {t.dimensions} · {Object.values(selected.cad.dimensionsMm).map((value) => number.format(value)).join(' × ')} mm
        </p>}
        {selected.status === 'succeeded' && result && <>
          <dl className="grid grid-cols-2 gap-2">
            <Metric label={t.time}>
              {formatPrintTime(result.timeSeconds)}
              <span className="ml-2 inline-block text-xs font-normal text-muted">{number.format(result.timeSeconds)} s</span>
            </Metric>
            <Metric label={t.grams}>{number.format(result.totalGrams)} g</Metric>
            <Metric label={t.cost}>{result.cost ? cop.format(result.cost.total) : t.pending}</Metric>
          </dl>
          {!result.cost && <p className="text-xs text-muted">{t.costHelp}</p>}
        </>}
        {preview && <img className="block w-full max-h-[340px] rounded-xl bg-surface-2 object-contain" src={preview} alt={t.preview} />}
        {selected.warnings.length > 0 && <ul className="space-y-1 text-sm text-muted">
          {selected.warnings.map((warning, index) => <li key={index} className="break-words">{warning}</li>)}
        </ul>}
        {selected.slicing && <details className="rounded-xl border border-line p-3 text-xs text-muted">
          <summary className="cursor-pointer font-semibold text-text">{t.details}</summary>
          <p className="mt-2 break-words">{selected.slicing.filamentPreset}</p>
          <p className="mt-1">
            Anycubic MCP {selected.software.anycubicSlicerMcp ?? '—'} · Slicer Next {selected.software.anycubicSlicerNext ?? '—'}
          </p>
          <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1">
            {selected.validation.map(({ check, result }) => <div key={check} className="contents">
              <dt>{t.checks[check]}</dt><dd>{t.checkResults[result]}</dd>
            </div>)}
            {Object.entries(selected.slicing.effectiveSettings).map(([key, value]) => <div key={key} className="contents font-mono">
              <dt className="break-all">{key}</dt><dd className="max-w-44 break-words">{value}</dd>
            </div>)}
          </dl>
        </details>}
        {selected.status === 'succeeded' && <button className={secondary} onClick={() => void action(async () => {
          const reply = await slicing.reveal(selected.jobId);
          if (!reply.ok) throw new Error(reply.error);
        })}><FolderOpen size={15} />{t.folder}</button>}
      </section>}
    </div>
  );
}
