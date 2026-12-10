/**
 * RESTART — игра с самого начала (просьба автора 2026-12-11): прогресс архива, память jarvito (знакомство и розыгрыш
 * заново), сохранения и рекорды мини-игр, кассеты. Остаются только настройки (громкость, тема, FX) и служебный флаг story:off.
 *
 * Зачем через sessionStorage: при перезагрузке страница на выходе (pagehide) успевает заново записать память jarvito.
 * Поэтому ключи стираются дважды: сразу и ещё раз при следующем запуске — до того, как что-либо прочитано.
 */
const FLAG = 'aaou:wipe';
const KEEP = new Set(['aaou:settings', 'aaou:story:off']);

function wipeNow() {
	for (const k of Object.keys(localStorage)) if (k.startsWith('aaou:') && !KEEP.has(k)) localStorage.removeItem(k);
}

/** Стереть прогресс и пометить «стереть ещё раз при запуске» — потом перезагрузить страницу */
export function requestWipe() {
	try {
		sessionStorage.setItem(FLAG, '1');
		wipeNow();
	} catch {
		/* хранилище недоступно */
	}
}

/** Вызывается первым делом при загрузке прогресса (архив, jarvito): если был RESTART — дочистить */
export function wipeIfPending() {
	try {
		if (sessionStorage.getItem(FLAG)) {
			wipeNow();
			sessionStorage.removeItem(FLAG);
		}
	} catch {
		/* хранилище недоступно */
	}
}
