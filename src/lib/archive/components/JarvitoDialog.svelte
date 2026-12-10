<!--
	jarvito — ВАЖНЫЙ ДИАЛОГ (режим B): окно по центру архива, фон приглушён.
	Выглядит как КОД — тот же терминал, что при первой встрече (JarvitoBoot): системные строки с [ ok ]/[ warn ],
	приглашение jarvito@system:~$, текст печатается по буквам с курсором, номера строк слева, ответы — как команды.
	Если нужен ответ — окно ждёт выбора (клик или цифра на клавиатуре); без вариантов — «дальше» или Esc.
	Фоновые реплики идут в JarvitoBubble справа внизу. Очередь и приоритеты — #lib/jarvito/say.svelte.ts.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import { mem } from '#lib/jarvito/memory.svelte.ts';
	import { choose, collapse, jv } from '#lib/jarvito/say.svelte.ts';

	const cur = $derived(jv.cur);
	const ask = $derived(!!cur?.choices && !jv.answered);
	const who = $derived((mem.name || 'unknown').toLowerCase());

	type Row = { kind: 'sys' | 'ok' | 'warn' | 'cmd'; t: string };
	let rows = $state<Row[]>([]);
	let typing = $state('');
	let done = $state(false);
	let box = $state<HTMLDivElement>();

	// новое сообщение — заново «загрузка» и печать по буквам (зависим только от сообщения, остальное — untrack, иначе цикл)
	$effect(() => {
		const m = cur;
		if (!m) return;
		return untrack(() => start(m));
	});
	function start(m: NonNullable<typeof cur>) {
		const fast = prefersReducedMotion();
		let alive = true;
		const timers: ReturnType<typeof setTimeout>[] = [];
		const wait = (ms: number) => new Promise<void>((r) => timers.push(setTimeout(r, fast ? 0 : ms)));
		rows = [];
		typing = '';
		done = false;
		(async () => {
			const head: Row[] = [
				{ kind: 'sys', t: 'memory.os / interrupt' },
				{ kind: 'ok', t: 'channel opened' },
				{ kind: 'warn', t: m.choices ? 'input required' : 'priority: high' },
				{ kind: 'cmd', t: './say --to ' + who }
			];
			for (const r of head) {
				if (!alive) return;
				rows.push(r);
				await wait(r.kind === 'warn' ? 260 : 160);
			}
			// печатает не спеша (просьба автора 2026-12-10: «пусть немного медленнее печатает»)
			if (!fast) {
				for (let i = 1; i <= m.text.length && alive; i++) {
					typing = m.text.slice(0, i);
					await wait(m.text[i - 1] === '\n' ? 260 : 24);
				}
			}
			if (!alive) return;
			typing = m.text;
			done = true;
			await wait(0);
			box?.querySelector<HTMLButtonElement>('.opt-t')?.focus();
		})();
		return () => {
			alive = false;
			timers.forEach(clearTimeout);
		};
	}

	// подсвеченное место внизу экрана (полка) — окно сверху, иначе — снизу, чтобы не закрывать то, о чём речь
	const hlLow = $derived.by(() => {
		const s = cur?.hl;
		if (!s || typeof document === 'undefined') return false;
		try {
			const r = document.querySelector(s)?.getBoundingClientRect();
			return !!r && r.top + r.height / 2 > innerHeight / 2;
		} catch {
			return false;
		}
	});

	function onkey(e: KeyboardEvent) {
		if (!done) return;
		if (e.key === 'Escape' && !ask) collapse();
		const n = Number(e.key);
		if (ask && n >= 1 && n <= (cur?.choices?.length ?? 0)) choose(n - 1);
	}
</script>

<svelte:window onkeydown={onkey} />

<div class="veil" class:lite={!!cur?.hl} class:up={hlLow} data-testid="jarvito-dialog-veil">
	<div class="term" role="dialog" aria-modal="true" aria-label="jarvito" data-testid="jarvito-dialog" bind:this={box}>
		<div class="bar"><span class="dots" aria-hidden="true"><span></span><span></span><span></span></span><span>jarvito — tty1 — {who}</span></div>
		<ol class="code">
			{#each rows as r, i (i)}
				<li class="row {r.kind}">
					{#if r.kind === 'ok'}<span class="tag ok">[ ok ]</span> {r.t}
					{:else if r.kind === 'warn'}<span class="tag warn">[ warn ]</span> {r.t}
					{:else if r.kind === 'cmd'}<span class="prompt">jarvito@system:~$</span> <span class="fn">{r.t}</span>
					{:else}{r.t}{/if}
				</li>
			{/each}
			{#if typing}
				<li class="row j" data-testid="jarvito-dialog-text"><span class="q">"</span>{typing}{#if !done}<span class="cur" aria-hidden="true"></span>{:else}<span class="q">"</span>{/if}</li>
			{/if}
			{#if done}
				<li class="row sys"></li>
				{#if ask}
					<li class="row sys">// выбери ответ</li>
					{#each cur?.choices ?? [] as c, i (i)}
						<li class="row">
							<button class="opt-t" onclick={() => choose(i)}><span class="me">&gt;</span> <span class="num">[{i + 1}]</span> {c.label.toLowerCase()}</button>
						</li>
					{/each}
				{:else}
					<li class="row">
						<button class="opt-t" data-testid="jarvito-dialog-ok" onclick={collapse}><span class="me">&gt;</span> <span class="fn">continue</span><span class="sys">&nbsp;// дальше</span></button>
					</li>
				{/if}
				<li class="row"><span class="prompt">{who}@archive:~$</span> <span class="cur" aria-hidden="true"></span></li>
			{/if}
		</ol>
	</div>
</div>

<style>
	/* цвета терминала первой встречи (JarvitoBoot) — свои переменные окна */
	.veil {
		--t-bg: #050507;
		--t-text: #cfd3cc;
		--t-dim: #6d7270;
		--t-ok: #3ef0ff;
		--t-warn: #ffb547;
		--t-prompt: #7b5cff;
		--t-me: #e4ff3a;
		--t-fn: #ff3ea5;
		position: fixed;
		inset: 0;
		z-index: 160;
		display: grid;
		place-items: center;
		padding: 16px;
		background: rgb(0 0 0 / 0.7);
		animation: fade var(--dur-base, 0.3s) ease;
	}
	/* он что-то показывает на экране (подсветка) — фон затемняем меньше, окно уезжает вниз, чтобы не закрывать */
	.veil.lite {
		background: rgb(0 0 0 / 0.35);
		place-items: end center;
	}
	.veil.lite.up {
		place-items: start center;
	}
	.term {
		width: min(640px, 100%);
		max-height: calc(100dvh - 32px);
		overflow-y: auto;
		background: var(--t-bg);
		color: var(--t-text);
		border: 1px solid #23262a;
		font-family: var(--font-mono);
		font-size: 15px;
		line-height: 1.6;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 6px 12px;
		border-bottom: 1px solid #1a1c1f;
		font-size: 12px;
		color: var(--t-dim);
	}
	.dots {
		display: flex;
		gap: 5px;
	}
	.dots span {
		width: 8px;
		height: 8px;
		border: 1px solid var(--t-dim);
	}
	.dots span:first-child {
		background: var(--t-fn);
		border-color: var(--t-fn);
	}
	/* номера строк слева — как в редакторе кода */
	.code {
		list-style: none;
		margin: 0;
		padding: 12px 16px 14px 0;
		counter-reset: ln;
	}
	/* строка — обычный текст (не flex: иначе пропадают пробелы между цветными кусками); перенос — с отступом под номер */
	.row {
		counter-increment: ln;
		white-space: pre-wrap;
		min-height: 1.6em;
		padding-left: 3.2em;
		text-indent: -3.2em;
	}
	.row::before {
		content: counter(ln);
		display: inline-block;
		text-indent: 0;
		width: 3.2em;
		padding-right: 1em;
		text-align: right;
		color: #34373b;
		font-size: 12px;
	}
	.row.sys,
	.sys {
		color: var(--t-dim);
	}
	.row.j {
		color: var(--t-text);
	}
	.q {
		color: var(--t-ok);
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
	.fn {
		color: var(--t-fn);
	}
	.cur {
		display: inline-block;
		width: 0.55em;
		height: 1.05em;
		vertical-align: -0.18em;
		margin-left: 2px;
		background: var(--t-text);
		animation: blink 1s steps(1) infinite;
	}
	.opt-t {
		text-indent: 0;
		min-height: 44px;
		text-align: left;
		background: transparent;
		border: 1px solid transparent;
		color: var(--t-text);
		font: inherit;
		padding: 4px 8px 4px 0;
		cursor: pointer;
	}
	.opt-t:focus-visible {
		outline: 1px solid var(--t-me);
	}
	@media (hover: hover) {
		.opt-t:hover {
			color: var(--t-me);
		}
	}
	.me {
		color: var(--t-me);
	}
	.num {
		color: var(--t-warn);
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	:global(:root[data-motion='reduced']) .cur,
	:global(:root[data-motion='reduced']) .veil {
		animation: none;
	}
</style>
