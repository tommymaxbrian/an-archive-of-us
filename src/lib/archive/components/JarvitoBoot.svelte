<!--
	jarvito — экран инициализации (только при первом входе, пока нет имени).
	Чёрный терминал: строки загрузки → jarvito знакомится → поле имени → знакомство → предложение теста → экран гаснет.
	Тексты — content/jarvito/intro.json. Дальше jarvito говорит только в сообщении под радио (JarvitoBubble).
-->
<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import { fmt, intro } from '#lib/jarvito/data.ts';
	import { finishIntro, setName } from '#lib/jarvito/core.svelte.ts';
	import { logLine, mem } from '#lib/jarvito/memory.svelte.ts';
	import { jv } from '#lib/jarvito/say.svelte.ts';

	type Row = { kind: 'ok' | 'warn' | 'sys' | 'prompt' | 'j' | 'u'; t: string };
	let rows = $state<Row[]>([]);
	/** печатается сейчас (строка jarvito появляется по буквам) */
	let typing = $state('');
	let phase = $state<'boot' | 'philo' | 'ask' | 'talk' | 'enter' | 'out'>('boot');
	let enterBtn = $state<HTMLButtonElement>();
	/** варианты ответа текущего философского вопроса (до имени) */
	let philo = $state<{ label: string; reply: string }[]>([]);
	let pick: ((i: number) => void) | null = null;
	let name = $state('');
	let input = $state<HTMLInputElement>();
	let screen = $state<HTMLDivElement>();

	const fast = prefersReducedMotion();
	let alive = true;
	let timers: ReturnType<typeof setTimeout>[] = [];
	const wait = (ms: number) => new Promise<void>((r) => timers.push(setTimeout(r, fast ? Math.min(ms, 60) : ms)));

	async function scroll() {
		await tick();
		screen?.scrollTo({ top: screen.scrollHeight });
	}
	/** строка jarvito — печатается по буквам */
	async function type(t: string) {
		const text = fmt(t, { name });
		if (!fast) {
			for (let i = 1; i <= text.length && alive; i += 2) {
				typing = text.slice(0, i);
				await wait(18);
			}
		}
		typing = '';
		rows.push({ kind: 'j', t: text });
		logLine('j', text);
		await scroll();
		await wait(420 + text.length * 8);
	}

	onMount(() => {
		(async () => {
			await wait(500);
			for (const l of intro.boot) {
				if (!alive) return;
				rows.push({ kind: l.kind, t: l.t.toLowerCase() });
				await scroll();
				await wait(l.kind === 'warn' ? 520 : 300);
			}
			// имя уже есть (страницу перезагрузили посреди знакомства) — продолжаем, без повторного вопроса
			if (mem.name) {
				name = mem.name;
				await meet();
				return;
			}
			// первые слова — как в прежней версии, потом философский разговор до имени (D-036)
			for (const l of intro.greet) if (alive) await type(l);
			// философский разговор до имени (D-036): вопрос → варианты → короткая реплика
			for (const q of intro.philo) {
				if (!alive) return;
				await type(q.t);
				philo = q.choices;
				phase = 'philo';
				await scroll();
				const i = await new Promise<number>((r) => (pick = r));
				phase = 'talk';
				philo = [];
				rows.push({ kind: 'u', t: '> ' + q.choices[i].label });
				logLine('u', q.choices[i].label);
				await type(q.choices[i].reply);
			}
			for (const l of intro.ask) if (alive) await type(l);
			phase = 'ask';
			await tick();
			input?.focus();
		})();
		return () => {
			alive = false;
			timers.forEach(clearTimeout);
		};
	});

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (phase !== 'ask') return;
		const n = name.trim();
		if (!n) {
			rows.push({ kind: 'j', t: intro.retry });
			await scroll();
			return;
		}
		name = n.slice(0, 24);
		rows.push({ kind: 'u', t: '> ' + name.toLowerCase() });
		logLine('u', name.toLowerCase());
		setName(name);
		await meet();
	}

	/** знакомство после имени → пустой стол с файлом «начало» (тест на айтишника — позже, D-036) */
	async function meet() {
		phase = 'talk';
		for (const l of intro.after) if (alive) await type(l);
		if (!alive) return;
		await type(intro.start);
		// архив открывается только по её кнопке — чтобы успела дочитать (просьба автора 2026-12-10)
		phase = 'enter';
		await scroll();
		await tick();
		enterBtn?.focus();
	}
	async function enter() {
		if (phase !== 'enter') return;
		phase = 'out';
		finishIntro();
		await wait(900);
		jv.boot = false;
	}
	function choose(i: number) {
		const f = pick;
		pick = null;
		f?.(i);
	}
</script>

<div class="term" class:out={phase === 'out'} data-testid="jarvito-boot" role="dialog" aria-modal="true" aria-label="jarvito — инициализация">
	<div class="scr" bind:this={screen} aria-live="polite">
		{#each rows as r, i (i)}
			<div class="row {r.kind}">
				{#if r.kind === 'ok'}<span class="tag ok">[ ok ]</span> {r.t}
				{:else if r.kind === 'warn'}<span class="tag warn">[ warn ]</span> {r.t}
				{:else if r.kind === 'prompt'}<span class="prompt">{r.t}</span>
				{:else}{r.t}{/if}
			</div>
		{/each}
		{#if typing}<div class="row j">{typing}<span class="cur" aria-hidden="true"></span></div>{/if}

		{#if phase === 'ask'}
			<form class="ask" onsubmit={submit}>
				<span class="prompt" aria-hidden="true">&gt;</span>
				<input bind:this={input} bind:value={name} maxlength="24" autocomplete="off" spellcheck="false" aria-label={intro.placeholder} placeholder={intro.placeholder} data-testid="jarvito-name" />
				<button type="submit" class="btn">{intro.enter}</button>
			</form>
		{:else if phase === 'enter'}
			<div class="offer">
				<button class="btn go" bind:this={enterBtn} data-testid="jarvito-enter" onclick={enter}>&gt; {intro.go}</button>
			</div>
		{:else if phase === 'philo'}
			<div class="offer">
				{#each philo as c, i (c.label)}<button class="btn" data-testid="jarvito-philo" onclick={() => choose(i)}>&gt; [{i + 1}] {c.label}</button>{/each}
			</div>
		{:else if phase === 'boot' && !typing}
			<div class="row"><span class="cur" aria-hidden="true"></span></div>
		{/if}
	</div>
</div>

<style>
	/* свои цвета терминала (только на этом экране) */
	.term {
		--t-bg: #050507;
		--t-text: #cfd3cc;
		--t-dim: #6d7270;
		--t-ok: #3ef0ff;
		--t-warn: #ffb547;
		--t-prompt: #7b5cff;
		--t-me: #e4ff3a;
		position: fixed;
		inset: 0;
		z-index: 400;
		background: var(--t-bg);
		color: var(--t-text);
		font-family: var(--font-mono);
		font-size: 16px;
		line-height: 1.55;
		transition: opacity 0.9s ease;
	}
	.term.out {
		opacity: 0;
		pointer-events: none;
	}
	.scr {
		height: 100%;
		max-width: 760px;
		margin: 0 auto;
		padding: clamp(20px, 6vh, 64px) 22px 40px;
		overflow-y: auto;
	}
	.row {
		white-space: pre-wrap;
		min-height: 1.55em;
	}
	.row.sys {
		color: var(--t-dim);
	}
	.row.j {
		color: var(--t-text);
		margin-top: 2px;
	}
	.row.u {
		color: var(--t-me);
	}
	.tag.ok {
		color: var(--t-ok);
	}
	.tag.warn {
		color: var(--t-warn);
	}
	.prompt {
		color: var(--t-prompt);
	}
	.cur {
		display: inline-block;
		width: 0.6em;
		height: 1.1em;
		vertical-align: -0.2em;
		margin-left: 2px;
		background: var(--t-text);
		animation: blink 1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	:global(:root[data-motion='reduced']) .cur {
		animation: none;
	}
	.ask {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-top: 10px;
	}
	.ask input {
		flex: 1;
		min-width: 0;
		min-height: 44px;
		background: transparent;
		border: 0;
		border-bottom: 1px solid var(--t-dim);
		color: var(--t-me);
		font: inherit;
		font-size: 16px; /* не меньше 16px — иначе телефон приближает страницу */
		caret-color: var(--t-me);
		outline: none;
	}
	.ask input:focus-visible {
		border-bottom-color: var(--t-me);
	}
	.btn {
		min-height: 44px;
		padding: 0 14px;
		background: transparent;
		color: var(--t-text);
		border: 1px solid var(--t-dim);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.btn:focus-visible {
		outline: 2px dashed var(--t-me);
		outline-offset: 2px;
	}
	@media (hover: hover) {
		.btn:hover {
			color: var(--t-bg);
			background: var(--t-me);
			border-color: var(--t-me);
		}
	}
	.btn.go {
		color: var(--t-me);
		border-color: var(--t-me);
	}
	.offer {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 12px;
	}
</style>
