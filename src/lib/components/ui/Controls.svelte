<!--
	Постоянные переключатели в углу экрана: звук и анимации.
-->
<script lang="ts">
	import { audio } from '#lib/audio/audio.svelte.ts';
	import { settings, saveSettings, prefersReducedMotion } from '#lib/storage/settings.svelte.ts';

	function toggleSound() {
		audio.unlock();
		audio.toggleMute();
		if (!settings.muted) audio.sfx('click');
	}

	function toggleMotion() {
		settings.motion = prefersReducedMotion() ? 'full' : 'reduced';
		saveSettings();
		document.documentElement.dataset.motion = settings.motion;
	}

	const reduced = $derived(settings.motion === 'reduced');
</script>

<div class="controls">
	<button
		type="button"
		class="ctrl"
		data-testid="sound-toggle"
		aria-pressed={!settings.muted}
		aria-label={settings.muted ? 'Turn sound on' : 'Turn sound off'}
		onclick={toggleSound}
	>
		<span aria-hidden="true">{settings.muted ? '♪̸' : '♪'}</span>
		<span class="txt">{settings.muted ? 'sound off' : 'sound on'}</span>
	</button>
	<button
		type="button"
		class="ctrl"
		data-testid="motion-toggle"
		aria-pressed={!reduced}
		aria-label={reduced ? 'Turn animations on' : 'Reduce animations'}
		onclick={toggleMotion}
	>
		<span aria-hidden="true">{reduced ? '◇' : '◆'}</span>
		<span class="txt">{reduced ? 'still' : 'motion'}</span>
	</button>
</div>

<style>
	.controls {
		position: fixed;
		right: max(var(--space-3), env(safe-area-inset-right));
		bottom: max(var(--space-3), env(safe-area-inset-bottom));
		z-index: var(--z-nav);
		display: flex;
		gap: var(--space-2);
	}
	.ctrl {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-height: var(--touch-target);
		min-width: var(--touch-target);
		justify-content: center;
		padding: 0 var(--space-3);
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		letter-spacing: var(--tracking-mono);
		color: var(--paper);
		background: rgb(37 55 47 / 0.82);
		border: 1px solid rgb(233 227 212 / 0.3);
		border-radius: 999px;
		backdrop-filter: blur(6px);
	}
	@media (max-width: 640px) {
		.txt {
			display: none;
		}
	}
</style>
