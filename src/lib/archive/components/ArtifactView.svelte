<!--
	Просмотр артефакта с полки: крупная пиксельная иконка «под стеклом», название, короткое описание
	и ниже — саркастичная приписка архива (content/archive/artifacts.json → about).
	Стиль — docs/STYLE-PROMPT.md: чёрный экспонат, уголки видоискателя, номер объекта, моно-подписи.
-->
<script lang="ts">
	import { achievementImg, achievements, artifactAbout, artifactImg, artifacts, fill, glyphs, texts } from '../data.ts';
	import { isTapeArt, ui } from '../state.svelte.ts';
	import Glyph from './Glyph.svelte';

	let { id }: { id: string } = $props();

	// достижение (ach:<id>) смотрится в том же окне, но это другая категория — своя подпись и номер
	const ach = $derived(id.startsWith('ach:') ? achievements[id.slice(4)] : null);
	const name = $derived(ach ? ach.title : artifacts[id]);
	const pic = $derived(ach ? achievementImg(id.slice(4)) : artifactImg(id));
	const about = $derived(ach ? { text: ach.text, quip: ach.from } : artifactAbout[id]);
	// номер экспоната — порядок находки на полке (у достижений — порядок получения)
	const no = $derived(String((ach ? ui.achs.indexOf(id.slice(4)) : ui.arts.filter((a) => !isTapeArt(a)).indexOf(id)) + 1).padStart(2, '0'));
	const close = () => (ui.art = null);
	const onkey = (e: KeyboardEvent) => e.key === 'Escape' && close();
	let closeBtn = $state<HTMLButtonElement>();
	$effect(() => closeBtn?.focus());
</script>

<svelte:window onkeydown={onkey} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="fade overlay" onclick={(e) => e.target === e.currentTarget && close()}>
	<div class="card view" role="dialog" aria-modal="true" aria-label={name} data-testid="artifact-view">
		<div class="card-strip" style="padding-right: 0">
			<span>{ach ? 'ACH' : 'OBJ'}.{no} — {ach ? 'ACHIEVEMENT' : 'ARTIFACT'}.view</span>
			<div style="flex: 1"></div>
			<button class="px x" aria-label="close" bind:this={closeBtn} onclick={close}>×</button>
		</div>
		<div class="body">
			<div class="glass">
				<span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>
				{#if pic}<img class="float" src={pic} alt={name} />{:else if ach}<span class="px badge">{name}</span>{:else}<Glyph d={glyphs[id]} size={120} color="var(--acc)" width={1} class="float" />{/if}
				<span class="px tag">[{ach ? 'ach' : 'obj'}.{no}]</span>
			</div>
			<div class="text">
				<div class="px name">{name}</div>
				<p class="about">{about?.text ?? fill(texts.thoughts.artifact, { name })}</p>
				{#if about?.quip}<p class="px quip">&gt; {about.quip}</p>{/if}
			</div>
		</div>
	</div>
</div>

<style>
	.overlay {
		position: absolute;
		inset: 0;
		/* выше всплывающих мыслей (Popup), ниже уведомления о находке */
		z-index: 170;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
		background: rgba(0, 0, 0, 0.75);
	}
	.view {
		width: min(640px, 100%);
		max-height: 100%;
		overflow: auto;
	}
	.x {
		width: 44px;
		height: 100%;
		min-height: 30px;
		font-size: 22px;
		background: transparent;
		color: inherit;
		border: 0;
		cursor: pointer;
	}
	.body {
		display: flex;
		gap: 22px;
		padding: 22px;
		align-items: center;
	}
	.glass {
		position: relative;
		flex: none;
		width: 210px;
		height: 210px;
		display: flex;
		align-items: center;
		justify-content: center;
		background:
			linear-gradient(rgba(229, 229, 226, 0.035) 1px, transparent 1px) 0 0 / 14px 14px,
			linear-gradient(90deg, rgba(229, 229, 226, 0.035) 1px, transparent 1px) 0 0 / 14px 14px,
			#080909;
		border: 1px solid rgba(229, 229, 226, 0.14);
	}
	.glass img {
		max-width: 170px;
		max-height: 170px;
		image-rendering: pixelated;
	}
	.c {
		position: absolute;
		width: 11px;
		height: 11px;
		border: 0 solid var(--acc);
	}
	.tl {
		top: 6px;
		left: 6px;
		border-top-width: 1px;
		border-left-width: 1px;
	}
	.tr {
		top: 6px;
		right: 6px;
		border-top-width: 1px;
		border-right-width: 1px;
	}
	.bl {
		bottom: 6px;
		left: 6px;
		border-bottom-width: 1px;
		border-left-width: 1px;
	}
	.br {
		bottom: 6px;
		right: 6px;
		border-bottom-width: 1px;
		border-right-width: 1px;
	}
	/* достижение без картинки — название в рамке */
	.badge {
		border: 1px solid var(--acc);
		color: var(--acc);
		padding: 10px 14px;
		font-size: 26px;
	}
	.tag {
		position: absolute;
		left: 10px;
		bottom: 8px;
		font-size: 13px;
		color: #85898a;
	}
	.text {
		flex: 1;
		min-width: 0;
	}
	.name {
		font-size: 34px;
		line-height: 1.05;
	}
	.about {
		margin: 14px 0 0;
		font-family: var(--font-px);
		font-size: 20px;
		line-height: 1.2;
	}
	.quip {
		margin: 12px 0 0;
		font-size: 20px;
		line-height: 1.2;
		color: var(--acc);
	}
	@media (max-width: 600px) {
		.body {
			flex-direction: column;
			align-items: stretch;
		}
		.glass {
			width: 100%;
			height: 190px;
		}
	}
</style>
