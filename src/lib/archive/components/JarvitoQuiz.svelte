<!--
	jarvito — тест на айтишника (необязательный, можно перепройти). Окно в стиле архива (.card).
	Вопросы — content/jarvito/quiz.json; подсчёт и достижение — #lib/jarvito/quiz.ts.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { fmt, quiz } from '#lib/jarvito/data.ts';
	import { submit } from '#lib/jarvito/quiz.ts';
	import { jv } from '#lib/jarvito/say.svelte.ts';

	const total = quiz.questions.length;
	let i = $state(0);
	let answers = $state<number[]>([]);
	let result = $state<{ n: number; passed: boolean; text: string } | null>(null);
	let box = $state<HTMLDivElement>();

	const q = $derived(quiz.questions[i]);
	const wrong = $derived(result ? quiz.questions.map((x, k) => ({ ...x, k })).filter((x) => answers[x.k] !== x.ok) : []);

	function next() {
		if (answers[i] === undefined) return;
		if (i + 1 < total) i++;
		else result = submit(answers);
		box?.focus();
	}
	function again() {
		i = 0;
		answers = [];
		result = null;
	}
	const close = () => (jv.quiz = false);

	onMount(() => {
		box?.focus();
		const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
		window.addEventListener('keydown', esc);
		return () => window.removeEventListener('keydown', esc);
	});
</script>

<div class="back" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
	<div class="card quiz" role="dialog" aria-modal="true" aria-labelledby="jq-title" tabindex="-1" bind:this={box} data-testid="jarvito-quiz">
		<div class="card-strip">
			<span id="jq-title">jarvito · {quiz.title}</span>
			<button class="x" aria-label="закрыть тест" onclick={close}>×</button>
		</div>
		<div class="body">
			{#if !result}
				{#if i === 0 && answers[0] === undefined}<p class="intro">{quiz.intro}</p>{/if}
				<div class="count">{i + 1} / {total}</div>
				<p class="q" data-testid="jarvito-q">{q.q}</p>
				<div class="opts" role="radiogroup" aria-label={q.q}>
					{#each q.a as a, k (k)}
						<button class="a" role="radio" aria-checked={answers[i] === k} class:on={answers[i] === k} onclick={() => (answers[i] = k)}>{a}</button>
					{/each}
				</div>
				<button class="go" disabled={answers[i] === undefined} onclick={next} data-testid="jarvito-next">{i + 1 < total ? quiz.next : quiz.finish} →</button>
			{:else}
				<div class="score" data-testid="jarvito-score">{fmt(quiz.score, { score: result.n, total })}</div>
				<p class="verdict">{result.text}</p>
				{#if wrong.length}
					<div class="wrong">
						<div class="count">{quiz.wrongTitle}</div>
						{#each wrong as w (w.k)}
							<div class="w"><b>{w.q}</b><br />→ {w.a[w.ok]}<br /><span>{w.why}</span></div>
						{/each}
					</div>
				{/if}
				<div class="row">
					<button class="go" onclick={again} data-testid="jarvito-again">{quiz.again}</button>
					<button class="go alt" onclick={close}>{quiz.close}</button>
				</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.back {
		position: fixed;
		inset: 0;
		z-index: 300;
		display: grid;
		place-items: center;
		padding: 14px;
		background: rgba(0, 0, 0, 0.6);
	}
	.quiz {
		width: min(560px, 100%);
		max-height: calc(100dvh - 28px);
		display: flex;
		flex-direction: column;
		box-shadow: 8px 8px 0 var(--violet);
		outline: none;
	}
	.card-strip {
		text-transform: lowercase;
	}
	.x {
		width: 44px;
		height: 22px;
		background: transparent;
		border: 0;
		color: inherit;
		font-size: 18px;
	}
	.body {
		padding: 16px 18px 18px;
		overflow-y: auto;
		font-family: var(--font-mono);
		font-size: 15px;
		line-height: 1.45;
	}
	.intro,
	.verdict {
		margin: 0 0 12px;
		color: var(--acid);
	}
	.count {
		font-size: 12px;
		color: #8a8a8a;
		letter-spacing: 1px;
	}
	.q {
		margin: 4px 0 12px;
		font-size: 17px;
	}
	.opts {
		display: grid;
		gap: 8px;
	}
	.a,
	.go {
		min-height: 44px;
		padding: 8px 12px;
		background: transparent;
		color: var(--paper);
		border: 1px solid #3a3a3a;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.a.on {
		border-color: var(--acid);
		color: var(--acid);
	}
	.go {
		margin-top: 14px;
		border-color: var(--paper);
	}
	.go:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.go.alt {
		border-color: #3a3a3a;
	}
	.a:focus-visible,
	.go:focus-visible,
	.x:focus-visible {
		outline: 2px dashed var(--acid);
		outline-offset: 2px;
	}
	@media (hover: hover) {
		.a:hover,
		.go:not(:disabled):hover {
			background: var(--acid);
			color: var(--ink);
		}
	}
	.score {
		font-family: var(--font-px);
		font-size: 44px;
		line-height: 1;
		margin-bottom: 8px;
	}
	.wrong {
		display: grid;
		gap: 10px;
		margin-top: 6px;
	}
	.w {
		border-left: 2px solid var(--pink);
		padding-left: 10px;
		font-size: 14px;
	}
	.w span {
		color: #a8a8a8;
	}
	.row {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
	}
</style>
