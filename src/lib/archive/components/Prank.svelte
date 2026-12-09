<!--
	РОЗЫГРЫШ jarvito — С НЕГО НАЧИНАЕТСЯ ИГРА (просьба автора 2026-12-09; ArchiveApp показывает его до терминала знакомства): «критическая ошибка» → «системное окно macOS» о стёртом диске →
	экран гаснет, будто компьютер выключился → «АХАХАХА. ладно, прости».
	ТОЛЬКО картинка и текст внутри страницы: никаких системных команд, файлов, разрешений и настоящих уведомлений ОС.
	Режиссёр (story.svelte.ts) запускает его, когда архив свободен (не во время видео, игр, сбоя). Тексты — story.json → prank.
-->
<script lang="ts">
	import { saveProgress, setFlag, ui } from '../state.svelte.ts';
	import { storyTexts as T } from '../story.svelte.ts';

	let phase = $state<'code' | 'error' | 'mac' | 'off' | 'joke'>('code');
	let shown = $state(0);
	const P = T.prank;

	$effect(() => {
		const timers: ReturnType<typeof setTimeout>[] = [];
		const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
		at(1400, () => (phase = 'error'));
		P.lines.forEach((_, i) => at(1500 + i * 220, () => (shown = i + 1)));
		at(1500 + P.lines.length * 220 + 900, () => (phase = 'mac'));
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
	{#if phase === 'code'}
		<pre class="code">{P.code.map((c) => '$ ' + c).join('\n')}</pre>
	{:else if phase === 'error' || phase === 'mac'}
		<pre class="crit">{P.lines.slice(0, shown).join('\n')}</pre>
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
		position: fixed;
		inset: 0;
		z-index: 500;
		background: #000;
		color: #d8d8d8;
		font-family: var(--font-mono);
		display: grid;
		place-items: center;
		cursor: default;
	}
	.code,
	.crit {
		position: absolute;
		left: 6vw;
		top: 8vh;
		margin: 0;
		font-size: 15px;
		line-height: 1.6;
		white-space: pre-wrap;
	}
	.crit {
		color: #ff453a;
	}
	.mac {
		position: relative;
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
</style>
