<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import LiveModalFrame from '../modal-parts/LiveModalFrame.svelte';
	import { resolve } from '$app/paths';
	import { Input } from '$lib/shared/ui/input';
	import { Textarea } from '$lib/shared/ui/textarea';
	import * as Select from '$lib/shared/ui/select';
	import { Slider } from '$lib/shared/ui/slider';
	import { TabBar, type TabBarItem } from '$lib/shared/ui/tabs';
	import * as Dialog from '$lib/shared/ui/dialog';
	import * as Accordion from '$lib/shared/ui/accordion';
	import * as Drawer from '$lib/shared/ui/drawer';
	import * as Sheet from '$lib/shared/ui/sheet';
	import { Button, buttonVariants } from '$lib/shared/ui/button';
	import * as Avatar from '$lib/shared/ui/avatar';
	import * as Breadcrumb from '$lib/shared/ui/breadcrumb';
	import * as DropdownMenu from '$lib/shared/ui/dropdown-menu';
	import * as Item from '$lib/shared/ui/item';
	import { Label } from '$lib/shared/ui/label';
	import { Separator } from '$lib/shared/ui/separator';
	import {
		Table,
		TableBody,
		TableCaption,
		TableCell,
		TableFooter,
		TableHead,
		TableHeader,
		TableRow
	} from '$lib/shared/ui/table';
	import {
		formatBookOgTitle,
		formatVolumeOgTitle,
		resolveOgMetadata,
		type ResolvedOgMetadata
	} from '$lib/shared/ui/seo';
	import { BookOpen, Bookmark, ChevronDown, Download, Pencil, Trash2 } from '@lucide/svelte';
	import {
		BitcoinIcon,
		BoostyIcon,
		DiscordIcon,
		EthereumIcon,
		GithubIcon,
		GramIcon,
		TelegramIcon,
		TetherIcon,
		TonIcon,
		TronIcon,
		VkIcon,
		WaltIcon,
		XautIcon
	} from '$lib/shared/ui/brand-icons';

	type DemoTab = 'chat' | 'program' | 'bookmarks';
	type DemoSelectValue = 'hobbit' | 'dune' | 'overlord';

	const tabItems: TabBarItem<DemoTab>[] = [
		{ value: 'chat', label: 'Чат' },
		{ value: 'program', label: 'Программа' },
		{ value: 'bookmarks', label: 'Закладки' }
	];

	const selectItems: { value: DemoSelectValue; label: string }[] = [
		{ value: 'hobbit', label: 'Хоббит' },
		{ value: 'dune', label: 'Дюна' },
		{ value: 'overlord', label: 'Владыка' }
	];

	const brandIcons = [
		{ label: 'Bitcoin', Icon: BitcoinIcon },
		{ label: 'Boosty', Icon: BoostyIcon },
		{ label: 'Discord', Icon: DiscordIcon },
		{ label: 'Ethereum', Icon: EthereumIcon },
		{ label: 'GitHub', Icon: GithubIcon },
		{ label: 'GRAM', Icon: GramIcon },
		{ label: 'Telegram', Icon: TelegramIcon },
		{ label: 'Tether', Icon: TetherIcon },
		{ label: 'TON', Icon: TonIcon },
		{ label: 'Tron', Icon: TronIcon },
		{ label: 'VK', Icon: VkIcon },
		{ label: 'Walt', Icon: WaltIcon },
		{ label: 'Tether Gold', Icon: XautIcon }
	];

	let inputValue = $state('');
	let textareaValue = $state('');
	let selectValue = $state<DemoSelectValue>('hobbit');
	let sliderValue = $state(40);
	let desktopTab = $state<DemoTab>('chat');
	let mobileTab = $state<DemoTab>('chat');
	let landscapeTab = $state<DemoTab>('program');
	let dialogOpen = $state(true);
	let sheetOpen = $state(true);
	let drawerBottomOpen = $state(true);
	let drawerRightOpen = $state(true);
	let drawerTriggerOpen = $state(false);
	let accordionSingle = $state('about');
	let accordionMultiple = $state<string[]>(['about', 'languages']);
	let dropdownTriggerOpen = $state(false);
	let dropdownMenuOpen = $state(false);
	let dropdownMenuAnchor = $state<HTMLDivElement | null>(null);
	let dropdownCheckboxValues = $state<string[]>(['download']);
	let dropdownRadioValue = $state('comfort');
	const breadcrumbHome = resolve('/dev/ui-board');
	const DEMO_AVATAR_IMAGE = '/logo.webp';
	// data:-URL не попадает в отчёт о недоступном медиа и не ходит в сеть.
	const DEMO_BROKEN_AVATAR = 'data:image/png;base64,broken';
	const seoBookTitle = formatBookOgTitle('Хоббит, или Туда и обратно');
	const seoBookMeta = resolveOgMetadata(
		{
			title: seoBookTitle,
			description: 'Аудиокнига Дж. Р. Р. Толкина: полная версия и главы для прослушивания.',
			image: '/logo.webp',
			type: 'book',
			url: '/books/hobbit'
		},
		null,
		'https://board.example.test'
	);
	const seoVolumeTitle = formatVolumeOgTitle('Тихий океан', 'Владыка');
	const seoVolumeMeta = resolveOgMetadata(
		{
			title: seoVolumeTitle,
			description: 'Глава 12 аудиокниги «Владыка» — слушайте онлайн.',
			image: '/logo.webp',
			type: 'music.album',
			audio: '/audio/demo-chapter-12.mp3',
			url: '/books/overlord/volume-1'
		},
		null,
		'https://board.example.test'
	);
	const seoDefaultMeta = resolveOgMetadata({ title: '' }, null, 'https://board.example.test');

	function seoEntries(meta: ResolvedOgMetadata): [string, string][] {
		return [
			['title', meta.title],
			['description', meta.description],
			['type', meta.type],
			['image', meta.image],
			['audio', meta.audio ?? '—'],
			['url', meta.url],
			['siteName', meta.siteName]
		];
	}

	// Открытое меню показывает реальный Content через portal, только пока его якорь виден:
	// иначе телепортированный оверлей жил бы поверх доски при скрытой секции/поиске.
	$effect(() => {
		const anchor = dropdownMenuAnchor;
		if (!anchor) return;
		const observer = new IntersectionObserver((entries) => {
			dropdownMenuOpen = entries.some((entry) => entry.isIntersecting);
		});
		observer.observe(anchor);
		return () => observer.disconnect();
	});
</script>

<Specimen
	file="src/lib/shared/ui/field-classes.ts"
	provenance="real"
	note="w32 shared-controls: общий state-слой полей — border/focus/disabled/invalid для Input, Textarea и Select.Trigger, размеры и padding остаются локальными. demo-props — mock (подписи, значения, placeholder), ввод и выбор — локальный state доски, данные не сохраняются"
>
	<div class="ub-state-grid">
		<StateCell state="input · default" provenance="real">
			<Input aria-label="Email (демо)" placeholder="reader@example.test" bind:value={inputValue} />
		</StateCell>
		<StateCell state="input · invalid" provenance="real">
			<Input aria-label="Email с ошибкой (демо)" value="reader@" aria-invalid="true" />
		</StateCell>
		<StateCell state="input · disabled" provenance="real">
			<Input aria-label="Недоступное поле (демо)" value="Недоступно" disabled />
		</StateCell>
		<StateCell state="textarea · default" provenance="real">
			<Textarea
				aria-label="Заметка (демо)"
				placeholder="Заметка о книге"
				rows={3}
				bind:value={textareaValue}
			/>
		</StateCell>
		<StateCell state="select · invalid" provenance="real">
			<Select.Root type="single" bind:value={selectValue} items={selectItems}>
				<Select.Trigger aria-label="Книга (демо)" aria-invalid="true" class="w-48">
					<Select.Value placeholder="Выберите книгу" />
				</Select.Trigger>
				<Select.Content>
					{#each selectItems as item (item.value)}
						<Select.Item value={item.value} label={item.label} />
					{/each}
				</Select.Content>
			</Select.Root>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/accordion/accordion.svelte"
	provenance="real"
	note="shared-ui coverage: Accordion.Root / Item / Trigger / Content; single и multiple, открытые пункты с настоящим aria-expanded и шевронами. demo-props — mock: подписи и текст; value — локальный state доски, пункты переключаются кликом"
>
	<div class="ub-state-grid">
		<StateCell state="single · открыт «О книге»" provenance="real">
			<div class="w-80 max-w-full rounded-lg border bg-card">
				<Accordion.Root type="single" bind:value={accordionSingle}>
					<Accordion.Item value="about">
						<Accordion.Trigger>О книге</Accordion.Trigger>
						<Accordion.Content>
							<p>Краткое описание тома и его издания.</p>
						</Accordion.Content>
					</Accordion.Item>
					<Accordion.Item value="languages">
						<Accordion.Trigger>Языки и версии</Accordion.Trigger>
						<Accordion.Content>
							<p>Аудиоверсии: оригинал, перевод и альтернативная озвучка.</p>
						</Accordion.Content>
					</Accordion.Item>
				</Accordion.Root>
			</div>
		</StateCell>
		<StateCell state="multiple · открыты два пункта" provenance="real">
			<div class="w-80 max-w-full rounded-lg border bg-card">
				<Accordion.Root type="multiple" bind:value={accordionMultiple}>
					<Accordion.Item value="about">
						<Accordion.Trigger>О книге</Accordion.Trigger>
						<Accordion.Content>
							<p>Краткое описание тома и его издания.</p>
						</Accordion.Content>
					</Accordion.Item>
					<Accordion.Item value="languages">
						<Accordion.Trigger>Языки и версии</Accordion.Trigger>
						<Accordion.Content>
							<p>Аудиоверсии: оригинал, перевод и альтернативная озвучка.</p>
						</Accordion.Content>
					</Accordion.Item>
					<Accordion.Item value="downloads">
						<Accordion.Trigger>Скачивание</Accordion.Trigger>
						<Accordion.Content>
							<p>Офлайн-доступ к главам и управление очередью.</p>
						</Accordion.Content>
					</Accordion.Item>
				</Accordion.Root>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/slider/slider.svelte"
	provenance="real"
	note="w32 shared-controls: Slider после чистки дублей классов трека — горизонтальный single-слайдер и disabled. demo-props — mock: значение 40/100 и aria-valuetext, изменение значения локальное для доски"
>
	<div class="ub-state-grid">
		<StateCell state="single · 40 / 100" provenance="real">
			<div class="w-64 max-w-full">
				<Slider
					type="single"
					value={sliderValue}
					onValueChange={(value) => (sliderValue = value)}
					aria-label="Громкость (демо)"
					aria-valuetext={`${sliderValue}%`}
				/>
			</div>
		</StateCell>
		<StateCell state="disabled · 65 / 100" provenance="real">
			<div class="w-64 max-w-full">
				<Slider type="single" value={65} disabled aria-label="Громкость (демо, disabled)" />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/tabs/tab-bar.svelte"
	provenance="real"
	note="w32 shared-controls: TabBar — desktop/mobile/landscape; скрытие скроллбара mobile-ленты уехало из scoped style в tabBarVariantClasses. demo-props — mock: подписи и обработчики, активная вкладка — локальный state доски"
>
	<div class="ub-state-grid">
		<StateCell state="desktop · active Чат" provenance="real">
			<TabBar
				items={tabItems}
				value={desktopTab}
				onSelect={(value) => (desktopTab = value)}
				variant="desktop"
			/>
		</StateCell>
		<StateCell state="mobile · тёмная подложка плеера" provenance="real">
			<div class="w-[340px] max-w-full rounded-lg bg-slate-900 p-2">
				<TabBar
					items={tabItems}
					value={mobileTab}
					onSelect={(value) => (mobileTab = value)}
					variant="mobile"
				/>
			</div>
		</StateCell>
		<StateCell state="landscape · active Программа" provenance="real">
			<div class="w-[300px] max-w-full">
				<TabBar
					items={tabItems}
					value={landscapeTab}
					onSelect={(value) => (landscapeTab = value)}
					variant="landscape"
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/brand-icons/BrandIcon.svelte"
	provenance="real"
	note="w32 shared-controls: общий BrandIcon-каркас и brandIconA11y — все 13 бренд-иконок теперь понимают decorative (раньше только Telegram/Discord), Xaut получает уникальный id градиента. demo-props — mock: ряд иконок с подписями; семантика — отдельные иконки без текста"
>
	<div class="ub-state-grid">
		<StateCell state="decorative · все 13 с текстовой подписью" provenance="real">
			<div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
				{#each brandIcons as { label, Icon } (label)}
					<span class="inline-flex items-center gap-1.5">
						<Icon decorative size={18} />
						<span>{label}</span>
					</span>
				{/each}
			</div>
		</StateCell>
		<StateCell state="semantic · aria-label, без подписи" provenance="real">
			<div class="flex flex-wrap items-center gap-3">
				{#each brandIcons as { label, Icon } (label)}
					<span class="inline-flex size-9 items-center justify-center rounded-md border">
						<Icon size={20} />
					</span>
				{/each}
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/dialog/dialog-content.svelte"
	provenance="real"
	note="w32 shared-controls: DialogContent с вынесенным DialogCloseButton (общий для dialog/sheet), Header/Title/Description/Footer. demo-props — mock: заголовок, описание и кнопки; open — локальный state доски, портал перенаправлен внутрь LiveModalFrame; после закрытия экземпляр исчезает до перезагрузки"
>
	<div class="ub-state-grid">
		<StateCell state="open · close + footer" provenance="real">
			<LiveModalFrame id="shared-controls-dialog" size="compact">
				<Dialog.Root bind:open={dialogOpen}>
					<Dialog.Content>
						<Dialog.Header>
							<Dialog.Title>Удалить закладку?</Dialog.Title>
							<Dialog.Description
								>Это демо-состояние доски: действие ничего не удаляет.</Dialog.Description
							>
						</Dialog.Header>
						<Dialog.Footer showCloseButton>
							<Button variant="outline" size="sm">Отмена</Button>
							<Button size="sm">Удалить</Button>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
			</LiveModalFrame>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/sheet/sheet-content.svelte"
	provenance="real"
	note="w32 shared-controls: SheetContent переиспользует тот же DialogCloseButton, а SheetOverlay получил общие fade-анимации как у Dialog. demo-props — mock: side=right, заголовок, описание и кнопки; open — локальный state доски в LiveModalFrame"
>
	<div class="ub-state-grid">
		<StateCell state="right · open, close + footer" provenance="real">
			<LiveModalFrame id="shared-controls-sheet" size="compact">
				<Sheet.Root bind:open={sheetOpen}>
					<Sheet.Content side="right">
						<Sheet.Header>
							<Sheet.Title>Настройки доски</Sheet.Title>
							<Sheet.Description>Демо-панель для реального SheetContent.</Sheet.Description>
						</Sheet.Header>
						<Sheet.Footer>
							<Button size="sm">Применить</Button>
						</Sheet.Footer>
					</Sheet.Content>
				</Sheet.Root>
			</LiveModalFrame>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/drawer/drawer-content.svelte"
	provenance="real"
	note="shared-ui coverage: DrawerContent / Overlay / Portal / Header / Title / Description / Footer / Close / Trigger; направления bottom и right. demo-props — mock: заголовок, описание и кнопки; open — локальный state доски в LiveModalFrame; modal=false — board-обвязка, чтобы несколько состояний не перекрывали друг друга; закрытый state открывается кнопкой-триггером"
>
	<div class="ub-state-grid">
		<StateCell state="bottom · open, handle + footer" provenance="real">
			<LiveModalFrame id="shared-controls-drawer-bottom" size="compact">
				<Drawer.Root bind:open={drawerBottomOpen} modal={false} shouldScaleBackground={false}>
					<Drawer.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
						Открыть нижний Drawer
					</Drawer.Trigger>
					<Drawer.Content>
						<Drawer.Header>
							<Drawer.Title>Настройки главы</Drawer.Title>
							<Drawer.Description>
								Демо-состояние доски: настройки не сохраняются.
							</Drawer.Description>
						</Drawer.Header>
						<Drawer.Footer>
							<Drawer.Close class={buttonVariants({ variant: 'outline', size: 'sm' })}>
								Отмена
							</Drawer.Close>
							<Button size="sm">Применить</Button>
						</Drawer.Footer>
					</Drawer.Content>
				</Drawer.Root>
			</LiveModalFrame>
		</StateCell>
		<StateCell state="right · open, hideHandle" provenance="real">
			<LiveModalFrame id="shared-controls-drawer-right" size="compact">
				<Drawer.Root
					bind:open={drawerRightOpen}
					direction="right"
					modal={false}
					shouldScaleBackground={false}
				>
					<Drawer.Content hideHandle class="w-72 max-w-full">
						<Drawer.Header>
							<Drawer.Title>Настройки доски</Drawer.Title>
							<Drawer.Description>
								Демо-состояние доски: правое направление Drawer.
							</Drawer.Description>
						</Drawer.Header>
						<Drawer.Footer>
							<Drawer.Close class={buttonVariants({ variant: 'outline', size: 'sm' })}>
								Закрыть
							</Drawer.Close>
						</Drawer.Footer>
					</Drawer.Content>
				</Drawer.Root>
			</LiveModalFrame>
		</StateCell>
		<StateCell state="closed · Trigger opens drawer" provenance="real">
			<LiveModalFrame id="shared-controls-drawer-trigger" size="compact">
				<Drawer.Root bind:open={drawerTriggerOpen} modal={false} shouldScaleBackground={false}>
					<Drawer.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
						Открыть Drawer
					</Drawer.Trigger>
					<Drawer.Content>
						<Drawer.Header>
							<Drawer.Title>Drawer из Trigger</Drawer.Title>
							<Drawer.Description>
								Демо-состояние доски: триггер открывает Drawer по клику.
							</Drawer.Description>
						</Drawer.Header>
					</Drawer.Content>
				</Drawer.Root>
			</LiveModalFrame>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/avatar/avatar.svelte"
	provenance="real"
	note="shared-ui coverage: Avatar.Root + Image + Fallback (sizes sm/default/lg), Avatar.Fallback без изображения и при ошибке загрузки, Avatar.Badge и Avatar.Group + GroupCount. demo-props — mock: инициалы, src /logo.webp и заведомо битый data-URL; пользовательские данные не используются"
>
	<div class="ub-state-grid">
		<StateCell state="sizes · sm / default / lg, image" provenance="real">
			<div class="flex items-end gap-3">
				<Avatar.Root size="sm">
					<Avatar.Image src={DEMO_AVATAR_IMAGE} alt="Логотип HEDGEHOG.INC (демо)" />
					<Avatar.Fallback>АБ</Avatar.Fallback>
				</Avatar.Root>
				<Avatar.Root>
					<Avatar.Image src={DEMO_AVATAR_IMAGE} alt="Логотип HEDGEHOG.INC (демо)" />
					<Avatar.Fallback>ВГ</Avatar.Fallback>
				</Avatar.Root>
				<Avatar.Root size="lg">
					<Avatar.Image src={DEMO_AVATAR_IMAGE} alt="Логотип HEDGEHOG.INC (демо)" />
					<Avatar.Fallback>ДЕ</Avatar.Fallback>
				</Avatar.Root>
			</div>
		</StateCell>
		<StateCell state="fallback · нет image / ошибка загрузки" provenance="real">
			<div class="flex items-center gap-3">
				<Avatar.Root>
					<Avatar.Fallback>ЕЖ</Avatar.Fallback>
				</Avatar.Root>
				<Avatar.Root size="lg">
					<Avatar.Image src={DEMO_BROKEN_AVATAR} alt="Битое изображение аватара (демо)" />
					<Avatar.Fallback>АБ</Avatar.Fallback>
				</Avatar.Root>
			</div>
		</StateCell>
		<StateCell state="badge · статус в сети" provenance="real">
			<Avatar.Root size="lg">
				<Avatar.Image src={DEMO_AVATAR_IMAGE} alt="Логотип HEDGEHOG.INC (демо)" />
				<Avatar.Fallback>ЕЖ</Avatar.Fallback>
				<Avatar.Badge role="status" aria-label="В сети" title="В сети" />
			</Avatar.Root>
		</StateCell>
		<StateCell state="group · 3 аватара + GroupCount" provenance="real">
			<Avatar.Group>
				<Avatar.Root size="sm">
					<Avatar.Image src={DEMO_AVATAR_IMAGE} alt="Участник 1 (демо)" />
					<Avatar.Fallback>А</Avatar.Fallback>
				</Avatar.Root>
				<Avatar.Root size="sm">
					<Avatar.Fallback>Б</Avatar.Fallback>
				</Avatar.Root>
				<Avatar.Root size="sm">
					<Avatar.Fallback>В</Avatar.Fallback>
				</Avatar.Root>
				<Avatar.GroupCount>+5</Avatar.GroupCount>
			</Avatar.Group>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/breadcrumb/breadcrumb.svelte"
	provenance="real"
	note="shared-ui coverage: Breadcrumb.Root + List + Item + Link + Separator + Page и Ellipsis; полная цепочка и компактная (ellipsis, nowrap, truncate) как в BreadcrumbTrail. Отдельного prop compact у Breadcrumb нет — компактность собрана production-классами; demo-props — mock: пункты маршрута ведут на эту же dev-доску"
>
	<div class="ub-state-grid">
		<StateCell state="full · ссылки → separator → текущая страница" provenance="real">
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href={breadcrumbHome}>Главная</Breadcrumb.Link>
					</Breadcrumb.Item>
					<Breadcrumb.Separator />
					<Breadcrumb.Item>
						<Breadcrumb.Link href={breadcrumbHome}>Каталог</Breadcrumb.Link>
					</Breadcrumb.Item>
					<Breadcrumb.Separator />
					<Breadcrumb.Item>
						<Breadcrumb.Link href={breadcrumbHome}>Владыка</Breadcrumb.Link>
					</Breadcrumb.Item>
					<Breadcrumb.Separator />
					<Breadcrumb.Item>
						<Breadcrumb.Page>Глава 12 — Тихий океан</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>
		</StateCell>
		<StateCell state="compact · ellipsis + truncate" provenance="real">
			<div class="w-72 max-w-full rounded-md border bg-background px-3 py-2">
				<Breadcrumb.Root class="min-w-0">
					<Breadcrumb.List class="min-w-0 flex-nowrap gap-1.5 whitespace-nowrap sm:gap-2">
						<Breadcrumb.Item class="shrink-0">
							<Breadcrumb.Link
								href={breadcrumbHome}
								class="block max-w-[85px] truncate sm:max-w-[200px]"
							>
								Главная
							</Breadcrumb.Link>
						</Breadcrumb.Item>
						<Breadcrumb.Separator class="shrink-0" />
						<Breadcrumb.Item class="shrink-0">
							<Breadcrumb.Ellipsis />
						</Breadcrumb.Item>
						<Breadcrumb.Separator class="shrink-0" />
						<Breadcrumb.Item class="flex min-w-0 flex-1">
							<Breadcrumb.Page class="block min-w-0 truncate" title="Глава 12 — Тихий океан">
								Глава 12 — Тихий океан
							</Breadcrumb.Page>
						</Breadcrumb.Item>
					</Breadcrumb.List>
				</Breadcrumb.Root>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/dropdown-menu/dropdown-menu-content.svelte"
	provenance="real"
	note="shared-ui coverage: DropdownMenu.Root / Trigger / Content / Label / Group / GroupHeading / Separator / Shortcut / Item (destructive) / CheckboxGroup + CheckboxItem / RadioGroup + RadioItem. demo-props — mock: названия книг и команды, no-op обработчики; open — локальный state доски. Закрытый Trigger открывается кликом; открытое меню показывается, пока его якорь виден (IntersectionObserver), portal — как в продукте; closeOnSelect=false оставляет меню для осмотра"
>
	<div class="ub-state-grid">
		<StateCell state="closed · Trigger → открывается кликом" provenance="real">
			<DropdownMenu.Root bind:open={dropdownTriggerOpen}>
				<DropdownMenu.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
					Действия с книгой
					<ChevronDown class="size-4" aria-hidden="true" />
				</DropdownMenu.Trigger>
				<DropdownMenu.Content class="w-56">
					<DropdownMenu.Label>Книга «Хоббит»</DropdownMenu.Label>
					<DropdownMenu.Separator />
					<DropdownMenu.Item>
						<BookOpen aria-hidden="true" />
						Открыть книгу
					</DropdownMenu.Item>
					<DropdownMenu.Item>
						<Download aria-hidden="true" />
						Скачать главы
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item variant="destructive">
						<Trash2 aria-hidden="true" />
						Удалить закладку
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</StateCell>
		<StateCell state="open · группы, checkbox, radio, destructive" provenance="real">
			<div bind:this={dropdownMenuAnchor} class="relative h-96 w-64">
				<DropdownMenu.Root bind:open={dropdownMenuOpen}>
					<DropdownMenu.Trigger class={buttonVariants({ variant: 'outline', size: 'sm' })}>
						Меню книги
						<ChevronDown class="size-4" aria-hidden="true" />
					</DropdownMenu.Trigger>
					<DropdownMenu.Content
						class="w-64"
						preventScroll={false}
						onOpenAutoFocus={(event) => event.preventDefault()}
					>
						<DropdownMenu.Label inset>Хоббит, или Туда и обратно</DropdownMenu.Label>
						<DropdownMenu.Group>
							<DropdownMenu.GroupHeading>Действия</DropdownMenu.GroupHeading>
							<DropdownMenu.Item closeOnSelect={false}>
								<BookOpen aria-hidden="true" />
								Открыть книгу
								<DropdownMenu.Shortcut>⌘O</DropdownMenu.Shortcut>
							</DropdownMenu.Item>
							<DropdownMenu.Item closeOnSelect={false}>
								<Pencil aria-hidden="true" />
								Редактировать
							</DropdownMenu.Item>
						</DropdownMenu.Group>
						<DropdownMenu.Separator />
						<DropdownMenu.CheckboxGroup bind:value={dropdownCheckboxValues}>
							<DropdownMenu.CheckboxItem value="download" closeOnSelect={false}>
								Скачать главы
							</DropdownMenu.CheckboxItem>
							<DropdownMenu.CheckboxItem value="bookmark" closeOnSelect={false}>
								Добавить в закладки
							</DropdownMenu.CheckboxItem>
						</DropdownMenu.CheckboxGroup>
						<DropdownMenu.Separator />
						<DropdownMenu.RadioGroup bind:value={dropdownRadioValue}>
							<DropdownMenu.RadioItem value="comfort" closeOnSelect={false}>
								Комфортная озвучка
							</DropdownMenu.RadioItem>
							<DropdownMenu.RadioItem value="original" closeOnSelect={false}>
								Оригинал
							</DropdownMenu.RadioItem>
						</DropdownMenu.RadioGroup>
						<DropdownMenu.Separator />
						<DropdownMenu.Item variant="destructive" closeOnSelect={false}>
							<Trash2 aria-hidden="true" />
							Удалить закладку
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/item/item.svelte"
	provenance="real"
	note="shared-ui coverage: Item.Group / Root / Media (icon + image) / Content / Title / Description / Actions / Header / Footer / Separator; варианты default, outline, muted и размер sm. demo-props — mock: книги, описания, /logo.webp и aria-подписи кнопок; кнопки без обработчиков и ничего не сохраняют"
>
	<div class="ub-state-grid">
		<StateCell state="group · icon media + separator" provenance="real">
			<Item.Group class="w-full max-w-md">
				<Item.Root>
					<Item.Media variant="icon">
						<BookOpen aria-hidden="true" />
					</Item.Media>
					<Item.Content>
						<Item.Title>Хоббит, или Туда и обратно</Item.Title>
						<Item.Description>Дж. Р. Р. Толкин · 12 глав · версия «Классика»</Item.Description>
					</Item.Content>
				</Item.Root>
				<Item.Separator />
				<Item.Root>
					<Item.Media variant="icon">
						<BookOpen aria-hidden="true" />
					</Item.Media>
					<Item.Content>
						<Item.Title>Владыка</Item.Title>
						<Item.Description>Том 1 · альтернативная озвучка · 24 главы</Item.Description>
					</Item.Content>
				</Item.Root>
			</Item.Group>
		</StateCell>
		<StateCell state="outline · image media + actions" provenance="real">
			<Item.Root variant="outline" class="w-full max-w-md">
				<Item.Media variant="image">
					<img src="/logo.webp" alt="Обложка книги (демо)" />
				</Item.Media>
				<Item.Content>
					<Item.Title>Реинкарнация безработного</Item.Title>
					<Item.Description>Том 2 · 16 глав · версия «Классика»</Item.Description>
				</Item.Content>
				<Item.Actions>
					<Button variant="outline" size="icon-sm" aria-label="Скачать книгу (демо)">
						<Download />
					</Button>
					<Button variant="ghost" size="icon-sm" aria-label="Добавить в закладки (демо)">
						<Bookmark />
					</Button>
				</Item.Actions>
			</Item.Root>
		</StateCell>
		<StateCell state="muted · size sm, header + footer" provenance="real">
			<Item.Root variant="muted" size="sm" class="w-full max-w-md">
				<Item.Header>
					<Item.Title>Повелитель</Item.Title>
					<Item.Actions>
						<Button variant="ghost" size="icon-xs" aria-label="Добавить в закладки (демо)">
							<Bookmark />
						</Button>
					</Item.Actions>
				</Item.Header>
				<Item.Content>
					<Item.Description>Том 3 · 18 глав · длительность 9 ч 12 мин</Item.Description>
				</Item.Content>
				<Item.Footer>
					<span class="text-xs text-muted-foreground">Статус: доступно офлайн</span>
					<Button variant="outline" size="xs">Открыть</Button>
				</Item.Footer>
			</Item.Root>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/label/label.svelte"
	provenance="real"
	note="shared-ui coverage: Label (bits-ui Label.Root) — связь for/id с Input, disabled-стиль через group-data-[disabled=true] и peer-disabled. demo-props — mock: подписи, id и значения полей; поля локальные, данные не сохраняются"
>
	<div class="ub-state-grid">
		<StateCell state="default · Label → Input по for/id" provenance="real">
			<div class="grid w-72 max-w-full gap-2">
				<Label for="board-shared-label-title">Название книги</Label>
				<Input id="board-shared-label-title" placeholder="Например, «Хоббит»" />
			</div>
		</StateCell>
		<StateCell state="disabled · group + peer-disabled" provenance="real">
			<div class="group grid w-72 max-w-full gap-2" data-disabled="true">
				<Input id="board-shared-label-disabled" class="peer" disabled value="Владыка" />
				<Label for="board-shared-label-disabled">Название книги (disabled)</Label>
				<p class="text-xs text-muted-foreground">
					Поле и подпись недоступны; значение показано для демонстрации.
				</p>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/seo/og.ts"
	provenance="real"
	note="shared-ui coverage: публичный вычисляющий слой SEO — formatBookOgTitle, formatVolumeOgTitle, resolveOgMetadata (fallbacks и абсолютные image/audio/url). OpenGraphMeta.svelte здесь не монтируется: он пишет title/meta/canonical в svelte:head и подменил бы head всей доски. demo-props — mock: названия книг, описания и origin https://board.example.test; реальные функции возвращают показанные значения"
>
	<div class="ub-state-grid">
		<StateCell state="book · formatBookOgTitle → resolveOgMetadata" provenance="real">
			<div class="w-full max-w-xl rounded-md border bg-background p-3">
				<dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
					{#each seoEntries(seoBookMeta) as [key, value] (key)}
						<dt class="font-mono text-muted-foreground">{key}</dt>
						<dd class="min-w-0 font-mono break-all">{value}</dd>
					{/each}
				</dl>
			</div>
		</StateCell>
		<StateCell state="volume · formatVolumeOgTitle + audio" provenance="real">
			<div class="w-full max-w-xl rounded-md border bg-background p-3">
				<dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
					{#each seoEntries(seoVolumeMeta) as [key, value] (key)}
						<dt class="font-mono text-muted-foreground">{key}</dt>
						<dd class="min-w-0 font-mono break-all">{value}</dd>
					{/each}
				</dl>
			</div>
		</StateCell>
		<StateCell state="defaults · пустые description/image/url" provenance="real">
			<div class="w-full max-w-xl rounded-md border bg-background p-3">
				<dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
					{#each seoEntries(seoDefaultMeta) as [key, value] (key)}
						<dt class="font-mono text-muted-foreground">{key}</dt>
						<dd class="min-w-0 font-mono break-all">{value}</dd>
					{/each}
				</dl>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/separator/separator.svelte"
	provenance="real"
	note="shared-ui coverage: Separator (bits-ui) — orientation horizontal/vertical (vertical h-full требует высоты у flex-контейнера) и decorative=true скрывает роль separator от assistive tech. demo-props — mock: подписи и размеры контейнеров"
>
	<div class="ub-state-grid">
		<StateCell state="horizontal · между блоками" provenance="real">
			<div class="w-72 max-w-full space-y-3 text-sm">
				<p>Настройки воспроизведения</p>
				<Separator />
				<p class="text-muted-foreground">Автопереход и скорость</p>
			</div>
		</StateCell>
		<StateCell state="vertical · в flex-строке" provenance="real">
			<div class="flex h-12 items-center gap-3 text-sm">
				<span>Скорость 1×</span>
				<Separator orientation="vertical" />
				<span>Громкость 80%</span>
				<Separator orientation="vertical" />
				<span>Таймер выкл.</span>
			</div>
		</StateCell>
		<StateCell state="decorative · скрыт из a11y-дерева" provenance="real">
			<div class="w-72 max-w-full space-y-2 text-sm">
				<p>Оформление блока</p>
				<Separator decorative />
				<p class="text-muted-foreground">Декоративная линия не попадает в a11y-дерево</p>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/table/table.svelte"
	provenance="real"
	note="shared-ui coverage: Table / TableCaption / TableHeader / TableHead / TableRow / TableBody / TableCell / TableFooter; выбранная строка через data-state=selected. demo-props — mock: главы, озвучки и длительности; таблица статична, без сортировки и действий"
>
	<div class="ub-state-grid">
		<StateCell state="full · caption, header, body, selected row" provenance="real">
			<div class="w-full max-w-xl rounded-md border">
				<Table>
					<TableCaption>Демо-главы книги «Хоббит»</TableCaption>
					<TableHeader>
						<TableRow>
							<TableHead class="w-16">№</TableHead>
							<TableHead>Глава</TableHead>
							<TableHead>Озвучка</TableHead>
							<TableHead class="text-right">Длительность</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableRow data-state="selected">
							<TableCell>12</TableCell>
							<TableCell class="font-medium">Тихий океан</TableCell>
							<TableCell>Классика</TableCell>
							<TableCell class="text-right font-mono">42:17</TableCell>
						</TableRow>
						<TableRow>
							<TableCell>13</TableCell>
							<TableCell class="font-medium">Последний огонь</TableCell>
							<TableCell>Альтернативная</TableCell>
							<TableCell class="text-right font-mono">38:04</TableCell>
						</TableRow>
					</TableBody>
				</Table>
			</div>
		</StateCell>
		<StateCell state="footer · TableFooter + итог" provenance="real">
			<div class="w-full max-w-xl rounded-md border">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Озвучка</TableHead>
							<TableHead class="text-right">Глав</TableHead>
							<TableHead class="text-right">Всего</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableRow>
							<TableCell>Классика</TableCell>
							<TableCell class="text-right font-mono">12</TableCell>
							<TableCell class="text-right font-mono">8:26:11</TableCell>
						</TableRow>
						<TableRow>
							<TableCell>Альтернативная</TableCell>
							<TableCell class="text-right font-mono">12</TableCell>
							<TableCell class="text-right font-mono">7:58:40</TableCell>
						</TableRow>
					</TableBody>
					<TableFooter>
						<TableRow>
							<TableCell colspan={2}>Итого</TableCell>
							<TableCell class="text-right font-mono">16:24:51</TableCell>
						</TableRow>
					</TableFooter>
				</Table>
			</div>
		</StateCell>
	</div>
</Specimen>
