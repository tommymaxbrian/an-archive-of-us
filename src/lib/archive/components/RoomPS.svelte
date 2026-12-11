<!--
	ПЛОЙКА в панораме комнаты: окно с мини-играми (движки engines/match3.ts, bugs.ts, kombat.ts)
	и DIA NOCHE: LAST CALL — 3D-бар на весь экран (#lib/games/dia-noche/DiaNoche.svelte),
	THE MIND MAZE — пиксельная RPG на весь экран (#lib/games/mind-maze/MindMaze.svelte).
	← GAMES — выбрать другую игру, ✕ ROOM — обратно в комнату. Подписи — content/archive/room.json.
-->
<script lang="ts">
	import room from '#content/archive/room.json';
	import Engine from './Engine.svelte';
	import { grant, ui } from '../state.svelte.ts';
	import DiaNoche from '#lib/games/dia-noche/DiaNoche.svelte';
	import MindMaze from '#lib/games/mind-maze/MindMaze.svelte';

	type Id = 'match3' | 'bugs' | 'kombat' | 'dianoche' | 'mindmaze';
	const list = room.ps.list as { id: Id; title: string; sub: string; hint: string }[];
	// обложки игр — чистый CSS, без картинок
	const art: Record<Id, string> = {
		match3:
			'radial-gradient(circle at 20% 30%,#ff3ea5 0 9px,transparent 10px),radial-gradient(circle at 50% 30%,#ff3ea5 0 9px,transparent 10px),radial-gradient(circle at 80% 30%,#ff3ea5 0 9px,transparent 10px),radial-gradient(circle at 20% 72%,#3ef0ff 0 9px,transparent 10px),radial-gradient(circle at 50% 72%,#e4ff3a 0 9px,transparent 10px),radial-gradient(circle at 80% 72%,#7b5cff 0 9px,transparent 10px),#1a1030',
		bugs: 'radial-gradient(circle at 50% 80%,#ffd84a 0 12px,transparent 13px),radial-gradient(ellipse at 25% 25%,#8a2b1c 0 8px,transparent 9px),radial-gradient(ellipse at 60% 18%,#8a2b1c 0 8px,transparent 9px),radial-gradient(ellipse at 80% 40%,#8a2b1c 0 8px,transparent 9px),linear-gradient(#0d1a2a,#1d2c44)',
		dianoche:
			'radial-gradient(circle at 50% 38%,#d0141c 0 18px,transparent 19px),linear-gradient(180deg,transparent 52%,#111 52% 54%,transparent 54%),repeating-linear-gradient(180deg,#c4121c 0 6px,transparent 6px 14px) 0 0/100% 14px no-repeat,linear-gradient(180deg,#2a0a12,#0d0b22)',
		mindmaze:
			'linear-gradient(90deg,transparent 46%,#fff 46% 54%,transparent 54%) 50% 30%/26px 30px no-repeat,linear-gradient(transparent 40%,#2f9a55 40% 62%,transparent 62%) 50% 30%/26px 30px no-repeat,repeating-linear-gradient(90deg,#262840 0 14px,#14152a 14px 16px) 0 0/100% 38% no-repeat,linear-gradient(180deg,#14152a 38%,#05050a)',
		kombat: 'linear-gradient(90deg,transparent 22%,#e4ff3a 22% 30%,transparent 30% 70%,#ff3ea5 70% 78%,transparent 78%) 0 40%/100% 50% no-repeat,linear-gradient(180deg,#2a1030 0 70%,#3b2016 70%)'
	};
	let game = $state<Id | null>(null);
	const cur = $derived(list.find((g) => g.id === game));
	const back = () => (game ? (game = null) : (ui.roomApp = ''));
	// победы в мини-играх приставки (движки шлют событие archive:game с именем события архива)
	$effect(() => {
		const on = (e: Event) => grant((e as CustomEvent<string>).detail);
		document.addEventListener('archive:game', on);
		return () => document.removeEventListener('archive:game', on);
	});
</script>

<div class="room-app" role="dialog" aria-modal="true" aria-label={room.ps.title} data-testid="room-ps">
	<div class="win">
		<div class="head">
			<button class="pxbtn" onclick={back}>{game ? room.ps.games : room.ps.exit}</button>
			<span class="title">{room.ps.title}</span>
			{#if game}<button class="pxbtn" onclick={() => (ui.roomApp = '')}>{room.ps.exit}</button>{/if}
		</div>
		{#if !cur}
			<div class="games">
				{#each list as g (g.id)}
					<button class="card" data-game={g.id} onclick={() => (game = g.id)}>
						<div class="art" style="background: {art[g.id]}"></div>
						<span class="t">{g.title}</span>
						<span class="s">{g.sub}</span>
					</button>
				{/each}
			</div>
		{:else if cur.id === 'dianoche'}
			<DiaNoche onexit={() => (game = null)} />
		{:else if cur.id === 'mindmaze'}
			<MindMaze onexit={() => (game = null)} />
		{:else}
			<div class="stage">
				{#key cur.id}
					<Engine kind={cur.id} label="{cur.title}: {cur.hint}" style="width: 100%; height: 100%; image-rendering: pixelated; touch-action: none" />
				{/key}
			</div>
			<div class="hint">{cur.hint}</div>
		{/if}
	</div>
</div>

<style>
	.room-app {
		/* fixed, а не absolute: на телефоне стол — длинная прокручиваемая страница, окно должно быть по центру экрана */
		position: fixed;
		inset: 0;
		z-index: 120;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 12px;
		background: rgba(5, 5, 8, 0.72);
		backdrop-filter: blur(3px);
		font-family: var(--font-px);
		color: #d8dcff;
	}
	.win {
		display: flex;
		flex-direction: column;
		gap: 10px;
		width: min(980px, 100%);
		height: min(720px, 100%);
		padding: 12px;
		background: #07081a;
		border: 3px solid #3b4170;
		box-shadow: 8px 8px 0 #000;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.title {
		flex: 1;
		font-size: 26px;
		letter-spacing: 2px;
		color: #e4ff3a;
		text-align: center;
	}
	.games {
		flex: 1;
		/* без min-height: 0 список не сжимается в окне и не прокручивается */
		min-height: 0;
		display: flex;
		flex-wrap: wrap;
		/* safe: если игры не влезают, список начинается сверху и прокручивается
		   (просто center уводил верхние карточки за край окна — на них нельзя было нажать) */
		align-content: safe center;
		justify-content: safe center;
		gap: 18px;
		overflow-y: auto;
	}
	.card {
		width: 250px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 10px;
		background: #0d0f1c;
		border: 3px solid #3b4170;
		color: #d8dcff;
		font-family: var(--font-px);
		text-align: left;
		cursor: pointer;
	}
	.art {
		height: 120px;
		image-rendering: pixelated;
	}
	.t {
		font-size: 28px;
		line-height: 1;
	}
	.s {
		font-size: 17px;
		color: #7d84b8;
	}
	.stage {
		flex: 1;
		min-height: 0;
		border: 3px solid #3b4170;
		background: #000;
	}
	.hint {
		font-size: 16px;
		color: #7d84b8;
		text-align: center;
	}
	.pxbtn {
		min-height: var(--touch-target, 44px);
		padding: 4px 14px;
		background: transparent;
		color: #d8dcff;
		border: 2px solid #3b4170;
		font-family: var(--font-px);
		font-size: 20px;
		cursor: pointer;
	}
	.card:focus-visible,
	.pxbtn:focus-visible {
		outline: 2px solid #e4ff3a;
		outline-offset: 2px;
	}
	@media (hover: hover) {
		.card:hover,
		.pxbtn:hover {
			border-color: #e4ff3a;
		}
	}
	@media (max-width: 560px) {
		.title {
			font-size: 18px;
		}
		.room-app {
			padding: 4px;
		}
		.win {
			padding: 6px;
		}
	}
</style>
