<!--
	Скрытый (или полу-скрытый) кликабельный объект для пасхалок.
	Сам ничего не решает — только сообщает движку: «на меня нажали».

	<Secret id="archive-dust" label="a speck of dust" style="top: 40%; left: 12%;" />
	<Secret id="home-logo" visible>…любое содержимое…</Secret>

	id    — имя объекта (target в eggs.json)
	label — описание для экранных дикторов и клавиатуры
	visible — показать содержимое как обычный элемент (иначе — почти невидимая точка)
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { eggs } from './engine.svelte';

	interface Props {
		id: string;
		label?: string;
		visible?: boolean;
		style?: string;
		class?: string;
		children?: Snippet;
	}

	let { id, label = 'something hidden', visible = false, style = '', class: cls = '', children }: Props = $props();
</script>

<button
	type="button"
	class="secret {cls}"
	class:invisible={!visible}
	{style}
	aria-label={label}
	data-secret={id}
	onclick={() => eggs.click(id)}
>
	{#if children}{@render children()}{/if}
</button>

<style>
	.secret {
		background: none;
		border: 0;
		padding: 0;
		margin: 0;
		color: inherit;
		font: inherit;
		cursor: inherit;
	}

	/* Невидимая версия: маленькая пылинка, достаточно большая для пальца */
	.invisible {
		position: absolute;
		width: var(--touch-target);
		height: var(--touch-target);
		display: grid;
		place-items: center;
		opacity: 1;
	}
	.invisible::after {
		content: '';
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: currentColor;
		opacity: 0.25;
	}
	.invisible:focus-visible::after {
		opacity: 0.8;
	}
</style>
