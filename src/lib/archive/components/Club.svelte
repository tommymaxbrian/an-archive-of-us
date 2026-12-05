<!-- THE CLUB — 3D-клуб от первого лица: найди трёх друзей (жёлтые ромбы) и поговори с ними -->
<script lang="ts">
	import { npcs } from '../data.ts';
	import { advDlg, clubExit, dlgReply, ui } from '../state.svelte.ts';
	import Engine from './Engine.svelte';

	const found = $derived(ui.talked.filter((q) => npcs[q]?.friend).length);
	const dlg = $derived.by(() => {
		const d = ui.dlg;
		if (!d) return null;
		const n = npcs[d.id];
		const last = d.phase === 'reply' || (d.i + 1 >= n.lines.length && !n.choices);
		return {
			name: n.name,
			text: d.phase === 'reply' ? d.reply : n.lines[Math.min(d.i, n.lines.length - 1)],
			choices: d.phase === 'choices' && n.choices ? n.choices.map((c) => ({ label: c.label, pick: () => dlgReply(c.reply) })) : [{ label: last ? 'ПОКА ▸ [E]' : 'ДАЛЬШЕ ▸ [E]', pick: advDlg }]
		};
	});
</script>

<div class="screen">
	<Engine kind="club" label="3D-клуб: W/A/S/D — идти, тяни мышкой — смотреть, E — говорить" style="position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; cursor: grab" />
	<div class="top">
		<button class="opt btn-line" onclick={clubExit}>{ui.clubFrom === 'map' ? '← MAP' : '← ARCHIVE'}</button>
		<span class="dot" style="font-size: 22px">THE CLUB</span>
		<div style="flex: 1"></div>
		<span class="px" style="font-size: 20px">FRIENDS FOUND: <span style="color: #e4ff3a">{found}</span> / 3</span>
	</div>
	<div class="px hint">W/A/S/D — ИДТИ · ТЯНИ МЫШКОЙ — СМОТРЕТЬ · E — ГОВОРИТЬ · <span style="color: #e4ff3a">◆ ЖЁЛТЫЙ РОМБ = ДРУГ</span> · КЛИКНИ ПО СЦЕНЕ</div>
	{#if ui.near && !ui.dlg}
		<div class="px pop near">[E] ПОГОВОРИТЬ: {npcs[ui.near].name}</div>
	{/if}
	{#if dlg}
		<div class="pop dlg" role="dialog" aria-label={dlg.name}>
			<div class="card-strip"><span>{dlg.name}</span><span>DIALOGUE.sys</span></div>
			<div style="padding: 16px 18px; font-size: 15px; line-height: 1.7">{dlg.text}</div>
			<div style="display: flex; gap: 8px; flex-wrap: wrap; padding: 0 18px 14px">
				{#each dlg.choices as c (c.label)}<button class="opt btn-line" style="font-size: 19px; padding: 4px 14px" onclick={c.pick}>{c.label}</button>{/each}
			</div>
		</div>
	{/if}
	{#if ui.clubDone && !ui.dlg}
		<div class="pop done">
			<div class="px" style="height: 22px; display: flex; align-items: center; padding: 0 8px; background: #e4ff3a; color: #050505; font-size: 16px">ALL FRIENDS FOUND</div>
			<div style="padding: 14px; display: flex; flex-direction: column; gap: 8px">
				<div class="px" style="font-size: 18px">+ ARTIFACT: WRISTBAND → SHELF</div>
				<div class="px" style="font-size: 18px">+ FOLDER: 06_THE_CLUB</div>
				<button class="btn-acid" style="align-self: flex-start; padding: 4px 14px" onclick={clubExit}>LEAVE THE CLUB</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.top {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 56px;
		z-index: 95;
		background: #000;
		border-bottom: 1px solid #333;
		display: flex;
		align-items: center;
		gap: 18px;
		padding: 0 20px;
	}
	.hint {
		position: absolute;
		left: 20px;
		bottom: 18px;
		z-index: 96;
		font-size: 18px;
		background: rgba(0, 0, 0, 0.7);
		padding: 4px 10px;
	}
	.near {
		position: absolute;
		left: 50%;
		top: 58%;
		transform: translateX(-50%);
		z-index: 96;
		background: #000;
		border: 1px solid #e4ff3a;
		color: #e4ff3a;
		padding: 4px 14px;
		font-size: 22px;
	}
	.dlg {
		position: absolute;
		left: 50%;
		bottom: 60px;
		transform: translateX(-50%);
		z-index: 97;
		width: min(640px, 90%);
		background: rgba(5, 5, 5, 0.92);
		border: 1px solid #e8e8e8;
	}
	.done {
		position: absolute;
		right: 24px;
		top: 72px;
		z-index: 97;
		width: 320px;
		background: #050505;
		border: 1px solid #e4ff3a;
	}
	@media (max-width: 900px) {
		.hint {
			display: none;
		}
		.top {
			gap: 10px;
			padding: 0 10px;
		}
		.done {
			right: 10px;
			width: min(320px, calc(100% - 20px));
		}
	}
</style>
