<!--
	СЮЖЕТНЫЙ СБОЙ СИСТЕМЫ (после балкона, D-036). Не уведомление о новой главе, а поломка:
	архив дёргается и теряет синхронизацию (стили .app[data-mode='glitch'] в ArchiveApp), лезут обрывки кода,
	jarvito впервые теряет уверенность. Потом — окно SYSTEM ERROR с кнопкой [ загнаться ] → игра с Локи (/mind-maze/).
	Тексты — content/jarvito/story.json (glitch, error).
-->
<script lang="ts">
	import { link } from '#lib/utils/links.ts';
	import { mem } from '#lib/jarvito/memory.svelte.ts';
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import { saveProgress, setFlag, ui } from '../state.svelte.ts';
	import { storyTexts as T } from '../story.svelte.ts';

	const name = (mem.name || 'эй').toLowerCase();
	let lines = $state<string[]>([]);
	let junk = $state<string[]>([]);
	let err = $state(false);

	const CODE = ['0x00FF3A segfault in memory.core', 'emotion_buffer[∞] overflow', 'kernel: process jarvito not responding', '█▓▒░ reading /dev/heart ░▒▓█', 'unknown process: loki.exe (pid 666)', 'warn: archive.sync lost', '>>> ret = feel(nostalgia) // NaN'];

	$effect(() => {
		const fast = prefersReducedMotion();
		const timers: ReturnType<typeof setTimeout>[] = [];
		const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, fast ? ms / 4 : ms));
		CODE.forEach((c, i) => at(300 + i * 380, () => (junk = [...junk, c])));
		T.glitch.forEach((l, i) => at(900 + i * 1700, () => (lines = [...lines, l.replace('{name}', name)])));
		at(900 + T.glitch.length * 1700 + 600, () => (err = true));
		return () => timers.forEach(clearTimeout);
	});
	function go() {
		setFlag('loki:go');
		ui.mode = 'desk';
		saveProgress(); // страница сейчас перезагрузится на /mind-maze/
	}
</script>

<div class="glitch" role="alertdialog" aria-modal="true" aria-label="системный сбой" data-testid="glitch">
	<div class="junk" aria-hidden="true">
		{#each junk as j, i (i)}<div style="--d: {i}">{j}</div>{/each}
	</div>
	<div class="jv" aria-live="assertive">
		{#each lines as l, i (i)}<p><span class="p">jarvito@system:~$</span> <span class="t" data-text={l}>{l}</span></p>{/each}
	</div>
	{#if err}
		<div class="err" data-testid="glitch-error">
			<div class="eh"><span>{T.error.title}</span><span>✕</span></div>
			<div class="eb">
				{#each T.error.lines as l, i (i)}<div class:gap={!l}>{l}</div>{/each}
			</div>
			<a class="go" href={link('/mind-maze/')} data-sveltekit-reload data-testid="glitch-go" onclick={go}>{T.error.button}</a>
		</div>
	{/if}
</div>

<style>
	.glitch {
		--g-red: #ff2d55;
		--g-cyan: #3ef0ff;
		position: fixed;
		inset: 0;
		z-index: 300;
		pointer-events: auto;
		font-family: var(--font-mono);
		color: #cfd3cc;
		background: rgb(0 0 0 / 0.35);
	}
	.junk {
		position: absolute;
		inset: 0;
		overflow: hidden;
		font-size: 13px;
		color: var(--g-red);
		opacity: 0.75;
		padding: 20px;
	}
	.junk div {
		margin-left: calc(var(--d) * 7%);
		animation: tear 0.25s steps(2) infinite;
	}
	@keyframes tear {
		50% {
			transform: translateX(6px);
			color: var(--g-cyan);
		}
	}
	.jv {
		position: absolute;
		left: 50%;
		bottom: 12%;
		transform: translateX(-50%);
		width: min(620px, 92vw);
		background: #050507;
		border: 1px solid #333;
		padding: 12px 16px;
		font-size: 15px;
	}
	.jv p {
		margin: 4px 0;
	}
	.p {
		color: #7b5cff;
	}
	/* текст двоится красным и голубым — теряет синхронизацию */
	.t {
		position: relative;
	}
	.t::before,
	.t::after {
		content: attr(data-text);
		position: absolute;
		left: 0;
		top: 0;
		opacity: 0.7;
	}
	.t::before {
		color: var(--g-red);
		transform: translate(-2px, 0);
		animation: tear 0.3s steps(2) infinite;
	}
	.t::after {
		color: var(--g-cyan);
		transform: translate(2px, 1px);
	}
	.err {
		position: absolute;
		left: 50%;
		top: 30%;
		transform: translate(-50%, -50%);
		width: min(440px, 90vw);
		background: #0a0a0a;
		border: 2px solid var(--g-red);
		box-shadow: 6px 6px 0 var(--g-red);
		animation: pop 0.2s steps(3);
	}
	@keyframes pop {
		from {
			transform: translate(-50%, -50%) scale(0.6);
		}
	}
	.eh {
		display: flex;
		justify-content: space-between;
		background: var(--g-red);
		color: #000;
		font-weight: 700;
		padding: 4px 10px;
		letter-spacing: 2px;
	}
	.eb {
		padding: 14px 16px 6px;
		font-size: 15px;
		line-height: 1.6;
	}
	.eb div:first-child {
		color: #e4ff3a;
	}
	.gap {
		height: 10px;
	}
	.go {
		display: block;
		margin: 10px 16px 16px;
		padding: 10px;
		min-height: 44px;
		text-align: center;
		color: #000;
		background: #e4ff3a;
		text-decoration: none;
		font-weight: 700;
		letter-spacing: 1px;
	}
	.go:focus-visible {
		outline: 2px solid #fff;
	}
	:global(:root[data-motion='reduced']) .junk div,
	:global(:root[data-motion='reduced']) .t::before {
		animation: none;
	}
</style>
