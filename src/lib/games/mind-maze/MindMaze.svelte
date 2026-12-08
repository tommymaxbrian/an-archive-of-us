<!--
	THE MIND MAZE — экран игры: холст движка (engines/mindmaze через Engine) в рамке 4:3 и интерфейс вокруг:
	титул (начать / продолжить с акта / награды), пауза (громкость музыки и звуков, заново, в архив),
	кнопки после финала, крестовина и кнопка действия на телефоне.
	Все реплики игры рисуются в окнах на холсте; здесь только меню. Тексты — content/games/mind-maze/texts.json.
-->
<script lang="ts">
	import T from '#content/games/mind-maze/texts.json';
	import Engine from '#lib/archive/components/Engine.svelte';
	import { coarse } from '#lib/archive/engines/helpers.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';
	import { settings } from '#lib/storage/settings.svelte.ts';
	import { bridge, mm } from './store.svelte.ts';

	let { onexit }: { onexit?: () => void } = $props();

	const touch = coarse();

	$effect(() => {
		mm.screen = 'title';
		mm.hint = false;
		return () => {
			bridge.stop();
			mm.screen = 'title';
		};
	});

	const canContinue = $derived(mm.save.act > 1 && !mm.save.done);

	function start(n: number) {
		audio.sfx('click');
		bridge.start(n);
	}
	function exit() {
		bridge.stop();
		audio.stopMusic(500);
		onexit?.();
	}
	function resume() {
		bridge.resume();
	}
	function restart() {
		bridge.start(1);
	}
	function awards() {
		bridge.awards();
	}
	function back() {
		mm.screen = 'title';
		bridge.stop();
	}
	function onkey(e: KeyboardEvent) {
		// клавиши, пока фокус на кнопках меню (Esc с холста уже обработал движок — то же нажатие не должно снять паузу)
		if (e.target instanceof HTMLCanvasElement) return;
		if (e.key === 'Escape' && mm.screen === 'pause') {
			e.preventDefault();
			resume();
		}
	}
	// крестовина: нажатие держится, пока палец на кнопке
	type Key = 'up' | 'down' | 'left' | 'right';
	const press = (key: Key, on: boolean) => (e: PointerEvent) => {
		e.preventDefault();
		bridge.vk[key] = on;
	};
	const pct = (v: number) => Math.round(v * 100);
</script>

<svelte:window onkeydown={onkey} />

<div class="mm" class:touch role="application" aria-label={T.ui.title} data-testid="mindmaze">
	<div class="stage">
		<Engine kind="mindmaze" label="THE MIND MAZE — пиксельная игра: героиня в лабиринте разума" style="width:100%;height:100%;display:block;image-rendering:pixelated;touch-action:none;outline:none" />

		{#if mm.screen === 'title'}
			<div class="over title">
				<h1>{T.ui.title}</h1>
				<div class="menu">
					<button class="opt" data-testid="mm-start" disabled={!mm.ready} onclick={() => start(1)}>{T.ui.start}</button>
					{#if canContinue}<button class="opt" data-testid="mm-continue" onclick={() => start(mm.save.act)}>{T.ui.continue.replace('{n}', String(mm.save.act).padStart(2, '0'))}</button>{/if}
					{#if mm.save.done}<button class="opt" data-testid="mm-awards" onclick={awards}>{T.ui.awards}</button>{/if}
					<button class="opt" onclick={exit}>{T.ui.exit}</button>
				</div>
				<p class="keys">{touch ? T.ui.controlsTouch : T.ui.controls}</p>
			</div>
		{/if}

		{#if mm.screen === 'pause'}
			<div class="over pause" data-testid="mm-pause">
				<h2>{T.ui.paused}</h2>
				<label class="vol">
					<span>{T.ui.music}</span>
					<input type="range" min="0" max="1" step="0.05" value={settings.musicVolume} oninput={(e) => audio.setMusicVolume(Number(e.currentTarget.value))} />
					<b>{pct(settings.musicVolume)}</b>
				</label>
				<label class="vol">
					<span>{T.ui.sounds}</span>
					<input type="range" min="0" max="1" step="0.05" value={settings.sfxVolume} oninput={(e) => audio.setSfxVolume(Number(e.currentTarget.value))} />
					<b>{pct(settings.sfxVolume)}</b>
				</label>
				<div class="menu">
					<button class="opt" onclick={resume}>{T.ui.resume}</button>
					<button class="opt" onclick={restart}>{T.ui.restart}</button>
					<button class="opt" onclick={exit}>{T.ui.exit}</button>
				</div>
			</div>
		{/if}

		{#if mm.screen === 'done' || mm.screen === 'awards'}
			<div class="after" data-testid="mm-done">
				{#if mm.screen === 'done'}<button class="opt" onclick={restart}>{T.ui.again}</button>{:else}<button class="opt" onclick={back}>{T.ui.back}</button>{/if}
				<button class="opt" onclick={exit}>{T.ui.exit}</button>
			</div>
		{/if}

		{#if mm.screen === 'play'}
			<button class="pz" aria-label={T.ui.paused} onclick={() => bridge.pause()}>❚❚</button>
			{#if mm.hint}<p class="hint">{touch ? T.ui.controlsTouch : T.ui.controls}</p>{/if}
		{/if}
	</div>

	{#if touch && mm.screen === 'play'}
		<div class="pad" aria-hidden="true">
			{#each [['up', '▲'], ['left', '◀'], ['right', '▶'], ['down', '▼']] as [key, sym] (key)}
				<button
					class="d {key}"
					tabindex="-1"
					onpointerdown={press(key as Key, true)}
					onpointerup={press(key as Key, false)}
					onpointercancel={press(key as Key, false)}
					onpointerleave={press(key as Key, false)}>{sym}</button
				>
			{/each}
		</div>
		<button class="act" aria-label="действие" onpointerdown={(e) => (e.preventDefault(), bridge.action())}>●</button>
		<button class="act jmp" aria-label={T.ui.jump} onpointerdown={(e) => (e.preventDefault(), bridge.jump())}>⤒</button>
	{/if}

	<p class="sr" aria-live="polite">{mm.line}</p>
</div>

<style>
	/* своя палитра сцены: классические RPG-окна — чёрное, белая рамка, жёлтое выделение */
	.mm {
		--mm-ink: #ffffff;
		--mm-sel: #ffd84a;
		--mm-dim: #8f8aa8;
		--mm-line: #ffffff;
		position: fixed;
		inset: 0;
		z-index: 400;
		background: #000;
		color: var(--mm-ink);
		font-family: var(--font-mono);
		display: flex;
		align-items: center;
		justify-content: center;
		user-select: none;
		overflow: hidden;
	}
	.stage {
		position: relative;
		width: min(100vw, calc(100dvh * 4 / 3));
		aspect-ratio: 4 / 3;
	}
	.over {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 14px;
		padding: 16px;
		text-align: center;
	}
	.title {
		background: linear-gradient(180deg, rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.7));
	}
	h1 {
		margin: 0 0 8px;
		font-family: var(--font-dot);
		font-weight: 900;
		font-size: clamp(30px, 8vw, 64px);
		letter-spacing: 0.06em;
		color: #fff;
		text-shadow: 4px 4px 0 #3b2a78;
	}
	h2 {
		margin: 0;
		font-size: 22px;
		letter-spacing: 0.2em;
	}
	.pause {
		background: rgba(0, 0, 0, 0.82);
	}
	.menu {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: min(300px, 80%);
	}
	.opt {
		min-height: var(--touch-target, 44px);
		padding: 8px 18px;
		background: #000;
		color: var(--mm-ink);
		border: 4px solid var(--mm-line);
		font-family: var(--font-mono);
		font-weight: 500;
		font-size: 16px;
		letter-spacing: 0.08em;
		cursor: pointer;
	}
	.opt:disabled {
		opacity: 0.4;
	}
	.opt:focus-visible {
		outline: 3px solid var(--mm-sel);
		outline-offset: 2px;
		color: var(--mm-sel);
	}
	@media (hover: hover) {
		.opt:hover:not(:disabled) {
			color: var(--mm-sel);
			border-color: var(--mm-sel);
		}
	}
	.keys,
	.hint {
		margin: 0;
		font-size: 12px;
		color: var(--mm-dim);
		letter-spacing: 0.06em;
	}
	.hint {
		position: absolute;
		left: 50%;
		bottom: 3%;
		transform: translateX(-50%);
		width: max-content;
		max-width: 92%;
		padding: 6px 12px;
		background: rgba(0, 0, 0, 0.8);
		border: 2px solid var(--mm-dim);
		color: #fff;
		pointer-events: none;
	}
	.vol {
		display: grid;
		grid-template-columns: 90px minmax(120px, 220px) 36px;
		align-items: center;
		gap: 10px;
		font-size: 14px;
		letter-spacing: 0.1em;
	}
	.vol input {
		accent-color: var(--mm-sel);
		min-height: 32px;
	}
	.after {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.5%;
		display: flex;
		justify-content: center;
		gap: 10px;
	}
	.after .opt {
		font-size: 13px;
		padding: 4px 14px;
		border-width: 3px;
	}
	.pz {
		position: absolute;
		top: 8px;
		right: 8px;
		width: 40px;
		height: 40px;
		background: rgba(0, 0, 0, 0.6);
		color: #fff;
		border: 2px solid rgba(255, 255, 255, 0.5);
		font-size: 14px;
		cursor: pointer;
	}
	.pz:focus-visible {
		outline: 2px solid var(--mm-sel);
	}
	/* телефон: крестовина слева, кнопка действия справа; в портрете — под картинкой */
	.pad {
		position: absolute;
		left: 16px;
		bottom: 16px;
		width: 150px;
		height: 150px;
		display: grid;
		grid-template: repeat(3, 1fr) / repeat(3, 1fr);
		touch-action: none;
	}
	.d,
	.act {
		background: rgba(255, 255, 255, 0.12);
		border: 2px solid rgba(255, 255, 255, 0.55);
		color: #fff;
		font-size: 16px;
		touch-action: none;
	}
	.d.up {
		grid-area: 1 / 2;
	}
	.d.left {
		grid-area: 2 / 1;
	}
	.d.right {
		grid-area: 2 / 3;
	}
	.d.down {
		grid-area: 3 / 2;
	}
	.act {
		position: absolute;
		right: 24px;
		bottom: 40px;
		width: 76px;
		height: 76px;
		border-radius: 50%;
		font-size: 26px;
	}
	/* прыжок — левее и выше кнопки действия, под большой палец */
	.act.jmp {
		right: 108px;
		bottom: 24px;
		width: 64px;
		height: 64px;
		font-size: 24px;
	}
	@media (orientation: portrait) {
		.mm.touch {
			align-items: flex-start;
			padding-top: 10px;
		}
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
