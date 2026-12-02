/**
 * Маленькая обёртка над IndexedDB — встроенной базой данных браузера.
 * Хранит сложный прогресс: найденные пасхалки, собранные предметы, результаты игр.
 * Данные остаются только в этом браузере на этом устройстве (никакого сервера).
 */
const DB_NAME = 'an-archive-of-us';
const DB_VERSION = 1;
export const STORE = 'progress';

let dbPromise: Promise<IDBDatabase> | null = null;

function isAvailable(): boolean {
	return typeof indexedDB !== 'undefined';
}

function open(): Promise<IDBDatabase> {
	if (dbPromise) return dbPromise;
	dbPromise = new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
	return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T> {
	return open().then(
		(db) =>
			new Promise<T>((resolve, reject) => {
				const tx = db.transaction(STORE, mode);
				const req = fn(tx.objectStore(STORE));
				req.onsuccess = () => resolve(req.result as T);
				req.onerror = () => reject(req.error);
			})
	);
}

export async function dbGet<T>(key: string): Promise<T | undefined> {
	if (!isAvailable()) return undefined;
	try {
		return await run<T | undefined>('readonly', (s) => s.get(key));
	} catch {
		return undefined; // приватный режим браузера или запрет хранилища — просто не сохраняем
	}
}

export async function dbSet<T>(key: string, value: T): Promise<void> {
	if (!isAvailable()) return;
	try {
		await run('readwrite', (s) => s.put(plainCopy(value), key));
	} catch {
		/* молча игнорируем: прогресс просто не сохранится */
	}
}

export async function dbClear(): Promise<void> {
	if (!isAvailable()) return;
	try {
		await run('readwrite', (s) => s.clear());
	} catch {
		/* ignore */
	}
}

/** Svelte-состояние нельзя положить в IndexedDB напрямую — делаем обычную копию. */
function plainCopy<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}
