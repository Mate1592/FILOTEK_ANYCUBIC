import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import path from 'node:path';
import { createInterface } from 'node:readline';

type JsonObject = Record<string, unknown>;
type AnycubicTool = 'slicer_status' | 'list_presets' | 'get_preset' | 'model_info' | 'slice_model' | 'preview_gcode';

export class McpStopError extends Error {}

export function object(value: unknown): JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Respuesta MCP inválida.');
  return value as JsonObject;
}

export class AnycubicMcp {
  private readonly child: ChildProcessWithoutNullStreams;
  private readonly ended: Promise<void>;
  private sequence = 0;
  private pending?: { id: number; receive: (value: JsonObject) => void; reject: (error: Error) => void };
  private lastError?: Error;
  private closed = false;
  private stderr = '';

  constructor(executable: string) {
    this.child = spawn(executable, [], {
      windowsHide: true,
      stdio: 'pipe',
      env: { ...process.env, PYTHONUNBUFFERED: '1', PYTHONDONTWRITEBYTECODE: '1' },
    });
    this.ended = new Promise((resolve) => this.child.once('close', () => {
      this.closed = true;
      this.fail(new Error(`El servidor Anycubic MCP se cerró.${this.stderr ? ` ${this.stderr.trim()}` : ''}`));
      resolve();
    }));
    this.child.on('error', (error) => this.fail(new Error(`No se pudo abrir Anycubic MCP: ${error.message}`)));
    this.child.stdin.on('error', (error) => this.fail(error));
    this.child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      this.stderr = (this.stderr + chunk).slice(-800);
    });
    createInterface({ input: this.child.stdout, crlfDelay: Infinity }).on('line', (line) => {
      if (line.length > 12_000_000) {
        this.fail(new Error('La respuesta MCP supera el tamaño permitido.'));
        return;
      }
      try {
        const message = object(JSON.parse(line));
        const pending = this.pending;
        if (pending && message.id === pending.id) pending.receive(message);
      } catch (error) {
        this.fail(error as Error);
      }
    });
  }

  private fail(error: Error) {
    this.lastError ??= error;
    this.pending?.reject(error);
  }

  private async request(method: string, params: JsonObject, signal?: AbortSignal, timeout = 15_000): Promise<unknown> {
    signal?.throwIfAborted();
    if (this.lastError) throw this.lastError;
    if (this.pending) throw new Error('Hay una solicitud MCP en curso.');
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const finish = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        this.pending = undefined;
      };
      const fail = (error: Error) => { finish(); reject(error); };
      const abort = () => fail(new Error('Laminado cancelado.'));
      const timer = setTimeout(() => fail(new Error(`Anycubic MCP agotó el tiempo de espera (${method}).`)), timeout);
      this.pending = {
        id,
        reject: fail,
        receive: (response) => {
          try {
            if (response.error) throw new Error(String(object(response.error).message));
            finish();
            resolve(response.result);
          } catch (error) {
            fail(error as Error);
          }
        },
      };
      signal?.addEventListener('abort', abort, { once: true });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params, id }) + '\n');
    });
  }

  async initialize(signal?: AbortSignal) {
    const reply = object(await this.request('initialize', {
      protocolVersion: '2025-11-25',
      clientInfo: { name: 'Filoteca Experimental', version: '1.0.0' },
      capabilities: {},
    }, signal));
    if (!['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'].includes(String(reply.protocolVersion))) {
      throw new Error('La versión de protocolo MCP no es compatible.');
    }
    if (!object(reply.capabilities).tools) throw new Error('El servidor MCP no anunció herramientas.');
    this.child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  }

  async call(name: AnycubicTool, args: JsonObject, signal?: AbortSignal, timeout?: number): Promise<JsonObject> {
    const result = object(await this.request('tools/call', { name, arguments: args }, signal, timeout));
    const content = Array.isArray(result.content) ? result.content.map(object) : [];
    const text = content.find((item) => item.type === 'text' && typeof item.text === 'string')?.text;
    if (result.isError === true) throw new Error(typeof text === 'string' ? text.slice(0, 1200) : `Falló ${name}.`);
    if (name === 'preview_gcode') {
      return object(content.find((item) => item.type === 'image' && item.mimeType === 'image/png'));
    }
    if (result.structuredContent) return object(result.structuredContent);
    return object(JSON.parse(typeof text === 'string' ? text : 'null'));
  }

  async close(force = false) {
    if (this.closed) return;
    let stopError: Error | undefined;
    // En Windows, el lanzador uv puede iniciar tanto el servidor Python como un proceso independiente del laminador.
    if (force && process.platform === 'win32' && this.child.pid) {
      const taskkill = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
      await new Promise<void>((resolve) => {
        execFile(taskkill, ['/PID', String(this.child.pid), '/T', '/F'], { windowsHide: true, timeout: 5000 }, (error) => {
          if (error && !this.closed) stopError = new McpStopError('No se pudo confirmar el cierre del proceso de laminado.');
          resolve();
        });
      });
    }
    this.child.stdin.end();
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const stop = setTimeout(() => this.child.kill(), force ? 100 : 1200);
    try {
      await Promise.race([this.ended, new Promise<void>((resolve) => { deadline = setTimeout(resolve, 2500); })]);
      if (!this.closed) {
        this.child.stdout.destroy();
        this.child.stderr.destroy();
        this.child.unref();
        throw new McpStopError('El proceso de laminado no confirmó su cierre.');
      }
      if (stopError) throw stopError;
    } finally {
      clearTimeout(stop);
      clearTimeout(deadline);
    }
  }
}
