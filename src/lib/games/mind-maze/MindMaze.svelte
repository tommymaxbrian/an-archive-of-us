<!--
	THE MIND MAZE — экран игры: холст движка (engines/mindmaze через Engine) в рамке 4:3 и интерфейс вокруг:
	титул (начать / продолжить с акта / награды), пауза (громкость музыки и звуков, заново, в архив),
	финальное окно архива (артефакты и достижение появляются по очереди — шаги mm.reveal задаёт движок),
	кнопки после финала, крестовина и кнопка действия на телефоне.
	Все реплики игры рисуются в окнах на холсте; здесь только меню. Тексты — content/games/mind-maze/texts.json.
-->
<script lang="ts">
	import T from '#content/games/mind-maze/texts.json';
	import Engine from '#lib/archive/components/Engine.svelte';
	import { coarse } from '#lib/archive/engines/helpers.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';
	import { achievementImg, artifactImg } from '#lib/archive/data.ts';
	import { media } from '#lib/utils/media.ts';
	import { settings } from '#lib/storage/settings.svelte.ts';
	import { bridge, mm } from './store.svelte.ts';

	let { onexit }: { onexit?: () => void } = $props();

	const touch = coarse();
	// картинки финального окна — те же, что в архиве
	const tapeImg = media('media/artifacts/tape_trickster.png');
	const jokerImg = artifactImg('sticker');
	const achImg = achievementImg('trickster');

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

		{#if mm.screen === 'reveal' || mm.screen === 'done' || mm.screen === 'awards' || (mm.screen === 'pause' && mm.reveal > 0)}
			<div class="reveal" data-testid="mm-reveal" data-step={mm.reveal}>
				<section class="rwin" aria-live="polite">
					<header class="rbar"><span>C:\US\ARCHIVE\NEW</span><span class="rec">● REC</span></header>
					<h3>{T.gifts.head}</h3>
					<div class="ritems">
						{#if mm.reveal >= 1}
							<figure class="rit" data-testid="mm-reveal-tape">
								<img src={tapeImg} alt="" />
								<figcaption><b>{T.gifts.tape.name}</b><span>{T.gifts.tape.desc}</span><i>{T.gifts.where.tape}</i></figcaption>
							</figure>
						{/if}
						{#if mm.reveal >= 2}
							<figure class="rit" data-testid="mm-reveal-joker">
								<img src={jokerImg} alt="" />
								<figcaption><b>{T.gifts.joker.name}</b><span>{T.gifts.joker.desc}</span><i>{T.gifts.where.joker}</i></figcaption>
							</figure>
						{/if}
					</div>
					{#if mm.reveal >= 3}
						<h3 class="rach">{T.gifts.achHead}</h3>
						<div class="rbadge" data-testid="mm-reveal-ach">
							<img src={achImg} alt="" />
							<div><small>{T.awards.unlocked}</small><b>{T.awards.title}</b><span>{T.awards.desc}</span><i>{T.awards.where}</i></div>
						</div>
					{/if}
				</section>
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
		z-index: 3; /* поверх финального окна, если пауза нажата во время него */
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
	/* финальное окно — в стиле окон архива: тёмное, моноширинный шрифт, кислотный акцент; предметы выезжают по очереди */
	.reveal {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 4% 4% 12%;
		background: rgba(0, 0, 0, 0.6);
	}
	.rwin {
		width: min(560px, 100%);
		max-height: 100%;
		overflow: auto;
		background: #0b0b0b;
		border: 1px solid #3a3a3a;
		box-shadow: 0 0 0 1px #000, 0 14px 40px rgba(0, 0, 0, 0.6);
		padding: 0 16px 14px;
		animation: rin var(--dur-slow) var(--ease-out) both;
	}
	.rbar {
		display: flex;
		justify-content: space-between;
		margin: 0 -16px 10px;
		padding: 4px 10px;
		background: var(--acid);
		color: #050505;
		font-family: var(--font-px);
		font-size: 15px;
		letter-spacing: 0.08em;
	}
	.rec {
		color: #b8001e;
	}
	.rwin h3 {
		margin: 6px 0 8px;
		font-family: var(--font-px);
		font-weight: 400;
		font-size: 18px;
		letter-spacing: 0.14em;
		color: var(--acid);
	}
	.ritems {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		min-height: 150px;
	}
	.rit,
	.rbadge {
		margin: 0;
		display: flex;
		gap: 10px;
		align-items: center;
		padding: 8px;
		border: 1px dashed #444;
		animation: rin var(--dur-slow) var(--ease-out) both;
	}
	.rit {
		flex-direction: column;
		text-align: center;
	}
	.rit img {
		width: 100%;
		max-width: 150px;
		height: 86px;
		object-fit: contain;
	}
	.rbadge img {
		width: 76px;
		height: 76px;
		flex: none;
	}
	figcaption,
	.rbadge div {
		display: flex;
		flex-direction: column;
		gap: 3px;
		font-size: 12px;
		line-height: 1.35;
		color: #cfcfcf;
	}
	figcaption b,
	.rbadge b {
		font-size: 14px;
		letter-spacing: 0.08em;
		color: #fff;
	}
	.rbadge small {
		font-size: 11px;
		letter-spacing: 0.1em;
		color: var(--pink);
	}
	figcaption i,
	.rbadge i {
		font-style: normal;
		font-size: 11px;
		color: var(--cyan);
	}
	@keyframes rin {
		from {
			opacity: 0;
			transform: translateY(14px) scale(0.97);
		}
	}
	:global(:root[data-motion='reduced']) .rwin,
	:global(:root[data-motion='reduced']) .rit,
	:global(:root[data-motion='reduced']) .rbadge {
		animation: none;
	}
	@media (max-width: 520px) {
		.ritems {
			grid-template-columns: 1fr;
		}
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
