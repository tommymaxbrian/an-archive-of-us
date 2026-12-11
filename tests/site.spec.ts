import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const artifactTapes = (JSON.parse(readFileSync('content/archive/artifacts.json', 'utf8')) as { tapes: Record<string, string> }).tapes;

/*
 * Архив по макету v0.4: одна страница, экраны переключаются внутри неё.
 * Каждый тест начинает с чистого прогресса (новый браузерный контекст = пустой localStorage).
 */

/** Заставка → рабочий стол (новый сценарий D-036: на столе сначала только файл «начало») */
async function passIntro(page: Page) {
	await page.goto('./');
	await page.getByTestId('enter').click();
	await expect(page.locator('[data-icon="start"]')).toBeVisible();
}
/** Прогресс «середины игры»: карта, радио, балкон, комната открыты; на карте все точки (для тестов экранов) */
const MID = {
	unlocked: ['start', 'map'],
	folders: ['yacht', 'laruta'],
	flags: ['start:done', 'radio', 'reveal:bar', 'reveal:club', 'reveal:trip', 'balcony:open', 'room:found']
};
async function seedMid(page: Page, extra: Record<string, unknown> = {}) {
	await page.addInitScript((o) => {
		if (!localStorage.getItem('aaou:archive:v2')) localStorage.setItem('aaou:archive:v2', JSON.stringify(o));
	}, { ...MID, ...extra });
}


test.describe('Заставка и первая история', () => {
	test('заставка открывается', async ({ page }) => {
		await page.goto('./');
		await expect(page).toHaveTitle(/RE:CALL. Valencia Chronicles/);
		await expect(page.getByRole('heading', { level: 1 })).toContainText('RE:CALL.');
		await expect(page.getByTestId('enter')).toBeVisible();
	});

	test('файл «начало»: клип яхты, выставка, граффити баллончиком → папки yacht и la ruta, портрет на полке', async ({ page }) => {
		// знакомство + 4 эпизода + граффити мышкой — дольше стандартных 30 с
		test.setTimeout(200_000);
		await passIntro(page);
		// сначала на столе только «начало»: ни папок, ни радио, ни карты
		await expect(page.locator('[data-folder]')).toHaveCount(0);
		await expect(page.locator('[data-icon="map"]')).toHaveCount(0);
		await page.locator('[data-icon="start"]').click();
		const sf = page.getByTestId('start-file');
		for (const ep of ['yacht', 'exhibition']) {
			await expect(sf).toHaveAttribute('data-ep', ep);
			// яхта — клип автора, выставка la ruta — видеоряд
			await expect(page.getByTestId('start-video')).toHaveAttribute('src', ep === 'yacht' ? /start-yacht.mp4/ : /la-ruta.mp4/);
			await page.getByTestId('start-next').click({ timeout: 10_000 });
		}
		await expect(sf).toHaveAttribute('data-ep', 'graffiti');
		// баллончик: водим по стене полосами, пока рисунок не проявится (сначала загрузились фото и маски)
		await expect(page.getByTestId('graffiti')).toHaveAttribute('data-ready', 'true');
		const box = (await page.getByTestId('graffiti').boundingBox())!;
		for (let y = box.y + 10; y < box.y + box.height - 10; y += 22) {
			await page.mouse.move(box.x + 5, y);
			await page.mouse.down();
			await page.mouse.move(box.x + box.width - 5, y, { steps: 12 });
			await page.mouse.up();
		}
		await page.getByTestId('graffiti-done').click();
		await expect(sf).toHaveCount(0);
		await expect(page.locator('[data-folder]')).toHaveCount(2);
		await expect(page.locator('[data-folder="laruta"]')).toBeVisible();
		await expect(page.locator('[data-art="portrait"]')).toBeAttached();
		// временных ярлыков игр больше нет
		await expect(page.locator('[data-icon^="dev-"]')).toHaveCount(0);
	});

	test('сюжет: после «начала» — папки, радио «получено» с объяснением и подсветкой, карта; «чем займёмся» — уже на карте', async ({ page }) => {
		test.setTimeout(120_000);
		await page.clock.install();
		await page.addInitScript(() => localStorage.setItem('aaou:archive:v2', JSON.stringify({ folders: ['yacht'], flags: ['start:done'] })));
		await page.goto('./?story-on');
		await page.getByTestId('enter').click();
		const dlg = page.getByTestId('jarvito-dialog');
		const next = async () => {
			await page.clock.runFor(30_000);
			await dlg.getByTestId('jarvito-dialog-ok').click();
		};
		await page.clock.runFor(5_000);
		await expect(dlg).toContainText('папки');
		await next();
		// радио выдаётся окном по центру; после «забрать» jarvito сразу объясняет, радио подсвечено
		await page.clock.runFor(20_000);
		await page.getByTestId('got-take').click();
		await page.clock.runFor(5_000);
		await expect(dlg).toContainText('радио');
		await expect(page.getByTestId('jarvito-hl').first()).toBeVisible();
		await next();
		await expect(page.locator('.deck').first()).toBeVisible();
		// про карту — когда она заглянула в папки и закрыла окно
		await page.clock.runFor(30_000);
		await expect(dlg).toBeHidden();
		await page.locator('[data-folder="yacht"]').click();
		await page.clock.runFor(10_000);
		await expect(dlg).toBeHidden();
		await page.getByRole('dialog', { name: 'ARCHIVE.exe' }).getByRole('button', { name: 'close window' }).click();
		await page.clock.runFor(10_000);
		await expect(dlg).toContainText('карта');
		await page.clock.runFor(30_000);
		await dlg.getByRole('button', { name: /открывай/ }).click();
		// вопрос «чем займёмся» — когда она уже на карте
		await page.clock.runFor(5_000);
		await expect(page.locator('.gta')).toBeVisible();
		await page.clock.runFor(10_000);
		await expect(dlg).toContainText('чем займёмся');
		await page.clock.runFor(30_000);
		await dlg.getByRole('button', { name: /выпить/ }).click();
		await page.clock.runFor(10_000);
		await expect(page.locator('[data-place="fatalist"]')).toBeVisible();
		await expect(page.locator('[data-place="indiana"]')).toHaveCount(0);
	});

	test('точка карты: нарезку надо досмотреть, потом рабочий стол и награды', async ({ page }) => {
		await seedMid(page);
		await page.goto('./');
		await page.getByTestId('enter').click();
		await page.locator('[data-icon="map"]').click();
		// у места без видео заглушки нет: «отправиться» — и место пройдено, остаёмся на карте
		await page.locator('[data-place="ibiza"]').dispatchEvent('click'); // точку может прикрыть реплика jarvito
		await expect(page.getByTestId('place-go')).toContainText('ОТПРАВИТЬСЯ');
		await page.getByTestId('place-go').click();
		await expect(page.locator('[data-place="ibiza"]')).toHaveAttribute('data-done', 'true');
		await expect(page.getByTestId('cut')).toHaveCount(0);
		await page.locator('[data-place="fatalist"]').dispatchEvent('click'); // на телефоне точку может прикрыть реплика jarvito
		await page.getByTestId('place-go').click();
		await expect(page.getByTestId('cut')).toBeVisible();
		await expect(page.getByTestId('cut-done')).toBeDisabled();
		// у фаталиста ролик автора (content/media/clips → static/media/videos/clips): досматривать не будем — «конец» видео событием
		const vid = page.getByTestId('cut').locator('video');
		await expect(vid).toHaveAttribute('src', /videos\/clips\/fatalist\.mp4/);
		// ролик целиком, в своём формате: видео не выходит за рамку экрана (не обрезано)
		const scr = (await page.getByTestId('cut').locator('.screen').boundingBox())!;
		const vb = (await vid.boundingBox())!;
		expect(vb.height).toBeLessThanOrEqual(scr.height + 1);
		expect(vb.width).toBeLessThanOrEqual(scr.width + 1);
		await vid.dispatchEvent('ended');
		await expect(page.getByTestId('cut-done')).toBeEnabled();
		await page.getByTestId('cut-done').click();
		await expect(page.locator('[data-folder="fatalist"]')).toBeVisible();
		await expect(page.locator('[data-art="flag"]')).toBeAttached();
	});

	test('чилл: два видео подряд в горизонтальном кадре (вертикальное — узкое), потом пруд', async ({ page }) => {
		test.setTimeout(90_000);
		const beats = ['folders', 'radio', 'map', 'first', 'second', 'trips', 'drives'].map((b) => 'beat:' + b);
		const ev = 'cut:indiana cut:marina place:hannya place:spook cut:fatalist place:del-mundo game:dia-noche cut:ibiza cut:barcelona'.split(' ');
		await seedMid(page, { flags: [...MID.flags, 'drive:all', 'first:bar', 'first:club', ...beats, ...ev] });
		await page.clock.install();
		await page.goto('./?story-on');
		await page.getByTestId('enter').click();
		await page.clock.runFor(8000);
		await page.getByRole('button', { name: 'давай' }).click();
		await page.clock.runFor(3000);
		const cut = page.locator('[data-cut="chill"]');
		const vid = cut.locator('video');
		await expect(vid).toHaveAttribute('src', /chill-1\.mp4/);
		// кадр горизонтальный, вертикальное видео в нём целиком (не обрезано)
		const box = await cut.locator('.screen').boundingBox();
		expect(box!.width / box!.height).toBeCloseTo(16 / 9, 1);
		await vid.dispatchEvent('ended');
		await expect(vid).toHaveAttribute('src', /chill-2\.mp4/);
		await expect(page.getByTestId('cut-done')).toBeDisabled();
		await vid.dispatchEvent('ended');
		await page.getByTestId('cut-done').click();
		await expect(cut).toHaveCount(0);
	});

	test('поездка с алиной: 3D-дорога по маршруту, приборы, автопилот, назад на карту', async ({ page }) => {
		test.setTimeout(120_000); // 3D рисуется без видеокарты — под нагрузкой медленно
		await seedMid(page, { flags: [...MID.flags, 'alina'] });
		await page.goto('./');
		await page.getByTestId('enter').click();
		await page.locator('[data-icon="map"]').click();
		await page.getByTestId('car-trips').click();
		// фоном — настоящий звук из машины (звуковая дорожка видео Алины)
		const sound = page.waitForResponse((r) => r.url().includes('media/drives/hiking.m4a') && r.ok());
		await page.locator('[data-drive="hiking"]').click();
		await sound;
		const trip = page.getByTestId('car-trip');
		await expect(trip).toHaveAttribute('data-route', 'hiking');
		await expect(trip.locator('canvas[data-scene="road"]')).toBeVisible();
		// движок прислал приборы: сколько осталось до цели
		await expect(trip.locator('.left')).toContainText(/SENDERO · [0-9]/, { timeout: 30_000 });
		await trip.getByTestId('trip-auto').click();
		await expect(trip.getByTestId('trip-auto')).toHaveAttribute('aria-pressed', 'true');
		// как в GTA: движок сообщил «сбила» / «врезалась» — надпись, счётчик, Алина комментирует
		await trip.locator('canvas[data-scene="road"]').evaluate((c) => ['ped', 'car'].forEach((kind) => c.dispatchEvent(new CustomEvent('road:hit', { detail: { kind }, bubbles: true }))));
		await expect(trip.getByTestId('trip-hits')).toContainText('ПЕШЕХОДЫ 1 · АВАРИИ 1');
		await trip.getByRole('button', { name: '← КАРТА' }).click();
		await expect(trip).toHaveCount(0);
		await expect(page.locator('canvas[data-scene="road"]')).toHaveCount(0);
	});

	test('ярлык BALCONY.cam: камера всплывает окошком поверх архива, ✕ и Esc закрывают', async ({ page }) => {
		await seedMid(page);
		await passIntro(page);
		const ic = page.locator('[data-icon="balcony"]');
		await expect(ic).toContainText('BALCONY.cam');
		await expect.poll(() => ic.locator('img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
		await ic.click();
		const pop = page.getByTestId('balcony-pop');
		const cam = page.frameLocator('[data-testid="balcony-frame"]');
		await expect(cam.locator('#cnt')).toHaveText('1/10');
		await expect(page.locator('[data-icon="balcony"]')).toBeAttached(); // архив остался под окошком
		await cam.getByRole('button', { name: 'close camera' }).click();
		await expect(pop).toHaveCount(0);
		await ic.click();
		await expect(cam.locator('#cnt')).toHaveText('1/10');
		await page.keyboard.press('Escape');
		await expect(pop).toHaveCount(0);
	});
});

test.describe('Экраны', () => {
	test('карта: улицы Валенсии, бары и клубы, карточка места, награда по кнопке, пройденные точки', async ({ page }) => {
		test.setTimeout(90_000); // длинный сценарий: карта, два места, полка, просмотр предмета
		await seedMid(page, { arts: ['vape'] });
		await passIntro(page);
		await page.locator('[data-icon="map"]').click();
		// картинка карты загрузилась
		await expect.poll(() => page.locator('.world img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
		await expect(page.locator('[data-place]')).toHaveCount(9);
		await expect(page.locator('[data-pin]')).toHaveCount(0); // прежних точек-историй на карте нет
		// место из легенды: карта наезжает, открывается карточка
		const legend = page.getByRole('button', { name: 'LEGEND' });
		if (await legend.isVisible()) await legend.click();
		await page.locator('.legend').getByRole('button', { name: 'spook' }).click();
		const card = page.getByTestId('place-card');
		await expect(card).toContainText('spook');
		await expect(card).toContainText('CLUB');
		// награда — только после кнопки «отправиться», не при выборе точки
		await expect(page.locator('[data-found="tape_hardtechno"]')).toHaveCount(0);
		await card.getByRole('button', { name: /ОТПРАВИТЬСЯ/ }).click();
		await expect(page.locator('[data-place="spook"]')).toHaveAttribute('data-done', 'true');
		// в спуке лежит кассета hard techno — уведомление «новая кассета → радио»
		await expect(page.locator('[data-found="tape_hardtechno"]')).toContainText('hard techno');
		// del mundo — достижение сразу на карте
		await page.locator('.legend').getByRole('button', { name: 'del mundo' }).click();
		await card.getByRole('button', { name: /ОТПРАВИТЬСЯ/ }).click();
		await expect(page.locator('[data-found="ach:tostada"]')).toBeVisible();
		// ткнула в уведомление — то же окно, что с полки, и достижение уже прочитано
		await page.locator('[data-found="ach:tostada"]').click();
		await expect(page.getByTestId('artifact-view')).toContainText(/тостад/i);
		await page.getByTestId('artifact-view').getByRole('button', { name: 'close' }).click();
		await expect(page.locator('[data-found="ach:tostada"]')).toHaveCount(0);
		expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aaou:archive:v2') ?? '{}').read)).toContain('ach:tostada');
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.locator('[data-icon="map"]')).toBeVisible();
		// кассеты на полку не попадают; вейп — на полке с меткой NEW, иконка загрузилась
		await expect(page.locator('[data-art="tape_hardtechno"]')).toHaveCount(0);
		const vape = page.locator('[data-art="vape"]');
		await expect.poll(() => vape.locator('img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
		await expect(vape).toContainText('NEW');
		// рассмотреть: описание и приписка архива; после прочтения NEW пропадает
		await vape.click();
		const view = page.getByTestId('artifact-view');
		await expect(view).toContainText('stolen from a random guy');
		await expect(view).toContainText('never apologised');
		await view.getByRole('button', { name: 'close' }).click();
		await expect(view).toHaveCount(0);
		await expect(vape).not.toContainText('NEW');
	});

	test('папка архива: вся галерея сразу, живые видео без звука, пробел/стрелки в видео, закрытых папок не видно', async ({ page }) => {
		await seedMid(page, { folders: ['yacht', 'laruta', 'fatalist'] });
		await passIntro(page);
		await page.locator('[data-folder="yacht"]').click();
		const win = page.getByRole('dialog', { name: 'ARCHIVE.exe' });
		await expect(win).toContainText('THE YACHT');
		// лента файлов из content/media/yacht → static/media/folders/yacht
		const files = win.getByTestId('folder-files');
		expect(await files.getByRole('button').count()).toBeGreaterThan(10);
		// видео в галерее — «живые фото»: сами крутятся, без звука
		const liveV = files.getByTestId('live').first();
		await expect(liveV).toHaveJSProperty('muted', true);
		await liveV.scrollIntoViewIfNeeded(); // играет, только пока видно на экране
		await expect.poll(() => liveV.evaluate((v: HTMLVideoElement) => !v.paused), { timeout: 15_000 }).toBe(true);
		// фото — на весь экран (имена файлов не важны: автор пополняет папку)
		await files.getByRole('button', { name: /open photo \d+$/ }).first().click();
		await expect(page.getByTestId('lb-photo')).toHaveAttribute('src', /folders\/yacht\/.+\.jpg/);
		await page.getByRole('button', { name: 'close', exact: true }).click();
		await files.getByRole('button', { name: /open video \d+$/ }).first().click();
		const v = page.getByTestId('lb-video');
		await expect(v).toHaveAttribute('src', /folders\/yacht\/.+\.mp4/);
		const vsrc = await v.getAttribute('src');
		await expect(v).toHaveAttribute('controls', '');
		// пробел — играть/пауза, стрелка — перемотка (а не следующий файл)
		await v.evaluate((el: HTMLVideoElement) => new Promise((r) => (el.readyState >= 1 ? r(0) : el.addEventListener('loadedmetadata', r, { once: true }))));
		await page.keyboard.press('Space');
		await expect.poll(() => v.evaluate((el: HTMLVideoElement) => !el.paused)).toBe(true);
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(4);
		await expect(v).toHaveAttribute('src', vsrc!); // стрелка не переключила файл
		await page.keyboard.press('Space');
		await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
		await page.getByRole('button', { name: 'close', exact: true }).click();
		// папка места на карте — только её ролик-видеоряд
		await win.getByRole('button', { name: /05_FATALIST/ }).click();
		await expect(win.getByTestId('folder-files').getByRole('button')).toHaveCount(1);
		await expect(win.getByTestId('folder-files').locator('video')).toHaveAttribute('src', /videos\/clips\/fatalist\.mp4/);
		// папка la ruta — фото и видео из content/media/la ruta
		await win.getByRole('button', { name: /02_LA_RUTA/ }).click();
		expect(await win.getByTestId('folder-files').getByRole('button').count()).toBeGreaterThan(5);
		// закрытых папок не видно вовсе (спойлеры): ни в окне, ни на столе
		await expect(win.getByRole('button', { name: /03_INDIANA/ })).toHaveCount(0);
		await expect(page.locator('[data-folder="indiana"]')).toHaveCount(0);
	});

	test('приставка: две игры на canvas и файтинг', async ({ page }) => {
		await seedMid(page, { unlocked: ['start', 'map', 'console'] });
		await page.goto('./');
		await page.getByTestId('enter').click();
		await page.locator('[data-icon="console"]').click();
		await expect(page.locator('canvas[data-scene="console3d"]')).toBeVisible();

		await page.locator('[data-game="heist"]').click();
		await expect(page.locator('canvas[data-scene="heist"]')).toBeVisible();
		await page.waitForTimeout(500);
		await page.getByRole('button', { name: '← GAMES' }).click();

		await page.locator('[data-game="neon"]').click();
		await expect(page.locator('canvas[data-scene="neon"]')).toBeVisible();
		await page.locator('canvas[data-scene="neon"]').click();
		await page.waitForTimeout(500);
		await page.getByRole('button', { name: '← GAMES' }).click();

		await page.locator('[data-game="fight"]').click();
		await page.getByRole('button', { name: 'PUNCH' }).click();
		await expect(page.getByRole('status').filter({ hasText: 'PUNCH!' })).toBeVisible();
	});

	test('3D-сцены запускаются без ошибок: панорама, поездка, клуб', async ({ page }) => {
		// сразу открываем все кассеты через сохранённый прогресс, чтобы не проходить тропинки
		await page.goto('./');
		await page.evaluate(() => {
			const unlocked = ['archive', 'thoughts', 'console', 'tape_port', 'tape_quiet', 'tape_ride', 'map', 'club'];
			localStorage.setItem('aaou:archive:v2', JSON.stringify({ unlocked }));
		});
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await page.getByTestId('enter').click();

		await page.locator('[data-icon="tape_quiet"]').click();
		await expect(page.locator('canvas[data-scene="pano"]')).toBeVisible();
		// одно место — пруд: без кнопок мест, с часами записи
		await expect(page.getByTestId('pond-hud')).toBeVisible();
		await page.waitForTimeout(800);
		await page.getByRole('button', { name: '← ARCHIVE' }).click();

		await page.locator('[data-icon="tape_ride"]').click();
		await expect(page.locator('canvas[data-scene="drive"]')).toBeVisible();
		await expect(page.getByText('DASHBOARD.sys')).toBeVisible();
		await page.waitForTimeout(800);
		await page.getByRole('button', { name: 'SKIP ▸' }).click();
		await expect(page.locator('canvas[data-scene="drive"]')).toHaveCount(0);
		await page.getByRole('button', { name: '← ARCHIVE' }).click();

		await page.locator('[data-icon="club"]').click();
		await expect(page.locator('canvas[data-scene="club"]')).toBeVisible();
		await expect(page.getByText(/FRIENDS FOUND/)).toBeVisible();
		await page.waitForTimeout(800);
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.locator('canvas')).toHaveCount(0);
	});
});

test.describe('Готовые страницы: панорама комнаты 360° и 3D-кольцо', () => {
	// они личные и лежат только на этом компьютере (scripts/embeds.mjs) — без них тесты пропускаются
	const embeds = JSON.parse(readFileSync('src/lib/archive/embeds.generated.json', 'utf8')) as { room: boolean; ring: boolean };
	const available = embeds.room;

	test('иконка на столе открывает панораму во весь экран, ← ARCHIVE возвращает', async ({ page }) => {
		test.skip(!available, 'панорамы нет на этом компьютере');
		test.setTimeout(90_000);
		await seedMid(page);
		await passIntro(page);
		await page.locator('[data-icon="room"]').dispatchEvent('click');
		const frame = page.frameLocator('[data-testid="room-360"]');
		await expect(frame.locator('canvas#gl')).toBeAttached();
		await expect(frame.getByText('komnata_').first()).toBeVisible();
		// загрузчик после загрузки не мешает кликам (правило [hidden] добавляет архив)
		await expect(frame.locator('#loader')).toBeHidden({ timeout: 60_000 });
		await expect(page.locator('.scanl')).toHaveCount(0); // полосы архива поверх панорамы не кладём
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.getByTestId('room-360')).toHaveCount(0);
		await expect(page.locator('[data-icon="room"]')).toBeVisible();
	});

	test('телевизор в комнате: телек с сериями мультика и плойка с тремя играми', async ({ page }) => {
		test.skip(!available, 'панорамы нет на этом компьютере');
		test.setTimeout(150_000);
		await seedMid(page);
		await passIntro(page);
		await page.locator('[data-icon="room"]').dispatchEvent('click');
		const frame = page.frameLocator('[data-testid="room-360"]');
		await expect(frame.locator('#loader')).toBeHidden({ timeout: 60_000 });
		const openTv = async (app: 'tv' | 'ps') => {
			await frame.locator('button.pin[aria-label="телевизор"]').dispatchEvent('click');
			// в безголовом браузере программная отрисовка панорамы не успевает поставить карточку на место —
			// кнопка есть в карточке, нажимаем её событием (живой клик проверен глазами)
			await frame.locator(`[data-room="${app}"]`).dispatchEvent('click');
		};
		// телек: серии переключаются, OFF — обратно в комнату
		await openTv('tv');
		const tv = page.getByTestId('room-tv');
		await expect(tv.locator('[data-cartoon="party"]')).toBeVisible();
		await tv.getByTestId('tv-next').click();
		await expect(tv.locator('[data-cartoon="beach"]')).toBeVisible();
		await tv.getByRole('button', { name: /OFF/ }).click();
		await expect(tv).toHaveCount(0);

		// плойка: три в ряд — ход приносит очки
		await openTv('ps');
		const ps = page.getByTestId('room-ps');
		await ps.locator('[data-game="match3"]').click();
		const m3 = ps.locator('canvas[data-scene="match3"]');
		await expect(m3).toHaveAttribute('data-phase', 'idle', { timeout: 15_000 });
		const scored = await m3.evaluate(async (c: HTMLCanvasElement) => {
			const r = c.getBoundingClientRect();
			const W = c.width;
			const cs = Math.floor(Math.min((200 - 34) / 8, (W - 8) / 8));
			const ox = Math.floor((W - cs * 8) / 2);
			const pt = (row: number, col: number) => ({ clientX: r.left + ((ox + (col + 0.5) * cs) / W) * r.width, clientY: r.top + ((28 + (row + 0.5) * cs) / 200) * r.height });
			const tap = (row: number, col: number) => c.dispatchEvent(new PointerEvent('pointerdown', { ...pt(row, col), bubbles: true }));
			const idle = async () => {
				for (let i = 0; i < 100 && c.dataset.phase !== 'idle'; i++) await new Promise((f) => setTimeout(f, 50));
			};
			for (let row = 0; row < 8; row++)
				for (let col = 0; col < 7; col++) {
					await idle();
					tap(row, col);
					tap(row, col + 1);
					await new Promise((f) => setTimeout(f, 120));
					await idle();
					if (Number(c.dataset.score) > 0) return true;
				}
			return false;
		});
		expect(scored).toBe(true);

		// стрелялка: голова стреляет сама, клопы лопаются
		await ps.getByRole('button', { name: '← GAMES' }).click();
		await ps.locator('[data-game="bugs"]').click();
		const bugs = ps.locator('canvas[data-scene="bugs"]');
		await expect.poll(async () => Number(await bugs.getAttribute('data-score')), { timeout: 20_000 }).toBeGreaterThan(0);

		// файтинг: выбор бойца, бой, удары отнимают здоровье
		await ps.getByRole('button', { name: '← GAMES' }).click();
		await ps.locator('[data-game="kombat"]').click();
		const k = ps.locator('canvas[data-scene="kombat"]');
		await expect(k).toHaveAttribute('data-state', 'select', { timeout: 15_000 }); // игра загрузилась
		const box = (await k.boundingBox())!;
		await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2);
		await expect(k).toHaveAttribute('data-state', 'fight', { timeout: 10_000 });
		await expect
			.poll(
				async () => {
					await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
					return await k.getAttribute('data-hp');
				},
				{ timeout: 30_000 }
			)
			.not.toBe('100/100');

		// THE MIND MAZE: картридж открывает игру на весь экран, «В АРХИВ» возвращает в плойку
		await ps.getByRole('button', { name: '← GAMES' }).click();
		await ps.locator('[data-game="mindmaze"]').click();
		await expect(page.getByTestId('mindmaze')).toBeVisible();
		await expect(page.getByTestId('mm-start')).toBeEnabled({ timeout: 15_000 });
		await page.getByTestId('mindmaze').getByRole('button', { name: 'В АРХИВ' }).click();
		await expect(page.getByTestId('mindmaze')).toHaveCount(0);

		await ps.getByRole('button', { name: /ROOM/ }).first().click();
		await expect(ps).toHaveCount(0);
	});

	test('кнопка подарка в финале открывает 3D-кольцо, ← BACK возвращает в финал', async ({ page }) => {
		test.skip(!embeds.ring, 'кольца нет на этом компьютере');
		test.setTimeout(120_000);
		// сразу открываем иконку финала (final.tape), не проходя весь архив
		await page.addInitScript(() => {
			if (!localStorage.getItem('aaou:archive:v2')) localStorage.setItem('aaou:archive:v2', JSON.stringify({ unlocked: ['start', 'archive', 'thoughts', 'console', 'tape_port', 'ring'] }));
		});
		await passIntro(page);
		await page.locator('[data-icon="ring"]').dispatchEvent('click');
		await page.getByTestId('gift').click();
		const frame = page.frameLocator('[data-testid="ring-3d"]');
		await expect(frame.locator('canvas').first()).toBeAttached({ timeout: 60_000 });
		await expect(page.locator('.scanl')).toHaveCount(0);
		await page.getByRole('button', { name: '← BACK' }).click();
		await expect(page.getByTestId('ring-3d')).toHaveCount(0);
		await expect(page.getByTestId('gift')).toBeVisible();
	});
});

test.describe('Радио', () => {
	// кассеты собираются из папок при сборке (scripts/tapes.mjs); без папок радио пустое — тогда тест пропускается
	const tapes = (JSON.parse(readFileSync('src/lib/archive/tapes.generated.json', 'utf8')) as { tapes: { id: string; name: string; tracks: { title: string; src: string }[] }[] }).tapes
		// кассеты-артефакты закрыты, пока не найдены (content/archive/artifacts.json → tapes); как в радио — по алфавиту
		.filter((t) => t.tracks.length && !Object.values(artifactTapes).includes(t.name))
		.sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }));

	test('настоящее радио: кассета, все треки, ◁◁/▷▷, громкость, смена экранов, выброс', async ({ page }) => {
		test.skip(!tapes.length, 'в content/radio/playlist нет подключённых кассет');
		test.setTimeout(90_000);
		const tape = tapes[0];
		const strip = page.locator('.radio .strip');
		const title = page.getByTestId('track-title');
		await seedMid(page);
		await passIntro(page);
		await expect(page.locator('.radio .radio-img')).toBeVisible();
		await expect(page.getByTestId('tape-rack')).toContainText(tape.name);
		await expect(page.getByTestId('tape-name')).toContainText('NO TAPE');

		// ▶ без кассеты: вставляется первая кассета и играет первый трек
		await page.getByRole('button', { name: 'play or pause' }).click();
		await expect(page.getByRole('button', { name: 'eject cassette' })).toBeVisible();
		await expect(page.getByTestId('cassette')).toBeHidden(); // скрылась в щели
		await expect(page.getByTestId('tape-name')).toHaveText(tape.name);
		await expect(strip).toContainText('ON AIR', { timeout: 10_000 });

		// перемотка ползунком: на 1:00
		const seek = page.getByRole('slider', { name: 'seek' });
		await expect(seek).toBeEnabled();
		await seek.fill('60');
		await expect(page.getByTestId('time')).toContainText(/^1:0\d/, { timeout: 5000 });
		await expect(strip).toContainText('ON AIR');

		// все треки кассеты по ▷▷ (и по кругу обратно на первый)
		for (let i = 0; i < tape.tracks.length; i++) {
			await expect(title).toHaveAttribute('data-title', tape.tracks[i].title);
			await expect(page.getByTestId('track-no')).toContainText(String(i + 1).padStart(2, '0') + '/');
			await expect(strip, 'трек играет: ' + tape.tracks[i].title).toContainText('ON AIR', { timeout: 10_000 });
			await page.getByRole('button', { name: 'next track' }).click();
		}
		await expect(title).toHaveAttribute('data-title', tape.tracks[0].title);
		await page.getByRole('button', { name: 'previous track' }).click();
		await expect(title).toHaveAttribute('data-title', tape.tracks[tape.tracks.length - 1].title);

		// громкость: по умолчанию 50% (громкие треки уже приглушены выравниванием), меняется и запоминается
		const vol = page.getByRole('slider', { name: 'volume' });
		await expect(vol).toHaveValue('50');
		await vol.fill('35');
		expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aaou:settings') ?? '{}').musicVolume)).toBe(0.35);

		// смена экрана не прерывает музыку
		await page.locator('[data-icon="map"]').click();
		await expect(page.locator('.world img')).toBeVisible();
		await expect(strip).toContainText('ON AIR');
		await page.waitForTimeout(1500);
		await expect(strip).toContainText('ON AIR');
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(strip).toContainText('ON AIR');

		// фоном: в архиве заиграло видео со звуком — радио плавно затихает, видео кончилось — возвращается само
		await page.evaluate(() => {
			const v = document.createElement('video');
			v.id = 'loud';
			v.src = 'media/folders/yacht/IMG_1462.mp4';
			document.body.append(v);
			v.play().catch(() => {});
		});
		await expect(strip).toContainText('OFF', { timeout: 10_000 });
		await page.evaluate(() => (document.getElementById('loud') as HTMLVideoElement).pause());
		await expect(strip).toContainText('ON AIR', { timeout: 10_000 });
		await page.evaluate(() => document.getElementById('loud')?.remove());

		// пауза и выброс
		await page.getByRole('button', { name: 'play or pause' }).click();
		await expect(strip).toContainText('OFF');
		await page.getByRole('button', { name: 'eject cassette' }).click();
		await expect(page.getByRole('button', { name: 'eject cassette' })).toBeHidden();
		await expect(page.getByTestId('tape-name')).toContainText('NO TAPE');

		// после перезагрузки громкость сохранена, звук сам не включается
		await page.reload();
		await page.getByTestId('enter').click();
		await expect(page.getByRole('slider', { name: 'volume' })).toHaveValue('35');
		await expect(strip).toContainText('OFF');
	});
});

test.describe('Настройки и сохранение', () => {
	test('тема и FX переключаются и запоминаются', async ({ page }) => {
		await page.goto('./');
		await page.getByTestId('enter').click();
		// на телефоне всплывающая «мысль» может на миг перекрыть верхнюю полоску — нажимаем сами кнопки
		await page.getByRole('button', { name: 'NIGHT', exact: true }).dispatchEvent('click');
		await page.getByRole('button', { name: /FX ON/ }).dispatchEvent('click');
		await expect(page.locator('[data-theme="night"]')).toBeVisible();
		await expect(page.locator('.scanl')).toHaveCount(0);
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await expect(page.locator('[data-theme="night"]')).toHaveCount(1);
		await expect(page.getByRole('button', { name: /FX OFF/ })).toHaveCount(1);
	});

	test('найденное сохраняется после перезагрузки (RESTART — отдельный тест в jarvito)', async ({ page }) => {
		await seedMid(page);
		await passIntro(page);
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await page.getByTestId('enter').click();
		await expect(page.locator('[data-folder="yacht"]')).toBeVisible();
	});
});

test.describe('jarvito', () => {
	// «меньше движения» — терминал печатает без задержек, тесты не ждут анимацию
	test.use({ reducedMotion: 'reduce' });
	const quizQ = (JSON.parse(readFileSync('content/jarvito/quiz.json', 'utf8')) as { questions: { ok: number }[] }).questions;
	// реплики берём из данных: автор правит тексты, тест от этого не ломается (кусок без {name})
	const jvReact = JSON.parse(readFileSync('content/jarvito/reactions.json', 'utf8'));
	const jvIntro = JSON.parse(readFileSync('content/jarvito/intro.json', 'utf8')) as { philo: unknown[]; ask: string[]; retry: string; after: string[] };
	const vapeLine = String(jvReact.artifacts.vape[0]).slice(0, 30);
	const stageLine = String(jvReact.stage.familiar[0]).split('. ').slice(-1)[0].replace(/\.$/, '');
	const jvMem = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('aaou:jarvito:v2') ?? '{}'));
	const archive = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('aaou:archive:v2') ?? '{}') as { achs?: string[] });
	/** заставка → рабочий стол */
	async function toDesk(page: Page) {
		await page.getByTestId('enter').click();
	}

	test('важный диалог: один раз объясняет два режима — окно по центру, «дальше» закрывает', async ({ page }) => {
		await page.clock.install();
		await page.addInitScript(() => {
			// jarvito знаком и не «потише»; тропинки уже пройдены — вопрос «куда дальше» не мешает
			localStorage.setItem('aaou:jarvito:v2', JSON.stringify({ ...JSON.parse(localStorage.getItem('aaou:jarvito:v2') ?? '{}'), name: 'тест', intro: true, quiet: false }));
			if (!localStorage.getItem('aaou:archive:v2')) localStorage.setItem('aaou:archive:v2', JSON.stringify({ used: ['out', 'slow', 'ride', 'back'], asked: true, flags: ['prank:done', 'start:done', 'radio'] }));
		});
		await page.goto('./');
		await toDesk(page);
		const dlg = page.getByTestId('jarvito-dialog');
		await expect(dlg).toHaveCount(0);
		// по новому сюжету по центру могут сначала спросить что-то своё (вопрос при возвращении) — пропускаем такие окна
		let seen = false;
		for (let i = 0; i < 8 && !seen; i++) {
			await page.clock.runFor(20_000); // текст печатается по буквам
			if (!(await dlg.count())) continue;
			await expect(dlg).toContainText('jarvito@system:~$'); // окно — как код терминала первой встречи
			if ((await dlg.textContent())?.includes('обычно это не вирус')) seen = true;
			else if (await dlg.getByTestId('jarvito-dialog-ok').count()) await dlg.getByTestId('jarvito-dialog-ok').click();
			else await dlg.getByRole('button').first().click();
		}
		expect(seen).toBe(true);
		await dlg.getByTestId('jarvito-dialog-ok').click();
		expect((await dlg.count()) ? await dlg.textContent() : '').not.toContain('обычно это не вирус');
		// второй раз не повторяется
		await page.reload();
		await toDesk(page);
		for (let i = 0; i < 4; i++) {
			await page.clock.runFor(20_000);
			expect((await dlg.count()) ? await dlg.textContent() : '').not.toContain('обычно это не вирус');
		}
	});

	test('RESTART: всё с самого начала — розыгрыш, знакомство заново, прогресс и мини-игры стёрты, настройки остались', async ({ page }) => {
		await page.addInitScript(() => {
			if (sessionStorage.getItem('seeded')) return;
			sessionStorage.setItem('seeded', '1');
			localStorage.setItem('aaou:archive:v2', JSON.stringify({ folders: ['yacht'], flags: ['prank:done', 'start:done', 'radio'] }));
			localStorage.setItem('aaou:jarvito:v2', JSON.stringify({ name: 'Кира', intro: true }));
			localStorage.setItem('aaou:mindmaze:v1', JSON.stringify({ act: 3 }));
			localStorage.setItem('aaou:room:bugs', '120');
		});
		await page.goto('./');
		await page.getByTestId('enter').click();
		await expect(page.locator('[data-folder="yacht"]')).toBeVisible();
		await page.getByRole('button', { name: '↺ RESTART' }).click();
		await page.waitForURL(/./);
		await expect(page.getByTestId('prank')).toBeVisible({ timeout: 15_000 });
		const st = await page.evaluate(() => ({ a: localStorage.getItem('aaou:archive:v2') ?? '', j: localStorage.getItem('aaou:jarvito:v2') ?? '', mm: localStorage.getItem('aaou:mindmaze:v1'), bugs: localStorage.getItem('aaou:room:bugs') }));
		expect(st.a).not.toContain('prank:done');
		expect(st.a).not.toContain('yacht');
		expect(st.j).not.toContain('Кира');
		expect(st.mm).toBeNull();
		expect(st.bugs).toBeNull();
	});

	test('знакомство в терминале: имя запоминается, терминал больше не появляется, всё строчными', async ({ page }) => {
		test.setTimeout(120_000); // розыгрыш «как у мака» идёт ~25 с
		await page.goto('./?jarvito-fresh');
		// игра начинается с розыгрыша «диск стёрт» (только картинка), потом терминал знакомства
		await page.getByTestId('prank-ok').click({ timeout: 60_000 });
		await page.getByTestId('prank-done').click({ timeout: 10_000 });
		const boot = page.getByTestId('jarvito-boot');
		await expect(boot).toContainText('[ ok ] archive connected');
		await expect(boot).toContainText('unauthorized assistant detected');
		// философский разговор до имени: три вопроса с вариантами ответа (D-036)
		for (let i = 0; i < jvIntro.philo.length; i++) await boot.getByTestId('jarvito-philo').first().click();
		await expect(boot).toContainText(jvIntro.ask[jvIntro.ask.length - 1]);
		// пустое имя не принимается
		await page.getByTestId('jarvito-name').press('Enter');
		await expect(boot).toContainText(jvIntro.retry);
		await page.getByTestId('jarvito-name').fill('Кира');
		await page.getByTestId('jarvito-name').press('Enter');
		await expect(boot).toContainText(jvIntro.after[0].replace('{name}', 'кира').slice(0, 20));
		// в конце — кнопка «войти в архив»: сам он архив не открывает, ждёт её (2026-12-10)
		await boot.getByTestId('jarvito-enter').click({ timeout: 40_000 });
		await expect(boot).toHaveCount(0, { timeout: 10_000 });
		// под терминалом — привычная заставка архива
		await expect(page.getByTestId('enter')).toBeVisible();
		// весь текст терминала был строчным (кроме системного курсора)
		const m = await jvMem(page);
		expect(m.name).toBe('Кира');
		expect(m.intro).toBe(true);
		for (const l of m.log as { t: string }[]) expect(l.t).toBe(l.t.toLowerCase());
		// перезагрузка — терминала нет, имя в истории (журнал — в радио; по сюжету радио открывается позже — открываем сразу)
		await page.evaluate(() => {
			const o = JSON.parse(localStorage.getItem('aaou:archive:v2') ?? '{}');
			o.flags = [...new Set([...(o.flags ?? []), 'start:done', 'radio'])];
			localStorage.setItem('aaou:archive:v2', JSON.stringify(o));
		});
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await expect(page.getByTestId('jarvito-boot')).toHaveCount(0);
		await toDesk(page);
		await expect(page.getByTestId('jarvito')).toBeVisible();
		await page.getByTestId('jarvito-log-btn').click();
		await expect(page.getByTestId('jarvito-log')).toContainText('кира');
		await expect(page.getByTestId('jarvito-log')).toContainText('я jarvito');
	});

	test('тест на айтишника: 7/7 даёт достижение один раз, провал не блокирует архив', async ({ page }) => {
		test.setTimeout(90_000); // 14 ответов подряд — на медленном телефоне-эмуляторе дольше 30 с
		// тест открывается из журнала jarvito (при входе его больше не предлагают); журнал — в радио, оно открыто по сюжету
		await page.addInitScript(() => {
			if (!localStorage.getItem('aaou:archive:v2')) localStorage.setItem('aaou:archive:v2', JSON.stringify({ flags: ['prank:done', 'start:done', 'radio'] }));
		});
		await page.goto('./');
		await page.getByTestId('enter').click();
		await page.getByTestId('jarvito-log-btn').click();
		await page.getByTestId('jarvito-open-quiz').click();
		const quiz = page.getByTestId('jarvito-quiz');
		await expect(quiz).toBeVisible();
		for (const q of quizQ) {
			await quiz.getByRole('radio').nth(q.ok).click();
			await page.getByTestId('jarvito-next').click();
		}
		await expect(page.getByTestId('jarvito-score')).toHaveText('7 из 7');
		await expect.poll(async () => (await archive(page)).achs).toEqual(['it']);
		// ещё раз, всё неправильно: объяснения, достижение не дублируется и не пропадает
		await page.getByTestId('jarvito-again').click();
		for (const q of quizQ) {
			await quiz.getByRole('radio').nth((q.ok + 1) % 3).click();
			await page.getByTestId('jarvito-next').click();
		}
		await expect(page.getByTestId('jarvito-score')).toHaveText('0 из 7');
		await expect(quiz).toContainText('где ошибка');
		await quiz.getByRole('button', { name: 'закрыть', exact: true }).click();
		expect((await archive(page)).achs).toEqual(['it']);
		expect((await jvMem(page)).quiz).toEqual({ best: 7, last: 0, tries: 2 });
		// архив доступен (мы уже на рабочем столе — тест открывался из журнала)
		await expect(page.locator('[data-icon="start"]')).toBeVisible();
	});

	test('реакции: на артефакт — своя реплика, важное (новый этап) — первым, одноразовое не повторяется', async ({ page }) => {
		test.setTimeout(90_000); // ждём, пока первое сообщение свернётся и покажется второе (~15 с)
		await page.addInitScript(() => {
			// только при первой загрузке (перезагрузка должна видеть уже сохранённую память)
			if (sessionStorage.getItem('seeded')) return;
			sessionStorage.setItem('seeded', '1');
			// jarvito знаком, почти «привык»; находок он ещё не видел, а в архиве уже лежит вейп
			localStorage.setItem('aaou:jarvito:v2', JSON.stringify({ name: 'кира', intro: true, quiet: true, bond: 8, knownArts: [], knownAchs: [] }));
			localStorage.setItem('aaou:archive:v2', JSON.stringify({ arts: ['vape'], flags: ['prank:done', 'start:done', 'radio'] }));
		});
		await page.goto('./');
		await toDesk(page);
		const text = page.getByTestId('jarvito-text');
		// очки знакомства 8 + 3 за находку → этап familiar: эта фраза важнее и идёт первой
		await expect(text).toContainText(stageLine);
		await expect(text).toContainText(vapeLine, { timeout: 30_000 });
		await expect(text).toHaveText(/^[^A-ZА-ЯЁ]*$/);
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await toDesk(page);
		await page.waitForTimeout(3500);
		const log = (await jvMem(page)).log as { t: string }[];
		expect(log.filter((l) => l.t.includes(vapeLine))).toHaveLength(1);
		expect(log.filter((l) => l.t.includes(stageLine))).toHaveLength(1);
	});
});

test.describe('Ресурсы', () => {
	test('шрифты загружаются локально', async ({ page }) => {
		await page.goto('./');
		await page.evaluate(() => document.fonts.ready);
		const loaded = await page.evaluate(async () => {
			await Promise.all(['900 40px Doto', '400 20px VT323', '400 12px "IBM Plex Mono"', '400 20px Caveat'].map((f) => document.fonts.load(f)));
			return [document.fonts.check('900 40px Doto'), document.fonts.check('400 20px VT323'), document.fonts.check('400 12px "IBM Plex Mono"'), document.fonts.check('400 20px Caveat')];
		});
		expect(loaded).toEqual([true, true, true, true]);
	});

	test('иконка и манифест доступны', async ({ request }) => {
		for (const path of ['icons/icon.svg', 'manifest.webmanifest']) {
			const res = await request.get(path);
			expect(res.status(), path).toBe(200);
		}
	});

	test('несуществующий адрес показывает страницу ошибки', async ({ page, guard }) => {
		await page.goto('no-such-memory/');
		await expect(page.getByText('FILE NOT FOUND')).toBeVisible();
		guard.errors.length = 0; // 404 сам по себе пишет ошибку загрузки — это ожидаемо
	});
});

test.describe('Игра DIA NOCHE: LAST CALL', () => {
	// 3D рисуется программно: три такие сцены одновременно не успевают — по одной (2026-12-10)
	test.describe.configure({ mode: 'default' });
	type Pos = { x: number; z: number; rot: number; head: number[]; visible: boolean; pose: string };
	type Hook = {
		look: (x: number, z: number, tx: number, ty: number, tz: number) => void;
		pos: (id: string) => Pos | null;
		npcCount: () => number;
		game: { mode: string; drunk: number; money: number; approval: number; t: number; carry: string | null; dishes: number; dialog: { who: string; text: string; choices: { label: string }[] } | null; roll: { approval: number; chance: number; value: number; ok: boolean; done: boolean } | null; f: Record<string, unknown> };
	};
	const H = () => (window as unknown as { __dianoche: Hook }).__dianoche;

	/** Помощники: встать и смотреть на точку / на человека, пока движок не скажет «смотришь на X» */
	const helpers = (page: Page) => {
		const canvas = page.locator('canvas[data-scene="dianoche"]');
		const st = () => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __dianoche: Hook }).__dianoche.game)) as Hook['game']);
		const aimAt = async (to: number[], want: RegExp) => {
			await expect
				.poll(
					async () => {
						await page.evaluate((a) => (window as unknown as { __dianoche: Hook }).__dianoche.look(a[0], a[1], a[2], a[3], a[4]), to);
						return canvas.getAttribute('data-target');
					},
					{ timeout: 40_000 }
				)
				.toMatch(want);
		};
		const aimNpc = async (id: string, dist = 1.1, da = 0) => {
			await expect
				.poll(
					async () => {
						await page.evaluate(
							([id, dist, da]) => {
								const d = (window as unknown as { __dianoche: Hook }).__dianoche;
								const p = d.pos(id as string)!;
								const a = p.rot + (da as number);
								// бармен ходит за стойкой — к нему всегда подходим спереди стойки
								if (id === 'bartender') d.look(9.75, 2.6, p.head[0], p.head[1] - 0.1, p.head[2]); // свободное место у стойки
								else d.look(p.x + Math.sin(a) * (dist as number), p.z + Math.cos(a) * (dist as number), p.head[0], p.head[1] - 0.1, p.head[2]);
							},
							[id, dist, da]
						);
						return canvas.getAttribute('data-target');
					},
					{ timeout: 40_000 }
				)
				.toBe(id);
		};
		const press = async (key: string) => {
			await canvas.focus();
			await page.keyboard.press(key);
		};
		/** Выбрать вариант в диалоге по тексту */
		const pick = async (re: RegExp) => {
			await expect.poll(async () => ((await st()).dialog?.choices ?? []).findIndex((c) => re.test(c.label)), { timeout: 20_000 }).toBeGreaterThanOrEqual(0);
			const i = ((await st()).dialog?.choices ?? []).findIndex((c) => re.test(c.label));
			await press('Digit' + (i + 1));
		};
		/** Пролистать реплики/сценки и закрыть диалог (последний вариант — «пока / дальше») */
		const closeAll = async () => {
			for (let i = 0; i < 80; i++) {
				const g = await st();
				if (g.mode !== 'dialog') return;
				const n = g.dialog?.choices.length ?? 0;
				if (n) await press('Digit' + n);
				await page.waitForTimeout(200);
			}
		};
		const talk = async (id: string, dist = 1.1, da = 0) => {
			// люди двигаются — если E пришлось «мимо», наводимся ещё раз
			for (let i = 0; i < 4; i++) {
				await aimNpc(id, dist, da);
				await press('KeyE');
				for (let k = 0; k < 10 && (await st()).mode !== 'dialog'; k++) await page.waitForTimeout(150);
				if ((await st()).mode === 'dialog') break;
			}
			expect((await st()).mode).toBe('dialog');
		};
		return { canvas, st, aimAt, aimNpc, press, pick, closeAll, talk };
	};

	test('бар: покупка у бармена, бросок на халяву честный, одобрение видно, Маша не знает Лукаса', async ({ page }) => {
		test.setTimeout(240_000); // 3D рисуется программно — медленно
		await page.goto('dia-noche/?dntest');
		const { canvas, st, aimAt, press, pick, closeAll, talk } = helpers(page);
		await expect(canvas).toBeAttached();
		await page.getByTestId('dn-start').click();
		await expect(page.getByTestId('dn-money')).toHaveText('€20.00');
		await expect(canvas).toHaveAttribute('data-mode', 'play');
		await expect(canvas).toHaveAttribute('data-lucas', 'hidden', { timeout: 30_000 });
		// фоновые гости есть (8–12 по заданию)
		expect(await page.evaluate(() => (window as unknown as { __dianoche: Hook }).__dianoche.npcCount())).toBeGreaterThanOrEqual(8);
		// одобрение бармена — число и полоска
		await expect(page.getByTestId('dn-approval')).toHaveAttribute('data-value', '40');
		// у стойки, лицом к бармену
		await aimAt([9.75, 2.6, 7.25, 1.6, 2.6], /^(bartender|counter)$/);
		await expect(page.getByTestId('dn-prompt')).toBeVisible();
		await press('KeyE');
		await expect(page.getByTestId('dn-dialog')).toBeVisible();
		await pick(/Пиво/);
		await expect(page.getByTestId('dn-money')).toHaveText('€17.00');
		await expect(page.getByTestId('dn-drunk')).toHaveAttribute('data-value', '5');
		await closeAll();
		// бросок: шанс = clamp(10 + одобрение·0.7) — показан до броска, итог совпадает с правилом
		await press('KeyE');
		await pick(/бесплатно/);
		const dice = page.getByTestId('dn-dice');
		await expect(dice).toBeVisible();
		await expect(dice).toHaveAttribute('data-chance', '38');
		await expect(dice).toHaveAttribute('data-done', 'true', { timeout: 40_000 });
		const roll = Number(await dice.getAttribute('data-roll'));
		const ok = (await dice.getAttribute('data-ok')) === 'true';
		expect(roll).toBeGreaterThanOrEqual(1);
		expect(roll).toBeLessThanOrEqual(100);
		expect(ok).toBe(roll <= 38);
		await closeAll();
		// Маша не знает Лукаса и никогда не сообщает о нём
		await talk('masha', 1.2);
		const m = (await st()).dialog!;
		expect(m.text).not.toMatch(/Лукас/);
		expect(m.choices.some((c) => /Лукас/.test(c.label))).toBe(false);
		await closeAll();
		// пауза по ESC: список дел и обратно
		await press('Escape');
		await expect(page.getByTestId('dn-pause')).toBeVisible();
		await expect(page.getByTestId('dn-checklist')).toBeVisible();
		await expect(page.getByTestId('dn-pause').getByRole('button', { name: /ПРОДОЛЖИТЬ/ })).toBeVisible();
		await press('Escape'); // второй Esc — обратно в игру
		await expect(canvas).toHaveAttribute('data-mode', 'play');
	});

	test('весь вечер: все задания → Лиза на коленях, «схватить за волосы» → Лиза и Лукас за стойкой → убойный коктейль → «ВЫ АЛКАШ»', async ({ page, browserName }, info) => {
		test.skip(info.project.name === 'mobile', 'длинный проход — один раз, на компьютере');
		void browserName;
		test.setTimeout(600_000);
		await page.goto('dia-noche/?dntest');
		const { canvas, st, aimAt, press, pick, closeAll, talk } = helpers(page);
		await page.getByTestId('dn-start').click();
		await expect(canvas).toHaveAttribute('data-mode', 'play');

		// Артурчик: жига
		await talk('artur', 1.2, 1.2);
		expect((await st()).dialog!.text).toMatch(/жигу/);
		await pick(/Посмотрю/);
		await closeAll();
		await aimAt([13.0, 10.9, 13.32, 0.04, 11.78], /^lighter$/);
		await press('KeyE');
		await expect.poll(async () => (await st()).carry).toBe('lighter');
		await talk('artur', 1.2, 1.2);
		await pick(/жигу/);
		await closeAll();
		let g = await st();
		expect(g.f.arturDone).toBe(true);
		expect(g.drunk).toBe(13); // ровно один джин-тоник

		// пластинка у входа с пластинками
		await aimAt([13.9, 2.2, 13.85, 0.04, 1.25], /^vinyl$/);
		await press('KeyE');
		await aimAt([13.85, 1.9, 13.3, 0.8, 0.95], /^hook$/);
		await press('KeyE');
		await closeAll();
		await expect(page.getByTestId('dn-approval')).toHaveAttribute('data-value', '50');

		// посуда: 4 стакана с террасы → бармену
		for (const [i, [x, z]] of [
			[7.75, 11.55],
			[10.35, 12.25],
			[12.45, 11.75],
			[9.05, 13.85]
		].entries()) {
			await aimAt([x + 0.05, z - 0.8, x, 0.81, z], new RegExp(`^glass${i + 1}$`));
			await press('KeyE');
			await closeAll();
			await expect.poll(async () => (await st()).dishes).toBe(i + 1);
		}
		await talk('bartender', 2.4);
		await closeAll();
		expect((await st()).f.dishesDone).toBe(true);

		// анекдот
		await talk('bartender', 2.4);
		await pick(/анекдот/);
		await pick(/./);
		await closeAll();
		expect((await st()).f.jokeDone).toBe(true);

		// Ярик: сначала коктейль (платит ровно за один), потом курим
		await talk('yarik');
		await pick(/коктейл/i);
		await closeAll();
		expect((await st()).drunk).toBe(26);
		await talk('yarik');
		expect(((await st()).dialog?.choices ?? []).some((c) => /коктейл/i.test(c.label))).toBe(false);
		await pick(/покурим/i);
		await pick(/Погнали/);
		await closeAll();
		g = await st();
		expect(g.f.yarikSmoked).toBe(true);

		// стакан неизвестной жидкости — это пиво
		await aimAt([11.05, 2.45, 11.05, 0.58, 1.5], /^mystery$/);
		await press('KeyE');
		await closeAll();
		expect((await st()).f.mysteryDrunk).toBe(true);
		expect((await st()).drunk).toBe(31);

		// Лиза напилась (для теста — проматываем время) → проводить в туалет
		await page.evaluate(() => ((window as unknown as { __dianoche: Hook }).__dianoche.game.t = 430));
		await expect.poll(async () => (await st()).f.lizaWasted, { timeout: 30_000 }).toBe(true);
		await talk('liza', 0.9);
		await pick(/./);
		// клавиши игра читает раз в кадр — ждём, пока выбор применится, и только потом закрываем
		await expect.poll(async () => (await st()).f.lizaFollow, { timeout: 20_000 }).toBe('toilet');
		await closeAll();
		// идём к туалету по точкам, ждём Лизу на каждой
		for (const [x, z] of [
			[7.0, 7.4],
			[5.2, 7.7],
			[3.9, 7.75],
			[2.9, 7.75],
			[2.9, 6.7],
			[1.7, 6.2]
		]) {
			await page.evaluate(([x, z]) => (window as unknown as { __dianoche: Hook }).__dianoche.look(x, z, 1.0, 1.0, 6.2), [x, z]);
			await expect
				.poll(
					async () => {
						const l = await page.evaluate(() => (window as unknown as { __dianoche: Hook }).__dianoche.pos('liza')!);
						return Math.hypot(l.x - x, l.z - z) < 1.6 || (await st()).f.lizaFollow !== 'toilet';
					},
					{ timeout: 60_000 }
				)
				.toBe(true);
		}
		// туалет: Лиза на коленях, у игрока ровно кнопка «схватить за волосы»
		await expect.poll(async () => (await st()).mode, { timeout: 30_000 }).toBe('dialog');
		for (let i = 0; i < 10 && !((await st()).dialog?.choices ?? []).some((c) => c.label === 'схватить за волосы'); i++) {
			await press('Digit1');
			await page.waitForTimeout(250);
		}
		expect(((await st()).dialog?.choices ?? []).map((c) => c.label)).toEqual(['схватить за волосы']);
		expect(await page.evaluate(() => (window as unknown as { __dianoche: Hook }).__dianoche.pos('liza')!.pose)).toBe('kneel');
		await pick(/схватить за волосы/);
		await closeAll();
		expect((await st()).f.lizaHelped).toBe(true);

		// все дела сделаны → через несколько секунд Лиза и Лукас ждут за стойкой (пить до 85 не нужно)
		expect((await st()).drunk).toBeLessThan(85);
		await expect.poll(async () => (await st()).f.lucasFinal, { timeout: 30_000 }).toBe('bar');
		await expect(canvas).toHaveAttribute('data-lucas', 'shown');
		await expect
			.poll(async () => page.evaluate(() => ['liza', 'lucas'].map((id) => (window as unknown as { __dianoche: Hook }).__dianoche.pos(id)!.x)), { timeout: 10_000 })
			.toEqual([expect.closeTo(7.3, 1), expect.closeTo(7.3, 1)]);
		// Маша может только удивиться: она Лукаса не знает
		await talk('masha', 1.2);
		await pick(/Лукас/);
		await expect.poll(async () => (await st()).dialog?.text ?? '').toMatch(/Какой ещё Лукас/);
		await closeAll();
		// подходим к стойке, говорим с Лукасом — он наливает последний, убойный коктейль
		await expect
			.poll(
				async () => {
					await page.evaluate(() => {
						const d = (window as unknown as { __dianoche: Hook }).__dianoche;
						const h = d.pos('lucas')!.head;
						d.look(9.6, h[2], h[0], h[1] - 0.1, h[2]);
					});
					await page.waitForTimeout(150);
					return canvas.getAttribute('data-target');
				},
				{ timeout: 40_000 }
			)
			.toBe('lucas');
		await press('KeyE');
		for (let i = 0; i < 40 && !['blackout', 'ending'].includes((await st()).mode); i++) {
			if ((await st()).mode === 'dialog') await press('Digit1');
			await page.waitForTimeout(300);
		}
		await expect(page.getByTestId('dn-ending')).toBeVisible({ timeout: 60_000 });
		await expect(page.getByTestId('dn-ending')).toContainText('ACHIEVEMENT UNLOCKED');
		await expect(page.getByTestId('dn-ending')).toContainText('ВЫ АЛКАШ');
		g = await st();
		expect(g.drunk).toBeGreaterThanOrEqual(100);
		expect(g.f.lucasDrinks).toBe(1);
		// в безголовом браузере программная отрисовка не успевает за анимацией «ачивки» — жмём кнопку событием (живой клик проверен глазами)
		await page.getByTestId('dn-again').dispatchEvent('click');
		await expect(page.getByTestId('dn-money')).toHaveText('€20.00');
	});

	test('карта: кнопка ▶ PLAY LAST CALL в карточке dia noche открывает игру, ✕ закрывает', async ({ page }) => {
		test.setTimeout(160_000);
		await seedMid(page);
		await passIntro(page);
		await page.locator('[data-icon="map"]').click();
		const legend = page.getByRole('button', { name: 'LEGEND' });
		if (await legend.isVisible()) await legend.click();
		await page.locator('.legend').getByRole('button', { name: 'dia noche' }).click();
		await page.getByTestId('play-dianoche').click();
		await expect(page.getByTestId('dianoche')).toBeVisible();
		await expect(page.getByTestId('dn-start')).toBeVisible();
		await page.getByRole('button', { name: '✕ ВЫЙТИ' }).click();
		await expect(page.getByTestId('dianoche')).toHaveCount(0);
		await expect(page.getByTestId('place-card')).toBeVisible();
	});
});

test.describe('Игра THE MIND MAZE', () => {
	type MM = { G: { scene: string; act: number; hero: { x: number; z: number }; f: Record<string, unknown>; st: { I: number } }; fast: (on: boolean) => void; tp: (x: number, y: number) => void };
	const mmArts = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('aaou:archive:v2') ?? '{}') as { arts?: string[]; achs?: string[] });

	test('старт: вступление, героиня ходит, табличка, пауза с громкостью', async ({ page }) => {
		test.setTimeout(90_000);
		await page.goto('mind-maze/?mmtest');
		const canvas = page.locator('canvas[data-scene="mindmaze"]');
		await expect(canvas).toBeVisible();
		await page.getByTestId('mm-start').click({ timeout: 15_000 });
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.fast(true));
		await expect(canvas).toHaveAttribute('data-state', 'play', { timeout: 20_000 });
		await expect.poll(() => page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.G.f.roam), { timeout: 20_000 }).toBe(true);
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.fast(false));
		// ходьба (стрелка вправо) двигает героиню; в стену не проходит
		const x0 = await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.G.hero.x);
		await canvas.focus();
		await page.keyboard.down('ArrowRight');
		await page.waitForTimeout(700);
		await page.keyboard.up('ArrowRight');
		expect(await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.G.hero.x)).toBeGreaterThan(x0);
		// ПРОБЕЛ — прыжок (героиня отрывается от пола и приземляется)
		await page.keyboard.press('Space');
		await expect(canvas).toHaveAttribute('data-jump', '1');
		await expect(canvas).toHaveAttribute('data-jump', '0', { timeout: 3000 });
		// пауза: Esc → меню с громкостью музыки; «ПРОДОЛЖИТЬ» — обратно
		await page.keyboard.press('Escape');
		await expect(page.getByTestId('mm-pause')).toBeVisible();
		await expect(page.getByTestId('mm-pause').getByRole('slider').first()).toBeVisible();
		await page.getByRole('button', { name: 'ПРОДОЛЖИТЬ' }).click();
		await expect(page.getByTestId('mm-pause')).toHaveCount(0);
	});

	test('акт 1: комнаты с предметами, дверь не открывается, Локи ждёт в уже пройденной комнате', async ({ page }) => {
		test.setTimeout(120_000);
		type M1 = MM & { G: { o: { mirror: number; r6: number; term: number; viol: boolean[] }; dlg: unknown; freeze: boolean; loki: { vis: number }; hero: { dir: string } } };
		await page.goto('mind-maze/?mmtest');
		const canvas = page.locator('canvas[data-scene="mindmaze"]');
		await page.getByTestId('mm-start').click({ timeout: 15_000 });
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.fast(true));
		await expect.poll(() => page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.G.f.roam), { timeout: 20_000 }).toBe(true);
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.fast(false));
		await expect(canvas).toHaveAttribute('data-loki', '0'); // Локи в начале нет нигде
		await canvas.focus();
		const at = async (x: number, y: number, dir: string) => {
			await page.evaluate(
				([x, y, d]) => {
					const m = (window as unknown as { __mindmaze: M1 }).__mindmaze;
					m.tp(Number(x), Number(y));
					m.G.hero.dir = String(d);
				},
				[x, y, dir]
			);
			await page.waitForTimeout(150);
		};
		const g = () => page.evaluate(() => {
			const m = (window as unknown as { __mindmaze: M1 }).__mindmaze.G;
			return { mirror: m.o.mirror, r6: m.o.r6, term: m.o.term, viol: m.o.viol, dlg: !!m.dlg, freeze: m.freeze, tried: m.f.doorTried, met: m.f.met };
		});
		// закрыть окно реплики (E листает)
		const done = async () => {
			for (let i = 0; i < 20 && (await g()).dlg; i++) {
				await page.keyboard.press('KeyE');
				await page.waitForTimeout(120);
			}
		};
		// чёрное зеркало: реагирует, правило 2 отмечено
		await at(19.8, 16.4, 'up');
		await page.keyboard.press('KeyE');
		await expect.poll(async () => (await g()).mirror).toBe(1);
		await done();
		expect((await g()).viol[1]).toBe(true);
		// неправильная дверь «Прошлое» ведёт обратно в ту же комнату
		await at(48.5, 22.45, 'up');
		await page.keyboard.press('KeyE');
		await done();
		await expect.poll(async () => (await g()).r6).toBe(1);
		await expect.poll(async () => (await g()).freeze).toBe(false); // переход через дверь закончился
		// терминал MIND OS
		await at(66, 11.6, 'up');
		await page.keyboard.press('KeyE');
		await expect.poll(async () => (await g()).term).toBe(1);
		await done();
		// главная дверь — «ДОСТУП ЗАПРЕЩЁН», после этого Локи появляется в «знакомом помещении»
		await at(30.8, 2.45, 'up');
		await page.keyboard.press('KeyE');
		await expect.poll(async () => (await g()).dlg).toBe(true);
		await done();
		await expect.poll(async () => (await g()).tried).toBe(true);
		await expect(canvas).toHaveAttribute('data-loki', '1');
		await at(45, 9.3, 'right');
		await expect.poll(async () => (await g()).met, { timeout: 10_000 }).toBe(true);
	});

	test('погоня: туман накрывает, но не убивает — нет game over, можно уйти', async ({ page }) => {
		test.setTimeout(90_000);
		await page.addInitScript(() => localStorage.setItem('aaou:mindmaze:v1', JSON.stringify({ act: 3, done: false })));
		await page.goto('mind-maze/?mmtest');
		await page.getByTestId('mm-continue').click({ timeout: 15_000 });
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.fast(true));
		await expect.poll(() => page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.G.f.chase), { timeout: 60_000 }).toBe(true);
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.fast(false));
		const canvas = page.locator('canvas[data-scene="mindmaze"]');
		// стоим — туман догоняет: экран темнеет
		await expect.poll(async () => Number(await canvas.getAttribute('data-static')), { timeout: 20_000 }).toBeGreaterThan(0.5);
		expect(await canvas.getAttribute('data-act')).toBe('3');
		// сгусток перекрывает коридор; навязчивые окна появляются в своей комнате, а одно встаёт поперёк выхода.
		// Огонёк загорается, только когда она упёрлась в окно; пробежала через него — окна пропадают
		type Gate = { k: string; hit: boolean; done: boolean };
		type M3 = MM & { G: { gates: Gate[]; pops: { out: number }[]; f: Record<string, unknown> } };
		const G3 = () => page.evaluate(() => { const g = (window as unknown as { __mindmaze: M3 }).__mindmaze.G; return { gates: g.gates.map((x) => ({ ...x })), open: g.pops.filter((p) => !p.out).length, swapped: !!g.f.swapped }; });
		expect((await G3()).gates).toEqual([expect.objectContaining({ k: 'clot', hit: false, done: false })]);
		const tp = (x: number, y: number) => page.evaluate(([a, b]) => (window as unknown as { __mindmaze: MM }).__mindmaze.tp(a, b), [x, y]);
		await tp(86, 72.8);
		await expect.poll(async () => (await G3()).open).toBeGreaterThan(0);
		expect((await G3()).gates[1]).toMatchObject({ k: 'pop', hit: false });
		await tp(98.4, 72.8); // упёрлась в окно
		await expect.poll(async () => (await G3()).gates[1].hit).toBe(true);
		await tp(91, 72.8); // огонёк
		await expect.poll(async () => (await G3()).gates[1].done).toBe(true);
		await expect.poll(async () => (await G3()).open).toBe(0);
		// развилка: таблички сначала врут, Локи останавливает — меняются местами
		await tp(59, 36.8);
		await expect.poll(async () => (await G3()).swapped, { timeout: 30_000 }).toBe(true);
		// выход к свету → поляна (ACT 04)
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.tp(118, 12.6));
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.fast(true));
		await expect(canvas).toHaveAttribute('data-act', '4', { timeout: 30_000 });
	});

	test('финал: подарки (кассета, JOKER CONTROLLER), достижение TRICKSTER отдельно; повтор не дублирует', async ({ page }) => {
		test.setTimeout(150_000);
		await page.addInitScript(() => {
			if (!sessionStorage.getItem('mm-seeded')) {
				localStorage.setItem('aaou:mindmaze:v1', JSON.stringify({ act: 4, done: false }));
				sessionStorage.setItem('mm-seeded', '1');
			}
		});
		await page.goto('mind-maze/?mmtest');
		await page.getByTestId('mm-continue').click({ timeout: 15_000 });
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.fast(true));
		await expect.poll(() => page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.G.f.canTalk4), { timeout: 30_000 }).toBe(true);
		// подойти к Локи и заговорить
		await page.evaluate(() => {
			const m = (window as unknown as { __mindmaze: MM & { G: { hero: { dir: string } } } }).__mindmaze;
			m.tp(15.2, 7.4);
			m.G.hero.dir = 'right';
		});
		await page.locator('canvas[data-scene="mindmaze"]').focus();
		await page.keyboard.press('KeyE');
		await expect(page.getByTestId('mm-done')).toBeVisible({ timeout: 60_000 });
		// финальное окно: обе находки и достижение
		await expect(page.getByTestId('mm-reveal-tape')).toBeVisible();
		await expect(page.getByTestId('mm-reveal-joker')).toBeVisible();
		await expect(page.getByTestId('mm-reveal-ach')).toBeVisible();
		const saved = await mmArts(page);
		// артефакты: кассета (под радио) и готовый зелёный джойстик с полки; достижение — в своей коллекции
		expect(saved.arts).toEqual(expect.arrayContaining(['tape_trickster', 'sticker']));
		expect(saved.arts).not.toContain('trickster');
		expect(saved.achs).toEqual(['trickster']);
		expect(JSON.parse((await page.evaluate(() => localStorage.getItem('aaou:mindmaze:v1'))) ?? '{}').done).toBe(true);
		// второе прохождение финала — без дублей
		await page.evaluate(() => localStorage.setItem('aaou:mindmaze:v1', JSON.stringify({ act: 4, done: false })));
		await page.reload();
		await page.getByTestId('mm-continue').click({ timeout: 15_000 });
		await page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.fast(true));
		await expect.poll(() => page.evaluate(() => (window as unknown as { __mindmaze: MM }).__mindmaze.G.f.canTalk4), { timeout: 30_000 }).toBe(true);
		await page.evaluate(() => {
			const m = (window as unknown as { __mindmaze: MM & { G: { hero: { dir: string } } } }).__mindmaze;
			m.tp(15.2, 7.4);
			m.G.hero.dir = 'right';
		});
		await page.locator('canvas[data-scene="mindmaze"]').focus();
		await page.keyboard.press('KeyE');
		await expect(page.getByTestId('mm-done')).toBeVisible({ timeout: 60_000 });
		const again = await mmArts(page);
		expect(again.arts?.filter((a) => a === 'sticker')).toHaveLength(1);
		expect(again.arts?.filter((a) => a === 'tape_trickster')).toHaveLength(1);
		expect(again.achs).toEqual(['trickster']);
		// после прохождения на титуле появляются «НАГРАДЫ»
		await page.reload();
		await page.getByTestId('mm-awards').click({ timeout: 15_000 });
		await expect(page.getByTestId('mm-done')).toBeVisible();
	});

	test('архив: JOKER CONTROLLER на полке артефактов, TRICKSTER — на вкладке достижений', async ({ page }) => {
		await page.addInitScript(() => localStorage.setItem('aaou:archive:v2', JSON.stringify({ arts: ['tape_trickster', 'sticker'], achs: ['trickster'] })));
		await page.goto('./');
		await page.getByTestId('enter').click();
		const shelf = page.locator('.shelf');
		await expect(shelf.locator('[data-art="sticker"]')).toHaveAttribute('aria-label', 'JOKER CONTROLLER');
		await expect(shelf.locator('[data-art="tape_trickster"]')).toHaveCount(0); // кассета — под радио, не на полке
		await expect(shelf.locator('[data-ach]')).toHaveCount(0); // категории не смешиваются
		await page.getByTestId('shelf-ach').dispatchEvent('click');
		await expect(shelf.locator('[data-ach="trickster"]')).toHaveAttribute('aria-label', 'TRICKSTER');
		await expect(shelf.locator('[data-art]')).toHaveCount(0);
	});
});
