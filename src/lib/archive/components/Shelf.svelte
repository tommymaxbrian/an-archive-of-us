<!-- Полка с найденными предметами (артефактами) -->
<script lang="ts">
	import { artifactImg, artifacts, glyphs } from '../data.ts';
	import { isTapeArt, openArt, ui } from '../state.svelte.ts';
	import Glyph from './Glyph.svelte';

	// кассеты-находки живут под радио, не на полке
	const items = $derived(ui.arts.filter((a) => !isTapeArt(a)));
	const empty = $derived(Math.max(0, 4 - items.length));
</script>

<div class="win shelf">
	<div class="strip"><span>SHELF — ARTIFACTS</span><span>{String(items.length).padStart(2, '0')} / ??</span></div>
	<div class="row">
		{#each items as a (a)}
			<button class="pop ico item" aria-label={artifacts[a]} data-art={a} onclick={() => openArt(a)}>
				{#if !ui.read.includes(a)}<span class="px new">NEW</span>{/if}
				{#if artifactImg(a)}<img class="float png" src={artifactImg(a)} alt="" />{:else}<Glyph d={glyphs[a]} size={38} color="#E4FF3A" width={1} class="float" />{/if}
				<span class="px" style="font-size: 13px; line-height: 1">{artifacts[a]}</span>
			</button>
		{/each}
		{#each { length: empty } as _, i (i)}
			<div class="px slot">?</div>
		{/each}
		<div style="flex: 1"></div>
		<div class="deco" aria-hidden="true">
			<div class="barcode"></div>
			<div style="display: flex; gap: 8px; align-items: center">
				<div class="qr"></div>
				<div class="px warn">warning<span class="blink">!!!</span></div>
			</div>
		</div>
	</div>
</div>

<style>
	.shelf {
		overflow: hidden;
	}
	.row {
		flex: 1;
		min-height: 0;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		overflow-x: auto;
	}
	.item {
		width: 86px;
		height: 86px;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		background: #000;
		border: 1px solid var(--line);
		color: #e8e8e8;
	}
	.item {
		position: relative;
	}
	.new {
		position: absolute;
		top: 3px;
		right: 3px;
		padding: 0 4px;
		font-size: 12px;
		line-height: 14px;
		background: var(--acc);
		color: #000;
	}
	.png {
		max-width: 52px;
		max-height: 44px;
		image-rendering: pixelated;
	}
	.slot {
		width: 86px;
		height: 86px;
		flex: none;
		border: 1px dashed var(--line);
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--line);
		font-size: 28px;
	}
	.deco {
		display: flex;
		flex-direction: column;
		gap: 8px;
		align-items: flex-end;
		flex: none;
	}
	.barcode {
		width: 120px;
		height: 26px;
		background: repeating-linear-gradient(90deg, var(--text) 0 3px, transparent 3px 5px, var(--text) 5px 6px, transparent 6px 10px, var(--text) 10px 14px, transparent 14px 17px);
	}
	.qr {
		width: 32px;
		height: 32px;
		background: conic-gradient(var(--text) 25%, var(--bg) 0 50%, var(--text) 0 75%, var(--bg) 0) 0 0 / 8px 8px;
	}
	.warn {
		border: 1px solid var(--text);
		padding: 2px 8px;
		font-size: 15px;
	}
	@media (max-width: 900px) {
		.deco {
			display: none;
		}
	}
</style>
