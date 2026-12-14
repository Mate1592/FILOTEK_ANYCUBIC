import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import type { FilotecaDb } from './db';
import { LISTING_ANGLES, type Opportunity, type OpportunityRecommendation, type ResearchModel } from '../src/shared/opportunities';

const MAX_REPORT = 350_000;
const MAX_MODEL = 35 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const THUMBNAIL_HOSTS = ['http2.mlstatic.com', 'makerworld.bblmw.com', 'cdn.thingiverse.com', 'thingiverse-production-new.s3.amazonaws.com'];
export const RESEARCH_FOLDER_SETTING = 'weeklyResearchFolder';

function record(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('El informe tiene un objeto inválido.');
  return input as Record<string, unknown>;
}

function text(input: unknown, max: number) {
  return typeof input === 'string' ? input.trim().slice(0, max) : '';
}

function https(input: unknown): string | null {
  try {
    const url = new URL(text(input, 1600));
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : null;
  } catch { return null; }
}

function value(input: unknown, max: number) {
  return typeof input === 'number' && Number.isFinite(input) && input > 0 && input <= max ? input : null;
}

function report(raw: string): OpportunityRecommendation[] {
  const doc = record(JSON.parse(raw));
  const week = text(doc.week, 10);
  if (doc.schemaVersion !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(week) || !Number.isFinite(Date.parse(week))
      || !Array.isArray(doc.recommendations) || doc.recommendations.length < 1 || doc.recommendations.length > 12) {
    throw new Error('Se esperaba un informe semanal v1 con una fecha YYYY-MM-DD y de 1 a 12 recomendaciones.');
  }
  const keys = new Set<string>();
  return doc.recommendations.map((input) => {
    const item = record(input);
    const id = text(item.id, 64);
    const title = text(item.title, 120);
    const description = text(item.description, 2800);
    const reason = text(item.reason, 900);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || keys.has(id) || !title || !description) {
      throw new Error('Cada tarjeta necesita un ID único, título y descripción.');
    }
    keys.add(id);
    const possibleThumbnail = https(item.thumbnailUrl);
    const thumbnailUrl = possibleThumbnail && THUMBNAIL_HOSTS.includes(new URL(possibleThumbnail).hostname) ? possibleThumbnail : null;
    const preparedSha = item.preparedStl ? text(record(item.preparedStl).sha256, 64) : '';
    const estimates = record(item.estimates);
    const sources = (Array.isArray(item.sources) ? item.sources : []).slice(0, 8).flatMap((entry) => {
      const source = record(entry);
      const url = https(source.url);
      const label = text(source.label, 120);
      return url && label ? [{ url, label, observedCop: value(source.observedCop, 100_000_000) }] : [];
    });
    const models = (Array.isArray(item.models) ? item.models : []).slice(0, 5).flatMap((entry): ResearchModel[] => {
      const model = record(entry);
      const url = https(model.url);
      const name = text(model.name, 140);
      if (!url || !name) return [];
      const author = text(model.author, 150) || null;
      const license = text(model.license, 150) || null;
      const flags = ['commercial', 'conditional', 'unknown', 'noncommercial'];
      const permission = flags.includes(String(model.permission)) && license
        ? model.permission as ResearchModel['permission'] : 'unknown';
      return [{ url, name, author, license, permission }];
    });
    return {
      id, week, title, description, reason, thumbnailUrl, sources, models,
      preparedStl: /^[a-f0-9]{64}$/.test(preparedSha) ? { sha256: preparedSha } : null,
      priceCop: value(item.priceCop, 100_000_000), material: text(item.material, 50) || null,
      estimates: {
        grams: value(estimates.grams, 100_000),
        seconds: value(estimates.seconds, 7 * 86400),
        costCop: value(estimates.costCop, 100_000_000),
        basis: text(estimates.basis, 1000),
      },
    };
  });
}

async function hash(file: string) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return digest.digest('hex');
}

export class OpportunitiesService {
  private readonly listings: string;
  private readonly seenReports = new Map<string, { signature: string; warning: string | null }>();

  constructor(private readonly db: FilotecaDb, private readonly userData: string, private readonly defaultFolder: string) {
    this.listings = path.join(userData, 'termuxx-listings');
  }

  folder() {
    return this.db.getSettings()[RESEARCH_FOLDER_SETTING] ?? this.defaultFolder;
  }

  async setFolder(folder: string) {
    if (!(await fs.stat(folder)).isDirectory()) throw new Error('Selecciona una carpeta válida.');
    this.db.setSetting(RESEARCH_FOLDER_SETTING, folder);
    this.db.flushNow();
    this.seenReports.clear();
  }

  async importFile(file: string) {
    const info = await fs.lstat(file);
    if (!info.isFile() || info.size > MAX_REPORT || path.extname(file).toLowerCase() !== '.json') {
      throw new Error('Selecciona un informe JSON local de hasta 350 KB.');
    }
    return this.db.importOpportunities(report(await fs.readFile(file, 'utf8')));
  }

  async refresh() {
    const folder = this.folder();
    let files: string[];
    try {
      files = (await fs.readdir(folder, { withFileTypes: true }))
        .filter((entry) => entry.isFile() && /^semana-\d{4}-\d{2}-\d{2}\.json$/.test(entry.name))
        .map((entry) => entry.name).sort().reverse().slice(0, 26);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') throw error;
      files = [];
    }
    const importWarnings: string[] = [];
    for (const name of files) {
      const file = path.join(folder, name);
      try {
        const info = await fs.stat(file);
        const signature = `${info.mtimeMs}:${info.size}`;
        let known = this.seenReports.get(file);
        if (!known || known.signature !== signature) {
          known = { signature, warning: null };
          try { await this.importFile(file); } catch (error) {
            known.warning = `${name} · ${(error as Error).message}`;
          }
          this.seenReports.set(file, known);
        }
        if (known.warning) importWarnings.push(known.warning);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') importWarnings.push(`${name} · No se pudo leer.`);
      }
    }
    return { folder, items: this.db.listOpportunities(), importWarnings };
  }

  private card(key: string) {
    if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}_[a-z0-9-]{1,64}$/.test(key)) throw new Error('Oportunidad inválida.');
    const found = this.db.getOpportunity(key);
    if (!found) throw new Error('Oportunidad no encontrada.');
    return found;
  }

  private directory(card: Opportunity) {
    return path.join(this.listings, card.key);
  }

  private async saveListing(card: Opportunity) {
    if (!card.listing) return;
    const directory = this.directory(card);
    await fs.mkdir(directory, { recursive: true });
    const estimate = card.laminated?.estimates ?? card.estimates;
    const manifest = {
      brand: 'Termuxx', title: card.listing.title, description: card.listing.description,
      suggestedPriceCop: card.priceCop, material: card.laminated?.material ?? card.material, estimates: estimate,
      modelAttribution: card.model?.attribution ?? null,
      images: card.listing.imageCount ? LISTING_ANGLES.map((angle) => `imagenes/${angle}.png`) : [],
    };
    await fs.writeFile(path.join(directory, 'publicacion.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    await fs.writeFile(path.join(directory, 'publicacion.txt'),
      `${manifest.title}\n\n${manifest.description}\n\nPrecio sugerido COP: ${card.priceCop ?? 'pendiente'}\n\n` +
      `Datos internos de fabricación\nTiempo estimado (s): ${estimate.seconds ?? 'pendiente'}\n` +
      `Material estimado (g): ${estimate.grams ?? 'pendiente'}\nCosto estimado COP: ${estimate.costCop ?? 'pendiente'}\n` +
      `Fuente: ${estimate.basis || 'pendiente'}\n`, 'utf8');
  }

  private buildListing(card: Opportunity) {
    const attribution = card.model?.attribution ? `\n\nModelo: ${card.model.attribution}` : '';
    const material = card.material ? `\nMaterial previsto: ${card.material}.` : '';
    const title = card.title.length <= 60 ? card.title
      : card.title.slice(0, 61).replace(/\s+\S*$/, '').slice(0, 60).trim();
    card.listing = {
      title,
      description: `${card.description}\n\nFabricación por Termuxx mediante impresión 3D.${material}${attribution}`,
      imageCount: card.listing?.imageCount ?? 0,
    };
  }

  async review(key: string, decision: 'approved' | 'discarded') {
    if (decision !== 'approved' && decision !== 'discarded') throw new Error('Decisión inválida.');
    const card = this.card(key);
    card.review = decision;
    if (decision === 'approved') {
      if (!card.model && card.preparedStl) {
        const prepared = path.join(this.folder(), 'modelos', `${card.id}.stl`);
        const info = await fs.lstat(prepared).catch(() => null);
        if (info?.isFile() && info.size <= MAX_MODEL && info.size >= 15 && await hash(prepared) === card.preparedStl.sha256) {
          await fs.mkdir(this.directory(card), { recursive: true });
          await fs.copyFile(prepared, path.join(this.directory(card), 'modelo.stl'));
          card.model = { filename: path.basename(prepared), attribution: null };
        }
      }
      await this.matchSlice(card);
      this.buildListing(card);
      await this.saveListing(card);
    }
    this.db.saveOpportunity(card);
    return card;
  }

  async attachModel(key: string, file: string, attribution: string | null) {
    const card = this.card(key);
    if (card.review !== 'approved') throw new Error('Aprueba la oportunidad antes de adjuntar un STL comercial.');
    const info = await fs.stat(file);
    if (path.extname(file).toLowerCase() !== '.stl' || !info.isFile() || info.size < 15 || info.size > MAX_MODEL) {
      throw new Error('Selecciona un archivo STL válido de hasta 35 MB.');
    }
    const directory = this.directory(card);
    await fs.mkdir(directory, { recursive: true });
    const pending = path.join(directory, `${randomUUID()}.tmp`);
    try {
      await fs.copyFile(file, pending);
      await fs.rename(pending, path.join(directory, 'modelo.stl'));
    } finally { await fs.unlink(pending).catch(() => {}); }
    card.model = { filename: path.basename(file), attribution: text(attribution, 850) || null };
    if (card.listing) card.listing.imageCount = 0;
    await this.matchSlice(card);
    this.buildListing(card);
    await this.saveListing(card);
    this.db.saveOpportunity(card);
    return card;
  }

  private async matchSlice(card: Opportunity) {
    card.laminated = null;
    if (!card.model) return;
    const model = path.join(this.directory(card), 'modelo.stl');
    const input = await fs.stat(model).catch(() => null);
    if (!input?.isFile()) return;
    const projects = path.join(this.userData, 'projects');
    let modelHash: string | undefined;
    for (const job of this.db.listSliceJobs()) {
      if (job.status !== 'succeeded' || !job.estimates) continue;
      const artifact = job.artifacts.find(({ kind }) => kind === 'stl');
      if (!artifact || !/^[0-9a-f-]+\/[0-9a-f-]+\/model\.stl$/i.test(artifact.path)) continue;
      const file = path.join(projects, artifact.path);
      const info = await fs.stat(file).catch(() => null);
      if (info?.size !== input.size) continue;
      modelHash ??= await hash(model);
      if (await hash(file) !== modelHash) continue;
      card.laminated = {
        material: job.slicing?.material ?? card.material,
        estimates: {
          seconds: job.estimates.timeSeconds, grams: job.estimates.totalGrams,
          costCop: job.estimates.cost?.total ?? null,
          basis: `Estimación de laminado · ${job.slicing?.printerPreset ?? job.request.printerPreset} · material y energía según tarifas guardadas.`,
        },
      };
      return;
    }
  }

  modelPath(key: string) {
    const card = this.card(key);
    if (card.review !== 'approved' || !card.model) throw new Error('El borrador aún no tiene un STL.');
    return path.join(this.directory(card), 'modelo.stl');
  }

  async readModel(key: string) {
    const file = this.modelPath(key);
    if ((await fs.stat(file)).size > MAX_MODEL) throw new Error('El STL supera el tamaño permitido.');
    return new Uint8Array(await fs.readFile(file));
  }

  async saveImages(key: string, images: Uint8Array[]) {
    const card = this.card(key);
    if (card.review !== 'approved' || !card.model || !card.listing) throw new Error('Aprueba y adjunta el modelo primero.');
    if (!Array.isArray(images) || images.length !== 6) throw new Error('Se requieren seis imágenes PNG.');
    const buffers = images.map((image) => {
      if (!(image instanceof Uint8Array) || image.byteLength > 6 * 1024 * 1024 || image.byteLength < 24) {
        throw new Error('La imagen supera el tamaño permitido o está incompleta.');
      }
      const data = Buffer.from(image);
      if (!data.subarray(0, 8).equals(PNG_SIGNATURE) || data.readUInt32BE(16) !== 1200 || data.readUInt32BE(20) !== 1200) {
        throw new Error('Las vistas deben ser PNG de 1200 × 1200.');
      }
      return data;
    });
    const directory = path.join(this.directory(card), 'imagenes');
    await fs.mkdir(directory, { recursive: true });
    for (const [index, angle] of LISTING_ANGLES.entries()) {
      const target = path.join(directory, `${angle}.png`);
      const pending = `${target}.${randomUUID()}.tmp`;
      try {
        await fs.writeFile(pending, buffers[index], { flag: 'wx' });
        await fs.rename(pending, target);
      } finally { await fs.unlink(pending).catch(() => {}); }
    }
    card.listing.imageCount = 6;
    await this.saveListing(card);
    this.db.saveOpportunity(card);
    return card;
  }

  async thumbnail(key: string) {
    const card = this.card(key);
    const file = card.listing?.imageCount === 6
      ? path.join(this.directory(card), 'imagenes', '02-tres-cuartos.png')
      : card.preparedStl ? path.join(this.folder(), 'modelos', `${card.id}.png`) : null;
    if (!file) return null;
    const info = await fs.lstat(file).catch(() => null);
    if (!info?.isFile() || info.size > 6 * 1024 * 1024) return null;
    return `data:image/png;base64,${(await fs.readFile(file)).toString('base64')}`;
  }

  async outputFolder(key: string) {
    const card = this.card(key);
    if (card.review !== 'approved' || !card.listing) throw new Error('Primero aprueba la oportunidad.');
    const directory = this.directory(card);
    await fs.mkdir(directory, { recursive: true });
    return directory;
  }
}
