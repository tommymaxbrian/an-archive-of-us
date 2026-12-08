<!-- Страница ошибки (например, неверный адрес) — в стиле системного окна архива -->
<script lang="ts">
	import { page } from '$app/state';
	import { link } from '#lib/utils/links.ts';
	import { site } from '#lib/config/site.ts';
</script>

<svelte:head>
	<title>{page.status} · {site.title}</title>
</svelte:head>

<main class="err">
	<div class="card box">
		<div class="card-strip"><span>error_{page.status}.sys</span><span>warning!!!</span></div>
		<div class="inner">
			<p class="dot" style="font-size: 30px; margin: 0">FILE NOT FOUND</p>
			<p class="hand" style="font-size: 24px; color: var(--acid); margin: 0">Maybe it hasn't happened yet.</p>
			<a class="btn-line" href={link('/')}>← ARCHIVE</a>
		</div>
	</div>
</main>

<style>
	.err {
		min-height: 100vh;
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: 20px;
		background: #050505;
		color: #e8e8e8;
		font-family: var(--font-mono);
	}
	.box {
		width: min(460px, 100%);
		box-shadow: 10px 10px 0 var(--acid);
	}
	.inner {
		padding: 22px;
		display: flex;
		flex-direction: column;
		gap: 14px;
		align-items: flex-start;
	}
	a {
		text-decoration: none;
	}
</style>
