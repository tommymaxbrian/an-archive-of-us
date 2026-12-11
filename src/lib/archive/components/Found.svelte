<!--
	«ARTIFACT FOUND»: короткое уведомление с иконкой найденного предмета поверх любого экрана
	(карта, комната, история). Стиль — docs/STYLE-PROMPT.md: чёрная плашка, тонкая рамка цветом акцента,
	уголки видоискателя, мелкий моно-текст. Список ui.found наполняет grant() в state.svelte.ts.
-->
<script lang="ts">
	import { achievementImg, achievements, artifactImg, artifactTapes, artifacts, folders, glyphs, texts } from '../data.ts';
	import { isTapeArt, openArt, openFolder, ui } from '../state.svelte.ts';

	// ткнула в уведомление — открывается то же окно, что с полки, и предмет считается прочитанным (просьба автора 2026-12-11).
	// Папка — открывается папка (только на рабочем столе, чтобы не выдёргивать из игры); кассета — просто убрать плашку
	function open(a: string) {
		const i = ui.found.indexOf(a);
		if (i >= 0) ui.found.splice(i, 1);
		if (a.startsWith('folder:')) {
			if (ui.mode === 'desk') openFolder(a.slice(7));
		} else if (!isTapeArt(a)) openArt(a);
	}
	import { media } from '#lib/utils/media.ts';
	import Glyph from './Glyph.svelte';
</script>

<div class="found" aria-live="polite">
	{#each ui.found as a (a)}
		<button class="plate pop" data-found={a} onclick={() => open(a)}>
			<span class="corner tl"></span><span class="corner br"></span>
			<div class="ic">
				<!-- кассета — та же картинка, что на полочке под радио -->
				{#if a.startsWith('folder:')}<Glyph d={glyphs.folder} size={36} color="var(--acc)" width={1} />{:else if a.startsWith('ach:')}<img src={achievementImg(a.slice(4))} alt="" />{:else if isTapeArt(a)}<img class="tape" src={media(texts.radio.cassette)} alt="" />{:else if artifactImg(a)}<img src={artifactImg(a)} alt="" />{:else}<Glyph d={glyphs[a]} size={36} color="var(--acc)" width={1} />{/if}
			</div>
			<div>
				{#if a.startsWith('folder:')}
					<div class="k">new folder → left panel</div>
					<div class="n px">{folders[a.slice(7)].name}</div>
				{:else if a.startsWith('ach:')}
					<div class="k">achievement unlocked → collection</div>
					<div class="n px">{achievements[a.slice(4)].title}</div>
				{:else if isTapeArt(a)}
					<div class="k">new tape → radio</div>
					<div class="n px">{artifactTapes[a]}</div>
				{:else}
					<div class="k">artifact found → shelf</div>
					<div class="n px">{artifacts[a]}</div>
				{/if}
			</div>
		</button>
	{/each}
</div>

<style>
	.found {
		/* поверх любых сцен (у них z-index до 150) */
		position: fixed;
		top: 64px;
		left: 50%;
		translate: -50% 0;
		z-index: 200;
		display: grid;
		gap: 8px;
		pointer-events: none;
	}
	.plate {
		position: relative;
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 260px;
		padding: 10px 18px 10px 12px;
		background: rgba(8, 9, 9, 0.92);
		border: 1px solid var(--acc);
		color: #e5e5e2;
		pointer-events: auto;
		cursor: pointer;
		text-align: left;
		font: inherit;
	}
	.plate:focus-visible {
		outline: 2px solid var(--acc);
		outline-offset: 3px;
	}
	.corner {
		position: absolute;
		width: 9px;
		height: 9px;
		border: 0 solid #e5e5e2;
	}
	.tl {
		top: -4px;
		left: -4px;
		border-top-width: 1px;
		border-left-width: 1px;
	}
	.br {
		bottom: -4px;
		right: -4px;
		border-bottom-width: 1px;
		border-right-width: 1px;
	}
	.ic {
		width: 56px;
		height: 56px;
		display: flex;
		align-items: center;
		justify-content: center;
		flex: none;
	}
	.ic img {
		max-width: 56px;
		max-height: 56px;
		image-rendering: pixelated;
	}
	.ic img.tape {
		image-rendering: auto;
		max-width: 52px;
	}
	.k {
		font: 14px/1.1 var(--font-px);
		letter-spacing: 0.14em;
		color: var(--acc);
	}
	.n {
		font-size: 22px;
		line-height: 1.1;
		margin-top: 2px;
	}
</style>
