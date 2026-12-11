<!--
	DIA NOCHE: LAST CALL — экран игры: холст 3D (движок engines/dianoche через Engine) и интерфейс поверх:
	титул, HUD (кошелёк, пьяность, трава, настроение бармена, задание), подсказка «E — …», мысли,
	диалоги с выбором, пауза (громкость, сила эффектов, заново), финальная «ачивка» со статистикой.
	Правила и состояние — logic.svelte.ts; тексты — content/games/dia-noche/texts.json.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import T from '#content/games/dia-noche/texts.json';
	import Engine from '#lib/archive/components/Engine.svelte';
	import { coarse } from '#lib/archive/engines/helpers.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';
	import { settings, prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import { bridge } from './bridge.ts';
	import { checklist, choose, game, level, moodIndex, pause, reset, restart, resume, shout, start, task } from './logic.svelte.ts';

	let { onexit }: { onexit?: () => void } = $props();

	const touch = coarse();
	let showControls = $state(false);

	$effect(() => {
		// untrack: эффект не должен зависеть от полей игры, иначе любая их перемена сбросит вечер
		untrack(() => {
			reset();
			game.fx = prefersReducedMotion() ? 0.35 : 1;
		});
		audio.hush('dia-noche', true); // своя музыка бара — радио архива на это время затихает
		return () => {
			audio.hush('dia-noche', false);
			audio.ambience(false);
			reset();
		};
	});

	const lv = $derived(level());
	const playing = $derived(game.mode === 'play' || game.mode === 'dialog');
	const hud = $derived(game.mode !== 'title' && game.mode !== 'ending');
	const segs = 20;

	function go() {
		start();
		bridge.lock();
	}
	function cont() {
		resume();
		bridge.lock();
	}
	function again() {
		restart();
		bridge.lock();
	}
	function pick(i: number) {
		choose(i);
		bridge.focus();
	}
	function exit() {
		reset();
		onexit?.();
	}
	function onkey(e: KeyboardEvent) {
		// клавиши, пока фокус на кнопках интерфейса (меню паузы).
		// Нажатие на самом холсте уже обработал движок (он и поставил паузу) — иначе Esc сразу снял бы её.
		if (e.target instanceof HTMLCanvasElement) return;
		if (e.key === 'Escape' && game.mode === 'pause') {
			e.preventDefault();
			cont();
		}
	}
	const yesno = (b: boolean) => (b ? T.ending.yes : T.ending.no);
	const mm = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
	const carryText = $derived(game.carry ? T.carry[game.carry].replace('{n}', String(game.dishes)) : '');
	const fmt = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

	// кубик: пока крутится — мелькают числа (только анимация); итог — настоящий бросок из логики
	let spin = $state(0);
	$effect(() => {
		if (!game.roll || game.roll.done) return;
		const id = setInterval(() => (spin = 1 + Math.floor(Math.random() * 100)), 55);
		return () => clearInterval(id);
	});
</script>

<svelte:window onkeydown={onkey} />

<div class="dn" role="application" aria-label="DIA NOCHE: LAST CALL" data-testid="dianoche">
	<Engine kind="dianoche" label="DIA NOCHE: LAST CALL — бар от первого лица" style="width:100%;height:100%;display:block;touch-action:none;outline:none" />

	{#if hud}
		<div class="hud" aria-live="off">
			<div class="row"><span class="k">{T.hud.wallet}</span><b class="money" data-testid="dn-money">€{game.money.toFixed(2)}</b></div>
			<div class="row">
				<span class="k">{T.hud.drunk}</span>
				<span class="bar" data-testid="dn-drunk" data-value={Math.round(game.drunk)}>
					{#each Array(segs) as _, i (i)}<i class:on={game.drunk >= ((i + 1) * 100) / segs - 0.01} class:hot={i >= 15}></i>{/each}
				</span>
				<span class="lv">{T.levels[lv]}</span>
			</div>
			{#if game.high > 0.5}
				<div class="row"><span class="k">{T.hud.high}</span><span class="bar high">{#each Array(10) as _, i (i)}<i class:on={game.high >= (i + 1) * 10 - 0.01}></i>{/each}</span></div>
			{/if}
			<div class="row">
				<span class="k">{T.hud.approval}</span>
				{#key game.apprFlash.id}
					<span class="appr" class:up={game.apprFlash.d > 0} class:down={game.apprFlash.d < 0} data-testid="dn-approval" data-value={Math.round(game.approval)}>
						<span class="afill" style="width:{game.approval}%"></span>
					</span>
				{/key}
				<b class="anum">{Math.round(game.approval)}<small>/100</small></b>
				<span class="mood m{moodIndex()}">{T.mood[moodIndex()]}</span>
			</div>
			{#if carryText}<div class="row"><span class="k">{T.hud.carry}</span><span class="carry">{carryText}</span></div>{/if}
		</div>
		<div class="task" data-testid="dn-task">▸ {task()}</div>
		{#if game.mode === 'play'}<div class="cross" aria-hidden="true"></div>{/if}
		{#if game.mode === 'play' && game.prompt}<div class="prompt" data-testid="dn-prompt">{touch ? game.prompt.replace('E — ', '') : game.prompt}</div>{/if}
		{#if game.mode === 'play' && (game.area === 'terrace' || game.area === 'street') && !touch}<div class="shout">{T.hud.shout}</div>{/if}
		{#if game.thought}<div class="thought" data-testid="dn-thought">» {game.thought}</div>{/if}
		<div class="toasts">
			{#each game.toasts as t (t.id)}<div class="toast" class:bad={!t.good}>{t.text}</div>{/each}
		</div>
	{/if}

	{#if game.mode === 'dialog' && game.dialog}
		<div class="dlg" data-testid="dn-dialog">
			{#if game.dialog.who}<div class="name n-{game.dialog.who}">{T.names[game.dialog.who as keyof typeof T.names]}</div>{/if}
			{#if game.roll}
				{@const R = game.roll}
				<div class="dice" data-testid="dn-dice" data-done={R.done} data-chance={R.chance} data-roll={R.done ? R.value : ''} data-ok={R.done ? R.ok : ''}>
					<div class="dt">{T.dice.title}</div>
					<div class="dl">{fmt(T.dice.approval, { a: R.approval })}</div>
					<div class="dl big-c">{fmt(T.dice.chance, { c: R.chance })} <small>· {fmt(T.dice.rule, { c: R.chance })}</small></div>
					<div class="track" aria-hidden="true">
						<span class="win" style="width:{R.chance}%"></span>
						{#if R.done}<span class="mark" class:ok={R.ok} style="left:{R.value - 0.5}%"></span>{/if}
					</div>
					<div class="die" class:rolling={!R.done} class:ok={R.done && R.ok} class:no={R.done && !R.ok}>
						{R.done ? fmt(T.dice.roll, { r: R.value }) : `${T.dice.rolling} ${spin}`}
					</div>
					{#if R.done}<div class="verdict" class:ok={R.ok}>{R.value} {R.ok ? '≤' : '>'} {R.chance} → {R.ok ? T.dice.success : T.dice.fail}</div>{/if}
				</div>
			{/if}
			{#if game.dialog.text}<p class="say">{game.dialog.text}</p>{/if}
			<div class="choices">
				{#each game.dialog.choices as c, i (i)}
					<button class="ch" class:sel={game.dialog.sel === i} onclick={() => pick(i)} onpointerenter={() => game.dialog && (game.dialog.sel = i)}>
						<span class="num">{i + 1}</span>{c.label}
					</button>
				{/each}
			</div>
		</div>
	{/if}

	{#if touch && playing}
		<div class="pad">
			<button class="pbtn" aria-label="пауза" onclick={pause}>II</button>
			{#if game.mode === 'play' && (game.area === 'terrace' || game.area === 'street')}<button class="pbtn" aria-label="заорать" onclick={shout}>Q</button>{/if}
			<button class="pbtn e" aria-label="действие" disabled={!game.prompt} onclick={() => bridge.interact()}>E</button>
		</div>
	{/if}

	{#if game.mode === 'title'}
		<div class="screen title-screen">
			<div class="panel">
				<div class="logo"><span class="d">{T.title.name}</span><span class="l">{T.title.sub}</span></div>
				<div class="tag">{T.title.tag}</div>
				<p class="goal">{T.title.goal}</p>
				<ul class="ctl">
					{#each touch ? T.title.controlsTouch : T.title.controls as c (c)}<li>{c}</li>{/each}
				</ul>
				<button class="big" data-testid="dn-start" onclick={go}>{T.title.start}</button>
				{#if onexit}<button class="small" onclick={exit}>{T.pause.exit}</button>{/if}
			</div>
		</div>
	{/if}

	{#if game.mode === 'pause'}
		<div class="screen" data-testid="dn-pause">
			<div class="panel">
				<div class="ptitle">{T.pause.title}</div>
				<button class="big" onclick={cont}>{T.pause.resume}</button>
				<button class="small" aria-expanded={showControls} onclick={() => (showControls = !showControls)}>{T.pause.controls}</button>
				{#if showControls}<ul class="ctl">{#each touch ? T.title.controlsTouch : T.title.controls as c (c)}<li>{c}</li>{/each}</ul>{/if}
				<div class="check" data-testid="dn-checklist">
					<div class="ct">{T.checklist.title}</div>
					<ul>
						{#each checklist() as c (c.id)}<li class:done={c.done} data-item={c.id}>{c.done ? '✓' : '·'} {c.label}</li>{/each}
					</ul>
					<div class="cn">{T.checklist.note}</div>
				</div>
				<label class="sl">{T.pause.sfx}<input type="range" min="0" max="1" step="0.05" value={settings.sfxVolume} style="--fill: {settings.sfxVolume * 100}%" oninput={(e) => audio.setSfxVolume(+e.currentTarget.value)} /></label>
				<label class="sl">{T.pause.ambience}<input type="range" min="0" max="1" step="0.05" value={settings.musicVolume} style="--fill: {settings.musicVolume * 100}%" oninput={(e) => audio.setMusicVolume(+e.currentTarget.value)} /></label>
				<label class="sl">{T.pause.fx} · {Math.round(game.fx * 100)}%<input type="range" min="0" max="1" step="0.05" style="--fill: {game.fx * 100}%" bind:value={game.fx} /></label>
				<button class="small" onclick={again}>{T.pause.restart}</button>
				<!-- «выйти» в паузе убрано (просьба автора 2026-12-11): путала с «закрыть меню» и вылетала в архив.
				     Выйти из игры — с титульного экрана или после концовки -->
			</div>
		</div>
	{/if}

	{#if game.mode === 'ending'}
		<div class="screen end" data-testid="dn-ending">
			<div class="ach">
				<div class="trophy" aria-hidden="true">★</div>
				<div>
					<div class="ah">{T.ending.head}</div>
					<div class="at">{T.ending.title}</div>
				</div>
			</div>
			<div class="sub">{T.ending.sub}</div>
			<dl class="stats">
				<dt>{T.ending.stats.drinks}</dt><dd>{game.stats.drinks}</dd>
				<dt>{T.ending.stats.spent}</dt><dd>€{game.stats.spent.toFixed(2)}</dd>
				<dt>{T.ending.stats.free}</dt><dd>{game.stats.free}</dd>
				<dt>{T.ending.stats.tasks}</dt><dd>{game.stats.tasks}</dd>
				<dt>{T.ending.stats.approval}</dt><dd>{Math.round(game.approval)}/100 · {T.mood[moodIndex()]}</dd>
				<dt>{T.ending.stats.liza}</dt><dd>{yesno(game.f.lizaHelped)}</dd>
				<dt>{T.ending.stats.lucas}</dt><dd>{game.f.lucasDrinks ? `${yesno(true)} ×${game.f.lucasDrinks}` : yesno(false)}</dd>
				<dt>{T.ending.stats.yarik}</dt><dd>{yesno(game.f.yarikSmoked)}</dd>
				<dt>{T.ending.stats.artur}</dt><dd>{yesno(game.f.arturDone)}</dd>
				<dt>{T.ending.stats.time}</dt><dd>{mm(game.t)}</dd>
				{#if game.side.dartsBest}<dt>{T.side.stats.darts}</dt><dd>{game.side.dartsBest}</dd>{/if}
				{#if game.side.jackpots}<dt>{T.side.stats.arcade}</dt><dd>{game.side.jackpots}</dd>{/if}
				{#if game.side.foosWins}<dt>{T.side.stats.foos}</dt><dd>{game.side.foosWins}</dd>{/if}
				{#if game.side.songs}<dt>{T.side.stats.songs}</dt><dd>{game.side.songs}</dd>{/if}
			</dl>
			<div class="btns">
				<button class="big" data-testid="dn-again" onclick={again}>{T.ending.restart}</button>
				{#if onexit}<button class="small" onclick={exit}>{T.ending.exit}</button>{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	/* своя палитра сцены: PS2-интерфейс — тёмные плашки, жёлто-зелёный и розовый, пиксельные цифры */
	.dn {
		--dn-bg: rgba(8, 6, 20, 0.78);
		--dn-line: #4a3f7a;
		--dn-acid: #e4ff3a;
		--dn-pink: #ff3ea5;
		--dn-cyan: #3ef0ff;
		--dn-red: #ff4b3e;
		--dn-text: #f0ecff;
		--dn-mute: #a49cc8;
		position: fixed;
		inset: 0;
		z-index: 400;
		background: #000;
		color: var(--dn-text);
		font-family: var(--font-mono);
		overflow: hidden;
		user-select: none;
		outline: none;
	}
	.hud {
		position: absolute;
		top: 12px;
		left: 12px;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 8px 10px;
		background: var(--dn-bg);
		border: 2px solid var(--dn-line);
		font-size: 12px;
		pointer-events: none;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.k {
		min-width: 74px;
		color: var(--dn-mute);
		font-size: 10px;
		letter-spacing: 1px;
	}
	.money {
		font-family: var(--font-px);
		font-size: 26px;
		line-height: 1;
		color: var(--dn-acid);
		text-shadow: 2px 2px 0 #000;
	}
	.bar {
		display: flex;
		gap: 2px;
	}
	.bar i {
		width: 5px;
		height: 11px;
		background: #2a2448;
	}
	.bar i.on {
		background: var(--dn-acid);
	}
	.bar i.on.hot {
		background: var(--dn-pink);
	}
	.bar.high i {
		width: 9px;
	}
	.bar.high i.on {
		background: var(--dn-cyan);
	}
	.lv {
		font-family: var(--font-px);
		font-size: 15px;
		color: var(--dn-pink);
	}
	.mood {
		font-weight: 500;
	}
	.mood.m0,
	.mood.m1 {
		color: var(--dn-red);
	}
	.mood.m3,
	.mood.m4 {
		color: var(--dn-acid);
	}
	.carry {
		color: var(--dn-cyan);
	}
	/* одобрение бармена: полоса с числом, вспыхивает при изменении */
	.appr {
		position: relative;
		width: 104px;
		height: 11px;
		background: #2a2448;
		overflow: hidden;
	}
	.afill {
		position: absolute;
		inset: 0 auto 0 0;
		background: linear-gradient(90deg, var(--dn-red), #ffb03a 40%, var(--dn-acid));
		transition: width 0.6s cubic-bezier(0.2, 1.4, 0.4, 1);
	}
	.appr.up {
		animation: flash-up 0.9s ease-out;
	}
	.appr.down {
		animation: flash-down 0.9s ease-out;
	}
	.anum {
		font-family: var(--font-px);
		font-size: 18px;
		line-height: 1;
	}
	.anum small {
		font-size: 12px;
		color: var(--dn-mute);
	}
	@keyframes flash-up {
		0%,
		40% {
			box-shadow: 0 0 0 2px var(--dn-acid);
		}
	}
	@keyframes flash-down {
		0%,
		40% {
			box-shadow: 0 0 0 2px var(--dn-red);
		}
	}
	/* кубик бесплатного напитка */
	.dice {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin: 4px 0 8px;
		padding: 8px 10px;
		border: 1px dashed var(--dn-line);
		font-size: 12px;
	}
	.dt {
		font-family: var(--font-px);
		font-size: 20px;
		color: var(--dn-pink);
		letter-spacing: 1px;
	}
	.dl {
		color: var(--dn-mute);
	}
	.big-c {
		color: var(--dn-acid);
		font-size: 14px;
	}
	.big-c small {
		color: var(--dn-mute);
		font-size: 11px;
	}
	.track {
		position: relative;
		height: 10px;
		background: rgba(255, 75, 62, 0.35);
	}
	.track .win {
		position: absolute;
		inset: 0 auto 0 0;
		background: rgba(228, 255, 58, 0.55);
	}
	.track .mark {
		position: absolute;
		top: -4px;
		bottom: -4px;
		width: 3px;
		background: var(--dn-red);
		box-shadow: 0 0 0 1px #000;
	}
	.track .mark.ok {
		background: #fff;
	}
	.die {
		align-self: flex-start;
		padding: 2px 10px;
		background: #000;
		border: 2px solid var(--dn-text);
		font-family: var(--font-px);
		font-size: 26px;
		letter-spacing: 1px;
	}
	.die.rolling {
		animation: shake 0.12s linear infinite;
	}
	.die.ok {
		border-color: var(--dn-acid);
		color: var(--dn-acid);
	}
	.die.no {
		border-color: var(--dn-red);
		color: var(--dn-red);
	}
	.verdict {
		font-family: var(--font-px);
		font-size: 22px;
		color: var(--dn-red);
	}
	.verdict.ok {
		color: var(--dn-acid);
	}
	@keyframes shake {
		50% {
			transform: translate(1px, -1px) rotate(-2deg);
		}
	}
	:global(:root[data-motion='reduced']) .die.rolling {
		animation: none;
	}
	/* список дел в паузе */
	.check {
		padding: 8px 10px;
		border: 1px solid var(--dn-line);
		font-size: 12px;
	}
	.check ul {
		margin: 4px 0;
		padding: 0;
		list-style: none;
	}
	.check li.done {
		color: var(--dn-acid);
	}
	.ct {
		font-family: var(--font-px);
		font-size: 18px;
		color: var(--dn-pink);
	}
	.cn {
		color: var(--dn-mute);
		font-size: 11px;
	}
	.task {
		position: absolute;
		top: 12px;
		right: 12px;
		max-width: min(320px, 45vw);
		padding: 6px 10px;
		background: var(--dn-bg);
		border-left: 3px solid var(--dn-acid);
		font-size: 12px;
		pointer-events: none;
	}
	.cross {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 4px;
		height: 4px;
		margin: -2px 0 0 -2px;
		background: var(--dn-acid);
		box-shadow: 0 0 0 1px #000;
		pointer-events: none;
	}
	.prompt {
		position: absolute;
		left: 50%;
		top: calc(50% + 22px);
		transform: translateX(-50%);
		padding: 3px 10px;
		background: var(--dn-bg);
		border: 1px solid var(--dn-acid);
		color: var(--dn-acid);
		font-size: 13px;
		white-space: nowrap;
		pointer-events: none;
	}
	.shout {
		position: absolute;
		left: 12px;
		bottom: 12px;
		font-size: 11px;
		color: var(--dn-mute);
		pointer-events: none;
	}
	.thought {
		position: absolute;
		left: 50%;
		bottom: 64px;
		transform: translateX(-50%);
		max-width: min(640px, 92vw);
		padding: 6px 12px;
		background: rgba(0, 0, 0, 0.6);
		font-size: 14px;
		font-style: italic;
		color: #ffe9b8;
		text-align: center;
		text-shadow: 1px 1px 0 #000;
		pointer-events: none;
	}
	.toasts {
		position: absolute;
		right: 12px;
		top: 64px;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 4px;
		pointer-events: none;
	}
	.toast {
		max-width: min(360px, 60vw);
		padding: 4px 10px;
		background: var(--dn-bg);
		border: 1px solid var(--dn-acid);
		color: var(--dn-acid);
		font-family: var(--font-px);
		font-size: 17px;
		text-align: right;
	}
	.toast.bad {
		border-color: var(--dn-red);
		color: #ffb0a8;
		font-family: var(--font-mono);
		font-size: 12px;
	}
	.dlg {
		position: absolute;
		left: 50%;
		bottom: 14px;
		transform: translateX(-50%);
		width: min(760px, calc(100% - 24px));
		padding: 12px 14px 10px;
		background: rgba(8, 6, 20, 0.9);
		border: 2px solid var(--dn-line);
		box-shadow: 6px 6px 0 #000;
	}
	.name {
		position: absolute;
		top: -14px;
		left: 12px;
		padding: 1px 10px;
		background: var(--dn-pink);
		color: #000;
		font-family: var(--font-px);
		font-size: 18px;
		letter-spacing: 1px;
	}
	.name.n-bartender {
		background: var(--dn-red);
	}
	.name.n-masha,
	.name.n-lucas {
		background: var(--dn-cyan);
	}
	.name.n-crowd,
	.name.n-dj {
		background: var(--dn-mute);
	}
	.name.n-yarik,
	.name.n-artur {
		background: var(--dn-acid);
	}
	.say {
		white-space: pre-line;
		margin: 6px 0 10px;
		font-size: 15px;
		line-height: 1.45;
	}
	.choices {
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.ch {
		display: flex;
		gap: 10px;
		align-items: baseline;
		min-height: 32px;
		padding: 4px 8px;
		background: transparent;
		border: 1px solid transparent;
		color: var(--dn-text);
		font-family: var(--font-mono);
		font-size: 14px;
		text-align: left;
		cursor: pointer;
	}
	.ch .num {
		color: var(--dn-mute);
		font-family: var(--font-px);
		font-size: 16px;
	}
	.ch.sel {
		border-color: var(--dn-acid);
		background: rgba(228, 255, 58, 0.08);
		color: var(--dn-acid);
	}
	.ch:focus-visible,
	button:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--dn-acid);
		outline-offset: 2px;
	}
	.screen {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		/* safe: если меню выше экрана (телефон), оно прокручивается, а не обрезается сверху */
		justify-content: safe center;
		gap: 12px;
		padding: 16px;
		background: rgba(4, 2, 12, 0.55);
		overflow-y: auto;
	}
	/* блоки экранов (пауза, финал) не сжимаются: на низком экране они прокручиваются, а не наезжают друг на друга */
	.screen > * {
		flex-shrink: 0;
	}
	.title-screen {
		background: linear-gradient(180deg, rgba(4, 2, 12, 0.3), rgba(4, 2, 12, 0.85));
	}
	.panel {
		/* не сжиматься: иначе на низком экране ползунки наезжают на кнопки */
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 10px;
		width: min(440px, 100%);
		padding: 18px;
		background: rgba(8, 6, 20, 0.88);
		border: 2px solid var(--dn-line);
		box-shadow: 8px 8px 0 #000;
	}
	.logo {
		display: flex;
		flex-direction: column;
		align-items: center;
		line-height: 0.9;
	}
	.logo .d {
		font-family: var(--font-px);
		font-size: 64px;
		color: var(--dn-text);
		text-shadow:
			3px 3px 0 var(--dn-red),
			6px 6px 0 #000;
		letter-spacing: 2px;
	}
	.logo .l {
		font-family: var(--font-px);
		font-size: 34px;
		color: var(--dn-acid);
		letter-spacing: 8px;
		font-style: italic;
	}
	.tag {
		text-align: center;
		font-size: 10px;
		letter-spacing: 2px;
		color: var(--dn-mute);
		text-transform: uppercase;
	}
	.goal {
		margin: 0;
		font-size: 14px;
		line-height: 1.45;
		text-align: center;
	}
	.ctl {
		margin: 0;
		padding: 0;
		list-style: none;
		columns: 2;
		font-size: 11px;
		color: var(--dn-mute);
	}
	.ptitle {
		font-family: var(--font-px);
		font-size: 36px;
		text-align: center;
		color: var(--dn-acid);
	}
	.big,
	.small,
	.pbtn {
		min-height: var(--touch-target, 44px);
		padding: 6px 14px;
		background: var(--dn-acid);
		color: #000;
		border: 2px solid #000;
		box-shadow: 4px 4px 0 #000;
		font-family: var(--font-px);
		font-size: 24px;
		cursor: pointer;
	}
	.small {
		background: transparent;
		color: var(--dn-text);
		border-color: var(--dn-line);
		box-shadow: none;
		font-size: 19px;
	}
	.sl {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 11px;
		color: var(--dn-mute);
	}
	.sl input {
		width: 100%;
		min-height: 28px;
		--range-acc: var(--dn-acid);
	}
	.end {
		background: rgba(0, 0, 0, 0.6);
	}
	.ach {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 10px 22px 10px 12px;
		background: linear-gradient(180deg, #3a3a44, #121216);
		border: 2px solid #8a8a96;
		border-radius: 40px;
		box-shadow: 0 0 30px rgba(228, 255, 58, 0.35);
		animation: pop 0.6s cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}
	.trophy {
		display: grid;
		place-items: center;
		width: 54px;
		height: 54px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff8a0, #e4ff3a 45%, #6a7a10);
		color: #000;
		font-size: 30px;
	}
	.ah {
		font-family: var(--font-px);
		font-size: 18px;
		letter-spacing: 2px;
		color: var(--dn-acid);
	}
	.at {
		font-size: clamp(18px, 4vw, 30px);
		font-weight: 500;
		letter-spacing: 1px;
	}
	.sub {
		font-family: var(--font-px);
		font-size: clamp(16px, 3vw, 22px);
		color: var(--dn-pink);
		text-align: center;
	}
	.stats {
		display: grid;
		grid-template-columns: auto auto;
		gap: 3px 18px;
		margin: 6px 0;
		padding: 12px 16px;
		background: var(--dn-bg);
		border: 1px solid var(--dn-line);
		font-size: 13px;
	}
	.stats dt {
		color: var(--dn-mute);
	}
	.stats dd {
		margin: 0;
		color: var(--dn-acid);
		text-align: right;
	}
	.btns {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		justify-content: center;
	}
	.pad {
		position: absolute;
		right: 14px;
		bottom: 14px;
		display: flex;
		gap: 10px;
		align-items: flex-end;
	}
	.pbtn {
		width: 54px;
		padding: 0;
		font-size: 22px;
		background: var(--dn-bg);
		color: var(--dn-text);
		border-color: var(--dn-line);
	}
	.pbtn.e {
		width: 72px;
		height: 72px;
		border-radius: 50%;
		background: var(--dn-acid);
		color: #000;
		font-size: 34px;
	}
	.pbtn.e:disabled {
		opacity: 0.4;
	}
	@keyframes pop {
		from {
			transform: scale(0.3);
			opacity: 0;
		}
	}
	:global(:root[data-motion='reduced']) .ach {
		animation: none;
	}
	@media (hover: hover) {
		.big:hover,
		.small:hover {
			filter: brightness(1.15);
		}
	}
	@media (max-width: 640px) {
		.hud {
			top: 6px;
			left: 6px;
			padding: 5px 7px;
		}
		.k {
			min-width: 56px;
		}
		.task {
			top: auto;
			bottom: 96px;
			right: 6px;
			left: 6px;
			max-width: none;
			font-size: 11px;
		}
		.thought {
			bottom: auto;
			top: 40%;
		}
		.dlg {
			bottom: 6px;
		}
		.logo .d {
			font-size: 48px;
		}
		.toasts {
			top: 110px;
		}
	}
</style>
