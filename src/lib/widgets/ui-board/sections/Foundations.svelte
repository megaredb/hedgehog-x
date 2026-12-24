<script lang="ts">
	import {
		CalendarDays,
		CircleAlert,
		CircleCheck,
		Gift,
		Info,
		Radio,
		TriangleAlert
	} from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { UserAvatar } from '$lib/shared/ui/common';
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import TokenSwatch from './foundations/TokenSwatch.svelte';

	const surfaceTokens = [
		'--background',
		'--foreground',
		'--card',
		'--card-foreground',
		'--popover',
		'--popover-foreground'
	];
	const actionTokens = [
		'--primary',
		'--primary-foreground',
		'--secondary',
		'--secondary-foreground',
		'--muted',
		'--muted-foreground',
		'--accent',
		'--accent-foreground',
		'--destructive',
		'--border',
		'--input',
		'--ring'
	];
	const chartTokens = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5'];
	const semanticTokens = ['--color-success-500', '--color-warning-500', '--color-info-500'];
	const gradientTokens = [
		'--gradient-support-boosty',
		'--gradient-support-boosty-modal',
		'--gradient-support-gram',
		'--gradient-cover-live',
		'--gradient-cover-scheduled',
		'--gradient-cover-replay',
		'--gradient-cover-paused'
	];
	const sidebarTokens = [
		'--sidebar',
		'--sidebar-foreground',
		'--sidebar-primary',
		'--sidebar-primary-foreground',
		'--sidebar-accent',
		'--sidebar-accent-foreground',
		'--sidebar-border',
		'--sidebar-ring'
	];

	const avatarSizes = [24, 32, 40, 56, 72, 96];
	const premiumSizes = [24, 40, 72];

	const coverRatios = [
		{ label: '2/3', cls: 'aspect-2/3', value: 2 / 3, source: 'VolumeHeader · обложка тома' },
		{
			label: '3/4',
			cls: 'aspect-3/4',
			value: 3 / 4,
			source: 'BookPage · VolumeIllustrationsTab'
		},
		{
			label: '7/10',
			cls: 'aspect-[7/10]',
			value: 7 / 10,
			source: 'DownloadVolumeGroup · BookmarkClipPage'
		},
		{
			label: '16/9',
			cls: 'aspect-[16/9]',
			value: 16 / 9,
			source: 'BooksPage · BroadcastCard (aspect-video)'
		},
		{ label: '4/3', cls: 'aspect-[4/3]', value: 4 / 3, source: 'BroadcastIllustrationGrid' },
		{
			label: '1/1',
			cls: 'aspect-square',
			value: 1,
			source: 'BroadcastIllustrationPicker · avatar'
		},
		{
			label: '1.586/1',
			cls: 'aspect-[1.586/1]',
			value: 1.586,
			source: 'BoostySupportCard · TelegramWalletCard'
		},
		{
			label: '9/16',
			cls: 'aspect-[9/16]',
			value: 9 / 16,
			source: 'HomeMediaPositionEditor · вертикаль'
		}
	];

	const radii = [
		{ cls: 'rounded-sm', px: '6px · ×0.6' },
		{ cls: 'rounded-md', px: '8px · ×0.8' },
		{ cls: 'rounded-lg', px: '10px · --radius' },
		{ cls: 'rounded-xl', px: '14px · ×1.4' },
		{ cls: 'rounded-2xl', px: '18px · ×1.8' },
		{ cls: 'rounded-3xl', px: '22px · ×2.2' },
		{ cls: 'rounded-4xl', px: '26px · ×2.6' },
		{ cls: 'rounded-full', px: '9999px' }
	];

	const motions = [
		{ label: '--duration-fast 160ms', dur: '160ms' },
		{ label: '--duration-base 220ms', dur: '220ms' },
		{ label: 'duration-700 · обложка', dur: '700ms' },
		{ label: 'duration-1000 · showcase', dur: '1000ms' },
		{ label: '200ms ease · sidebar', dur: '200ms' }
	];
</script>

<BoardSection
	id="level-tokens"
	index="00"
	title="Foundations — config & tokens"
	subtitle="LEVEL 0 · shared/config и shared/ui: настоящие CSS-переменные layout.css, семантика статусов, градиенты, типографика, аватары и пропорции обложек. Тёмная/светлая тема — переключателем доски."
>
	<Specimen
		file="src/routes/layout.css — :root / .dark → @theme inline"
		note="surface/action/chart/sidebar + semantic-алиасы; свотчи читают var(--token) и реактивны к .dark; --radius и длительности — ниже"
		provenance="real"
	>
		<div class="token-groups">
			<div class="token-group">
				<p class="group-title">surface · background / card / popover</p>
				<div class="ub-row token-row">
					{#each surfaceTokens as token (token)}
						<TokenSwatch {token} />
					{/each}
				</div>
			</div>
			<div class="token-group">
				<p class="group-title">action · text / border / ring / destructive</p>
				<div class="ub-row token-row">
					{#each actionTokens as token (token)}
						<TokenSwatch {token} />
					{/each}
				</div>
			</div>
			<div class="token-group token-group--split">
				<div>
					<p class="group-title">chart · 1–5</p>
					<div class="ub-row token-row">
						{#each chartTokens as token (token)}
							<TokenSwatch {token} />
						{/each}
					</div>
				</div>
				<div>
					<p class="group-title">sidebar · shadcn sidebar*</p>
					<div class="ub-row token-row">
						{#each sidebarTokens as token (token)}
							<TokenSwatch {token} />
						{/each}
					</div>
				</div>
			</div>
			<div class="token-group">
				<p class="group-title">semantic · success / warning / info (50–950)</p>
				<div class="ub-row token-row">
					{#each semanticTokens as token (token)}
						<TokenSwatch {token} />
					{/each}
				</div>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="layout.css — семантика статусов · фокус · нажатие"
		note="--color-success-* = emerald, --color-warning-* = amber, --color-info-* = sky (алиасы 1:1); error = --destructive; focus = --focus-ring-width/offset/color; pressed = --pressed-overlay/--pressed-scale. Аудит: ring-3 (Button/Input/Select) vs ring-2 + offset-2 (Switch) vs ring-[3px]/50 (Badge) всё ещё расходятся"
		provenance="real"
	>
		<div class="semantic-row">
			<div class="semantic-item">
				<span
					class="semantic-chip border-success-500/30 bg-success-500/10 text-success-600 dark:text-success-400"
				>
					<CircleCheck class="size-3.5" aria-hidden="true" /> success
				</span>
				<code>--color-success-500 · алиас emerald</code>
			</div>
			<div class="semantic-item">
				<span
					class="semantic-chip border-warning-500/30 bg-warning-500/10 text-warning-600 dark:text-warning-400"
				>
					<TriangleAlert class="size-3.5" aria-hidden="true" /> warning
				</span>
				<code>--color-warning-500 · алиас amber</code>
			</div>
			<div class="semantic-item">
				<span class="semantic-chip border-destructive/30 bg-destructive/10 text-destructive">
					<CircleAlert class="size-3.5" aria-hidden="true" /> error
				</span>
				<code>--destructive · есть токен</code>
			</div>
			<div class="semantic-item">
				<span
					class="semantic-chip border-info-500/30 bg-info-500/10 text-info-600 dark:text-info-400"
				>
					<Info class="size-3.5" aria-hidden="true" /> info
				</span>
				<code>--color-info-500 · алиас sky</code>
			</div>
			<div class="semantic-item">
				<span
					class="semantic-chip border-border bg-muted text-foreground"
					style="outline: var(--focus-ring-width) solid var(--focus-ring-color); outline-offset: var(--focus-ring-offset);"
				>
					focus-ring
				</span>
				<code>--focus-ring-width 3px · offset 2px · color var(--ring)</code>
			</div>
			<div class="semantic-item">
				<span
					class="semantic-chip border-border bg-muted text-foreground"
					style="background-image: linear-gradient(var(--pressed-overlay), var(--pressed-overlay)); transform: scale(var(--pressed-scale));"
				>
					pressed-overlay
				</span>
				<code>--pressed-overlay · --pressed-scale 0.98</code>
			</div>
		</div>
		<div class="ub-state-grid">
			<StateCell state="focus" provenance="forced">
				<Button variant="outline" size="sm">Кнопка в фокусе</Button>
			</StateCell>
			<StateCell state="pressed" provenance="forced">
				<Button variant="outline" size="sm">Кнопка нажата</Button>
			</StateCell>
		</div>
		<p class="ub-small">
			--ring одинаков в обеих темах (oklch 0.556 0 0): на светлой ~1.47:1, на тёмной ~1.88:1 —
			axe-находка отчёта. Button/Input/Select ×3 ring, Switch ×2 + offset-2, Badge ring-[3px]/50.
			Button всё ещё использует active:translate-y-px — своя механика нажатия помимо
			--pressed-overlay.
		</p>
	</Specimen>

	<Specimen
		file="layout.css — interaction + shared gradient tokens"
		note="7 общих --gradient-* токенов (support boosty / boosty-modal / gram + cover live/scheduled/replay/paused) и interaction-токены focus-ring / pressed; часть компонентов ещё рисует градиенты старыми утилитами и arbitrary-значениями (ShowcaseBackground fallback, SupportBlock defaults)"
		provenance="real"
	>
		<div class="token-groups">
			<div class="token-group">
				<p class="group-title">interaction · focus-ring / pressed</p>
				<div class="ub-row token-row">
					<div class="interaction-cell">
						<span class="interaction-focus">Aa</span>
						<code>--focus-ring-width · --focus-ring-offset · --focus-ring-color</code>
					</div>
					<div class="interaction-cell">
						<span class="interaction-pressed">Aa</span>
						<code>--pressed-overlay · --pressed-scale</code>
					</div>
				</div>
			</div>
			<div class="token-group">
				<p class="group-title">gradient · support / cover</p>
				<div class="grad-token-row">
					{#each gradientTokens as token (token)}
						<div class="grad-token">
							<div
								class="grad-token-swatch"
								style={`background: var(${token});`}
								aria-hidden="true"
							></div>
							<code>{token}</code>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="features/** + widgets — градиенты (реальные классы источников)"
		note="10 мест по разметке production всё ещё задают градиент Tailwind-утилитами/arbitrary-значениями; общие --gradient-* токены добавлены выше, но не все места на них переведены"
		provenance="real"
	>
		<div class="grad-row">
			<div class="grad-card">
				<div class="grad-swatch bg-linear-to-br from-red-500/20 to-background">
					<Radio class="size-8 text-red-500/60" aria-hidden="true" />
				</div>
				<code>BroadcastCover.svelte · live</code>
			</div>
			<div class="grad-card">
				<div class="grad-swatch bg-linear-to-br from-warning-500/20 to-background">
					<CalendarDays class="size-8 text-warning-500/60" aria-hidden="true" />
				</div>
				<code>BroadcastCover.svelte · scheduled</code>
			</div>
			<div class="grad-card">
				<div class="grad-swatch bg-linear-to-br from-primary/15 to-background">
					<Radio class="size-8 text-primary/50" aria-hidden="true" />
				</div>
				<code>BroadcastCover.svelte · replay</code>
			</div>
			<div class="grad-card">
				<div class="grad-swatch relative bg-muted">
					<Radio class="size-8 text-muted-foreground/40" aria-hidden="true" />
					<div
						class="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent"
					></div>
				</div>
				<code>BroadcastCard.svelte:91 · overlay</code>
			</div>
			<div class="grad-card">
				<div
					class="grad-swatch grad-swatch--card relative bg-[radial-gradient(ellipse_at_55%_75%,#ffd18c_0%,transparent_46%),radial-gradient(ellipse_at_15%_10%,#ff9d4c,transparent_55%),linear-gradient(135deg,#f15f2c,#ff8240_62%,#e94a20)]"
				>
					<div
						class="pointer-events-none absolute inset-0 [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:48px_48px] opacity-20"
					></div>
					<span class="relative text-white/90">Boosty</span>
				</div>
				<code>BoostySupportCard.svelte:18</code>
			</div>
			<div class="grad-card">
				<div
					class="grad-swatch grad-swatch--card relative bg-[radial-gradient(ellipse_at_55%_72%,#36c5ff_0%,transparent_43%),radial-gradient(ellipse_at_15%_10%,#278bff,transparent_55%),linear-gradient(135deg,#087aff,#0860db_65%,#087bff)]"
				>
					<div
						class="pointer-events-none absolute inset-0 [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:48px_48px] opacity-20"
					></div>
					<span class="relative text-white/90">GRAM</span>
				</div>
				<code>TelegramWalletCard.svelte:9</code>
			</div>
			<div class="grad-card">
				<div
					class="grad-swatch border-success-500/20 bg-linear-to-br from-success-500/5 via-background to-warning-500/5"
				>
					<Gift class="size-7 text-success-500" aria-hidden="true" />
				</div>
				<code>AdminUsersPage.svelte:605 · Card</code>
			</div>
			<div class="grad-card">
				<div class="grad-swatch bg-linear-to-br from-primary/30 via-background to-background"></div>
				<code>ShowcaseBackground.svelte:252 · fallback</code>
			</div>
			<div class="grad-card">
				<div class="grad-swatch relative bg-foreground">
					<div
						class="absolute inset-0 bg-linear-to-t from-background/95 via-background/35 to-transparent dark:from-background dark:via-background/60 dark:to-background/10"
					></div>
				</div>
				<code>ShowcaseBackground.svelte:288 · overlay</code>
			</div>
			<div class="grad-card">
				<div
					class="grad-swatch"
					style="background: linear-gradient(135deg, #0f172a, #1e3a8a 55%, #312e81);"
				></div>
				<code>SupportBlock.svelte:207 · defaults</code>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="src/routes/layout.css — .type-* · Inter Variable · утилиты"
		note="4 .type-* класса только для заголовков; body/caption/mono — утилитами; 9–11px всё ещё в бейджах/админке"
		provenance="real"
	>
		<div class="type-list">
			<div class="type-row">
				<code>.type-display · text-4xl/10 → md:text-6xl/1 · 800 · tracking-tight</code>
				<span class="type-display">Слушайте истории</span>
			</div>
			<div class="type-row">
				<code>.type-page-title · text-2xl/8 → md:text-3xl/9 · 700</code>
				<span class="type-page-title">Каталог аудиокниг</span>
			</div>
			<div class="type-row">
				<code>.type-section-title · text-xl/7 · 700 · tracking-tight</code>
				<span class="type-section-title">Популярное сейчас</span>
			</div>
			<div class="type-row">
				<code>.type-card-title · text-base/6 · 600</code>
				<span class="type-card-title">Том 12 · Владыка</span>
			</div>
			<div class="type-row">
				<code>body · text-sm leading-6</code>
				<p class="text-sm leading-6">
					Продолжайте с любого места, слушайте офлайн и получайте уведомления о новых главах.
				</p>
			</div>
			<div class="type-row">
				<code>caption · text-xs text-muted-foreground</code>
				<p class="text-xs text-muted-foreground">12 глав · 14 ч 36 мин · обновлено сегодня</p>
			</div>
			<div class="type-row">
				<code>mono · font-mono tabular-nums · слаг text-[11px]</code>
				<div class="flex items-center gap-6">
					<span class="font-mono text-xs tabular-nums">01:24:36</span>
					<span class="font-mono text-[11px] text-muted-foreground">overlord_vol_12</span>
				</div>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="shared/ui/common/UserAvatar.svelte — размеры · premium · fallback"
		note="24–96px; size clamp 16..160; premium = рамка warning-400 + бейдж ∞; fallback = первая буква (пусто → ?)"
		provenance="real"
	>
		<div class="avatar-stack">
			<div class="avatar-line">
				<span class="avatar-caption">размеры</span>
				<div class="avatar-sizes">
					{#each avatarSizes as size (size)}
						<div class="avatar-cell">
							<UserAvatar name="Мария Соколова" {size} decorative />
							<code>{size}</code>
						</div>
					{/each}
				</div>
			</div>
			<div class="avatar-line">
				<span class="avatar-caption">premium · ∞</span>
				<div class="avatar-sizes">
					{#each premiumSizes as size (size)}
						<div class="avatar-cell">
							<UserAvatar name="Алексей Петров" {size} premium decorative />
							<code>{size} · ∞</code>
						</div>
					{/each}
				</div>
			</div>
			<div class="avatar-line">
				<span class="avatar-caption">fallback</span>
				<div class="avatar-sizes">
					<div class="avatar-cell">
						<UserAvatar size={40} name={null} decorative />
						<code>без имени → ?</code>
					</div>
					<div class="avatar-cell">
						<UserAvatar size={40} name="Иван" decorative />
						<code>имя → И</code>
					</div>
					<div class="avatar-cell">
						<UserAvatar size={56} name="Ольга" premium decorative />
						<code>premium fallback</code>
					</div>
				</div>
			</div>
		</div>
	</Specimen>

	<Specimen
		file="features/**/ui + shared — пропорции обложек (aspect-*)"
		note="8 разных ratio в 8 файлах; общего CoverFrame/токена пропорций нет; 16/9 — и aspect-video, и aspect-[16/9]"
		provenance="real"
	>
		<div class="ratio-row">
			{#each coverRatios as ratio (ratio.label)}
				<div class="ratio-cell">
					<div
						class="ratio-shape {ratio.cls}"
						style={`width: ${Math.round(96 * ratio.value)}px`}
						aria-hidden="true"
					></div>
					<code>{ratio.label}</code>
					<span class="ratio-source">{ratio.source}</span>
				</div>
			{/each}
		</div>
	</Specimen>

	<Specimen
		file="src/routes/layout.css — --radius · --duration-fast/base · --ease-out"
		note="radius-ы разные: Button md · Badge 4xl · статусы full/md · карточки xl/2xl/3xl; единой шкалы применения нет"
		provenance="real"
	>
		<div class="radius-row">
			{#each radii as radius (radius.cls)}
				<div class="radius-cell">
					<div class="radius-box {radius.cls}"></div>
					<code>{radius.cls}</code>
					<span>{radius.px}</span>
				</div>
			{/each}
		</div>
		<div class="motion-row">
			<span class="avatar-caption">motion · наведите →</span>
			{#each motions as motion (motion.label)}
				<div class="motion-cell">
					<span
						class="motion-sample"
						style={`transition-duration: ${motion.dur}`}
						aria-hidden="true">→</span
					>
					<code>{motion.label}</code>
				</div>
			{/each}
		</div>
	</Specimen>
</BoardSection>

<style>
	.token-groups {
		display: flex;
		flex-direction: column;
		gap: 22px;
	}
	.token-group {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.token-group--split {
		flex-direction: row;
		flex-wrap: wrap;
		gap: 26px 56px;
	}
	.group-title {
		margin: 0;
		font: 600 10px/1.4 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.token-row {
		gap: 16px 14px;
	}

	.semantic-row {
		display: flex;
		flex-wrap: wrap;
		gap: 18px 26px;
		margin-bottom: 22px;
	}
	.semantic-item {
		display: flex;
		flex-direction: column;
		gap: 7px;
		max-width: 290px;
	}
	.semantic-item code {
		font: 600 10px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.semantic-chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		width: fit-content;
		border-width: 1px;
		border-radius: 10px;
		padding: 5px 10px;
		font: 600 11px/1.2 var(--ub-mono);
		white-space: nowrap;
	}
	.interaction-cell {
		display: flex;
		flex-direction: column;
		gap: 7px;
		max-width: 280px;
	}
	.interaction-cell code {
		font: 600 10px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.interaction-focus,
	.interaction-pressed {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 104px;
		height: 52px;
		border-radius: 10px;
		border: 1px solid var(--border);
		background: var(--muted);
		color: var(--foreground);
		font: 700 15px/1 var(--font-sans, sans-serif);
	}
	.interaction-focus {
		outline: var(--focus-ring-width) solid var(--focus-ring-color);
		outline-offset: var(--focus-ring-offset);
	}
	.interaction-pressed {
		background-image: linear-gradient(var(--pressed-overlay), var(--pressed-overlay));
		transform: scale(var(--pressed-scale));
	}
	.grad-token-row {
		display: flex;
		flex-wrap: wrap;
		gap: 18px 22px;
	}
	.grad-token {
		display: flex;
		flex-direction: column;
		gap: 6px;
		width: 170px;
	}
	.grad-token-swatch {
		width: 170px;
		height: 76px;
		border-radius: 12px;
		border: 1px solid color-mix(in oklab, var(--foreground) 12%, transparent);
	}
	.grad-token code {
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
		overflow-wrap: anywhere;
	}

	.grad-row {
		display: flex;
		flex-wrap: wrap;
		gap: 24px 28px;
		align-items: flex-start;
	}
	.grad-card {
		display: flex;
		flex-direction: column;
		gap: 7px;
		width: 184px;
	}
	.grad-card code {
		font: 600 10px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.grad-swatch {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 184px;
		height: 94px;
		flex: none;
		overflow: hidden;
		border-radius: 14px;
		border: 1px solid color-mix(in oklab, var(--foreground) 12%, transparent);
	}
	.grad-swatch--card {
		height: auto;
		aspect-ratio: 1.586 / 1;
		border-radius: 18px;
	}

	.type-list {
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	.type-row {
		display: grid;
		grid-template-columns: 320px minmax(0, 1fr);
		align-items: baseline;
		gap: 26px;
	}
	.type-row > code {
		font: 600 10px/1.5 var(--ub-mono);
		color: var(--muted-foreground);
	}

	.avatar-stack {
		display: flex;
		flex-direction: column;
		gap: 22px;
	}
	.avatar-line {
		display: flex;
		align-items: flex-end;
		gap: 26px;
	}
	.avatar-caption {
		width: 96px;
		flex: none;
		font: 600 10px/1.5 var(--ub-mono);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted-foreground);
	}
	.avatar-sizes {
		display: flex;
		align-items: flex-end;
		gap: 24px;
	}
	.avatar-cell {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 7px;
	}
	.avatar-cell code {
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
	}

	.ratio-row {
		display: flex;
		align-items: flex-start;
		gap: 28px;
	}
	.ratio-cell {
		display: flex;
		flex-direction: column;
		gap: 6px;
		max-width: 150px;
	}
	.ratio-shape {
		height: 96px;
		flex: none;
		border-radius: 10px;
		border: 1px solid var(--border);
		background-color: color-mix(in oklab, var(--muted) 55%, transparent);
		background-image: repeating-linear-gradient(
			135deg,
			transparent 0 8px,
			color-mix(in oklab, var(--foreground) 6%, transparent) 8px 9px
		);
	}
	.ratio-cell code {
		font: 700 11px/1.2 var(--ub-mono);
	}
	.ratio-source {
		font: 500 10px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}

	.radius-row {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 22px 24px;
		margin-bottom: 26px;
	}
	.radius-cell {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.radius-cell code {
		font: 600 10px/1.3 var(--ub-mono);
	}
	.radius-cell span {
		font: 500 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
	}
	.radius-box {
		height: 52px;
		width: 52px;
		border: 1px solid var(--border);
		background: color-mix(in oklab, var(--primary) 16%, transparent);
	}
	.motion-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 14px 26px;
	}
	.motion-cell {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.motion-cell code {
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.motion-sample {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 26px;
		height: 26px;
		border-radius: 8px;
		border: 1px solid var(--border);
		background: var(--muted);
		color: var(--foreground);
		font: 700 13px/1 var(--ub-mono);
		transition-property: transform;
		transition-timing-function: var(--ease-out);
	}
	.motion-sample:hover {
		transform: translateX(14px);
	}
	@media (prefers-reduced-motion: reduce) {
		.motion-sample {
			transition-duration: 1ms !important;
		}
	}
</style>
