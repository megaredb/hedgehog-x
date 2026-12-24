<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import BoardSection from '../parts/BoardSection.svelte';
	import FrameCell from './page-parts/FrameCell.svelte';
	import { createFrameThemeSrc } from './page-parts/frame-theme.svelte';

	interface GalleryPage {
		path: string;
		label: string;
		/** Client-only tab: the real aria-pressed button is clicked inside the iframe. */
		pressText?: string;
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

	// Every admin route that ships a +page.svelte. `/admin/[legacy]` is a redirect
	// handler and renders no page of its own.
	const adminPages: GalleryPage[] = [
		{ path: '/admin', label: 'обзор' },
		{ path: '/admin/analytics', label: 'аналитика' },
		{ path: '/admin/broadcasts', label: 'трансляции' },
		{ path: '/admin/broadcasts/assets', label: 'реакции, стикеры и GIF' },
		{ path: '/admin/broadcasts/new', label: 'новая трансляция' },
		{ path: '/admin/content', label: 'контент · книги и главы' },
		{ path: '/admin/errors', label: 'журнал ошибок' },
		{ path: '/admin/media', label: 'медиатека R2' },
		{ path: '/admin/moments', label: 'модерация предложений таймкода' },
		{ path: '/admin/notifications', label: 'уведомления' },
		{ path: '/admin/site', label: 'сайт' },
		{ path: '/admin/subscriptions', label: 'подписки' },
		{ path: '/admin/users', label: 'пользователи' },
		{ path: '/admin/users/integrations', label: 'интеграции' }
	];

	const frameSrc = createFrameThemeSrc();

	function contentTabPath(
		tab: 'chapters' | 'illustrations' | 'volume',
		bookId: string | null,
		volumeId: string | null
	): string {
		const params = new SvelteURLSearchParams();
		if (bookId) params.set('book', bookId);
		if (volumeId) params.set('volume', volumeId);
		params.set('tab', tab);
		return `/admin/content?${params.toString()}`;
	}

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

	// Default tab/filter values are already covered by `adminPages`; these frames
	// open every other URL-addressable value directly. Content tabs use the real
	// sample book/volume ids from the server load, never hardcoded ids.
	const adminTabs = $derived.by<GalleryPage[]>(() => {
		const bookId: string | null = page.data.sampleBookId ?? null;
		const volumeId: string | null = page.data.sampleVolumeId ?? null;
		return [
			{
				path: contentTabPath('chapters', bookId, volumeId),
				label: 'контент · вкладка «Главы»'
			},
			{
				path: contentTabPath('illustrations', bookId, volumeId),
				label: 'контент · вкладка «Иллюстрации»'
			},
			{ path: contentTabPath('volume', bookId, volumeId), label: 'контент · вкладка «Том»' },
			{ path: '/admin/site?tab=about', label: 'сайт · «О сайте»' },
			{ path: '/admin/site?tab=support', label: 'сайт · «Поддержать»' },
			{ path: '/admin/site?tab=community', label: 'сайт · «Сообщество»' },
			{ path: '/admin/site?tab=ads', label: 'сайт · «Реклама»' },
			{ path: '/admin/site?tab=settings', label: 'сайт · «Настройки»' },
			{ path: '/admin/users?subscription=active', label: 'пользователи · «Активные»' },
			{ path: '/admin/users?subscription=expiring', label: 'пользователи · «Истекают»' },
			{ path: '/admin/users?subscription=lifetime', label: 'пользователи · «Бессрочные»' },
			{ path: '/admin/users?subscription=none', label: 'пользователи · «Без подписки»' },
			{ path: '/admin/users?subscription=blocked', label: 'пользователи · «Заблокированы»' },
			{ path: '/admin/broadcasts?filter=live', label: 'трансляции · «В эфире»' },
			{ path: '/admin/broadcasts?filter=scheduled', label: 'трансляции · «Запланированные»' },
			{ path: '/admin/broadcasts?filter=ended', label: 'трансляции · «Завершённые»' },
			{ path: '/admin/moments?status=approved', label: 'моменты · «Одобренные»' },
			{ path: '/admin/moments?status=rejected', label: 'моменты · «Отклонённые»' },
			{ path: '/admin/errors?status=resolved', label: 'ошибки · «Решённые»' },
			{ path: '/admin/errors?status=all', label: 'ошибки · «Все» по статусу' },
			{ path: '/admin/errors?source=server', label: 'ошибки · источник «Сервер»' },
			{ path: '/admin/errors?source=client', label: 'ошибки · источник «Клиент»' },
			{ path: '/admin/errors?source=media', label: 'ошибки · источник «Файлы»' },
			{
				path: '/admin/notifications',
				label: 'уведомления · вкладка «Примеры»',
				pressText: 'Примеры'
			},
			{
				path: '/admin/notifications',
				label: 'уведомления · вкладка «Кнопки Telegram»',
				pressText: 'Кнопки Telegram'
			},
			{
				path: '/admin/notifications',
				label: 'уведомления · вкладка «Последние рассылки»',
				pressText: 'Последние рассылки'
			},
			{
				path: '/admin/broadcasts/assets',
				label: 'реакции, стикеры и GIF · вкладка «Реакции»',
				pressText: 'Реакции'
			},
			{
				path: '/admin/broadcasts/assets',
				label: 'реакции, стикеры и GIF · вкладка «GIF»',
				pressText: 'GIF'
			}
		];
	});

	function frameKey(item: GalleryPage): string {
		return `${item.path}|${item.pressText ?? ''}`;
	}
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

	<section class="pages-group" aria-labelledby="pages-public-title">
		<h3 id="pages-public-title" class="pages-group-title">
			Публичные страницы <span class="pages-count">{samplePages.length} iframe</span>
		</h3>
		<div class="pages-grid">
			{#each samplePages as sample (frameKey(sample))}
				<FrameCell
					path={sample.path}
					src={frameSrc(sample.path)}
					label={sample.label}
					pressText={sample.pressText}
					width={1440}
					height={900}
				/>
			{/each}
		</div>
	</section>

	<section class="pages-group" aria-labelledby="pages-admin-title">
		<h3 id="pages-admin-title" class="pages-group-title">
			Админка <span class="pages-count">
				{adminPages.length} страниц + {adminTabs.length} вкладок
			</span>
		</h3>
		<p class="pages-group-note">
			Настоящие <code>/admin/**</code> в собственном viewport. Доска открыта только
			<code>admin</code>/<code>author</code>: гость и обычный пользователь получают 404 на весь
			<code>/dev/ui-board</code>, поэтому админские кадры доступны только в авторизованной сессии.
		</p>
		<h4 class="pages-subtitle">Страницы</h4>
		<div class="pages-grid">
			{#each adminPages as sample (`admin:${frameKey(sample)}`)}
				<FrameCell
					path={sample.path}
					src={frameSrc(sample.path)}
					label={sample.label}
					pressText={sample.pressText}
					width={1440}
					height={900}
				/>
			{/each}
		</div>
		<h4 class="pages-subtitle">Вкладки и фильтры</h4>
		<p class="pages-group-note">
			URL-адресуемые вкладки открываются отдельными <code>src</code>. У «Уведомлений» и «Реакций,
			стикеров и GIF» вкладка — локальное состояние компонента: helper доски после загрузки нажимает
			настоящую кнопку с <code>aria-pressed</code> внутри iframe. Значения по умолчанию уже показаны среди
			страниц выше.
		</p>
		<div class="pages-grid">
			{#each adminTabs as sample (`admin-tab:${frameKey(sample)}`)}
				<FrameCell
					path={sample.path}
					src={frameSrc(sample.path)}
					label={sample.label}
					pressText={sample.pressText}
					width={1440}
					height={900}
				/>
			{/each}
		</div>
	</section>

	<p class="pages-foot">
		Dev-маршрут <code>/dev/ui-board</code> внутри iframe не вызывается: все <code>src</code> —
		настоящие публичные и админские страницы. Открыть
		<a href={resolve('/admin')} target="_blank" rel="noopener noreferrer">/admin</a> в новой вкладке можно
		только в админ-сессии.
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
	.pages-group-note code,
	.pages-foot code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.pages-group {
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	.pages-group-title {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 6px 12px;
		margin: 0;
		font-size: 16px;
		line-height: 1.4;
		font-weight: 700;
		letter-spacing: -0.01em;
		color: var(--foreground);
	}
	.pages-count {
		font: 500 10px/1.4 var(--ub-mono);
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted-foreground);
		white-space: nowrap;
	}
	.pages-subtitle {
		margin: 16px 0 0;
		font-size: 11px;
		line-height: 1.4;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.pages-group-note {
		max-width: 960px;
		margin: 0;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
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
