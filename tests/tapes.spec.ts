import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/*
 * Сборщик кассет (scripts/tapes.mjs) без браузера: новая папка и новый трек находятся после пересборки,
 * пустые папки и не-аудио файлы спокойно пропускаются.
 */
test('новая папка-кассета и новый трек находятся после пересборки', async ({ browserName }, info) => {
	test.skip(info.project.name !== 'desktop' || browserName !== 'chromium', 'достаточно одного раза');
	const dir = mkdtempSync(path.join(tmpdir(), 'aaou-tapes-'));
	const src = path.join(dir, 'playlist');
	const env = {
		...process.env,
		TAPES_SRC: src,
		TAPES_CONFIG: path.join(dir, 'cassettes.json'),
		TAPES_OUT: path.join(dir, 'out'),
		TAPES_MANIFEST: path.join(dir, 'tapes.json'),
		TAPES_NO_MEASURE: '1' // файлы-пустышки, измерять громкость нечего
	};
	const run = () => {
		execFileSync(process.execPath, ['scripts/tapes.mjs'], { env });
		return JSON.parse(readFileSync(env.TAPES_MANIFEST, 'utf8')).tapes as { id: string; name: string; tracks: { title: string; src: string }[] }[];
	};
	try {
		mkdirSync(path.join(src, 'Summer mix'), { recursive: true });
		mkdirSync(path.join(src, 'empty one'), { recursive: true });
		writeFileSync(path.join(src, 'Summer mix', '01 - First song.mp3'), 'x');
		writeFileSync(path.join(src, 'Summer mix', 'cover.jpg'), 'x');
		let tapes = run();
		expect(tapes.map((t) => t.name)).toEqual(['Summer mix']); // пустая папка пропущена
		expect(tapes[0].tracks).toEqual([{ title: 'First song', src: 'media/tapes/summer-mix/01.mp3' }]); // картинка пропущена

		// добавили трек и новую кассету — после пересборки они есть
		writeFileSync(path.join(src, 'Summer mix', '02 Second (audio-extractor.net).flac'), 'x');
		mkdirSync(path.join(src, 'Ночь'), { recursive: true });
		writeFileSync(path.join(src, 'Ночь', 'Песня.m4a'), 'x');
		tapes = run();
		// по алфавиту (русские названия — раньше латинских, как в русской сортировке)
		expect(tapes.map((t) => t.name)).toEqual(['Ночь', 'Summer mix']);
		expect(tapes[1].tracks.map((t) => t.title)).toEqual(['First song', 'Second']);
		expect(existsSync(path.join(env.TAPES_OUT, 'summer-mix', '02.flac'))).toBe(true);
		expect(tapes[0].tracks[0].src).toMatch(/^media\/tapes\/tape(-\d+)?\/01\.m4a$/);

		// список "only" подключает только выбранные папки
		writeFileSync(env.TAPES_CONFIG, JSON.stringify({ only: ['Ночь'] }));
		tapes = run();
		expect(tapes.map((t) => t.name)).toEqual(['Ночь']);
		expect(existsSync(path.join(env.TAPES_OUT, 'summer-mix'))).toBe(false); // лишние копии убраны
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test('названия треков очищаются от номеров и значков', async ({ browserName }, info) => {
	test.skip(info.project.name !== 'desktop' || browserName !== 'chromium', 'достаточно одного раза');
	// путь в переменной — чтобы проверка типов не разбирала скрипт сборки
	const script = '../scripts/tapes.mjs';
	const { titleFromFile } = (await import(script)) as { titleFromFile: (f: string) => string };
	expect(titleFromFile('1-03 - You’re Gonna Go Far, Kid.mp3')).toBe('You’re Gonna Go Far, Kid');
	expect(titleFromFile('11-02 One Way Or Another.flac')).toBe('One Way Or Another');
	expect(titleFromFile('202. Depeche Mode - Enjoy The Silence.flac')).toBe('Depeche Mode - Enjoy The Silence');
	expect(titleFromFile('09 ☆ Lay All Your Love On Me.flac')).toBe('Lay All Your Love On Me');
	expect(titleFromFile('2000 Light Years Away.mp3')).toBe('2000 Light Years Away');
});
