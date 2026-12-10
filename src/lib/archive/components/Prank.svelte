<!--
	РОЗЫГРЫШ jarvito — С НЕГО НАЧИНАЕТСЯ ИГРА (просьба автора 2026-12-09; ArchiveApp показывает его до терминала знакомства).
	2026-12-10 — «больше динамики, без красных error, реальнее, как взлом мака»: в терминале быстро выполняются команды,
	сыплются строки удаления файлов, на доли секунды мелькают окошки (Finder, Disk Utility…), бежит полоска стирания →
	всё замирает → «системное окно macOS» о стёртом диске → экран гаснет → «АХАХАХА. ладно, прости».
	ТОЛЬКО картинка и текст внутри страницы: никаких системных команд, файлов, разрешений и настоящих уведомлений ОС.
	Тексты — content/jarvito/story.json → prank.
-->
<script lang="ts">
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import { saveProgress, setFlag, ui } from '../state.svelte.ts';
	import { storyTexts as T } from '../story.svelte.ts';

	let phase = $state<'code' | 'mac' | 'off' | 'joke'>('code');
	const P = T.prank;
	/** строки терминала (видны последние) */
	let rows = $state<{ k: 'cmd' | 'out' | 'sys'; t: string }[]>([]);
	/** окошки, которые мелькают на доли секунды */
	let pops = $state<{ id: number; x: number; y: number; t: string; x2: string; bar: number }[]>([]);
	let pct = $state(0);
	let scr = $state<HTMLPreElement>();

	// правдоподобные пути — придуманные, ничего не читаем с компьютера
	const DIRS = ['~/archive/memories', '~/Pictures/Photos Library.photoslibrary/originals', '~/Movies', '~/Library/Messages/Attachments', '~/Desktop', '~/Documents/valencia'];
	const EXT = ['JPG', 'HEIC', 'MOV', 'MP4', 'PNG', 'm4a'];
	const rnd = (n: number) => Math.floor(Math.random() * n);
	const file = () => `${DIRS[rnd(DIRS.length)]}/IMG_${1000 + rnd(8999)}.${EXT[rnd(EXT.length)]}`;
	const hex = () => '0x' + rnd(0xffffff).toString(16).padStart(6, '0');

	$effect(() => {
		const fast = prefersReducedMotion();
		const timers: ReturnType<typeof setTimeout>[] = [];
		const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
		const push = (k: 'cmd' | 'out' | 'sys', t: string) => {
			rows.push({ k, t });
			if (rows.length > 60) rows.splice(0, rows.length - 60);
			requestAnimationFrame(() => scr?.scrollTo({ top: scr.scrollHeight }));
		};
		let t = 300;
		// команды по очереди, между ними — поток вывода
		P.code.forEach((c, ci) => {
			// команда «печатается» очень быстро
			at(t, () => push('cmd', ''));
			for (let k = 1; k <= c.length; k++) at(t + k * 14, () => (rows[rows.length - 1].t = c.slice(0, k)));
			t += c.length * 14 + 120;
			const n = fast ? 3 : ci < 2 ? 6 : 26;
			for (let k = 0; k < n; k++) {
				at(t, () => {
					const r = Math.random();
					if (ci === 1) push('out', `/dev/disk0s${1 + rnd(4)}   APFS Volume   ${(rnd(900) + 20).toFixed(0)}.${rnd(9)} GB   ${hex()}`);
					else if (r < 0.7) push('out', `removed '${file()}'`);
					else if (r < 0.85) push('sys', P.lines[rnd(P.lines.length - 2)]); // две последние строки — только в самом конце
					else push('out', `[${hex()}] unlink ok · inode ${rnd(9_999_999)}`);
				});
				t += fast ? 120 : 18 + rnd(30);
			}
			at(t, () => (pct = Math.round(((ci + 1) / P.code.length) * 100)));
			t += 90;
		});
		// мелькающие окошки (без «меньше движения»)
		if (!fast) {
			let id = 0;
			for (let w = 400; w < t - 200; w += 110 + rnd(170)) {
				at(w, () => {
					const [title, text] = P.popups[rnd(P.popups.length)];
					const pop = { id: ++id, x: 6 + rnd(64), y: 8 + rnd(66), t: title, x2: text, bar: 20 + rnd(80) };
					pops.push(pop);
					// живёт от «миллисекунды» до пары кадров
					setTimeout(() => (pops = pops.filter((q) => q.id !== pop.id)), 40 + rnd(180));
				});
			}
		}
		// финальные строки, всё замирает — системное окно
		at(t + 100, () => P.lines.slice(-2).forEach((l) => push('sys', l)));
		at(t + 200, () => (pct = 100));
		at(t + 900, () => {
			pops = [];
			phase = 'mac';
		});
		return () => timers.forEach(clearTimeout);
	});
	function ok() {
		phase = 'off';
		setTimeout(() => (phase = 'joke'), 3000);
	}
	function done() {
		setFlag('prank:done');
		saveProgress();
		// в начале игры дальше идёт терминал знакомства (ArchiveApp); отдельным режимом — назад на стол
		if (ui.mode === 'prank') ui.mode = 'desk';
	}
</script>

<div class="prank" data-testid="prank" data-phase={phase}>
	{#if phase === 'code' || phase === 'mac'}
		<div class="term" class:frozen={phase === 'mac'}>
			<div class="tbar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>root — zsh — 120×40</div>
			<pre class="scr" bind:this={scr}>{#each rows as r, i (i)}<span class={r.k}>{r.k === 'cmd' ? 'macbook:~ root# ' : ''}{r.t}</span>
{/each}</pre>
			<div class="prog" aria-hidden="true"><span>erasing disk0s2</span><b><i style="width: {pct}%"></i></b><span>{pct}%</span></div>
		</div>
		{#each pops as w (w.id)}
			<div class="pop" aria-hidden="true" style="left: {w.x}vw; top: {w.y}vh">
				<div class="pt"><span class="dots"><i></i><i></i><i></i></span>{w.t}</div>
				<div class="px2">{w.x2}</div>
				<b><i style="width: {w.bar}%"></i></b>
			</div>
		{/each}
		{#if phase === 'mac'}
			<!-- имитация системного окна macOS — только рисунок на странице -->
			<div class="mac" role="alertdialog" aria-label={P.mac.title}>
				<div class="icon" aria-hidden="true">!</div>
				<div class="mt">{P.mac.title}</div>
				<div class="mx">{P.mac.text}</div>
				<button class="mb" data-testid="prank-ok" onclick={ok}>{P.mac.button}</button>
			</div>
		{/if}
	{:else if phase === 'joke'}
		<div class="joke">
			<pre>{P.after}</pre>
			<button class="jb" data-testid="prank-done" onclick={done}>&gt; ну ты и козёл</button>
		</div>
	{/if}
</div>

<style>
	.prank {
		--mac-bg: #ececec;
		--mac-text: #1d1d1f;
		--mac-blue: #0a84ff;
		--term-bg: #1e1e1e;
		--term-text: #d4d4d4;
		--term-dim: #8a8a8a;
		--term-cmd: #e8e8e8;
		--term-green: #4ec96b;
		position: fixed;
		inset: 0;
		z-index: 500;
		background: #000;
		color: var(--term-text);
		font-family: var(--font-mono);
		display: grid;
		place-items: center;
		cursor: default;
		overflow: hidden;
	}
	/* окно «Терминала» на весь экран */
	.term {
		position: absolute;
		inset: 3vh 3vw;
		display: flex;
		flex-direction: column;
		background: var(--term-bg);
		border-radius: 10px;
		box-shadow: 0 20px 60px rgb(0 0 0 / 0.7);
		overflow: hidden;
	}
	.term.frozen {
		filter: brightness(0.55);
	}
	.tbar,
	.pt {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 10px;
		background: #2d2d2d;
		color: #b0b0b0;
		font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif;
		font-size: 12px;
	}
	.dots {
		display: inline-flex;
		gap: 6px;
	}
	.dots i {
		width: 11px;
		height: 11px;
		border-radius: 50%;
		background: #ff5f57;
	}
	.dots i:nth-child(2) {
		background: #febc2e;
	}
	.dots i:nth-child(3) {
		background: #28c840;
	}
	.scr {
		flex: 1;
		margin: 0;
		padding: 10px 14px;
		overflow: hidden;
		font-size: 13px;
		line-height: 1.45;
		white-space: pre-wrap;
		word-break: break-all;
	}
	.scr .cmd {
		color: var(--term-cmd);
		font-weight: 700;
	}
	.scr .out {
		color: var(--term-dim);
	}
	.scr .sys {
		color: var(--term-green);
	}
	.prog {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 14px 12px;
		font-size: 12px;
		color: var(--term-dim);
	}
	.prog b,
	.pop b {
		flex: 1;
		height: 6px;
		background: #3a3a3a;
		border-radius: 3px;
		overflow: hidden;
	}
	.prog i,
	.pop i {
		display: block;
		height: 100%;
		background: var(--mac-blue);
	}
	/* окошки на доли секунды */
	.pop {
		position: absolute;
		z-index: 2;
		width: 250px;
		background: var(--mac-bg);
		color: var(--mac-text);
		border-radius: 8px;
		box-shadow: 0 10px 30px rgb(0 0 0 / 0.55);
		overflow: hidden;
		font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif;
	}
	.pop .pt {
		background: #dcdcdc;
		color: #4a4a4a;
	}
	.px2 {
		padding: 10px 12px 6px;
		font-size: 12px;
	}
	.pop b {
		display: block;
		margin: 4px 12px 12px;
	}
	.mac {
		position: relative;
		z-index: 3;
		width: 260px;
		padding: 20px 16px 16px;
		border-radius: 12px;
		background: var(--mac-bg);
		color: var(--mac-text);
		text-align: center;
		box-shadow: 0 20px 60px rgb(0 0 0 / 0.6);
		font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif;
	}
	.icon {
		width: 52px;
		height: 52px;
		margin: 0 auto 10px;
		border-radius: 12px;
		background: linear-gradient(#ffd60a, #ff9f0a);
		color: #fff;
		font-size: 34px;
		font-weight: 800;
		line-height: 52px;
	}
	.mt {
		font-weight: 700;
		font-size: 13px;
		margin-bottom: 6px;
	}
	.mx {
		font-size: 11px;
		line-height: 1.4;
		margin-bottom: 14px;
	}
	.mb {
		width: 100%;
		min-height: 32px;
		border: 0;
		border-radius: 6px;
		background: var(--mac-blue);
		color: #fff;
		font-size: 13px;
	}
	.joke {
		max-width: 560px;
		padding: 20px;
	}
	.joke pre {
		margin: 0 0 16px;
		white-space: pre-wrap;
		font-size: 16px;
		line-height: 1.6;
		color: #cfd3cc;
	}
	.jb {
		min-height: 44px;
		background: transparent;
		border: 1px solid #333;
		color: #e4ff3a;
		font: inherit;
		padding: 0 14px;
	}
	@media (max-width: 600px) {
		.scr {
			font-size: 11px;
		}
		.pop {
			width: 200px;
		}
	}
</style>
