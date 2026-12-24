<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BoardSection from '../parts/BoardSection.svelte';
	import FrameCell from './page-parts/FrameCell.svelte';
	import { createFrameThemeSrc } from './page-parts/frame-theme.svelte';

	interface GalleryPage {
		path: string;
		label: string;
	}

	const pages: GalleryPage[] = [
		{ path: '/', label: 'главная' },
		{ path: '/books', label: 'каталог книг' },
		{ path: '/books/overlord', label: 'книга «Повелитель» · тома' },
		{ path: '/broadcasts', label: 'трансляции' },
		{ path: '/subscription', label: 'подписка' },
		{ path: '/support', label: 'поддержать автора' },
		{ path: '/about', label: 'о сайте' },
		{ path: '/community', label: 'сообщество' },
		{ path: '/donors', label: 'топ донатеров' },
		{ path: '/privacy', label: 'политика конфиденциальности' },
		{ path: '/terms', label: 'условия использования' },
		{ path: '/settings', label: 'настройки' },
		{ path: '/downloads', label: 'загрузки' },
		{ path: '/auth', label: 'вход · гость' },
		{ path: '/bookmarks', label: 'закладки · гость' }
	];

	const frameSrc = createFrameThemeSrc();
	const samplePages = $derived.by<GalleryPage[]>(() => {
		const extra: GalleryPage[] = [];
		if (page.data.sampleBroadcastPath) {
			extra.push({
				path: page.data.sampleBroadcastPath,
				label: 'трансляция · детальная страница и панели'
			});
		}
		if (page.data.sampleVolumePath) {
			extra.push({ path: page.data.sampleVolumePath, label: 'том · шапка и списки глав' });
		}
		return [...pages, ...extra];
	});
</script>

<BoardSection
	id="level-pages"
	index="08"
	title="pages — реальные страницы в iframe"
	subtitle="Настоящие маршруты в собственном viewport 1440 × 900: страница сама рисует сайдбар, шапку, breadcrumbs и свои breakpoints. iframe загружается лениво; это live-снимок, а не пересказ разметки."
>
	<p class="pages-lede">
		Viewport каждого iframe — <code>1440 × 900</code> CSS-пикселей, поэтому медиазапросы и layout
		страницы работают без подмены. <code>pointer-events: none</code>: iframe — статичный
		live-снимок, панорамирование и зум доски не ломаются. Для взаимодействия откройте путь по ссылке
		в новой вкладке (подпись слева от кадра).
	</p>

	<div class="pages-grid">
		{#each samplePages as sample (sample.path)}
			<FrameCell
				path={sample.path}
				src={frameSrc(sample.path)}
				label={sample.label}
				width={1440}
				height={900}
			/>
		{/each}
	</div>

	<p class="pages-foot">
		Админ-разделы <code>/admin/**</code> сюда не встроены: гость получает 404, а доска открыта без
		сессии. Проверить можно отдельно —
		<a href={resolve('/admin')} target="_blank" rel="noopener noreferrer">/admin</a>
		(нужна админ-сессия). Dev-маршрут <code>/dev/ui-board</code> внутри iframe не вызывается: все
		<code>src</code> — только публичные страницы.
	</p>
</BoardSection>

<style>
	.pages-lede {
		max-width: 960px;
		margin: -30px 0 0;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}
	.pages-lede code,
	.pages-foot code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.pages-grid {
		display: grid;
		grid-template-columns: repeat(2, 1440px);
		gap: 48px;
		width: max-content;
		align-items: start;
	}
	.pages-foot {
		max-width: 900px;
		margin: -30px 0 0;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}
	.pages-foot a {
		color: var(--foreground);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.pages-foot a:hover {
		text-decoration-thickness: 2px;
	}
	.pages-foot a:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
		border-radius: 2px;
	}
</style>
