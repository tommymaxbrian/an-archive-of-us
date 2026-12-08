<!-- Полка: найденные предметы (артефакты) и — на второй вкладке — достижения. Категории не смешиваются. -->
<script lang="ts">
	import { achievementImg, achievements, artifactImg, artifacts, glyphs } from '../data.ts';
	import { isTapeArt, openArt, ui } from '../state.svelte.ts';
	import Glyph from './Glyph.svelte';

	// кассеты-находки живут под радио, не на полке
	const items = $derived(ui.arts.filter((a) => !isTapeArt(a)));
	let tab = $state<'arts' | 'ach'>('arts');
	const shown = $derived(tab === 'arts' ? items.length : ui.achs.length);
	const empty = $derived(Math.max(0, 4 - shown));
	const achNew = $derived(ui.achs.some((a) => !ui.read.includes('ach:' + a)));
</script>

<div class="win shelf">
	<div class="strip">
		<span class="tabs" role="tablist">
			<button class="tab" role="tab" aria-selected={tab === 'arts'} class:on={tab === 'arts'} onclick={() => (tab = 'arts')}>SHELF — ARTIFACTS</button>
			<button class="tab" role="tab" aria-selected={tab === 'ach'} class:on={tab === 'ach'} data-testid="shelf-ach" onclick={() => (tab = 'ach')}
				>ACHIEVEMENTS{#if achNew}<span class="dot" aria-label="new"></span>{/if}</button
			>
		</span>
		<span>{String(shown).padStart(2, '0')} / ??</span>
	</div>
	<div class="row">
		{#if tab === 'ach'}
			{#each ui.achs as a (a)}
				<button class="pop ico item ach" aria-label={achievements[a].title} data-ach={a} onclick={() => openArt('ach:' + a)}>
					{#if !ui.read.includes('ach:' + a)}<span class="px new">NEW</span>{/if}
					{#if achievementImg(a)}<img class="float png" src={achievementImg(a)} alt="" />{:else}<span class="px medal">★</span>{/if}
					<span class="px" style="font-size: 13px; line-height: 1">{achievements[a].title}</span>
				</button>
			{/each}
		{:else}
		{#each items as a (a)}
			<button class="pop ico item" aria-label={artifacts[a]} data-art={a} onclick={() => openArt(a)}>
				{#if !ui.read.includes(a)}<span class="px new">NEW</span>{/if}
				{#if artifactImg(a)}<img class="float png" src={artifactImg(a)} alt="" />{:else}<Glyph d={glyphs[a]} size={38} color="#E4FF3A" width={1} class="float" />{/if}
				<span class="px" style="font-size: 13px; line-height: 1">{artifacts[a]}</span>
			</button>
		{/each}
		{/if}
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
	.tabs {
		display: flex;
		gap: 2px;
		min-width: 0;
	}
	.tab {
		background: transparent;
		border: 0;
		color: inherit;
		font: inherit;
		padding: 0 6px;
		opacity: 0.55;
		cursor: pointer;
		position: relative;
	}
	.tab.on {
		opacity: 1;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.tab:focus-visible {
		outline: 1px solid currentColor;
	}
	.dot {
		display: inline-block;
		width: 6px;
		height: 6px;
		margin-left: 5px;
		vertical-align: middle;
		background: var(--acc);
	}
	.medal {
		font-size: 34px;
		color: var(--acc);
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
