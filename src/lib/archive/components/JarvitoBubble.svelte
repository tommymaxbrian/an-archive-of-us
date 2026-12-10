<!--
	jarvito — ФОНОВЫЙ ЧАТ (режим A) справа внизу, под радио. Важное (big) открывается окном по центру — JarvitoDialog;
	здесь от него остаётся свёрнутая строчка.
	Сообщение под радио (стоит на месте прежней шкалы DISCOVERED).
	2026-12-10: печатает по буквам не спеша; новое сообщение мигает рамкой и меткой NEW; сверху подпись — к какому событию
	реплика (about); пока по центру идёт важный диалог, здесь остаётся прошлая реплика чата (не дублируем текст диалога).
	Новое сообщение раскрывается само; обычное через несколько секунд сворачивается в строчку,
	с вариантами ответа — ждёт выбора. ≡ — история сообщений. Логика — #lib/jarvito/say.svelte.ts.
	На телефоне, если радио не видно на экране, раскрытое сообщение всплывает внизу экрана.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import { mem } from '#lib/jarvito/memory.svelte.ts';
	import { choose, collapse, expand, jv } from '#lib/jarvito/say.svelte.ts';

	let el = $state<HTMLDivElement>();
	let seen = $state(true);
	// в чате — текущая реплика, если она для чата; во время важного диалога — последняя реплика чата
	const live = $derived(!!jv.cur && !jv.cur.big);
	const cur = $derived(live ? jv.cur : jv.chat);
	const isOpen = $derived(live && jv.open);
	const showChoices = $derived(!!cur?.choices && !jv.answered && isOpen);
	// печать по буквам и мигание «новое»
	let typed = $state('');
	let fresh = $state(false);
	let lastId = 0;
	$effect(() => {
		const m = live && jv.open ? jv.cur : null;
		if (!m || m.id === lastId) return;
		lastId = m.id;
		fresh = true;
		const off = setTimeout(() => (fresh = false), 4000);
		if (prefersReducedMotion()) {
			typed = m.text;
			return () => clearTimeout(off);
		}
		let i = 0;
		typed = '';
		const iv = setInterval(() => {
			i++;
			typed = m.text.slice(0, i);
			if (i >= m.text.length) clearInterval(iv);
		}, 35);
		return () => {
			clearInterval(iv);
			clearTimeout(off);
			typed = m.text;
		};
	});
	const shown = $derived(cur && live && cur.id === lastId ? typed || '' : (cur?.text ?? ''));
	const typingNow = $derived(live && jv.open && !!cur && shown.length < cur.text.length);
	// на телефоне: раскрытое сообщение, а радио за пределами экрана → плашка внизу
	const float = $derived(isOpen && !seen && !mem.quiet); // «потише» — без всплывашек поверх экрана

	onMount(() => {
		if (typeof IntersectionObserver === 'undefined' || !el) return;
		const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.5 });
		io.observe(el);
		return () => io.disconnect();
	});
	// компьютер: радио прокручивается внутри своей колонки — новое сообщение прокручиваем в вид
	$effect(() => {
		if (isOpen && el && matchMedia('(min-width: 901px)').matches) el.scrollIntoView({ block: 'nearest' });
	});
</script>

<div class="jv" class:fresh bind:this={el} data-testid="jarvito" data-open={isOpen}>
	<div class="head">
		<span class="who"><span class="dot" class:live={isOpen} aria-hidden="true"></span>jarvito{#if mem.quiet}<span class="mute"> · тише</span>{/if}{#if fresh}<span class="newm">NEW</span>{/if}</span>
		<button class="ic" aria-label="история сообщений jarvito" data-testid="jarvito-log-btn" onclick={() => (jv.log = true)}>≡</button>
	</div>
	{#if cur}
		<div class="msg" class:float aria-live="polite" role="status">
			{#if isOpen}
				{#if cur.about}<div class="about" data-testid="jarvito-about">↳ {cur.about}</div>{/if}
				<p class="text" data-testid="jarvito-text" aria-label={cur.text}>{shown}{#if typingNow}<span class="cur" aria-hidden="true"></span>{/if}</p>
				{#if showChoices && !typingNow}
					<div class="ch">
						{#each cur.choices ?? [] as c, i (i)}
							<button class="opt-j" onclick={() => choose(i)}>&gt; {c.label.toLowerCase()}</button>
						{/each}
					</div>
				{:else if !showChoices}
					<button class="fold" aria-label="свернуть сообщение" onclick={collapse}>свернуть</button>
				{/if}
			{:else}
				<button class="line" aria-label="развернуть сообщение jarvito" disabled={!live} onclick={expand}>{cur.about ? cur.about + ' · ' : ''}{cur.text}</button>
			{/if}
		</div>
	{:else}
		<p class="idle">…</p>
	{/if}
</div>

<style>
	.jv {
		--jv-acc: var(--violet);
		/* растёт под текст и варианты ответа (колонка радио прокручивается), не сжимается */
		flex: 1 0 auto;
		min-height: 120px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		border: 1px solid var(--line);
		padding: 8px 10px 10px;
		font-family: var(--font-mono);
		font-size: 13px;
		line-height: 1.45;
		color: var(--text);
	}
	/* новое сообщение — рамка мигает, рядом с именем метка NEW */
	.jv.fresh {
		animation: ping 0.5s steps(2) 4;
		border-color: var(--jv-acc);
	}
	@keyframes ping {
		50% {
			box-shadow: 0 0 0 2px var(--jv-acc), 0 0 14px var(--jv-acc);
		}
	}
	:global(:root[data-motion='reduced']) .jv.fresh {
		animation: none;
	}
	.newm {
		margin-left: 8px;
		padding: 0 4px;
		background: var(--jv-acc);
		color: #fff;
		font-size: 10px;
	}
	.about {
		font-size: 11px;
		letter-spacing: 0.5px;
		color: var(--jv-acc);
		text-transform: uppercase;
	}
	.cur {
		display: inline-block;
		width: 0.5em;
		height: 1em;
		margin-left: 1px;
		vertical-align: -0.15em;
		background: var(--text);
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.who {
		font-size: 12px;
		letter-spacing: 1px;
		color: var(--dim);
	}
	.mute {
		color: var(--dim);
	}
	.dot {
		display: inline-block;
		width: 7px;
		height: 7px;
		margin-right: 6px;
		background: var(--dim);
		vertical-align: 1px;
	}
	.dot.live {
		background: var(--jv-acc);
		box-shadow: 0 0 6px var(--jv-acc);
	}
	.ic {
		width: 44px;
		height: 32px;
		margin-right: -6px;
		background: transparent;
		border: 0;
		color: var(--text);
		font-size: 18px;
		cursor: pointer;
	}
	.msg {
		animation: pop 0.22s steps(3) both;
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	:global(:root[data-motion='reduced']) .msg {
		animation: none;
	}
	.text {
		margin: 0;
		border-left: 2px solid var(--jv-acc);
		padding-left: 9px;
		white-space: pre-wrap;
	}
	.ch {
		display: grid;
		gap: 5px;
		margin-top: 8px;
	}
	.opt-j {
		min-height: 38px;
		padding: 4px 10px;
		background: transparent;
		color: var(--text);
		border: 1px solid var(--line);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.fold {
		margin-top: 4px;
		min-height: 28px;
		padding: 0;
		background: transparent;
		border: 0;
		color: var(--dim);
		font: inherit;
		font-size: 11px;
		cursor: pointer;
	}
	.line {
		width: 100%;
		min-height: 36px;
		padding: 0 0 0 9px;
		background: transparent;
		border: 0;
		border-left: 2px solid var(--line);
		color: var(--dim);
		font: inherit;
		text-align: left;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		cursor: pointer;
	}
	.idle {
		margin: 0;
		color: var(--dim);
	}
	.ic:focus-visible,
	.opt-j:focus-visible,
	.fold:focus-visible,
	.line:focus-visible {
		outline: 2px dashed var(--acid);
		outline-offset: 2px;
	}
	@media (hover: hover) {
		.opt-j:hover {
			background: var(--jv-acc);
			border-color: var(--jv-acc);
			color: #fff;
		}
		.line:hover {
			color: var(--text);
		}
	}
	/* телефон: радио не видно — раскрытое сообщение всплывает внизу */
	@media (max-width: 900px) {
	.msg.float {
		position: fixed;
		left: 10px;
		right: 10px;
		bottom: 10px;
		z-index: 125;
		padding: 10px 12px;
		background: #08080b;
		color: #e8e8e8;
		border: 1px solid var(--jv-acc);
		box-shadow: 4px 4px 0 var(--jv-acc);
		font-size: 14px;
	}
	.msg.float::before {
		content: 'jarvito';
		display: block;
		margin-bottom: 4px;
		font-size: 11px;
		letter-spacing: 1px;
		color: #8a8a8a;
	}
	.msg.float .fold {
		min-height: 44px;
	}
	.msg.float .opt-j {
		min-height: 44px;
		color: #e8e8e8;
	}
	}
</style>
