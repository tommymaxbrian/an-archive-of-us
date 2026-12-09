<!-- Полноэкранная история («кассета»): слайды-фото, 360°-панорамы или 3D-поездка; в конце — награда -->
<script lang="ts">
	import { artifactImg, artifacts, folders, glyphs, img, panoramas, stories, texts } from '../data.ts';
	import { advance, openReward, setPlace, sleepOff, storyChoose, toArchive, ui } from '../state.svelte.ts';
	import { stations } from '../data.ts';
	import type { EngineHandle } from '../engines/helpers.ts';
	import Engine from './Engine.svelte';
	import Glyph from './Glyph.svelte';
	import CartoonScene from '#lib/cartoon/CartoonScene.svelte';
	import { audio } from '#lib/audio/audio.svelte.ts';

	let { st }: { st: { id: string; i: number; end: boolean } } = $props();

	const S = $derived(stories[st.id]);
	const sl = $derived(S.slides[Math.min(st.i, S.slides.length - 1)]);
	const kind = $derived(sl.kind ?? 'img');
	const num = $derived(String(st.i + 1).padStart(2, '0'));
	const ticker = $derived('/// ' + S.title + ' /// TAPE PLAYING /// [AMBIENT SOUND] /// MEMORY ' + String(st.i + 1).padStart(3, '0') + ' ');
	const choices = $derived(sl.choices ?? null);
	const fromMap = $derived(st.id.startsWith('v_'));
	const tooDrunk = $derived(ui.drunk >= 3 && !st.end);
	const showText = $derived(!st.end && ui.drunk < 3 && kind !== 'drive');
	const r = $derived(S.reward ?? {});
	const station = $derived(stations[ui.station]);

	// пруд — чилл-место: пока открыта панорама, звучит ночь у воды (настоящий звук с видео + сверчки, листья, вода)
	const pond = $derived(kind === 'pano' && !st.end && panoramas[ui.place]?.label === 'POND');
	$effect(() => {
		if (!pond) return;
		void audio.playMusic({ id: 'pond-night', src: 'media/panorama/pond-night.m4a', title: 'пруд · ночь' }, { loop: true, fadeMs: 2500 });
		return () => audio.stopMusic();
	});
	// часы записи в углу, как у панорамы комнаты
	let rec = $state(0);
	$effect(() => {
		if (!pond) return;
		const t0 = performance.now();
		const id = setInterval(() => (rec = Math.floor((performance.now() - t0) / 1000)), 1000);
		return () => clearInterval(id);
	});
	const p2 = (n: number) => String(n).padStart(2, '0');

	let drive: EngineHandle | null = null;
</script>

<div class="screen story">
	{#if kind === 'img'}
		{#key sl.img}
			<div class="ht" style="position: absolute; inset: 0">
				<img src={sl.img ? img(sl.img) : ''} alt="" class="kb photo" style="filter: grayscale(1) contrast(1.1) blur({(ui.drunk * 1.6).toFixed(1)}px); transform-origin: {ui.drunk ? 30 + ui.drunk * 15 + '% 40%' : '50% 50%'}" />
				<div class="sweep"></div>
			</div>
		{/key}
	{/if}
	{#if kind === 'pano' && !st.end}
		<Engine kind="pano" label="360° панорама: двигай мышкой, чтобы осмотреться" style="position: absolute; inset: 0; width: 100%; height: 100%; cursor: crosshair" />
		<div class="flash" style="opacity: {ui.panoFlash}"></div>
		{#if panoramas.length > 1}
			<div class="places">
				{#each panoramas as p, i (p.label)}
					<button class="px" class:on={i === ui.place} onclick={() => setPlace(i)}>{p.label}</button>
				{/each}
			</div>
		{/if}
		<div class="px pano-hint">◎ ДВИГАЙ МЫШКОЙ — ОСМАТРИВАЙСЯ</div>
		{#if pond}
			<div class="px pond-hud" data-testid="pond-hud"><span class="rec">● REC</span> POND · NIGHT · {p2(Math.floor(rec / 3600))}:{p2(Math.floor(rec / 60) % 60)}:{p2(rec % 60)} · ♪ сверчки, листья, вода</div>
		{/if}
	{/if}
	{#if kind === 'drive' && !st.end}
		<Engine kind="drive" label="3D-поездка к собору: W/S — газ и тормоз, A/D — руль" style="position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated" onhandle={(h) => (drive = h)} />
		<div class="dash">
			<div class="card-strip" style="height: 20px"><span style="font-size: 15px">DASHBOARD.sys</span></div>
			<div style="padding: 10px 12px; display: flex; flex-direction: column; gap: 4px">
				<div><span class="dot" style="font-size: 40px; line-height: 1">{ui.hud.speed}</span><span class="px" style="font-size: 18px"> KM/H</span></div>
				<div class="px" style="font-size: 18px; color: {ui.hud.road ? '#E4FF3A' : '#ff3ea5'}">{ui.hud.road ? 'ON ROAD' : 'OFF ROAD — МЕДЛЕННО'}</div>
				<div class="px" style="font-size: 18px">ДО СОБОРА: {ui.hud.dist} M</div>
				<div class="px" style="font-size: 16px; color: #8a8a8a">FM {station.freq} · {station.name}</div>
			</div>
		</div>
		<div class="px drive-hint">W/S — ГАЗ/ТОРМОЗ · A/D — РУЛЬ · R — НА ДОРОГУ · <span style="color: #e4ff3a">КЛИКНИ ПО СЦЕНЕ, ЧТОБЫ РУЛИТЬ</span></div>
		<div class="drive-btns">
			<button class="opt px btn-line" onclick={() => drive?.reset?.()}>↺ НА ДОРОГУ</button>
			<button class="opt px btn-line" style="color: #8a8a8a; border-color: #555" onclick={advance}>SKIP ▸</button>
		</div>
		{#if ui.hud.arrived}
			<div class="fade card arrived">
				<div class="card-strip"><span>ARRIVED.sys</span></div>
				<div style="padding: 20px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start">
					<div class="dot" style="font-size: 30px; line-height: 1">{texts.drive.arrivedTitle}</div>
					<div class="hand" style="font-size: 24px; color: #e4ff3a">{texts.drive.arrivedNote}</div>
					<button class="btn-acid" style="font-size: 20px" onclick={advance}>CONTINUE ▸</button>
				</div>
			</div>
		{/if}
	{/if}
	{#if kind === 'cartoon' && !st.end}
		<!-- мультсцена (src/lib/cartoon): между верхней и нижней полосами кассеты -->
		<div class="cartoon-box"><CartoonScene id={sl.scene ?? 'party'} /></div>
	{/if}
	{#if kind === 'img'}
		<div class="grid-lines"></div>
		<div class="crn" style="left: 18px; top: 78px; border-left-width: 2px; border-top-width: 2px"></div>
		<div class="crn" style="right: 18px; top: 78px; border-right-width: 2px; border-top-width: 2px"></div>
		<div class="crn" style="left: 18px; bottom: 74px; border-left-width: 2px; border-bottom-width: 2px"></div>
		<div class="crn" style="right: 18px; bottom: 74px; border-right-width: 2px; border-bottom-width: 2px"></div>
	{/if}

	<div class="top">
		<button class="opt btn-line" onclick={toArchive}>{fromMap ? '← MAP' : '← ARCHIVE'}</button>
		<span class="dot" style="font-size: 22px; letter-spacing: 1px">{S.title}</span>
		<div style="flex: 1"></div>
		<div class="dots">
			{#each S.slides as _, j (j)}<span style:background={j <= st.i ? '#E8E8E8' : 'transparent'}></span>{/each}
		</div>
		<span class="px" style="font-size: 20px"><span class="blink" style="color: #ff3ea5">●</span> REC {sl.tc}</span>
	</div>
	<div class="bottom"><span class="marq px">{ticker}{ticker}</span></div>

	{#if showText}
		<div class="fade narrative" class:corner={kind === 'cartoon'}>
			{#if sl.note}
				<div style="display: flex; align-items: flex-end; gap: 6px">
					<div class="hand" style="font-size: 27px; color: #e4ff3a; transform: rotate(-2deg)">{sl.note}</div>
					<svg width="70" height="40" viewBox="0 0 70 40" aria-hidden="true"><path d="M2 30 C 25 38, 50 25, 64 6 M64 6 l-10 3 M64 6 l-1 11" fill="none" stroke="#E4FF3A" stroke-width="1.4" stroke-linecap="round" /></svg>
				</div>
			{/if}
			<div class="nwin">
				<div class="card-strip" style="height: 20px"><span style="font-size: 15px">NARRATIVE_{num}.txt</span><span class="sq"><span></span><span></span><span></span></span></div>
				{#if sl.text || kind !== 'cartoon'}<div style="padding: 16px 18px; font-size: 15px; line-height: 1.7">{sl.text ?? ''}</div>{/if}
				<div class="choices">
					{#if choices}
						{#each choices as c (c.label)}<button class="opt px" onclick={() => storyChoose(c)}>{c.label}</button>{/each}
					{:else}
						<button class="opt px" data-testid="next" onclick={advance}>NEXT ▸</button>
					{/if}
				</div>
			</div>
		</div>
	{/if}

	{#if tooDrunk}
		<div class="fade overlay" style="background: rgba(0, 0, 0, 0.5)">
			<div class="shake drunk" role="alertdialog" aria-label="warning">
				<div class="px" style="height: 22px; display: flex; align-items: center; padding: 0 8px; background: #050505; color: #e0442b; font-size: 16px">warning!!!</div>
				<div style="padding: 20px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start">
					<div class="dot" style="font-size: 30px; line-height: 1">{texts.bar.title}</div>
					<div class="hand" style="font-size: 24px">{texts.bar.note}</div>
					<button class="px" style="background: #050505; color: #e8e8e8; border: 0; padding: 6px 16px; font-size: 20px" onclick={sleepOff}>SLEEP IT OFF →</button>
				</div>
			</div>
		</div>
	{/if}

	{#if st.end}
		<div class="fade overlay" style="background: rgba(0, 0, 0, 0.75)">
			<div class="card end" role="dialog" aria-label="END_OF_TAPE.sys">
				<div class="card-strip"><span>END_OF_TAPE.sys</span><span>100%</span></div>
				<div style="padding: 22px; display: flex; flex-direction: column; gap: 14px; align-items: center; text-align: center">
					<div class="dot" style="font-size: 34px; line-height: 1">{S.title}</div>
					{#if r.art}
						<div style="display: flex; align-items: center; gap: 14px; padding: 12px 18px; border: 1px solid #e4ff3a">
							{#if artifactImg(r.art)}<img class="float" src={artifactImg(r.art)} alt="" style="max-width: 56px; max-height: 56px; image-rendering: pixelated" />{:else}<Glyph d={glyphs[r.art]} size={46} color="#E4FF3A" width={1} class="float" />{/if}
							<div style="text-align: left"><div class="px" style="font-size: 16px; color: #e4ff3a">ARTIFACT FOUND → SHELF</div><div style="font-size: 14px; margin-top: 2px">{artifacts[r.art]}</div></div>
						</div>
					{/if}
					{#if r.folder}<div class="px" style="font-size: 18px">+ NEW FOLDER: {folders[r.folder].name} — теперь лежит в FOLDERS слева</div>{/if}
					<div style="display: flex; gap: 8px; flex-wrap: wrap; justify-content: center">
						{#if r.folder}<button class="btn-acid" onclick={openReward}>OPEN FOLDER</button>{/if}
						<button class="opt btn-line" style="font-size: 19px; padding: 6px 18px" data-testid="back" onclick={toArchive}>{fromMap ? 'BACK TO MAP' : 'BACK TO ARCHIVE'}</button>
					</div>
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.photo {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.flash {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
		background: #000;
		transition: opacity 0.25s;
	}
	.places {
		position: absolute;
		left: 50%;
		top: 78px;
		transform: translateX(-50%);
		z-index: 96;
		display: flex;
		gap: 6px;
		background: #000;
		border: 1px solid #e8e8e8;
		padding: 6px;
	}
	.places button {
		background: transparent;
		color: #e8e8e8;
		border: 1px solid #555;
		padding: 4px 16px;
		font-size: 19px;
	}
	.places button.on {
		background: #e4ff3a;
		color: #050505;
	}
	.pond-hud {
		position: absolute;
		left: 30px;
		top: 84px;
		z-index: 96;
		font-size: 17px;
		color: #e8e8e8;
		text-shadow: 0 0 6px #000;
	}
	.pond-hud .rec {
		color: #ff3ea5;
	}
	.pano-hint {
		position: absolute;
		right: 30px;
		top: 84px;
		z-index: 96;
		font-size: 17px;
		color: #e4ff3a;
	}
	.dash {
		position: absolute;
		left: 30px;
		top: 80px;
		z-index: 96;
		background: rgba(0, 0, 0, 0.75);
		border: 1px solid #e8e8e8;
		min-width: 210px;
	}
	.drive-hint {
		position: absolute;
		left: 30px;
		bottom: 74px;
		z-index: 96;
		font-size: 18px;
		background: rgba(0, 0, 0, 0.7);
		padding: 4px 10px;
	}
	.drive-btns {
		position: absolute;
		right: 30px;
		bottom: 74px;
		z-index: 96;
		display: flex;
		gap: 8px;
	}
	.drive-btns button {
		background: #000;
		padding: 4px 14px;
	}
	.arrived {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 97;
		box-shadow: 10px 10px 0 #e4ff3a;
		width: min(460px, 90%);
	}
	.grid-lines {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 90;
		background-image: linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
		background-size: 60px 60px;
	}
	.crn {
		position: absolute;
		width: 28px;
		height: 28px;
		z-index: 91;
		pointer-events: none;
		border: 0 solid #e8e8e8;
	}
	.top {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 60px;
		z-index: 95;
		background: #000;
		border-bottom: 1px solid #333;
		display: flex;
		align-items: center;
		gap: 18px;
		padding: 0 20px;
	}
	.dots {
		display: flex;
		gap: 4px;
	}
	.dots span {
		width: 18px;
		height: 8px;
		border: 1px solid #e8e8e8;
	}
	.bottom {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 56px;
		z-index: 95;
		background: #000;
		border-top: 1px solid #333;
		overflow: hidden;
		display: flex;
		align-items: center;
	}
	.bottom .marq {
		font-size: 18px;
		color: #6f6f6f;
	}
	.narrative {
		position: absolute;
		left: 40px;
		bottom: 90px;
		z-index: 96;
		width: min(620px, 62%);
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.cartoon-box {
		position: absolute;
		left: 0;
		right: 0;
		top: 60px;
		bottom: 56px;
	}
	/* у мультсцены окно текста — компактное, в углу, чтобы не закрывать персонажей */
	.narrative.corner {
		left: auto;
		right: 24px;
		bottom: 72px;
		width: auto;
		max-width: min(420px, 40%);
	}
	.narrative.corner .choices {
		padding-top: 12px;
	}
	.nwin {
		background: rgba(0, 0, 0, 0.85);
		border: 1px solid #e8e8e8;
	}
	.nwin .sq > span {
		width: 6px;
		height: 6px;
	}
	.choices {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		padding: 0 18px 16px;
	}
	.choices button {
		background: transparent;
		color: #e8e8e8;
		border: 1px solid #e8e8e8;
		padding: 6px 16px;
		font-size: 19px;
		letter-spacing: 1px;
	}
	.overlay {
		position: absolute;
		inset: 0;
		z-index: 97;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.drunk {
		width: min(520px, 90%);
		background: #e0442b;
		border: 1px solid #fff;
		color: #050505;
	}
	.end {
		width: min(500px, 90%);
		box-shadow: 10px 10px 0 #e4ff3a;
	}
	@media (max-width: 900px) {
		.top {
			gap: 10px;
			padding: 0 10px;
		}
		.top .dot {
			font-size: 16px !important;
		}
		.dots {
			display: none;
		}
		.narrative {
			left: 12px;
			right: 12px;
			width: auto;
			bottom: 70px;
		}
		.narrative.corner {
			left: auto;
			right: 10px;
			bottom: 64px;
			max-width: 70%;
		}
		.dash {
			left: 10px;
			min-width: 0;
		}
		.drive-hint,
		.pano-hint {
			display: none;
		}
		.pond-hud {
			left: 12px;
			top: 64px;
			font-size: 14px;
		}
		.drive-btns {
			right: 10px;
			bottom: 66px;
		}
		.places {
			top: 70px;
		}
		.places button {
			padding: 4px 10px;
		}
	}
</style>
