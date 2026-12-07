import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const artifactTapes = (JSON.parse(readFileSync('content/archive/artifacts.json', 'utf8')) as { tapes: Record<string, string> }).tapes;

/*
 * Архив по макету v0.4: одна страница, экраны переключаются внутри неё.
 * Каждый тест начинает с чистого прогресса (новый браузерный контекст = пустой localStorage).
 */

/** Пройти заставку и первую кассету (порт) и вернуться на рабочий стол */
async function passIntro(page: Page) {
	await page.goto('./');
	await page.getByTestId('enter').click();
	await expect(page.getByText('PORT INTRO').first()).toBeVisible();
	for (let i = 0; i < 3; i++) await page.getByTestId('next').click();
	await expect(page.getByRole('dialog', { name: 'END_OF_TAPE.sys' })).toBeVisible();
	await expect(page.getByRole('dialog', { name: 'END_OF_TAPE.sys' })).toContainText('00_PORT');
	await page.getByTestId('back').click();
}

/** Ответить на вопрос «куда дальше» вариантом, содержащим текст */
async function choosePath(page: Page, label: RegExp) {
	const popup = page.getByTestId('popup');
	await expect(popup.getByRole('button', { name: label })).toBeVisible({ timeout: 5000 });
	await popup.getByRole('button', { name: label }).click();
}

test.describe('Заставка и первая история', () => {
	test('заставка открывается', async ({ page }) => {
		await page.goto('./');
		await expect(page).toHaveTitle(/AN ARCHIVE OF US/);
		await expect(page.getByRole('heading', { level: 1 })).toContainText('AN ARCHIVE');
		await expect(page.getByTestId('enter')).toBeVisible();
	});

	test('кассета порта даёт папку (ракушка пока убрана), затем вопрос «куда дальше»', async ({ page }) => {
		await passIntro(page);
		await expect(page.locator('[data-art]')).toHaveCount(0);
		await expect(page.locator('[data-folder="port"]')).toContainText('00_PORT');
		await expect(page.getByTestId('popup')).toContainText('Where do we go first?');
		// закрыли вопрос — он остаётся наверху
		await page.getByRole('button', { name: 'close message' }).click();
		await page.getByTestId('unread').click();
		await expect(page.getByTestId('popup')).toContainText('Where do we go first?');
	});

	test('тропинка GO OUT открывает карту и клуб', async ({ page }) => {
		await passIntro(page);
		await choosePath(page, /GO OUT/i);
		await expect(page.locator('[data-icon="map"]')).toBeVisible();
		await expect(page.locator('[data-icon="club"]')).toBeVisible();
	});
});

test.describe('Экраны', () => {
	test('карта GO OUT: улицы Валенсии, бары и клубы, карточка места и метка маршрута', async ({ page }) => {
		test.setTimeout(90_000); // длинный сценарий: карта, два места, полка, просмотр предмета
		await passIntro(page);
		await choosePath(page, /GO OUT/i);
		await page.locator('[data-icon="map"]').click();
		// картинка карты загрузилась
		await expect.poll(() => page.locator('.world img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
		await expect(page.locator('[data-place]')).toHaveCount(11);
		await expect(page.locator('[data-pin]')).toHaveCount(0); // прежних точек-историй на карте нет
		// место из легенды: карта наезжает, открывается карточка
		const legend = page.getByRole('button', { name: 'LEGEND' });
		if (await legend.isVisible()) await legend.click();
		await page.locator('.legend').getByRole('button', { name: 'spook' }).click();
		const card = page.getByTestId('place-card');
		await expect(card).toContainText('spook');
		await expect(card).toContainText('CLUB');
		await card.getByRole('button', { name: 'SET WAYPOINT' }).click();
		await expect(page.locator('[data-place="spook"] .wp')).toHaveCount(1);
		// в спуке лежит кассета hard techno — уведомление «новая кассета → радио»
		await expect(page.locator('[data-found="tape_hardtechno"]')).toContainText('hard techno');
		// в dia noche — вейп
		await page.locator('.legend').getByRole('button', { name: 'dia noche' }).click();
		await expect(page.locator('[data-found="vape"] img')).toBeVisible();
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
		await expect(view).toContainText('strawberry banana');
		await view.getByRole('button', { name: 'close' }).click();
		await expect(view).toHaveCount(0);
		await expect(vape).not.toContainText('NEW');
	});

	test('папка архива: просмотр кадров и видео-заглушки', async ({ page }) => {
		await passIntro(page);
		await page.getByRole('button', { name: 'close message' }).click();
		await page.locator('[data-folder="port"]').click();
		const win = page.getByRole('dialog', { name: 'ARCHIVE.exe' });
		await expect(win).toContainText('THE PORT');
		await win.getByRole('button', { name: 'open file' }).first().click();
		await expect(page.getByText('VIDEO_0001.MOV')).toBeVisible();
		await page.getByRole('button', { name: 'next' }).last().click();
		await expect(page.getByText('IMG_0001.JPG')).toBeVisible();
		await page.getByRole('button', { name: 'close', exact: true }).click();
		// закрытая папка
		await win.getByRole('button', { name: /01_PASSENGER_SEAT/ }).click();
		await expect(win).toContainText('ACCESS DENIED');
	});

	test('приставка: две игры на canvas и файтинг', async ({ page }) => {
		await page.goto('./');
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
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
			localStorage.setItem('aaou:archive:v1', JSON.stringify({ unlocked }));
		});
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();

		await page.locator('[data-icon="tape_quiet"]').click();
		await expect(page.locator('canvas[data-scene="pano"]')).toBeVisible();
		await page.getByRole('button', { name: 'POND' }).click();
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

		await ps.getByRole('button', { name: /ROOM/ }).first().click();
		await expect(ps).toHaveCount(0);
	});

	test('кнопка подарка в финале открывает 3D-кольцо, ← BACK возвращает в финал', async ({ page }) => {
		test.skip(!embeds.ring, 'кольца нет на этом компьютере');
		test.setTimeout(120_000);
		// сразу открываем иконку финала (final.tape), не проходя весь архив
		await page.addInitScript(() => {
			if (!localStorage.getItem('aaou:archive:v1')) localStorage.setItem('aaou:archive:v1', JSON.stringify({ unlocked: ['archive', 'thoughts', 'console', 'tape_port', 'ring'] }));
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

		// смена экрана не прерывает музыку (вопрос «куда дальше» закрываем — на телефоне он перекрывает иконки)
		await page.getByRole('button', { name: 'close message' }).click();
		await page.locator('[data-icon="tape_port"]').click();
		await expect(page.getByText('PORT INTRO').first()).toBeVisible();
		await expect(strip).toContainText('ON AIR');
		await page.waitForTimeout(1500);
		await expect(strip).toContainText('ON AIR');
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(strip).toContainText('ON AIR');

		// пауза и выброс
		await page.getByRole('button', { name: 'play or pause' }).click();
		await expect(strip).toContainText('OFF');
		await page.getByRole('button', { name: 'eject cassette' }).click();
		await expect(page.getByRole('button', { name: 'eject cassette' })).toBeHidden();
		await expect(page.getByTestId('tape-name')).toContainText('NO TAPE');

		// после перезагрузки громкость сохранена, звук сам не включается
		await page.reload();
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.getByRole('slider', { name: 'volume' })).toHaveValue('35');
		await expect(strip).toContainText('OFF');
	});
});

test.describe('Настройки и сохранение', () => {
	test('тема и FX переключаются и запоминаются', async ({ page }) => {
		await page.goto('./');
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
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

	test('найденное сохраняется после перезагрузки, RESTART всё обнуляет', async ({ page }) => {
		await passIntro(page);
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.locator('[data-folder="port"]')).not.toHaveClass(/dim/);
		await page.getByRole('button', { name: '↺ RESTART' }).click();
		await expect(page.getByTestId('enter')).toBeVisible();
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.locator('[data-folder="port"]')).toHaveClass(/dim/);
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
