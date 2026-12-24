<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import LiveModalFrame from '../modal-parts/LiveModalFrame.svelte';
	import { Input } from '$lib/shared/ui/input';
	import { Textarea } from '$lib/shared/ui/textarea';
	import * as Select from '$lib/shared/ui/select';
	import { Slider } from '$lib/shared/ui/slider';
	import { TabBar, type TabBarItem } from '$lib/shared/ui/tabs';
	import * as Dialog from '$lib/shared/ui/dialog';
	import * as Sheet from '$lib/shared/ui/sheet';
	import { Button } from '$lib/shared/ui/button';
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
