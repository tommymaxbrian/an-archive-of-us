<!-- Центральное окно MEMORY_VIEWER: заголовок, плёнка, бегущая строка; внутри открываются ARCHIVE.exe и THOUGHTS.txt -->
<script lang="ts">
	import { folderCount, folderCover, folderIds, folderMedia, folders, texts } from '../data.ts';
	import { answer, progress, ui } from '../state.svelte.ts';
	import Globe from './Globe.svelte';
	import { live } from '../live.ts';
	import TextRing from './TextRing.svelte';
	import { site } from '#lib/config/site.ts';

	const flexes = [1.3, 1, 1.2];
	const ticker = $derived('/// MEMORY 001 ░ PORT ░ ' + (ui.used.length ? 'NEW FILES FOUND ░ ' : '') + '▒▒▒▒▒▒ ░ ▒▒▒▒ ░ NAMELESS ░ NAMELESS ░ ');
	const F = $derived(folders[ui.folder]);
	const fOpen = $derived(ui.folders.includes(ui.folder));
	// все файлы папки сразу, сеткой (просьба автора 2026-12-11): фото — картинкой, настоящее видео — «живым фото»
	// (кусочек без звука по кругу, #lib/archive/live.ts); клик — на весь экран со звуком
	const photos = $derived(folderMedia(ui.folder).map((f, i) => ({ img: f.type === 'video' && f.poster ? f.poster : f.src, src: f.src, video: f.type === 'video', live: f.type === 'video' && !f.stub, i })));
	// закрытые папки не показываем вовсе — ни значком, ни названием (спойлеры): появляются, когда откроются
	const openFolders = $derived(folderIds.filter((q) => ui.folders.includes(q)));
	// плёнка вверху — обложки открытых папок (картинок-заглушек макета больше нет)
	const strip = $derived(openFolders.map(folderCover).filter(Boolean).slice(0, 3));
	const closeWin = () => (ui.win = null);
</script>

<div class="win viewer">
	<div class="strip" style="position: relative; z-index: 6"><span>MEMORY_VIEWER — /// enable system ///</span><span>VOL.01</span></div>
	<div class="terrain-box"><div class="terrain"></div></div>
	<div class="content">
		<div class="head">
			<div>
				<div class="dot glitch title">{site.name}</div>
				<div class="px name-sub">{site.subtitle}</div>
				<div class="px subtitle">{texts.viewer.subtitle}</div>
			</div>
			<div class="ring">
				<TextRing text="RE:CALL · VALENCIA CHRONICLES · " size={150} color="var(--text)" />
				<Globe size={80} left={35} color="var(--acc)" equator />
			</div>
		</div>
		<div class="film">
			<div class="perf"></div>
			<div class="frames">
				{#each strip as key, i (i)}
					<div class="ht frame" class:glitch={i === 0} style="flex: {flexes[i] ?? 1}; min-width: 0">
						<img src={key} alt="" class="ph" />
						{#if i !== 1}<div class="sweep" style:animation-delay={i === 2 ? '1.8s' : null}></div>{/if}
					</div>
				{/each}
			</div>
			<div class="perf"></div>
			<div class="px tc"><span>▸ 11A</span><span>TX 5063</span><span>▸ 12A</span><span>TX 5063</span></div>
		</div>
		<div class="caption">
			<svg width="70" height="44" viewBox="0 0 70 44" aria-hidden="true"><path d="M60 40 C 40 42, 14 30, 10 4 M10 4 l-5 9 M10 4 l8 7" fill="none" stroke="var(--acc)" stroke-width="1.4" stroke-linecap="round" /></svg>
			<div class="hand">{#if texts.viewer.caption}{texts.viewer.caption} · {/if}<span style="color: var(--acc)">{texts.viewer.captionAccent}</span></div>
		</div>
	</div>
	<div class="ticker">
		<div class="tk"><span class="marq px">{ticker}{ticker}</span></div>
		<div class="px counter">{String(progress().found).padStart(3, '0')}</div>
	</div>

	{#if ui.win === 'archive' && ui.mode === 'desk'}
		<div class="pop archive" role="dialog" aria-label="ARCHIVE.exe">
			<div class="strip" style="justify-content: flex-start"><span>ARCHIVE.exe — C:\US\{F.name}</span><div style="flex: 1"></div><button class="strip-close" aria-label="close window" onclick={closeWin}>×</button></div>
			<div class="a-body">
				<div class="a-list">
					{#each openFolders as q (q)}
						<button class="px a-item" class:cur={q === ui.folder} onclick={() => (ui.folder = q)}>
							<svg width="16" height="13" viewBox="0 0 18 14" aria-hidden="true"><path d="M1 2h6l2 2h8v9H1z" fill="none" stroke="currentColor" stroke-width="1" /></svg>{folders[q].name}
						</button>
					{/each}
				</div>
				<div class="a-main">
					{#if fOpen}
						<div class="a-title"><span class="dot" style="font-size: 34px; line-height: 1">{F.title.toUpperCase()}</span><span class="px" style="font-size: 17px; color: var(--dim)">{[texts.archive.date, F.place, folderCount(ui.folder)].filter(Boolean).join(' · ')}</span></div>
						<div class="gal" data-testid="folder-files">
							{#each photos as p (ui.folder + p.i)}
								<button class="ht frame a-photo" style="--r: {((p.i * 37) % 7) - 3}" aria-label={p.video ? 'open video ' + (p.i + 1) : 'open photo ' + (p.i + 1)} onclick={() => (ui.lb = { f: ui.folder, i: p.i })}>
									{#if p.live}
										<video use:live src={p.src} poster={p.img} muted playsinline preload="metadata" class="ph" data-testid="live" aria-hidden="true"></video>
										<span class="px vid">LIVE</span>
									{:else}
										<img src={p.img} alt="" class="ph" />
										{#if p.video}<span class="px play">▶</span><span class="px vid">VIDEO</span>{/if}
									{/if}
								</button>
							{/each}
						</div>
						{#if texts.archive.noteA || texts.archive.noteB}<div style="display: flex; gap: 40px; flex-wrap: wrap"><div class="hand" style="font-size: 22px; color: var(--acc)">{texts.archive.noteA}</div><div class="hand" style="font-size: 22px; opacity: 0.85">{texts.archive.noteB}</div></div>{/if}
						<div class="px" style="font-size: 15px; color: var(--dim)">LIVE — MOVING PHOTO, NO SOUND · CLICK — FULL SCREEN WITH SOUND · SPACE — PAUSE · ← → — REWIND</div>
					{:else}
						<div class="denied">
							<div class="dot" style="font-size: 30px">ACCESS DENIED</div>
							<div class="px" style="font-size: 18px; color: var(--dim)">NOTHING HERE YET — IT WILL COME LATER</div>
						</div>
					{/if}
				</div>
			</div>
		</div>
	{/if}

	{#if ui.win === 'thoughts' && ui.mode === 'desk'}
		<div class="pop thoughts" role="dialog" aria-label="THOUGHTS.txt">
			<div class="strip" style="justify-content: flex-start"><span>THOUGHTS.txt</span><div style="flex: 1"></div><button class="strip-close" aria-label="close window" onclick={closeWin}>×</button></div>
			<div class="t-body">
				{#each ui.history as m, i (i)}<div class="t-line" style:color={m.sys ? 'var(--acc)' : 'var(--text)'}>{m.text}</div>{/each}
				{#if !ui.history.length}<div style="color: var(--dim)">{texts.thoughts.empty}</div>{/if}
				{#if ui.pending}
					<div class="t-q">
						<div style="font-size: 13px">{ui.pending.q}</div>
						{#each ui.pending.choices as o (o.act + o.label)}<button class="opt px t-opt" onclick={() => answer(o)}>&gt; {o.label}</button>{/each}
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.viewer {
		overflow: hidden;
	}
	.terrain-box {
		position: absolute;
		inset: 22px 0 0 0;
		overflow: hidden;
		color: var(--acc);
		opacity: 0.5;
	}
	.content {
		position: relative;
		z-index: 5;
		flex: 1;
		min-height: 0;
		padding: 22px 26px 0;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	.head {
		display: flex;
		justify-content: space-between;
		gap: 20px;
		align-items: flex-start;
	}
	.title {
		font-size: clamp(40px, 5vw, 76px);
		line-height: 0.9;
		letter-spacing: 2px;
	}
	.name-sub {
		margin-top: 8px;
		font-size: 24px;
		letter-spacing: 4px;
		text-transform: uppercase;
		color: var(--acc);
	}
	.subtitle {
		margin-top: 10px;
		font-size: 18px;
		color: var(--dim);
	}
	.ring {
		position: relative;
		width: 150px;
		height: 150px;
		flex: none;
	}
	.film {
		background: #000;
		border: 1px solid var(--line);
	}
	.frames {
		display: flex;
		gap: 8px;
		padding: 4px 8px;
		height: clamp(120px, 20vh, 190px);
	}
	.frames img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.tc {
		display: flex;
		justify-content: space-between;
		padding: 0 12px 2px;
		font-size: 13px;
		color: #e4ff3a;
	}
	.caption {
		display: flex;
		align-items: flex-start;
		gap: 8px;
	}
	/* тот же шрифт и размер, что у подзаголовка «01 / ONE YEAR …» */
	.caption .hand {
		font-size: 18px;
		color: var(--text);
		padding-top: 14px;
	}
	.ticker {
		position: relative;
		z-index: 6;
		flex: none;
		display: flex;
		align-items: stretch;
		border-top: 1px solid var(--line);
		background: var(--win);
	}
	.tk {
		flex: 1;
		overflow: hidden;
		padding: 4px 0;
	}
	.tk .marq {
		font-size: 17px;
		color: var(--dim);
	}
	.counter {
		flex: none;
		padding: 2px 10px;
		background: var(--text);
		color: var(--bg);
		font-size: 18px;
	}
	.archive {
		position: absolute;
		inset: 0;
		z-index: 30;
		display: flex;
		flex-direction: column;
		background: var(--win);
	}
	.a-body {
		flex: 1;
		min-height: 0;
		display: flex;
	}
	.a-list {
		width: 200px;
		flex: none;
		border-right: 1px solid var(--line);
		padding: 8px 0;
		overflow-y: auto;
	}
	.a-item {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		text-align: left;
		background: transparent;
		color: var(--text);
		border: 0;
		padding: 7px 12px;
		font-size: 16px;
	}
	.a-item.cur {
		background: var(--text);
		color: var(--bg);
	}
	.a-main {
		flex: 1;
		min-width: 0;
		overflow-y: auto;
		padding: 18px 20px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.a-title {
		display: flex;
		align-items: baseline;
		gap: 14px;
		flex-wrap: wrap;
	}
	/* вся папка сразу — сеткой, как разложенные на столе снимки, чуть вкривь */
	.gal {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 14px;
		padding: 4px 4px 8px;
	}
	.a-photo {
		aspect-ratio: 4 / 5;
		padding: 5px 5px 16px;
		border: 0;
		background: #e9e4d6;
		box-shadow: 3px 4px 0 rgba(0, 0, 0, 0.45);
		transform: rotate(calc(var(--r) * 0.6deg));
		cursor: pointer;
	}
	.a-photo img,
	.a-photo video {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
		background: #111;
	}
	@media (hover: hover) {
		.a-photo:hover {
			transform: rotate(0deg) scale(1.04);
			z-index: 2;
		}
	}
	.a-photo:focus-visible {
		outline: 2px solid var(--acc);
		outline-offset: 3px;
	}
	.play {
		position: absolute;
		inset: 0;
		z-index: 5;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 34px;
		color: #e8e8e8;
	}
	.vid {
		position: absolute;
		left: 4px;
		top: 3px;
		z-index: 5;
		background: #ff3ea5;
		color: #050505;
		padding: 0 4px;
		font-size: 13px;
	}
	.denied {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		text-align: center;
		padding: 40px;
	}
	.thoughts {
		position: absolute;
		left: 24px;
		top: 40px;
		width: min(440px, 80%);
		max-height: 75%;
		z-index: 31;
		display: flex;
		flex-direction: column;
		background: var(--win);
		border: 1px solid var(--text);
		box-shadow: 8px 8px 0 rgba(0, 0, 0, 0.5);
	}
	.t-body {
		overflow-y: auto;
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.t-line {
		font-size: 13px;
		line-height: 1.6;
	}
	.t-q {
		border: 1px solid var(--acc);
		padding: 10px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.t-opt {
		text-align: left;
		background: transparent;
		color: var(--acc);
		border: 1px solid var(--line);
		padding: 4px 10px;
		font-size: 18px;
	}
	@media (max-width: 900px) {
		.viewer {
			min-height: 640px;
		}
		.content {
			padding: 16px 14px 0;
		}
		.ring {
			display: none;
		}
		.a-list {
			width: 130px;
		}
		.a-item {
			font-size: 14px;
			padding: 10px 8px;
		}
	}
</style>
