<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import ViewportRow from './viewport-parts/ViewportRow.svelte';
	import type { ViewportFrame, ViewportPreset } from './viewport-parts/viewports';
	import { VIEWPORTS } from './viewport-parts/viewports';
	import { page } from '$app/state';
	import { createFrameThemeSrc } from './page-parts/frame-theme.svelte';

	const frameSrc = createFrameThemeSrc();

	const dynamicMobilePages = $derived.by(() => [
		...(page.data.sampleBroadcastPath
			? [{ path: page.data.sampleBroadcastPath, label: 'трансляция · детали и панели' }]
			: []),
		...(page.data.sampleVolumePath
			? [{ path: page.data.sampleVolumePath, label: 'том · шапка и главы' }]
			: [])
	]);

	const mobilePages = [
		{ path: '/', label: 'главная' },
		{ path: '/books', label: 'каталог книг' },
		{ path: '/books/overlord', label: 'книга «Повелитель»' },
		{ path: '/broadcasts', label: 'трансляции' },
		{ path: '/subscription', label: 'подписка' },
		{ path: '/support', label: 'поддержать автора' },
		{ path: '/settings', label: 'настройки' },
		{ path: '/downloads', label: 'загрузки' }
	];

	/** Все кадры группы получают один и тот же реальный viewport. */
	function framesFor(
		preset: ViewportPreset,
		items: { path: string; label: string; openMenu?: boolean }[]
	): ViewportFrame[] {
		return items.map((item) => ({ ...item, width: preset.width, height: preset.height }));
	}

	const broadcastLandscape = $derived.by((): { path: string; label: string }[] =>
		page.data.sampleBroadcastPath
			? [{ path: page.data.sampleBroadcastPath, label: 'трансляция · landscape-табы' }]
			: []
	);

	const groups = $derived.by<
		{ id: string; title: string; note: string; frames: ViewportFrame[] }[]
	>(() => [
		{
			id: 'phone-390',
			title: 'телефон · 390 × 844',
			note: 'Базовая портретная матрица: все ключевые страницы, открытое мобильное меню и динамические примеры из БД. Ширина ниже sm — одна колонка и увеличенные тач-цели.',
			frames: framesFor(VIEWPORTS.phone, [
				{ path: '/', label: 'главная' },
				{ path: '/', label: 'мобильное меню открыто · реальный Sheet', openMenu: true },
				...dynamicMobilePages,
				...mobilePages.slice(1)
			])
		},
		{
			id: 'phone-320x568',
			title: 'компактный телефон · 320 × 568',
			note: 'Нижняя граница ширины (320px) и короткий экран: плотные формы настроек и вертикальный скролл без горизонтального выезда.',
			frames: framesFor(VIEWPORTS.narrowShort, [
				{ path: '/settings', label: 'настройки · короткий экран' }
			])
		},
		{
			id: 'phone-320x720',
			title: 'узкий экран · 320 × 720',
			note: 'Та же раскладка ниже sm (320 < 640); длинная страница на минимальной поддерживаемой ширине.',
			frames: framesFor(VIEWPORTS.narrow, [
				{ path: '/', label: 'главная · узкий экран' },
				{ path: '/books', label: 'каталог · узкий экран' }
			])
		},
		{
			id: 'phone-430x932',
			title: 'крупный телефон · 430 × 932',
			note: 'Ширина всё ещё < 640: базовые стили и max-sm-тач-цели сохраняются, меняется только доступное место.',
			frames: framesFor(VIEWPORTS.phoneLarge, [
				{ path: '/books', label: 'каталог · крупный телефон' }
			])
		},
		{
			id: 'tablet-768x1024',
			title: 'планшет · 768 × 1024 (md, ещё без lg)',
			note: 'md (≥768) включает md:отступы и типографику, desktop-плеер и right-drawer комментариев, но сайдбар ещё скрыт: 768 < 1024.',
			frames: framesFor(VIEWPORTS.tabletPortrait, [
				{ path: '/', label: 'главная · md, без сайдбара' },
				{ path: '/books', label: 'каталог · md-сетка' },
				{ path: '/broadcasts', label: 'трансляции · md' },
				{ path: '/settings', label: 'настройки · md, вкладки сверху' }
			])
		},
		{
			id: 'landscape-568x320',
			title: 'телефон landscape · 568 × 320',
			note: 'max-lg:landscape и height ≤ 500: showcase прячет «все книги» и сжимает hero; у трансляции — landscape-табы вместо портретных; GlobalPlayer компактнее.',
			frames: framesFor(VIEWPORTS.landscapeSmall, [
				{ path: '/', label: 'главная · showcase landscape' },
				...broadcastLandscape
			])
		},
		{
			id: 'landscape-844x390',
			title: 'телефон landscape · 844 × 390',
			note: 'max-lg:landscape-раскладка: landscape-табы и чат 48% у трансляции, компактные контролы; списки получают sm/md-колонки.',
			frames: framesFor(VIEWPORTS.landscapePhone, [
				{ path: '/books', label: 'каталог · landscape' },
				{ path: '/broadcasts', label: 'трансляции · landscape' },
				...broadcastLandscape
			])
		},
		{
			id: 'landscape-932x430',
			title: 'телефон landscape · 932 × 430',
			note: 'Ландшафт ниже lg: мобильная шапка остаётся, landscape-правила активны; 932px всё ещё < 1024.',
			frames: framesFor(VIEWPORTS.landscapeLarge, [
				{ path: '/subscription', label: 'подписка · landscape' },
				{ path: '/settings', label: 'настройки · landscape' }
			])
		},
		{
			id: 'landscape-1024x768',
			title: 'планшет landscape · 1024 × 768 = lg',
			note: 'Ровно порог lg: сайдбар виден, header скрыт, desktop-табы и 280px-меню настроек. Кастомный showcase-кроп (max-width: 1024 landscape) при этом ещё действует — 1024 включительно.',
			frames: framesFor(VIEWPORTS.landscapeTablet, [
				{ path: '/', label: 'главная · сайдбар от lg' },
				{ path: '/settings', label: 'настройки · 280px-сайдбар' },
				...broadcastLandscape
			])
		}
	]);
</script>

<BoardSection
	id="level-mobile"
	index="09"
	title="mobile — портретные и ландшафтные артборды"
	subtitle="Реальные маршруты в iframe с настоящими viewport от 320×568 до 1024×768: телефоны, планшет (md) и ландшафт (max-lg:landscape, height ≤ 500, порог lg). @media срабатывают от ширины и высоты iframe, а не от transform-масштаба доски."
>
	<p class="mobile-lede">
		Каждый артборд — настоящий <code>&lt;iframe&gt;</code> в своём CSS-viewport: рамка только
		обозначает устройство. Внутри — реальная страница: шапка или сайдбар, меню, карточки и вкладки.
		Кадры статичны (<code>pointer-events: none</code>) и грузятся <code>loading="lazy"</code>; путь
		открывается по ссылке в новой вкладке. Разбор порогов и живые пары «до/после» — в уровне 15
		«breakpoints».
	</p>

	<div class="mobile-groups">
		{#each groups as group (group.id)}
			<ViewportRow title={group.title} note={group.note} frames={group.frames} {frameSrc} />
		{/each}
	</div>

	<p class="mobile-foot">
		Матрица покрывает реальные точки: <code>320×568/720</code> — ниже sm; <code>390×844</code> и
		<code>430×932</code> — телефоны; <code>768×1024</code> — md без lg; <code>568×320</code>,
		<code>844×390</code>, <code>932×430</code> — ландшафт ниже lg; <code>1024×768</code> — ровно порог
		lg (сайдбар и desktop-табы). Пороги подтверждены Playwright computed на /books, /subscription, /settings
		и /broadcasts: 639→640, 767→768, 1023→1024, 1279→1280.
	</p>
</BoardSection>

<style>
	.mobile-lede {
		max-width: 960px;
		margin: -30px 0 0;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}
	.mobile-lede code,
	.mobile-foot code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.mobile-groups {
		display: flex;
		flex-direction: column;
		gap: 52px;
		width: max-content;
	}
	.mobile-foot {
		max-width: 900px;
		margin: -30px 0 0;
		font-size: 12px;
		line-height: 1.65;
		color: var(--muted-foreground);
	}
</style>
