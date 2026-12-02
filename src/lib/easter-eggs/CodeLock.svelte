<!--
	Кодовый замок. Правильный код хранится в eggs.json (trigger.type = "code").
	<CodeLock target="safe" hint="the day we met (DDMM)" />
-->
<script lang="ts">
	import { eggs } from './engine.svelte';
	import { audio } from '#lib/audio/audio.svelte.ts';

	interface Props {
		target: string;
		hint?: string;
		length?: number;
	}
	let { target, hint = 'enter the code', length = 4 }: Props = $props();

	let value = $state('');
	let status = $state<'idle' | 'wrong' | 'open'>('idle');

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (eggs.submitCode(target, value)) {
			status = 'open';
		} else {
			status = 'wrong';
			audio.sfx('close');
			value = '';
		}
	}
</script>

<form class="lock" class:wrong={status === 'wrong'} class:open={status === 'open'} onsubmit={submit}>
	<label class="label" for="lock-{target}">{hint}</label>
	<div class="row">
		<input
			id="lock-{target}"
			bind:value
			maxlength={length * 2}
			autocomplete="off"
			inputmode="text"
			disabled={status === 'open'}
		/>
		<button type="submit" disabled={status === 'open'}>{status === 'open' ? 'OPEN' : 'TRY'}</button>
	</div>
	<p class="mono" aria-live="polite">
		{status === 'wrong' ? 'ACCESS DENIED' : status === 'open' ? 'ACCESS GRANTED' : ''}
	</p>
</form>

<style>
	.lock {
		font-family: var(--font-mono);
		display: grid;
		gap: var(--space-2);
		max-width: 18rem;
	}
	.row {
		display: flex;
		gap: var(--space-2);
	}
	input {
		flex: 1;
		min-height: var(--touch-target);
		padding: 0 var(--space-3);
		font-family: var(--font-mono);
		letter-spacing: 0.4em;
		background: var(--paper-light);
		border: var(--border-window);
	}
	button {
		min-height: var(--touch-target);
		padding: 0 var(--space-4);
		background: var(--forest);
		color: var(--paper);
		border: 0;
		font-family: var(--font-mono);
		letter-spacing: var(--tracking-caps);
	}
	.wrong input {
		border-color: var(--rust);
	}
	.open button {
		background: var(--moss);
	}
</style>
