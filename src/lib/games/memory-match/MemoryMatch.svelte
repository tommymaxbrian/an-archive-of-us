<!--
	ДЕМО-ИГРА «найди пару». Образец того, как устроена мини-игра:
	принимает GameProps, вызывает onComplete при победе, onExit при выходе.
	Позже карточки можно заменить на ваши фотографии.
-->
<script lang="ts">
	import type { GameProps } from '../types';
	import { audio } from '#lib/audio/audio.svelte.ts';

	let { onComplete, onExit }: GameProps = $props();

	const symbols = ['☾', '✦', '♫', '✉', '☂', '✿'];

	interface Card {
		key: number;
		symbol: string;
		open: boolean;
		matched: boolean;
	}

	function shuffle<T>(arr: T[]): T[] {
		const a = [...arr];
		for (let i = a.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[a[i], a[j]] = [a[j], a[i]];
		}
		return a;
	}

	function newDeck(): Card[] {
		return shuffle([...symbols, ...symbols]).map((symbol, key) => ({ key, symbol, open: false, matched: false }));
	}

	let cards = $state<Card[]>(newDeck());
	let moves = $state(0);
	let busy = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const won = $derived(cards.every((c) => c.matched));

	function flip(card: Card) {
		if (busy || card.open || card.matched) return;
		card.open = true;
		audio.sfx('click');
		const open = cards.filter((c) => c.open && !c.matched);
		if (open.length < 2) return;
		moves++;
		if (open[0].symbol === open[1].symbol) {
			open.forEach((c) => (c.matched = true));
			audio.sfx('collect');
			if (cards.every((c) => c.matched)) onComplete?.({ score: moves });
		} else {
			busy = true;
			timer = setTimeout(() => {
				open.forEach((c) => (c.open = false));
				busy = false;
			}, 700);
		}
	}

	function restart() {
		clearTimeout(timer);
		busy = false;
		cards = newDeck();
		moves = 0;
	}

	// очистка таймера, если игру закрыли посреди хода
	$effect(() => () => clearTimeout(timer));
</script>

<div class="mm">
	<header>
		<span class="label">memory match · moves {moves}</span>
		<span class="actions">
			<button type="button" onclick={restart}>restart</button>
			<button type="button" onclick={() => onExit?.()}>close ✕</button>
		</span>
	</header>

	<div class="grid" role="grid" aria-label="memory cards">
		{#each cards as card (card.key)}
			<button
				type="button"
				class="card"
				class:open={card.open || card.matched}
				class:matched={card.matched}
				aria-label={card.open || card.matched ? card.symbol : 'hidden card'}
				onclick={() => flip(card)}
			>
				<span>{card.open || card.matched ? card.symbol : ''}</span>
			</button>
		{/each}
	</div>

	{#if won}
		<p class="hand" role="status">All pairs found in {moves} moves.</p>
	{/if}
</div>

<style>
	.mm {
		display: grid;
		gap: var(--space-4);
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
	header button {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		background: none;
		border: var(--border-thin);
		padding: var(--space-1) var(--space-2);
		min-height: 32px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: var(--space-2);
		max-width: 24rem;
	}
	.card {
		aspect-ratio: 3 / 4;
		border: var(--border-window);
		background: var(--forest);
		color: var(--paper);
		font-size: var(--text-xl);
		display: grid;
		place-items: center;
		transition:
			background var(--dur-fast) var(--ease-out),
			transform var(--dur-fast) var(--ease-paper);
	}
	.card.open {
		background: var(--paper);
		color: var(--forest);
		transform: rotate(-1deg);
	}
	.card.matched {
		background: var(--dust);
	}
</style>
