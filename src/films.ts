import type { FilmInfo } from './film';

/** Two boxes in the browser: what the list shows, and what happened. */
const [INFOS, STEPS] = ['infos', 'steps'];

/** A film the way it is in a file: `steps` is packed with gzip and written as base64. */
export interface FiledFilm extends FilmInfo {
  data: string;
}

/** All the duels he has fought. They stay in this browser, also when it is closed. */
class Films {
  private opened?: Promise<IDBDatabase | undefined>;

  private open(): Promise<IDBDatabase | undefined> {
    this.opened ??= new Promise((done) => {
      try {
        const request = indexedDB.open('stickgame.duels', 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore(INFOS, { keyPath: 'id' });
          request.result.createObjectStore(STEPS);
        };
        request.onsuccess = () => done(request.result);
        // Without a place to save there are no films, and the game goes on.
        request.onerror = () => done(undefined);
      } catch {
        done(undefined);
      }
    });
    return this.opened;
  }

  private async ask<T>(box: string, what: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
    const base = await this.open();
    if (!base) return undefined;
    return new Promise((done) => {
      const request = what(base.transaction(box).objectStore(box));
      request.onsuccess = () => done(request.result);
      request.onerror = () => done(undefined);
    });
  }

  /** Saves a film, also one that is not over yet: the next time it takes the place of what is there. */
  async save(info: FilmInfo, data: Uint8Array): Promise<void> {
    const base = await this.open();
    if (!base) return;
    await new Promise<void>((done) => {
      const change = base.transaction([INFOS, STEPS], 'readwrite');
      change.objectStore(INFOS).put(info);
      change.objectStore(STEPS).put(data, info.id);
      change.oncomplete = change.onerror = change.onabort = () => done();
    });
  }

  /** Asks the browser not to throw the films away when it needs space. Firefox would show a question, so it is not asked. */
  keep(): void {
    if ('userAgentData' in navigator) navigator.storage?.persist?.().catch(() => false);
  }

  /** The newest is the first. */
  async list(): Promise<FilmInfo[]> {
    return ((await this.ask<FilmInfo[]>(INFOS, (store) => store.getAll())) ?? []).reverse();
  }

  data(id: number): Promise<Uint8Array | undefined> {
    return this.ask<Uint8Array>(STEPS, (store) => store.get(id));
  }

  /** All of them as one file. */
  async file(): Promise<Blob> {
    const filed: string[] = [];
    for (const info of (await this.list()).reverse()) {
      const data = await this.data(info.id);
      if (data) filed.push(JSON.stringify({ ...info, data: await packed(data) } satisfies FiledFilm));
    }
    return new Blob([`{"duels":[\n${filed.join(',\n')}\n]}\n`], { type: 'application/json' });
  }
}

export const films = new Films();

/** Packed with gzip, as base64. */
export async function packed(data: Uint8Array): Promise<string> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}

export async function unpacked(text: string): Promise<Uint8Array> {
  const bytes = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
