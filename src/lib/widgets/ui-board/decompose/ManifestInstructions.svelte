<script lang="ts">
	const snippet = [
		'{',
		"  id: 'book-summary',",
		"  kind: 'widget', // 'widget' | 'page'",
		"  layer: 'widgets',",
		"  title: 'book-summary — карточка книги',",
		'  live: BookSummaryLive, // компонент с вкладки «Live»',
		'  parts: [',
		"    { id: 'cover', label: 'BookCover', layer: 'entities', preview: BookCoverPreview },",
		'    // …остальные части: id, label, layer, preview (+ parent, caption, pos)',
		'  ],',
		"  links: [['cover', 'title']],",
		'  size: { w: 520, h: 320 },',
		"  parent: 'page:book-details', // ключ kind:id",
		"  children: ['widget:book-tabs'] // вложенные табы",
		'}'
	].join('\n');

	const buttonSnippet = '<DecomposeButton kind="widget" id="book-tabs" />';
</script>

<section class="flex flex-col gap-3 rounded-2xl border border-border bg-card/60 p-4 sm:p-5">
	<h2 class="text-base font-extrabold tracking-tight">Как добавить манифест</h2>
	<ol class="flex list-decimal flex-col gap-2 pl-5 text-xs leading-relaxed text-muted-foreground">
		<li>
			Создайте live-компонент и компоненты частей в
			<code class="text-foreground">src/lib/widgets/ui-board/decompose/previews/</code>. Превью не
			должны зависеть от audioStore, Dexie или данных маршрута: mock-данные задаются внутри
			компонента.
		</li>
		<li>
			Добавьте объект в массив <code class="text-foreground">decomposeManifests</code> в
			<code class="text-foreground">src/lib/widgets/ui-board/decompose/manifests.ts</code>:
		</li>
	</ol>
	<pre
		class="overflow-x-auto rounded-xl border border-border bg-background p-3 text-[11px] leading-relaxed"><code
			>{snippet}</code
		></pre>
	<p class="text-xs leading-relaxed text-muted-foreground">
		Обязательные поля: <code class="text-foreground">id</code>,
		<code class="text-foreground">kind</code> (<code>'widget'</code> | <code>'page'</code>),
		<code class="text-foreground">layer</code>, <code class="text-foreground">title</code>,
		<code class="text-foreground">live</code>, <code class="text-foreground">parts</code> (у части —
		<code>id</code>, <code>label</code>, <code>layer</code>, <code>preview</code>). Необязательные:
		<code>caption</code>, <code>pos</code>, <code>parent</code>, <code>links</code>,
		<code>size</code>, <code>children</code>. <code>parent</code> и <code>children</code> — ключи
		вида <code>kind:id</code> (<code>widget:book-tabs</code>, <code>page:book-details</code>);
		<code>links</code> — пары из id частей и/или ключей манифестов.
	</p>
	<p class="text-xs leading-relaxed text-muted-foreground">
		Кнопка для доски или карточки сущности: <code class="text-foreground">{buttonSnippet}</code>
		из <code class="text-foreground">$lib/widgets/ui-board/decompose</code>.
	</p>
</section>
