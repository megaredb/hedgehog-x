<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import FrameCell from './page-parts/FrameCell.svelte';
	import { page } from '$app/state';
	import { createFrameThemeSrc } from './page-parts/frame-theme.svelte';

	const frameSrc = createFrameThemeSrc();

	const MOBILE_WIDTH = 390;
	const MOBILE_HEIGHT = 844;
	const NARROW_WIDTH = 320;
	const NARROW_HEIGHT = 720;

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

	const narrowPages = [
		{ path: '/', label: 'главная · узкий экран' },
		{ path: '/books', label: 'каталог · узкий экран' }
	];
</script>

<BoardSection
	id="level-mobile"
	index="09"
	title="mobile — настоящие мобильные артборды"
	subtitle="Те же реальные маршруты в iframe шириной 390px (плюс 320px для узких устройств). @media-точки срабатывают от ширины viewport iframe, а не от transform-масштабирования: страница получает мобильный layout как на устройстве."
>
	<p class="mobile-lede">
		Каждый артборд — iframe в своём viewport; рамка только обозначает устройство. Внутри — настоящая
		страница: мобильная шапка, меню, карточки и состояния. Как и в галерее, iframe статичен (<code
			>pointer-events: none</code
		>), путь открывается по ссылке в новой вкладке.
	</p>

	<div class="mobile-row">
		<FrameCell
			path="/"
			src={frameSrc('/')}
			label="главная"
			width={MOBILE_WIDTH}
			height={MOBILE_HEIGHT}
			variant="phone"
		/>

		<FrameCell
			path="/"
			src={frameSrc('/')}
			label="мобильное меню открыто · реальный Sheet"
			width={MOBILE_WIDTH}
			height={MOBILE_HEIGHT}
			variant="phone"
			openMenu
		/>

		{#each dynamicMobilePages as sample (sample.path)}
			<FrameCell
				path={sample.path}
				src={frameSrc(sample.path)}
				label={sample.label}
				width={MOBILE_WIDTH}
				height={MOBILE_HEIGHT}
				variant="phone"
			/>
		{/each}

		{#each mobilePages.slice(1) as page (page.path)}
			<FrameCell
				path={page.path}
				src={frameSrc(page.path)}
				label={page.label}
				width={MOBILE_WIDTH}
				height={MOBILE_HEIGHT}
				variant="phone"
			/>
		{/each}

		{#each narrowPages as page (page.path)}
			<FrameCell
				path={page.path}
				src={frameSrc(page.path)}
				label={page.label}
				width={NARROW_WIDTH}
				height={NARROW_HEIGHT}
				variant="phone"
			/>
		{/each}
	</div>

	<p class="mobile-foot">
		Ширина 390px — iPhone 14/15 (логические пиксели), 320px — компактные устройства. Внутри
		390px-кадра истинно <code>matchMedia('(max-width: 1023px)')</code>, а сайдбар
		<code>lg:flex</code> скрыт: мобильная шапка рендерится без эмуляции и transform-трюков.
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
	.mobile-row {
		display: flex;
		flex-wrap: nowrap;
		align-items: flex-start;
		gap: 44px 30px;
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
