<!--
	Мультсцена в стиле бумажной перекладки: неподвижная «камера», комната, персонажи, реплики.
	Сцена рисуется в своих единицах 1600×900 и целиком масштабируется под место, которое ей дали
	(на узком экране — показывается средняя часть, scene.focus). Анимация — один GSAP-таймлайн по кругу.
	При «меньше движения» показывается один неподвижный кадр (scene.still).
	Использование: <CartoonScene id="party" /> (сцены: party, beach, bar, bikes — см. data.ts)
-->
<script lang="ts">
	import { motionOK, gsap } from '#lib/animations/gsap.ts';
	import { cast, scenes, STAGE } from './data.ts';
	import { buildTimeline } from './timeline.ts';
	import Actor from './Actor.svelte';
	import { rooms } from './rooms/index.ts';

	let { id }: { id: string } = $props();

	const sc = $derived(scenes[id]);
	// реплики каждого персонажа (номер = номер строки сценария, по нему таймлайн их находит)
	const linesOf = (who: string) =>
		sc.script.flatMap((c, i) =>
			c.who === who && (c.do === 'say' || c.do === 'laugh' || c.do === 'shout') && c.text ? [{ i, text: c.text, shout: c.do === 'shout' }] : []
		);
	const Room = $derived(rooms[sc.room]);
	const sfx = $derived(sc.script.flatMap((c, i) => (c.do === 'sfx' ? [{ i, text: c.text ?? '', x: c.x ?? 800, y: c.y ?? 800 }] : [])));

	let wrap: HTMLDivElement;
	let stage: HTMLDivElement;
	let fit = $state({ k: 0, x: 0, y: 0 });

	// масштаб: вся сцена, если места хватает; на узком (портретном) — только полоса focus по ширине
	$effect(() => {
		const ro = new ResizeObserver(() => {
			const W = wrap.clientWidth;
			const H = wrap.clientHeight;
			if (!W || !H) return;
			const [f0, f1] = sc.focus;
			const portrait = W / H < 1.2;
			const k = portrait ? Math.min(W / (f1 - f0), H / STAGE.h) : Math.min(W / STAGE.w, H / STAGE.h);
			const cx = portrait ? (f0 + f1) / 2 : STAGE.w / 2;
			fit = { k, x: W / 2 - cx * k, y: (H - STAGE.h * k) / 2 };
		});
		ro.observe(wrap);
		return () => ro.disconnect();
	});

	// таймлайн создаётся после того, как разметка сцены появилась; при уходе со сцены — убирается
	$effect(() => {
		const tl = buildTimeline(stage, sc);
		if (motionOK()) tl.play(0);
		else tl.pause(sc.still);
		const onVis = () => (document.hidden ? tl.pause() : motionOK() && tl.play());
		document.addEventListener('visibilitychange', onVis);
		return () => {
			document.removeEventListener('visibilitychange', onVis);
			tl.kill();
			gsap.set(stage.querySelectorAll('[data-actor], [data-actor] *, [data-prop], [data-sfx]'), { clearProps: 'all' });
		};
	});
</script>

<div class="cartoon" bind:this={wrap} role="img" aria-label={sc.label} data-cartoon={id}>
	<div class="stage" bind:this={stage} style="transform: translate({fit.x}px, {fit.y}px) scale({fit.k}); visibility: {fit.k ? 'visible' : 'hidden'}">
		{#if Room}<div class="layer" style="z-index: 1"><Room layer="back" /></div>{/if}
		{#each sc.actors as a (a.id)}
			{#if cast[a.id]}<Actor {a} c={cast[a.id]} lines={linesOf(a.id)} />{/if}
		{/each}
		{#if Room}<div class="layer" style="z-index: 4"><Room layer="front" /></div>{/if}

		<!-- упавшая банка (выпадает из руки по сценарию) -->
		<svg class="dropcan" data-prop="dropcan" data-hidden viewBox="0 0 46 80" aria-hidden="true">
			<path d="M5 6 Q23 0 41 6 L41 74 Q23 80 5 74Z" fill="#5B8FD9" stroke="#161616" stroke-width="5" />
			<path d="M5 30 L41 30 L41 46 L5 46Z" fill="#F4F1E8" stroke="#161616" stroke-width="3.5" />
		</svg>
		{#each sfx as s (s.i)}
			<div class="sfx" data-sfx={s.i} style="left: {s.x}px; top: {s.y}px">{s.text}</div>
		{/each}
	</div>
</div>

<style>
	.cartoon {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: #0b0b0d;
		contain: strict;
	}
	.stage {
		position: absolute;
		left: 0;
		top: 0;
		width: 1600px;
		height: 900px;
		transform-origin: 0 0;
		overflow: hidden;
	}
	.layer {
		position: absolute;
		inset: 0;
	}
	.dropcan {
		position: absolute;
		left: 0;
		top: 0;
		width: 24px;
		height: 41px;
		margin: -20px 0 0 -12px;
		z-index: 6;
		opacity: 0;
		visibility: hidden;
	}
	.sfx {
		position: absolute;
		z-index: 7;
		transform: translate(-50%, -50%);
		font: 700 64px/1 'IBM Plex Mono', monospace;
		color: #e4ff3a;
		-webkit-text-stroke: 5px #141414;
		paint-order: stroke;
		letter-spacing: 2px;
		opacity: 0;
		visibility: hidden;
	}
</style>
