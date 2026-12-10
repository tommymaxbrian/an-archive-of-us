<!--
	РОЗЫГРЫШ jarvito — С НЕГО НАЧИНАЕТСЯ ИГРА (просьба автора 2026-12-09; ArchiveApp показывает его до терминала знакомства).
	2026-12-10, вторая правка автора: «как у мака на самом деле» — вывод команд в настоящем формате macOS (diskutil list,
	rm -v построчно, diskutil eraseDisk с прогрессом 0%..100%), команды печатаются рвано, как рукой; вывод — пачками с
	заминками; всплывающих окон всего два — уведомления в углу «команда запущена». Потом всё замирает → системное окно
	«диск стёрт» → экран гаснет → «АХАХАХА. ладно, прости».
	ТОЛЬКО картинка и текст внутри страницы: никаких системных команд, файлов, разрешений и настоящих уведомлений ОС.
	Тексты и сценарий — content/jarvito/story.json → prank.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import { saveProgress, setFlag, ui } from '../state.svelte.ts';
	import { storyTexts as T } from '../story.svelte.ts';

	let phase = $state<'code' | 'mac' | 'off' | 'joke'>('code');
	const P = T.prank;
	/** строки терминала: prompt — приглашение (не печатается), t — текст */
	let rows = $state<{ prompt?: string; t: string; cmd?: boolean }[]>([]);
	/** уведомления в правом верхнем углу (их всего два за розыгрыш) */
	let notes = $state<{ id: number; app: string; text: string }[]>([]);
	/** курсор мигает, пока терминал «ждёт» */
	let idle = $state(true);
	let scr = $state<HTMLPreElement>();

	const rnd = (n: number) => Math.floor(Math.random() * n);
	const between = (a: number, b: number) => a + Math.random() * (b - a);
	// правдоподобные пути — придуманные, ничего не читаем с компьютера
	const file = () => `${P.files.dirs[rnd(P.files.dirs.length)]}/IMG_${1000 + rnd(8999)}.${P.files.ext[rnd(P.files.ext.length)]}`;

	$effect(() => {
		const fast = prefersReducedMotion();
		let alive = true;
		const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, fast ? Math.min(ms, 60) : ms));
		const scroll = () => requestAnimationFrame(() => scr?.scrollTo({ top: scr.scrollHeight }));
		const push = (t: string, prompt?: string, cmd = false) => {
			rows.push({ t, prompt, cmd });
			if (rows.length > 80) rows.splice(0, rows.length - 80);
			scroll();
		};
		const last = () => rows[rows.length - 1];
		let nid = 0;
		const note = (app: string, text: string) => {
			const n = { id: ++nid, app, text };
			notes.push(n);
			setTimeout(() => (notes = notes.filter((q) => q.id !== n.id)), 2600);
		};

		// сценарий не должен подписывать эффект на rows (иначе эффект перезапускает сам себя)
		untrack(() => (async () => {
			let prompt = P.user;
			push('', prompt);
			await sleep(900);
			for (const st of P.steps) {
				if (!alive) return;
				// команда «рукой»: неровно, с заминками посреди слова
				const row = last();
				row.cmd = true;
				idle = false;
				for (let k = 1; k <= st.cmd.length && alive; k++) {
					row.t = st.cmd.slice(0, k);
					const ch = st.cmd[k - 1];
					await sleep(ch === ' ' ? between(60, 220) : Math.random() < 0.08 ? between(250, 520) : between(28, 110));
				}
				await sleep(between(150, 380)); // Enter
				if (st.note) note(st.note[0], st.note[1]);
				idle = true;
				await sleep(st.wait ?? between(120, 500));
				// вывод — пачками с паузами, как у настоящего терминала
				const out = st.out ?? [];
				for (let i = 0; i < out.length && alive; ) {
					const line = out[i];
					if (line === '{progress}') {
						push('[ \\ ');
						const spin = ['|', '/', '-', '\\'];
						for (let pct = 0; pct <= 100 && alive; pct += 10) {
							for (let k = 0; k < 2 + rnd(5); k++) {
								last().t = '[ ' + spin[k % 4] + ' ' + Array.from({ length: pct / 10 }, (_, j) => j * 10 + '%..').join('');
								await sleep(between(70, 160));
							}
							last().t = '[ ' + spin[pct % 4] + ' ' + Array.from({ length: pct / 10 + 1 }, (_, j) => j * 10 + (j * 10 === 100 ? '% ] ' : '%..')).join('');
							await sleep(pct === 60 ? between(700, 1200) : between(80, 380));
						}
						i++;
						continue;
					}
					const burst = 1 + rnd(4);
					for (let k = 0; k < burst && i < out.length && out[i] !== '{progress}'; k++) push(out[i++]);
					await sleep(between(40, 420));
				}
				// rm -v: путь за путём, то лавиной, то с заминкой
				let left = fast ? Math.min(6, st.files ?? 0) : (st.files ?? 0);
				while (left > 0 && alive) {
					const burst = Math.min(left, 2 + rnd(11));
					for (let k = 0; k < burst; k++) push(file());
					left -= burst;
					await sleep(Math.random() < 0.15 ? between(450, 900) : between(15, 160));
				}
				if (st.root) prompt = P.root;
				push('', prompt);
				await sleep(between(500, 1300));
			}
			if (!alive) return;
			await sleep(900);
			notes = [];
			phase = 'mac';
		})());
		return () => {
			alive = false;
		};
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
			<div class="tbar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="tt">user — sudo — zsh — 120×40</span></div>
			<pre class="scr" bind:this={scr}>{#each rows as r, i (i)}{#if r.prompt !== undefined}<span class="pr">{r.prompt}</span>{/if}<span class:cmd={r.cmd}>{r.t}</span>{#if i === rows.length - 1 && phase === 'code'}<span class="cur" class:blink={idle}> </span>{/if}
{/each}</pre>
		</div>
		<div class="notes" aria-hidden="true">
			{#each notes as n (n.id)}
				<div class="note">
					<span class="app">{n.app.slice(0, 1)}</span>
					<span class="nt"><b>{n.app}</b><span>{n.text}</span></span>
					<span class="now">сейчас</span>
				</div>
			{/each}
		</div>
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
	.tbar {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 10px;
		background: #2d2d2d;
		color: #b0b0b0;
		font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif;
		font-size: 12px;
	}
	.tt {
		flex: 1;
		text-align: center;
		margin-right: 50px;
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
	/* терминал как настоящий: весь текст одного цвета, блочный курсор */
	.cur {
		display: inline-block;
		width: 0.6em;
		background: var(--term-text);
	}
	.cur.blink {
		animation: cur 1s steps(1) infinite;
	}
	@keyframes cur {
		50% {
			opacity: 0;
		}
	}
	:global(:root[data-motion='reduced']) .cur.blink {
		animation: none;
	}
	/* уведомления macOS в правом верхнем углу */
	.notes {
		position: absolute;
		top: 14px;
		right: 14px;
		z-index: 2;
		display: grid;
		gap: 8px;
		width: min(340px, 86vw);
	}
	.note {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 12px;
		border-radius: 14px;
		background: rgb(236 236 236 / 0.92);
		color: var(--mac-text);
		box-shadow: 0 8px 28px rgb(0 0 0 / 0.45);
		font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif;
		font-size: 12px;
		animation: noteIn 0.35s cubic-bezier(0.2, 0.9, 0.3, 1);
	}
	@keyframes noteIn {
		from {
			transform: translateX(110%);
		}
	}
	:global(:root[data-motion='reduced']) .note {
		animation: none;
	}
	.app {
		flex: none;
		width: 30px;
		height: 30px;
		border-radius: 7px;
		background: #2b2b2b;
		color: #e6e6e6;
		display: grid;
		place-items: center;
		font-weight: 700;
	}
	.nt {
		flex: 1;
		display: grid;
		gap: 2px;
	}
	.now {
		align-self: flex-start;
		color: #8a8a8a;
		font-size: 11px;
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
		.scr {
			font-size: 10px;
		}
	}
</style>
