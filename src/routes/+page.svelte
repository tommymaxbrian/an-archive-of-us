<!--
	ГЛАВНАЯ СТРАНИЦА — обложка архива.
	Временный (фундаментальный) вариант: полноценный визуальный дизайн — следующий этап.
-->
<script lang="ts">
	import { site } from '#lib/config/site.ts';
	import { archiveDate } from '#lib/utils/media.ts';
	import { link } from '#lib/utils/links.ts';
	import Button from '#lib/components/ui/Button.svelte';
	import Secret from '#lib/easter-eggs/Secret.svelte';
	import { gsap, motionOK, scene } from '#lib/animations/gsap.ts';
	import { parallax } from '#lib/animations/actions.ts';
	import { duration, ease } from '#lib/config/motion.ts';

	let root: HTMLElement;

	$effect(() => {
		if (!motionOK()) return;
		return scene(root, () => {
			const tl = gsap.timeline({ defaults: { ease: ease.out } });
			tl.from('.stamp', { opacity: 0, y: -8, duration: duration.slow })
				.from('.title-line', { opacity: 0, y: 40, filter: 'blur(8px)', stagger: 0.18, duration: duration.dream }, '-=0.4')
				.from('.subtitle', { opacity: 0, duration: duration.slow }, '-=0.8')
				.from('.tagline', { opacity: 0, y: 10, duration: duration.slow }, '-=0.3')
				.from('.enter', { opacity: 0, y: 10, duration: duration.base }, '-=0.2');
		});
	});
</script>

<svelte:head>
	<title>{site.title}</title>
</svelte:head>

<main class="cover" bind:this={root}>
	<div class="haze" aria-hidden="true" use:parallax={{ depth: 0.06 }}></div>

	<div class="inner container">
		<p class="stamp label">
			<span>{site.metDateLabel}</span>
			<time datetime={site.metDate}>{archiveDate(site.metDate)}</time>
		</p>

		<h1 class="title">
			<Secret id="home-logo" visible label="AN ARCHIVE OF US">
				<span class="title-line">AN ARCHIVE</span>
				<span class="title-line"><em>of</em> US</span>
			</Secret>
		</h1>

		<p class="subtitle mono">{site.subtitle}</p>
		<p class="tagline quote">“{site.tagline}”</p>

		<div class="enter">
			<Button href={link('/archive/')} data-testid="enter">{site.enterLabel}</Button>
		</div>
	</div>

	<Secret id="archive-dust" label="a speck of dust" style="right: 9%; bottom: 18%;" />
</main>

<style>
	.cover {
		position: relative;
		min-height: 100vh;
		min-height: 100dvh;
		display: grid;
		place-items: center;
		overflow: hidden;
		background:
			radial-gradient(ellipse at 30% 20%, rgb(233 227 212 / 0.12), transparent 60%),
			radial-gradient(ellipse at 80% 90%, rgb(166 95 81 / 0.25), transparent 55%),
			var(--forest);
		color: var(--paper);
		text-align: center;
	}
	.haze {
		position: absolute;
		inset: -10%;
		background:
			radial-gradient(circle at 50% 45%, var(--glow), transparent 45%),
			radial-gradient(circle at 20% 80%, rgb(89 108 89 / 0.5), transparent 40%);
		filter: blur(30px);
		pointer-events: none;
	}
	.inner {
		position: relative;
		display: grid;
		justify-items: center;
		gap: var(--space-5);
		padding-block: var(--space-9);
	}
	.stamp {
		display: flex;
		gap: var(--space-3);
		color: var(--dust);
		border: 1px solid rgb(197 189 170 / 0.5);
		padding: var(--space-1) var(--space-3);
		rotate: -2deg;
	}
	.title {
		font-size: var(--text-hero);
		font-weight: 400;
		letter-spacing: 0.04em;
		line-height: 0.95;
	}
	.title-line {
		display: block;
	}
	.title em {
		font-style: italic;
		color: var(--dust);
		font-size: 0.6em;
		vertical-align: middle;
	}
	.subtitle {
		font-size: var(--text-sm);
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		color: var(--dust);
		margin: 0;
	}
	.tagline {
		max-width: 28rem;
		margin: 0;
		opacity: 0.9;
	}
	.enter {
		margin-top: var(--space-5);
	}
	.enter :global(.btn) {
		background: var(--paper);
		color: var(--forest);
		border-color: var(--paper);
	}
</style>
