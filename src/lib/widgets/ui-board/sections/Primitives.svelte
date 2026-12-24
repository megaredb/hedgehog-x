<script lang="ts">
	import {
		AlertCircle,
		Bell,
		Bookmark,
		Check,
		CircleCheck,
		HardDriveDownload,
		History,
		Info,
		Loader2,
		Play,
		Radio,
		Search,
		TriangleAlert
	} from '@lucide/svelte';
	import BroadcastProgressRing from '$lib/features/broadcasts/ui/BroadcastProgressRing.svelte';
	import LiveBars from '$lib/features/broadcasts/ui/LiveBars.svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import {
		Empty,
		EmptyContent,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import { Input } from '$lib/shared/ui/input';
	import { Progress } from '$lib/shared/ui/progress';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { strings } from '$lib/shared/constants';
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import ButtonRow from './primitives/ButtonRow.svelte';
	import RadioPill from './primitives/RadioPill.svelte';
	import SelectField from './primitives/SelectField.svelte';
	import SwitchDemo from './primitives/SwitchDemo.svelte';
	import ToastDemo from './primitives/ToastDemo.svelte';

	const progressValues = [0, 35, 70, 100];
	const progressSegments = [100, 100, 100, 42, 0, 0];
	const loaderSizes = ['size-3', 'size-3.5', 'size-4', 'size-5', 'size-6', 'size-8'];
	const providerOptions = [
		{ value: 'all', label: 'Все' },
		{ value: 'telegram', label: 'Telegram' },
		{ value: 'discord', label: 'Discord' }
	];
	let providerFilter = $state('all');
</script>

<BoardSection
	id="level-shared-ui"
	index="01"
	title="shared/ui — примитивы"
	subtitle="LEVEL 1 · живые матрицы Button, Input/Select/Textarea/Switch, Badge, Progress, Skeleton, Empty и системных Alerts/toasts. Каждая ячейка — настоящий компонент; hover/focus/pressed/selected форсирует StateCell, остальные состояния — реальные props и атрибуты."
>
	<Specimen
		file="shared/ui/button — variant=default (primary)"
		note="bg-primary text-primary-foreground · hover:bg-primary/80 · ring-3 · rounded-md (8px) · active:translate-y-px · disabled:opacity-50"
	>
		<ButtonRow
			variant="default"
			label="Сохранить"
			loadingLabel="Сохранение…"
			doneLabel="Сохранено"
			ariaLabel="Сохранить"
		/>
	</Specimen>

	<Specimen
		file="shared/ui/button — variant=secondary"
		note="bg-secondary text-secondary-foreground · hover:bg-secondary/80 · aria-expanded:bg-secondary"
	>
		<ButtonRow
			variant="secondary"
			label="Отмена"
			loadingLabel="Отмена…"
			doneLabel="Готово"
			ariaLabel="Отмена"
		/>
	</Specimen>

	<Specimen
		file="shared/ui/button — pill (class='rounded-full')"
		note="rounded-full поверх rounded-md; в проекте pill-кнопки чаще сырой <button class='rounded-full …'>, а не Button"
	>
		<ButtonRow
			variant="default"
			pill
			label="Слушать"
			loadingLabel="Загрузка…"
			doneLabel="Готово"
			ariaLabel="Слушать"
		/>
	</Specimen>

	<Specimen
		file="shared/ui/button — variant=destructive"
		note="bg-destructive/10 text-destructive · hover:bg-destructive/20 · focus-visible:ring-destructive · не solid-красный"
	>
		<ButtonRow
			variant="destructive"
			label="Удалить"
			loadingLabel="Удаление…"
			doneLabel="Удалено"
			ariaLabel="Удалить"
		/>
	</Specimen>

	<Specimen
		file="shared/ui/button — icon (variant=ghost size=icon)"
		note="size-9 (max-sm:size-11) · обязательный aria-label · loading/done/error = Loader2 / Check / AlertCircle"
	>
		<ButtonRow
			variant="ghost"
			size="icon"
			iconOnly
			ariaLabel="Добавить в закладки"
			loadingLabel="Загрузка"
			doneLabel="Добавлено"
		/>
	</Specimen>

	<Specimen
		file="shared/ui/button — size ladder (xs · sm · default · lg · icon-*)"
		note="h-6 / h-8 / h-9 / h-10 · icon-xs size-6 · icon-sm size-8 · icon size-9 · icon-lg size-10; max-sm:min-h-11 — touch target только на мобильных"
	>
		<div class="ub-row">
			<Button size="xs" variant="outline">xs · h-6</Button>
			<Button size="sm" variant="outline">sm · h-8</Button>
			<Button size="default" variant="outline">default · h-9</Button>
			<Button size="lg" variant="outline">lg · h-10</Button>
			<Button size="icon-xs" variant="outline" aria-label="icon-xs">
				<Bookmark aria-hidden="true" />
			</Button>
			<Button size="icon-sm" variant="outline" aria-label="icon-sm">
				<Bookmark aria-hidden="true" />
			</Button>
			<Button size="icon" variant="outline" aria-label="icon">
				<Bookmark aria-hidden="true" />
			</Button>
			<Button size="icon-lg" variant="outline" aria-label="icon-lg">
				<Bookmark aria-hidden="true" />
			</Button>
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/input — состояния"
		note="ring-3 ring-ring · rounded-md · h-9 (max-sm:h-11) · aria-invalid → border/ring --destructive; loading/ok не встроены — добавлены классами"
	>
		<div class="ub-state-grid">
			<StateCell state="default">
				<Input class="w-52" placeholder="Название книги" aria-label="Название книги" />
			</StateCell>
			<StateCell state="hover">
				<Input class="w-52" value="Война и мир" aria-label="Название книги" />
			</StateCell>
			<StateCell state="focus">
				<Input class="w-52" value="Война и мир" aria-label="Название книги" />
			</StateCell>
			<StateCell state="pressed">
				<Input class="w-52" value="Война и мир" aria-label="Название книги" />
			</StateCell>
			<StateCell state="disabled">
				<Input class="w-52" value="Война и мир" disabled aria-label="Название книги" />
			</StateCell>
			<StateCell state="loading">
				<div class="relative w-52">
					<Input class="w-52 pr-9" value="Поиск по каталогу" readonly aria-label="Поиск" />
					<Loader2
						class="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
						aria-hidden="true"
					/>
				</div>
			</StateCell>
			<StateCell state="error">
				<div class="field-message">
					<Input class="w-52" value="неверный email" aria-invalid="true" aria-label="Email" />
					<p class="text-xs text-destructive" role="alert">Укажите корректный email</p>
				</div>
			</StateCell>
			<StateCell state="ok">
				<div class="relative w-52">
					<Input
						class="w-52 border-emerald-500/60 pr-9 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/30"
						value="mail@example.com"
						aria-label="Email"
					/>
					<Check
						class="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-emerald-600 dark:text-emerald-400"
						aria-hidden="true"
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/input — числовое поле (type=number), как AdminSubscriptionsPage.newPrice"
		note="w-full ⇒ ширина задаётся классом (w-32) · min/max · error — aria-invalid; ok — зелёная рамка + Check классами"
	>
		<div class="ub-state-grid">
			<StateCell state="default">
				<Input
					type="number"
					class="w-32"
					value={30}
					min="1"
					max="100000"
					aria-label="Цена дня, рублей"
				/>
			</StateCell>
			<StateCell state="hover">
				<Input type="number" class="w-32" value={30} min="1" max="100000" aria-label="Цена дня" />
			</StateCell>
			<StateCell state="focus">
				<Input type="number" class="w-32" value={30} min="1" max="100000" aria-label="Цена дня" />
			</StateCell>
			<StateCell state="pressed">
				<Input type="number" class="w-32" value={30} min="1" max="100000" aria-label="Цена дня" />
			</StateCell>
			<StateCell state="disabled">
				<Input
					type="number"
					class="w-32"
					value={30}
					min="1"
					max="100000"
					disabled
					aria-label="Цена дня"
				/>
			</StateCell>
			<StateCell state="error">
				<div class="field-message">
					<Input
						type="number"
						class="w-32"
						value={-5}
						min="1"
						max="100000"
						aria-invalid="true"
						aria-label="Цена дня"
					/>
					<p class="text-xs text-destructive" role="alert">Минимум 1 ₽</p>
				</div>
			</StateCell>
			<StateCell state="ok">
				<div class="relative w-36">
					<Input
						type="number"
						class="w-36 border-emerald-500/60 pr-9 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/30"
						value={30}
						min="1"
						max="100000"
						aria-label="Цена дня"
					/>
					<Check
						class="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-emerald-600 dark:text-emerald-400"
						aria-hidden="true"
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/textarea — состояния"
		note="min-h-16 · field-sizing-content · rounded-md · ring-3 · aria-invalid → --destructive; loading/ok не встроены"
	>
		<div class="ub-state-grid">
			<StateCell state="default">
				<Textarea class="w-64" placeholder="Описание тома…" aria-label="Описание тома" />
			</StateCell>
			<StateCell state="hover">
				<Textarea class="w-64" value="Аудиокниги для долгих вечеров." aria-label="Описание тома" />
			</StateCell>
			<StateCell state="focus">
				<Textarea class="w-64" value="Аудиокниги для долгих вечеров." aria-label="Описание тома" />
			</StateCell>
			<StateCell state="pressed">
				<Textarea class="w-64" value="Аудиокниги для долгих вечеров." aria-label="Описание тома" />
			</StateCell>
			<StateCell state="disabled">
				<Textarea
					class="w-64"
					value="Аудиокниги для долгих вечеров."
					disabled
					aria-label="Описание тома"
				/>
			</StateCell>
			<StateCell state="error">
				<div class="field-message">
					<Textarea
						class="w-64"
						value="Пустое описание"
						aria-invalid="true"
						aria-label="Описание тома"
					/>
					<p class="text-xs text-destructive" role="alert">Добавьте описание тома</p>
				</div>
			</StateCell>
			<StateCell state="ok">
				<Textarea
					class="w-64 border-emerald-500/60 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/30"
					value="Аудиокниги для долгих вечеров."
					aria-label="Описание тома"
				/>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/select — Select.Trigger / Select.Value (bits-ui)"
		note="trigger h-9 (size=sm h-8) · ring-3 · aria-invalid поддержан; value/selected — items + Select.Value; список — портал bits-ui z-50; loading не предусмотрен"
	>
		<div class="ub-state-grid">
			<StateCell state="default">
				<SelectField />
			</StateCell>
			<StateCell state="hover">
				<SelectField value="overlord" />
			</StateCell>
			<StateCell state="focus">
				<SelectField value="overlord" />
			</StateCell>
			<StateCell state="pressed">
				<SelectField value="overlord" />
			</StateCell>
			<StateCell state="selected">
				<SelectField value="overlord" />
			</StateCell>
			<StateCell state="disabled">
				<SelectField value="overlord" disabled />
			</StateCell>
			<StateCell state="error">
				<div class="field-message">
					<SelectField invalid />
					<p class="text-xs text-destructive" role="alert">Выберите книгу из списка</p>
				</div>
			</StateCell>
			<StateCell state="ok">
				<span class="inline-flex items-center gap-2">
					<SelectField
						value="overlord"
						class="w-52 border-emerald-500/60 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/30"
					/>
					<Check class="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
				</span>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="native radio в label — radio-пилюли проекта (AdminSubscriptionsPage · AdminUsersPage)"
		note="два паттерна: bordered pill (has-[:checked]:border-primary) и segmented (bg-muted/40 → has-checked:bg-background); hover/focus/pressed стилей нет — форсированы StateCell"
	>
		<div class="ub-stack">
			<div class="ub-state-row">
				<StateCell state="default">
					<RadioPill name="ub-pill-default" label="Все" />
				</StateCell>
				<StateCell state="hover">
					<RadioPill name="ub-pill-hover" label="Все" forceClass="ub-force-surface" />
				</StateCell>
				<StateCell state="focus">
					<RadioPill name="ub-pill-focus" label="Все" />
				</StateCell>
				<StateCell state="pressed">
					<RadioPill name="ub-pill-pressed" label="Все" forceClass="ub-force-surface" />
				</StateCell>
				<StateCell state="selected">
					<RadioPill name="ub-pill-selected" label="Активные" checked={true} />
				</StateCell>
				<StateCell state="disabled">
					<RadioPill name="ub-pill-disabled" label="Недоступно" disabled={true} />
				</StateCell>
			</div>
			<div class="ub-row">
				<span class="ub-small">segmented · AdminUsersPage</span>
				<div
					class="flex items-center gap-1 rounded-md border border-input bg-muted/40 p-0.5"
					role="radiogroup"
					aria-label="Провайдер"
				>
					{#each providerOptions as option (option.value)}
						<label
							class="cursor-pointer rounded px-2 py-1 text-xs font-medium text-muted-foreground transition has-checked:bg-background has-checked:text-foreground has-checked:shadow-xs"
						>
							<input
								type="radio"
								name="ub-provider"
								value={option.value}
								bind:group={providerFilter}
								class="sr-only"
							/>
							{option.label}
						</label>
					{/each}
				</div>
				<span class="ub-small">выбрано: {providerFilter}</span>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/switch — Switch (bits-ui)"
		note="ring-2 + ring-offset-2 (не ring-3) · h-6 w-11 · data-[state=checked]:bg-primary; aria-invalid не стилизован — error/ok добавлены классами и Check"
	>
		<div class="ub-state-row">
			<StateCell state="default">
				<SwitchDemo label="Уведомления" />
			</StateCell>
			<StateCell state="selected">
				<SwitchDemo label="Уведомления" checked={true} />
			</StateCell>
			<StateCell state="hover">
				<SwitchDemo label="Уведомления" />
			</StateCell>
			<StateCell state="focus">
				<SwitchDemo label="Уведомления" />
			</StateCell>
			<StateCell state="pressed">
				<SwitchDemo label="Уведомления" />
			</StateCell>
			<StateCell state="disabled">
				<SwitchDemo label="Уведомления" disabled={true} />
			</StateCell>
			<StateCell state="error">
				<SwitchDemo label="Уведомления" invalid={true} />
			</StateCell>
			<StateCell state="ok">
				<SwitchDemo label="Уведомления" checked={true} ok={true} />
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/badge — Badge variants + форсированные состояния"
		note="base h-5 rounded-4xl (26px) px-2 text-xs; hover только у <a>; focus ring-[3px] ring-ring/50; --ring низкий контраст"
	>
		<div class="ub-row">
			<Badge>Основной</Badge>
			<Badge variant="secondary">Вторичный</Badge>
			<Badge variant="destructive">Ошибка</Badge>
			<Badge variant="outline">Контур</Badge>
			<Badge variant="ghost">Без фона</Badge>
			<Badge variant="link">Ссылка</Badge>
		</div>
		<div class="ub-state-row">
			<StateCell state="default">
				<Badge variant="outline">Default</Badge>
			</StateCell>
			<StateCell state="hover">
				<Badge variant="outline">Hover</Badge>
			</StateCell>
			<StateCell state="focus">
				<Badge variant="outline">Focus</Badge>
			</StateCell>
			<StateCell state="pressed">
				<Badge variant="outline">Pressed</Badge>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="Badge + палитра проекта — статусы ok / warning / error / progress / info / replay"
		note="Badge base rounded-4xl · статус-пилюли rounded-full (Settings/Autosave/BroadcastCard) · replay загрузок rounded-md · единого StatusBadge нет"
	>
		<div class="status-grid">
			<div class="status-item">
				<code class="ub-state-label">ok / done</code>
				<div class="ub-row">
					<Badge
						variant="outline"
						class="rounded-full border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
						><CircleCheck class="size-3" aria-hidden="true" />Опубликовано</Badge
					>
					<Badge
						variant="secondary"
						class="border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
						><CircleCheck class="size-3" aria-hidden="true" />Сохранено</Badge
					>
				</div>
			</div>
			<div class="status-item">
				<code class="ub-state-label">warning</code>
				<div class="ub-row">
					<Badge
						variant="outline"
						class="border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
						><TriangleAlert class="size-3" aria-hidden="true" />Истекает</Badge
					>
					<Badge variant="outline" class="border-amber-500/30 bg-amber-500/10 text-amber-500"
						><TriangleAlert class="size-3" aria-hidden="true" />Запланировано скоро</Badge
					>
				</div>
			</div>
			<div class="status-item">
				<code class="ub-state-label">error / danger</code>
				<div class="ub-row">
					<Badge variant="destructive"
						><AlertCircle class="size-3" aria-hidden="true" />Ошибка</Badge
					>
					<Badge variant="outline" class="border-red-500/30 bg-red-500/10 text-red-600"
						><span class="size-1.5 animate-pulse rounded-full bg-red-500"></span>Live</Badge
					>
				</div>
			</div>
			<div class="status-item">
				<code class="ub-state-label">progress</code>
				<div class="ub-row">
					<Badge
						variant="outline"
						class="gap-1 rounded-full border-border bg-muted/60 text-muted-foreground"
						><Loader2 class="size-3 animate-spin" aria-hidden="true" />Сохранение…</Badge
					>
					<Badge variant="secondary" class="gap-1 rounded-full"
						><Loader2 class="size-3 animate-spin" aria-hidden="true" />В процессе</Badge
					>
				</div>
			</div>
			<div class="status-item">
				<code class="ub-state-label">info</code>
				<div class="ub-row">
					<Badge
						variant="outline"
						class="border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400"
						><Info class="size-3" aria-hidden="true" />Запланировано</Badge
					>
					<Badge
						variant="outline"
						class="rounded-full border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400"
						><Info class="size-3" aria-hidden="true" />Информация</Badge
					>
				</div>
			</div>
			<div class="status-item">
				<code class="ub-state-label">replay</code>
				<div class="ub-row">
					<Badge
						class="h-auto rounded-full border-transparent bg-black/60 px-2.5 py-1 text-xs font-bold tracking-wide text-white uppercase backdrop-blur-md"
						><Play class="size-3 fill-current" aria-hidden="true" />Replay</Badge
					>
					<Badge
						variant="outline"
						class="h-auto gap-1 rounded-md border-transparent bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-500"
						><Radio class="size-3" aria-hidden="true" />replay</Badge
					>
				</div>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/progress — Progress (bits-ui) · значения 0 / 35 / 70 / 100"
		note="h-1.5 w-full rounded-full bg-muted · индикатор bg-primary через translateX; в настройках h-2, в загрузках/истории h-1.5"
	>
		<div class="progress-row">
			{#each progressValues as value (value)}
				<div class="progress-cell">
					<Progress {value} class="w-48" aria-label={'Прогресс ' + value + '%'} />
					<code>{value}%</code>
				</div>
			{/each}
		</div>
	</Specimen>

	<Specimen
		file="features/broadcasts/ui/BroadcastProgressRing.svelte — sm / lg · 0 / 42 / 100 · heard=false"
		note="conic-gradient amber-400 · sm size-10 / lg size-16 · heard=false → dashed border + bg-muted · percent clamp 0..100"
	>
		<div class="ring-rows">
			<div class="ring-line">
				<span class="status-key">sm</span>
				<div class="ub-state-row">
					<StateCell state="empty">
						<BroadcastProgressRing percent={0} size="sm" />
					</StateCell>
					<StateCell state="loading">
						<BroadcastProgressRing percent={42} size="sm" />
					</StateCell>
					<StateCell state="done">
						<BroadcastProgressRing percent={100} size="sm" />
					</StateCell>
					<StateCell state="disabled">
						<BroadcastProgressRing percent={42} size="sm" heard={false} />
					</StateCell>
				</div>
			</div>
			<div class="ring-line">
				<span class="status-key">lg</span>
				<div class="ub-state-row">
					<StateCell state="empty">
						<BroadcastProgressRing percent={0} size="lg" />
					</StateCell>
					<StateCell state="loading">
						<BroadcastProgressRing percent={42} size="lg" />
					</StateCell>
					<StateCell state="done">
						<BroadcastProgressRing percent={100} size="lg" />
					</StateCell>
					<StateCell state="disabled">
						<BroadcastProgressRing percent={42} size="lg" heard={false} />
					</StateCell>
				</div>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="features/broadcasts/ui/LiveBars.svelte — tone red/light × size md/xs + пульс-точка"
		note="3 полоски · keyframes 0.95/1.25/1.05s · md gap 3/height 20 · xs gap 1/height 8 · light = #fff · prefers-reduced-motion → статика"
	>
		<div class="ub-row">
			<div class="live-cell">
				<LiveBars tone="red" size="md" />
				<code>red · md</code>
			</div>
			<div class="live-cell">
				<LiveBars tone="red" size="xs" />
				<code>red · xs</code>
			</div>
			<div class="live-cell live-cell--dark">
				<LiveBars tone="light" size="md" />
				<code>light · md</code>
			</div>
			<div class="live-cell live-cell--dark">
				<LiveBars tone="light" size="xs" />
				<code>light · xs</code>
			</div>
			<div class="live-cell">
				<span class="pulse-dot" aria-hidden="true">
					<span class="pulse-dot__ping"></span>
					<span class="pulse-dot__core"></span>
				</span>
				<code>live dot · BroadcastsListPage:291</code>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="Progress × N — сегментированный прогресс (композиция; готового SegmentedProgress нет)"
		note="сегменты — отдельные Progress h-1.5 w-20 · 100/100/100/42/0/0 · у каждого aria-label; flex-wrap: wrap"
	>
		<div class="segments">
			{#each progressSegments as seg, i (i)}
				<div class="segment">
					<Progress
						value={seg}
						class="h-1.5 w-20"
						aria-label={'Глава ' + (i + 1) + ': ' + seg + '%'}
					/>
					<code>{i + 1}</code>
				</div>
			{/each}
		</div>
		<span class="ub-mono ub-small">3 из 6 глав · 42%</span>
	</Specimen>

	<Specimen
		file="@lucide/svelte — Loader2 animate-spin · размеры"
		note="в проекте h-3/3.5/4 и size-3/3.5/4; Loader2 — deprecated-алиас LoaderCircle (lucide 1.66)"
	>
		<div class="ub-row">
			{#each loaderSizes as cls (cls)}
				<div class="loader-cell">
					<Loader2 class="{cls} animate-spin text-muted-foreground" aria-hidden="true" />
					<code>{cls}</code>
				</div>
			{/each}
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/skeleton — Skeleton (line / avatar / button)"
		note="animate-pulse rounded-md bg-muted · размеры снаружи: h-4 w-56 · size-10 rounded-full · h-9 w-28; в проекте ещё rounded-2xl для обложек"
	>
		<div class="ub-row">
			<div class="skeleton-cell">
				<Skeleton class="h-4 w-56" />
				<code>line · h-4 w-56</code>
			</div>
			<div class="skeleton-cell">
				<Skeleton class="size-10 rounded-full" />
				<code>avatar · size-10 rounded-full</code>
			</div>
			<div class="skeleton-cell">
				<Skeleton class="h-9 w-28 rounded-md" />
				<code>button · h-9 w-28 rounded-md</code>
			</div>
			<div class="skeleton-cell">
				<Skeleton class="aspect-2/3 w-20 rounded-2xl" />
				<code>cover · aspect-2/3 rounded-2xl</code>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/empty — Empty / EmptyHeader / EmptyMedia / EmptyTitle / EmptyDescription / EmptyContent"
		note="Empty используется только в DownloadsPage (и без Header/Media/Title/Content); History/Notifications/Broadcasts рисуют свой div с rounded-2xl bg-muted/50 — единого паттерна нет"
	>
		<div class="empty-row">
			<Empty class="w-64 gap-3 border p-6">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<HardDriveDownload aria-hidden="true" />
					</EmptyMedia>
					<EmptyTitle>{strings.downloads.noDownloadsTitle}</EmptyTitle>
					<EmptyDescription>{strings.downloads.noDownloadsDesc}</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					<Button variant="outline" size="sm">{strings.downloads.goToCatalogBtn}</Button>
				</EmptyContent>
			</Empty>
			<Empty class="w-64 gap-3 border p-6">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<History aria-hidden="true" />
					</EmptyMedia>
					<EmptyTitle>{strings.history.emptyTitle}</EmptyTitle>
					<EmptyDescription>{strings.history.emptyDescription}</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					<Button variant="outline" size="sm">{strings.nav.catalog}</Button>
				</EmptyContent>
			</Empty>
			<Empty class="w-64 gap-3 border p-6">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Bell aria-hidden="true" />
					</EmptyMedia>
					<EmptyTitle>Новых уведомлений о главах нет</EmptyTitle>
					<EmptyDescription
						>Когда в библиотеке появится новая глава, уведомление появится здесь.</EmptyDescription
					>
				</EmptyHeader>
				<EmptyContent>
					<Button variant="outline" size="sm">{strings.notifications.newFilter}</Button>
				</EmptyContent>
			</Empty>
			<Empty class="w-64 gap-3 border p-6">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Search aria-hidden="true" />
					</EmptyMedia>
					<EmptyTitle>{strings.broadcasts.listSearchEmptyTitle}</EmptyTitle>
					<EmptyDescription>{strings.broadcasts.listSearchEmptyDesc}</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					<Button variant="outline" size="sm">{strings.broadcasts.listSearchReset}</Button>
				</EmptyContent>
			</Empty>
		</div>
	</Specimen>

	<Specimen
		file="features/admin/ui/AdminToastHost.svelte + inline-паттерны — Alerts / toasts"
		note="общего Alert/Toast-компонента нет: AdminToastHost — singleton fixed right-4 bottom-4 z-[160], только success/error; info/warning синтетические на тех же токенах"
	>
		<div class="ub-stack">
			<div class="alert-block">
				<p class="group-title">toast · разметка AdminToastHost (без fixed)</p>
				<div class="ub-row">
					<ToastDemo tone="success" text="Изменения сохранены" />
					<ToastDemo tone="error" text="Не удалось сохранить изменения" />
					<ToastDemo tone="info" text="Трансляция начнётся через 15 минут" />
					<ToastDemo tone="warning" text="Подписка истекает через 3 дня" />
				</div>
			</div>
			<div class="alert-block">
				<p class="group-title">
					inline · error — BroadcastForm · warning — DonorsPage · success/info — синтетика
				</p>
				<div class="ub-row">
					<p
						class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
						role="alert"
					>
						Не удалось сохранить эфир. Попробуйте ещё раз.
					</p>
					<div
						class="flex items-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300"
						role="status"
					>
						<TriangleAlert class="size-4 shrink-0" aria-hidden="true" />
						<span>Донатеры скрыты — сейчас виден только предпросмотр для админа.</span>
					</div>
					<p class="text-sm text-emerald-600 dark:text-emerald-400" role="status">
						Изменения сохранены.
					</p>
					<p
						class="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-700 dark:text-sky-300"
						role="status"
					>
						Трансляция начнётся по расписанию.
					</p>
				</div>
			</div>
		</div>
	</Specimen>
</BoardSection>

<style>
	.field-message {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}

	.group-title {
		margin: 0;
		font: 600 10px/1.4 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.alert-block {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.status-grid {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 26px 36px;
	}
	.status-item {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.status-key {
		font: 600 10px/1.3 var(--ub-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}

	.progress-row {
		display: flex;
		flex-wrap: wrap;
		gap: 30px;
	}
	.progress-cell {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.progress-cell code {
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
	}

	.ring-rows {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.ring-line {
		display: flex;
		align-items: flex-start;
		gap: 18px;
	}
	.ring-line > .status-key {
		width: 28px;
		padding-top: 6px;
	}

	.live-cell {
		display: inline-flex;
		align-items: center;
		gap: 10px;
	}
	.live-cell code {
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.live-cell--dark {
		padding: 5px 10px;
		border-radius: 10px;
		background: #0a0a0a;
	}
	.live-cell--dark code {
		color: rgb(255 255 255 / 72%);
	}
	.pulse-dot {
		position: relative;
		display: inline-flex;
		width: 8px;
		height: 8px;
		flex: none;
	}
	.pulse-dot__ping {
		position: absolute;
		inset: 0;
		border-radius: 999px;
		background: var(--color-red-400);
		opacity: 0.75;
		animation: ub-ping 1s cubic-bezier(0, 0, 0.2, 1) infinite;
	}
	.pulse-dot__core {
		position: relative;
		width: 8px;
		height: 8px;
		border-radius: 999px;
		background: var(--color-red-500);
	}
	@keyframes ub-ping {
		75%,
		100% {
			transform: scale(2.2);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pulse-dot__ping {
			animation: none;
			opacity: 0.4;
		}
	}

	.segments {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 10px 12px;
		margin-bottom: 8px;
	}
	.segment {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.segment code {
		font: 600 10px/1.2 var(--ub-mono);
		color: var(--muted-foreground);
		text-align: center;
	}

	.loader-cell {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-width: 86px;
	}
	.loader-cell code {
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
	}

	.skeleton-cell {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
		min-width: 120px;
	}
	.skeleton-cell code {
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
	}

	.empty-row {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		gap: 24px;
	}
</style>
