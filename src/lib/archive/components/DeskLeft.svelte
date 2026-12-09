<!--
	Левая колонка рабочего стола (порядок из ТЗ 2026-12-09, этап A): сверху большой виджет КАРТЫ (появляется, когда карта найдена),
	ниже ПАПКИ с фото/видео, ниже маленькие иконки остальных приложений и кассет; внизу счётчики.
-->
<script lang="ts">
	import { balconyIcon, folderIds, folders, glyphs, gtaMap, icons, img, roomIcon } from '../data.ts';
	import { hasFlag, openFolder, openIcon, setFlag, ui } from '../state.svelte.ts';
	import { openRoom } from '../story.svelte.ts';
	import Glyph from './Glyph.svelte';
	import BalconyPopup from './BalconyPopup.svelte';

	let balconyOpen = $state(false);
	let balconyBtn = $state<HTMLButtonElement>();
	import { link } from '#lib/utils/links.ts';

	// ВРЕМЕННО (просьба автора 2026-12-08): ярлыки игр для быстрой проверки. Убрать перед финалом.
	const devGames = [
		{ id: 'dev-dianoche', href: '/dia-noche/', label: 'DIA NOCHE', mark: '🍺' },
		{ id: 'dev-mindmaze', href: '/mind-maze/', label: 'MIND MAZE', mark: '🌀' }
	];

	const desk = $derived.by(() => {
		const list = ui.unlocked.filter((id) => id !== 'map').map((id, i) => {
			const c = icons[id];
			return { id, label: c.label, img: c.img ? img(c.img) : '', d: c.glyph ? glyphs[c.glyph] : '', tag: c.tag ?? '', isNew: !ui.seenIcons.includes(id) };
		});
		const lockedCount = Object.keys(icons).length - ui.unlocked.length;
		// новый сценарий (D-036): закрытое не показываем вовсе — стол растёт по мере игры
		return { list, lockedCount, map: ui.unlocked.includes('map'), mapNew: !ui.seenIcons.includes('map') };
	});
</script>

<div class="win left">
	<div class="strip"><span>C:\US\DESKTOP</span><span class="sq"><span></span><span></span><span></span></span></div>
	<div class="body">
		{#if desk.map}
			<!-- карта — главный способ исследовать архив: крупно, первой -->
			<button class="ico pop mapw" data-icon="map" onclick={() => openIcon('map')}>
				<span class="ht mthumb"><img src={gtaMap} alt="" />{#if desk.mapNew}<span class="px blink new">NEW</span>{/if}</span>
				<span class="px mname"><span>{icons.map.label}</span><span class="go">OPEN ▸</span></span>
			</button>
		{/if}
		{#if ui.folders.some((f) => folderIds.includes(f))}<div class="px sec">// FOLDERS — photos &amp; videos</div>{/if}
		{#each folderIds.filter((f) => ui.folders.includes(f)) as q (q)}
			{@const F = folders[q]}
			{@const open = ui.folders.includes(q)}
			<button class="ico folder" class:dim={!open} data-folder={q} onclick={() => openFolder(q)}>
				<div class="ht fthumb">
					{#if open}
						<img src={img(F.photos[0])} alt="" class="ph" />
					{:else}
						<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d={glyphs.lock} fill="none" stroke="#666666" stroke-width="1.2" /></svg>
					{/if}
				</div>
				<span class="fmeta">
					<span class="px name">{open ? F.name : '▒▒_' + F.name.slice(3)}</span>
					<span class="px sub">{open ? F.photos.length + 1 + ' FILES · PHOTO + VIDEO' : 'LOCKED · ' + F.hint}</span>
				</span>
			</button>
		{/each}
		{#if desk.list.length > 1 || hasFlag('room:found') || hasFlag('balcony:open')}<div class="px sec">// APPS &amp; FILES</div>{/if}
		<div class="icons">
			{#each desk.list as ic (ic.id)}
				<button class="ico pop icon" data-icon={ic.id} onclick={() => openIcon(ic.id)}>
					<div class="ht thumb">
						{#if ic.img}<img src={ic.img} alt="" class="ph" />{:else}<Glyph d={ic.d} color="#E4FF3A" />{/if}
						{#if ic.tag}<span class="px tag">{ic.tag}</span>{/if}
						{#if ic.isNew}<span class="px blink new">NEW</span>{/if}
					</div>
					<span class="px name">{ic.label}</span>
				</button>
			{/each}
			{#if roomIcon && hasFlag('room:found')}
				<!-- панорама комнаты 360°: вне прогресса архива, видна, если есть на этом компьютере -->
				<button class="ico pop icon" data-icon="room" onclick={openRoom}>
					<div class="ht thumb">
						<img src={roomIcon.img} alt="" class="ph" />
						<span class="px tag">{roomIcon.tag}</span>
					</div>
					<span class="px name">{roomIcon.label}</span>
				</button>
			{/if}
			<!-- балкон: камера всплывает окошком поверх архива (BalconyPopup); появляется в ветке «зачиллиться» -->
			{#if hasFlag('balcony:open')}<button class="ico pop icon" data-icon="balcony" bind:this={balconyBtn} onclick={() => (balconyOpen = true)}>
				<div class="ht thumb">
					<img src={balconyIcon.img} alt="" class="ph" />
					<span class="px tag">{balconyIcon.tag}</span>
				</div>
				<span class="px name">{balconyIcon.label}</span>
			</button>{/if}
			<!-- ВРЕМЕННО: быстрый вход в игры для автора, без прохождения карты. Убрать перед финалом. -->
			{#each devGames as g (g.id)}
				<a class="ico pop icon dev" data-icon={g.id} href={link(g.href)} data-sveltekit-reload>
					<div class="ht thumb"><span class="px devmark">{g.mark}</span><span class="px tag">TEMP</span></div>
					<span class="px name">{g.label}</span>
				</a>
			{/each}
		</div>
	</div>
	<div class="px foot"><span>{ui.unlocked.length} OBJECTS</span><span>{desk.lockedCount} HIDDEN</span></div>
</div>
{#if balconyOpen}
	<BalconyPopup
		onall={() => setFlag('balcony:done')}
		onclose={() => {
			balconyOpen = false;
			balconyBtn?.focus();
		}}
	/>
{/if}

<style>
	.left {
		grid-row: 1 / 3;
	}
	.body {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 10px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.sec {
		font-size: 15px;
		color: var(--dim);
	}
	.icons {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
	}
	.mapw {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 5px;
		background: transparent;
		border: 1px solid var(--acc);
		color: var(--text);
		text-align: left;
	}
	.mthumb {
		display: block;
		height: 140px;
		background: #000;
		overflow: hidden;
	}
	.mthumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.mname {
		display: flex;
		justify-content: space-between;
		font-size: 17px;
	}
	.go {
		color: var(--acc);
	}
	.icon {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 3px;
		background: transparent;
		border: 1px solid var(--line);
		color: var(--text);
		text-align: left;
	}
	.icon.dev {
		text-decoration: none;
		border-style: dashed;
	}
	.devmark {
		font-size: 18px;
	}
	.thumb {
		height: 36px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #000;
	}
	.thumb img,
	.fthumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.tag {
		position: absolute;
		left: 3px;
		bottom: 1px;
		z-index: 5;
		font-size: 11px;
		background: #050505;
		color: #e4ff3a;
		padding: 0 3px;
	}
	.new {
		position: absolute;
		right: 2px;
		top: 2px;
		z-index: 5;
		background: #e4ff3a;
		color: #050505;
		font-size: 13px;
		padding: 0 3px;
	}
	.name {
		font-size: 13px;
		line-height: 1;
		word-break: break-all;
	}
	.folder {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 5px;
		background: transparent;
		border: 1px solid var(--line);
		color: var(--text);
		text-align: left;
	}
	.folder.dim {
		color: var(--dim);
	}
	.fthumb {
		width: 54px;
		height: 38px;
		flex: none;
		background: #000;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.fmeta {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.sub {
		font-size: 13px;
		color: var(--dim);
	}
	.foot {
		flex: none;
		border-top: 1px solid var(--line);
		padding: 6px 10px;
		font-size: 15px;
		color: var(--dim);
		display: flex;
		justify-content: space-between;
	}
</style>
