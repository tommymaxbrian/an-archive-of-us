<!-- CONSOLE — приставка: вращающаяся модель и три мини-игры (две на canvas, файтинг на кнопках) -->
<script lang="ts">
	import { sprite, texts } from '../data.ts';
	import { fight, pickGame, ui, type GameId } from '../state.svelte.ts';
	import Engine from './Engine.svelte';

	const games: { id: GameId; title: string; sub: string; art: string }[] = [
		{ id: 'heist', title: 'STREET HEIST', sub: 'машинка по городу · WASD', art: 'repeating-linear-gradient(90deg,transparent 0 46%,#e8d36a 46% 54%,transparent 54% 100%) center/20px 30px repeat-y,linear-gradient(90deg,#8c8778 0 18%,#2b2b31 18% 82%,#8c8778 82%)' },
		{ id: 'neon', title: 'NEON DISTRICT', sub: 'кибер-стрелялка · WASD + мышь', art: 'radial-gradient(circle at 30% 40%,#ff3ea5 0 4px,transparent 5px),radial-gradient(circle at 70% 60%,#7b5cff 0 5px,transparent 6px),linear-gradient(rgba(62,240,255,.25) 1px,transparent 1px) 0 0/16px 16px,linear-gradient(90deg,rgba(62,240,255,.25) 1px,transparent 1px) 0 0/16px 16px,#07061a' },
		{ id: 'fight', title: 'LAST ROUND', sub: 'файтинг · кнопки', art: 'linear-gradient(180deg,#1a1030 0 55%,#241526 55%)' }
	];
	const paint = (pal: Record<string, string>) => sprite.join('').split('').map((ch) => (ch === '.' ? 'transparent' : pal[ch]));
	const S1 = paint({ h: '#e3b48f', r: '#E4FF3A', b: '#22263f', l: '#151829' });
	const S2 = paint({ h: '#d9a27e', r: '#ff3ea5', b: '#4a1f2a', l: '#251015' });
	const moves = [
		['punch', 'PUNCH'],
		['kick', 'KICK'],
		['block', 'BLOCK']
	] as const;

	const hint = $derived(ui.game === 'heist' ? 'WASD — ЕХАТЬ · ПРОБЕЛ — ЗАНОС · КЛИКНИ ПО ЭКРАНУ' : ui.game === 'neon' ? 'WASD — ИДТИ · МЫШЬ — ЦЕЛЬ · КЛИК — ОГОНЬ' : 'SELECT GAME');
	const back = () => (ui.game ? (ui.game = null) : (ui.mode = 'desk'));
	const shake1 = $derived(ui.f.who === 1 && ui.f.anim % 2 ? 'shake' : '');
	const shake2 = $derived(ui.f.who === 2 && ui.f.anim % 2 ? 'shake' : '');
</script>

<div class="screen px console">
	<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 45%; color: #ff3ea5; opacity: 0.3; overflow: hidden"><div class="terrain"></div></div>
	<div class="head">
		<button class="opt cbtn" onclick={back}>{ui.game ? '← GAMES' : '← ARCHIVE'}</button>
		<span class="dot" style="font-size: 34px; letter-spacing: 3px">CONSOLE</span>
		<div style="flex: 1"></div>
		<span class="hint" style="color: #7d84b8">{hint}</span>
	</div>

	{#if !ui.game}
		<div class="menu">
			<div class="model">
				<Engine kind="console3d" label="3D-модель приставки" style="width: 100%; height: 100%; image-rendering: pixelated" />
				<div style="position: absolute; left: 8px; top: 6px; font-size: 18px; color: #e4ff3a">/// INSERT DISC ///</div>
				<div style="position: absolute; right: 8px; bottom: 6px; font-size: 16px; color: #7d84b8">{texts.console.modelNote}</div>
			</div>
			<div class="games">
				{#each games as gm (gm.id)}
					<button class="ico game" data-game={gm.id} onclick={() => pickGame(gm.id)}>
						<div style="height: 110px; background: {gm.art}"></div>
						<span style="font-size: 28px; line-height: 1">{gm.title}</span>
						<span style="font-size: 17px; color: #7d84b8">{gm.sub}</span>
					</button>
				{/each}
			</div>
		</div>
	{:else if ui.game === 'heist' || ui.game === 'neon'}
		<div class="stage">
			<div class="tv">
				{#key ui.game}
					<Engine kind={ui.game} label={ui.game === 'heist' ? 'STREET HEIST: WASD — ехать, пробел — занос' : 'NEON DISTRICT: WASD — идти, мышь — цель, клик — огонь'} style="width: 100%; height: 100%; image-rendering: pixelated{ui.game === 'neon' ? '; cursor: crosshair' : ''}" />
				{/key}
			</div>
		</div>
	{:else}
		<div class="fight">
			<div class="bars">
				<div style="flex: 1"><div>YOU</div><div class="hp"><div style="width: {ui.f.hp1}%; background: #e4ff3a"></div></div></div>
				<div style="font-size: 40px; color: #ff3ea5">VS</div>
				<div style="flex: 1; text-align: right"><div>{texts.console.rival}</div><div class="hp" style="display: flex; justify-content: flex-end"><div style="width: {ui.f.hp2}%; background: #7f8cff"></div></div></div>
			</div>
			<div class="arena">
				<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 45%; color: #e4ff3a; opacity: 0.4"><div class="terrain"></div></div>
				<div class="spr {shake1}" aria-hidden="true">{#each S1 as c, i (i)}<div style:background={c}></div>{/each}</div>
				<div class="spr {shake2}" aria-hidden="true" style="transform: scaleX(-1)">{#each S2 as c, i (i)}<div style:background={c}></div>{/each}</div>
				<div class="log" role="status">{ui.f.log}</div>
			</div>
			<div style="display: flex; gap: 14px; flex-wrap: wrap; justify-content: center">
				{#each moves as [q, l] (q)}<button class="opt cbtn move" onclick={() => fight(q)}>{l}</button>{/each}
			</div>
		</div>
	{/if}
</div>

<style>
	.console {
		background: #05060b;
		color: #d8dcff;
		font-size: 22px;
		font-family: var(--font-px);
	}
	.head {
		position: absolute;
		top: 18px;
		left: 24px;
		right: 24px;
		z-index: 95;
		display: flex;
		align-items: center;
		gap: 20px;
	}
	.cbtn {
		background: transparent;
		color: #d8dcff;
		border: 2px solid #3b4170;
		padding: 4px 14px;
		font-family: var(--font-px);
		font-size: 20px;
	}
	.menu {
		position: absolute;
		inset: 76px 40px 30px;
		z-index: 94;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 18px;
		overflow-y: auto;
	}
	.model {
		position: relative;
		flex: none;
		width: min(520px, 90%);
		height: 230px;
		border: 1px solid #3b4170;
		background: radial-gradient(ellipse at 50% 80%, rgba(123, 92, 255, 0.25), transparent 70%);
	}
	.games {
		display: flex;
		gap: 22px;
		flex-wrap: wrap;
		justify-content: center;
	}
	.game {
		width: 240px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		background: #0d0f1c;
		border: 2px solid #3b4170;
		padding: 10px;
		color: #d8dcff;
		font-family: var(--font-px);
		text-align: left;
	}
	.stage {
		position: absolute;
		inset: 76px 24px 24px;
		z-index: 94;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.tv {
		width: min(100%, calc((100vh - 120px) * 16 / 9));
		aspect-ratio: 16 / 9;
		border: 2px solid #3b4170;
		box-shadow: 0 0 40px rgba(123, 92, 255, 0.35);
	}
	.fight {
		position: absolute;
		inset: 90px 40px 40px;
		z-index: 94;
		display: flex;
		flex-direction: column;
		gap: 16px;
		align-items: center;
	}
	.bars {
		width: min(900px, 100%);
		display: flex;
		gap: 30px;
		align-items: center;
	}
	.hp {
		height: 18px;
		border: 2px solid #d8dcff;
	}
	.hp > div {
		height: 100%;
		transition: width 0.3s;
	}
	.arena {
		position: relative;
		width: min(900px, 100%);
		height: 300px;
		overflow: hidden;
		background: linear-gradient(180deg, #1a1030 0%, #3a1838 60%, #120c14 100%);
		display: flex;
		align-items: flex-end;
		justify-content: space-around;
		padding-bottom: 30px;
	}
	.spr {
		position: relative;
		display: grid;
		grid-template-columns: repeat(10, 8px);
	}
	.spr > div {
		width: 8px;
		height: 8px;
	}
	.log {
		position: absolute;
		top: 16px;
		left: 0;
		right: 0;
		text-align: center;
		font-size: 26px;
		color: #ffe1a8;
	}
	.move {
		background: #0d0f1c;
		padding: 8px 22px;
		font-size: 26px;
		min-width: 130px;
	}
	@media (max-width: 900px) {
		.hint {
			display: none;
		}
		.head {
			left: 12px;
			right: 12px;
			gap: 12px;
		}
		.menu,
		.fight {
			inset: 70px 12px 12px;
		}
	}
</style>
