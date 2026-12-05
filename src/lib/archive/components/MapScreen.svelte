<!-- Карта «JULY IN VALENCIA»: каждая точка — отдельная история; клуб открывается тропинкой GO OUT -->
<script lang="ts">
	import { img, pins, texts } from '../data.ts';
	import { openPin, toArchive, ui } from '../state.svelte.ts';
</script>

<div class="screen map">
	<div class="dots-sea"></div>
	<svg viewBox="0 0 100 62" preserveAspectRatio="none" aria-hidden="true" style="position: absolute; inset: 0; width: 100%; height: 100%">
		<path d="M0 20 C 18 24, 30 12, 48 18 S 68 32, 78 26" fill="none" stroke="#E4FF3A" stroke-width=".6" stroke-dasharray="1.2 .8" />
		<path d="M4 0 L 28 62 M 0 42 L 78 34 M 40 0 L 54 62 M 10 56 L 76 6 M 60 0 L 66 62 M 0 10 L 78 16" fill="none" stroke="#3a3a3a" stroke-width=".3" />
		<circle cx="44" cy="34" r="10" fill="none" stroke="#3a3a3a" stroke-width=".3" />
	</svg>
	<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 40%; color: #7b5cff; opacity: 0.45; overflow: hidden"><div class="terrain"></div></div>
	<div class="head">
		<button class="opt btn-line" style="background: #050505" onclick={toArchive}>← ARCHIVE</button>
		<h1 class="dot glitch title">{texts.map.title}</h1>
	</div>
	<div class="px sea" aria-hidden="true">/// MEDITERRANEAN ///</div>
	{#each pins as p (p.id)}
		{@const locked = p.id === 'club' && !ui.unlocked.includes('club')}
		{@const seen = ui.pins.includes(p.id)}
		<button class="pop ico pin" data-pin={p.id} style="left: {p.x}%; top: {p.y}%" onclick={() => openPin(p.id)}>
			<div class="pin-strip" style:background={seen ? '#E4FF3A' : '#E8E8E8'}><span class="px">{p.label}</span><span class="px">{locked ? 'LOCKED' : seen ? 'SEEN' : '▶'}</span></div>
			<div class="ht frame" style="height: 90px"><img src={img(p.img)} alt="" class="ph" /></div>
		</button>
	{/each}
	<div class="hand note">{texts.map.note}</div>
</div>

<style>
	.map {
		background-color: #050505;
		background-image: linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
		background-size: 40px 40px;
	}
	.dots-sea {
		position: absolute;
		right: 0;
		top: 0;
		bottom: 0;
		width: 22%;
		background: radial-gradient(circle, rgba(62, 240, 255, 0.35) 1px, transparent 1.6px) 0 0 / 6px 6px;
	}
	.head {
		position: absolute;
		top: 20px;
		left: 24px;
		z-index: 95;
		display: flex;
		align-items: center;
		gap: 20px;
	}
	.title {
		margin: 0;
		font-size: 46px;
		line-height: 1;
		font-weight: 900;
	}
	.sea {
		position: absolute;
		right: 5%;
		top: 44%;
		z-index: 92;
		font-size: 22px;
		color: #3ef0ff;
		transform: rotate(-90deg);
	}
	.pin {
		position: absolute;
		z-index: 94;
		width: 150px;
		padding: 0;
		background: #050505;
		border: 1px solid #e8e8e8;
		color: #e8e8e8;
		text-align: left;
	}
	.pin-strip {
		height: 18px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 6px;
		color: #050505;
		font-size: 14px;
	}
	.pin img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.note {
		position: absolute;
		left: 26px;
		bottom: 22px;
		z-index: 94;
		font-size: 22px;
		color: #e4ff3a;
	}
	@media (max-width: 900px) {
		.title {
			font-size: 26px;
		}
		.head {
			left: 12px;
			gap: 10px;
		}
		.pin {
			width: 110px;
			transform: translateX(-20%);
		}
		.pin .frame {
			height: 64px !important;
		}
		.note,
		.sea {
			display: none;
		}
	}
</style>
