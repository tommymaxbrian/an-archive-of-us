<!-- ГЛАВА 06 · TO BE CONTINUED. Заготовка: письмо + кодовый замок (демо пасхалки). -->
<script lang="ts">
	import ChapterShell from '#lib/components/archive/ChapterShell.svelte';
	import CodeLock from '#lib/easter-eggs/CodeLock.svelte';
</script>

<ChapterShell slug="to-be-continued">
	<div class="reading">
		<p class="quote">[ здесь будет письмо ]</p>
		<p class="mono">A locked drawer. Demo code: <em>always</em></p>
		<CodeLock target="future-drawer" hint="what will we be?" />
	</div>
</ChapterShell>
