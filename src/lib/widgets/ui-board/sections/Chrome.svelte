<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import { AppNavigation, ThemeSwitchButton } from '$lib/widgets/header';
	import {
		NavBroadcastCard,
		NavLinks,
		NavMore,
		NavPremiumLink,
		NavProfileLink,
		NotificationBellLink,
		SyncStatusBadge
	} from '$lib/widgets/header/parts';
	import { AppBreadcrumbs } from '$lib/widgets/layout';
	import { BreadcrumbTrail } from '$lib/widgets/layout/parts';
	import GlobalPlayer from '$lib/widgets/audio-player/ui/GlobalPlayer.svelte';
	import { audioStore } from '$lib/features/audio-player';
	import {
		demoBreadcrumbs,
		demoLiveBroadcast,
		demoNavGroups,
		demoNotificationsHref,
		demoScheduledAtLabel,
		demoScheduledBroadcast,
		demoSync,
		demoSyncError,
		demoUser
	} from './chrome-parts/fixtures';

	const queueLength = $derived(audioStore.queue.length);
	const demoGroups = demoNavGroups('#books');
	const noop = () => {};
</script>

<BoardSection
	id="level-chrome"
	index="05"
	title="chrome — оболочка приложения"
	subtitle="Реальная оболочка без копий: AppNavigation, AppBreadcrumbs, ThemeSwitchButton и GlobalPlayer смонтированы внутри кадров холста в текущем page-контексте /dev/ui-board."
>
	<div class="chrome-layout">
		<Specimen file="src/lib/widgets/header/AppNavigation.svelte" provenance="real">
			<div class="chrome-sidebar-frame">
				<AppNavigation />
			</div>
		</Specimen>

		<div class="chrome-column">
			<Specimen file="src/lib/widgets/layout/AppBreadcrumbs.svelte" provenance="real">
				<div class="chrome-breadcrumbs-frame">
					<AppBreadcrumbs />
				</div>
				<div class="chrome-breadcrumbs-demo">
					<StateCell state="trail · 4 сегмента → ellipsis" provenance="real">
						<BreadcrumbTrail crumbs={demoBreadcrumbs} />
					</StateCell>
				</div>
			</Specimen>

			<Specimen
				file="src/lib/widgets/header/ThemeSwitchButton.svelte"
				provenance="real"
				note="resolved/onToggle — необязательные props, noop не трогает общий themeState"
			>
				<div class="chrome-row">
					<ThemeSwitchButton />
					<p class="ub-small">Кнопка читает и переключает общий themeState приложения.</p>
				</div>
				<div class="ub-state-grid chrome-parts-grid">
					<StateCell state="resolved=light · demo" provenance="real">
						<ThemeSwitchButton resolved="light" onToggle={noop} />
					</StateCell>
					<StateCell state="resolved=dark · demo" provenance="real">
						<ThemeSwitchButton resolved="dark" onToggle={noop} />
					</StateCell>
				</div>
			</Specimen>

			<Specimen file="src/lib/widgets/audio-player/ui/GlobalPlayer.svelte" provenance="real">
				<div class="chrome-player-frame" data-player-empty={queueLength === 0}>
					<GlobalPlayer />
					{#if queueLength === 0}
						<p class="chrome-player-empty">
							<code>audioStore.queue.length = 0</code> → GlobalPlayer рендерит пустой DOM (внешний
							<code>{'{#if}'}</code>
							по <code>queue.length &gt; 0</code>). Это настоящий empty state компонента, а не
							заглушка.
						</p>
					{/if}
				</div>
			</Specimen>
		</div>
	</div>
	<div class="chrome-parts">
		<h3 class="chrome-parts-title">Навигация частями — презентационные компоненты AppNavigation</h3>
		<p class="ub-small chrome-parts-lede">
			Настоящие компоненты из <code>src/lib/widgets/header/parts/</code> с demo-props: группы,
			пользователь, подписка, синхронизация и эфиры — данные из
			<code>chrome-parts/fixtures.ts</code>
			(mock, поэтому ссылки — hash). Колбэки — no-op; клики ничего не меняют в приложении.
		</p>

		<!-- 1. NavLinks -->
		<Specimen
			file="src/lib/widgets/header/parts/NavLinks.svelte"
			provenance="real"
			note="demo-группы, active — prop; ссылки — hash"
		>
			<div class="ub-state-grid chrome-parts-grid">
				<StateCell state="expanded · активен Каталог" provenance="real">
					<div class="chrome-links-frame">
						<NavLinks
							groups={demoGroups}
							notificationsHref={demoNotificationsHref}
							notificationsCount={0}
							notificationsBadgeText="0"
							notificationsAriaLabel="Уведомления"
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="compact · badge 7" provenance="real">
					<div class="chrome-links-compact">
						<NavLinks
							groups={demoGroups}
							notificationsHref={demoNotificationsHref}
							notificationsCount={7}
							notificationsBadgeText="7"
							notificationsAriaLabel="Уведомления 7"
							compact
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
			</div>
		</Specimen>

		<!-- 2. NavProfileLink -->
		<Specimen
			file="src/lib/widgets/header/parts/NavProfileLink.svelte"
			provenance="real"
			note="demo-user; guest / premium / pending — реальные props, hash-ссылки"
		>
			<div class="ub-state-grid chrome-parts-grid">
				<StateCell state="guest · sign in" provenance="real">
					<div class="chrome-profile-cell">
						<NavProfileLink
							user={null}
							pending={false}
							profileHref="#demo-profile"
							authHref="#demo-auth"
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="user · premium" provenance="real">
					<div class="chrome-profile-cell">
						<NavProfileLink
							user={demoUser}
							pending={false}
							subscriptionActive
							profileHref="#demo-profile"
							authHref="#demo-auth"
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="pending · compact" provenance="real">
					<div class="chrome-profile-cell">
						<NavProfileLink
							user={null}
							pending
							compact
							profileHref="#demo-profile"
							authHref="#demo-auth"
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
			</div>
		</Specimen>

		<!-- 3. NavPremiumLink -->
		<Specimen
			file="src/lib/widgets/header/parts/NavPremiumLink.svelte"
			provenance="real"
			note="demo subscription state; crown-ornaments — один цикл вместо 10 копий SVG"
		>
			<div class="ub-state-grid chrome-parts-grid">
				<StateCell state="active" provenance="real">
					<div class="chrome-premium-cell">
						<NavPremiumLink
							href="#demo-subscription"
							subscriptionActive
							subscriptionLifetime={false}
							premiumUntil="Подписка активна до 15 марта"
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="lifetime" provenance="real">
					<div class="chrome-premium-cell">
						<NavPremiumLink
							href="#demo-subscription"
							subscriptionActive
							subscriptionLifetime
							premiumUntil="Бессрочный доступ"
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="inactive" provenance="real">
					<div class="chrome-premium-cell">
						<NavPremiumLink
							href="#demo-subscription"
							subscriptionActive={false}
							subscriptionLifetime={false}
							premiumUntil="Оформить подписку"
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="compact · active" provenance="real">
					<div class="chrome-premium-compact">
						<NavPremiumLink
							href="#demo-subscription"
							compact
							subscriptionActive
							subscriptionLifetime={false}
							premiumUntil="Подписка активна до 15 марта"
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
			</div>
		</Specimen>

		<!-- 4. NavBroadcastCard -->
		<Specimen
			file="src/lib/widgets/header/parts/NavBroadcastCard.svelte"
			provenance="real"
			note="demo-broadcasts без обложек → icon fallback; участники и счётчики — demo-данные"
		>
			<div class="ub-state-grid chrome-parts-grid">
				<StateCell state="scheduled · full" provenance="real">
					<div class="chrome-broadcast-cell">
						<NavBroadcastCard
							broadcast={demoScheduledBroadcast}
							kind="scheduled"
							href="#demo-scheduled-broadcast"
							scheduledAtLabel={demoScheduledAtLabel}
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="live · full" provenance="real">
					<div class="chrome-broadcast-cell">
						<NavBroadcastCard
							broadcast={demoLiveBroadcast}
							kind="live"
							href="#demo-live-broadcast"
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="scheduled · compact" provenance="real">
					<div class="chrome-broadcast-compact">
						<NavBroadcastCard
							broadcast={demoScheduledBroadcast}
							kind="scheduled"
							href="#demo-scheduled-broadcast"
							compact
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="live · compact" provenance="real">
					<div class="chrome-broadcast-compact">
						<NavBroadcastCard
							broadcast={demoLiveBroadcast}
							kind="live"
							href="#demo-live-broadcast"
							compact
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
			</div>
		</Specimen>

		<!-- 5. NavMore -->
		<Specimen
			file="src/lib/widgets/header/parts/NavMore.svelte"
			provenance="real"
			note="open — необязательный prop; theme/online/sync — demo-props; toggle — no-op"
		>
			<div class="ub-state-grid chrome-parts-grid">
				<StateCell state="closed" provenance="real">
					<div class="chrome-more-cell">
						<NavMore
							settingsHref="#demo-settings"
							feedbackHref="#demo-feedback"
							settingsActive={false}
							theme="dark"
							isOnline={true}
							sync={demoSync}
							syncVisible={true}
							onToggleTheme={noop}
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="open · sync 3" provenance="real">
					<div class="chrome-more-cell">
						<NavMore
							open
							settingsHref="#demo-settings"
							feedbackHref="#demo-feedback"
							settingsActive={true}
							theme="dark"
							isOnline={true}
							sync={demoSync}
							syncVisible={true}
							onToggleTheme={noop}
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="open · offline · light" provenance="real">
					<div class="chrome-more-cell">
						<NavMore
							open
							settingsHref="#demo-settings"
							feedbackHref="#demo-feedback"
							settingsActive={false}
							theme="light"
							isOnline={false}
							sync={demoSyncError}
							syncVisible={false}
							onToggleTheme={noop}
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
				<StateCell state="compact · open" provenance="real">
					<div class="chrome-more-compact">
						<NavMore
							open
							compact
							settingsHref="#demo-settings"
							feedbackHref="#demo-feedback"
							settingsActive={false}
							theme="dark"
							isOnline={true}
							sync={demoSync}
							syncVisible={true}
							onToggleTheme={noop}
							onLinkClick={noop}
						/>
					</div>
				</StateCell>
			</div>
		</Specimen>

		<!-- 6. NotificationBellLink + SyncStatusBadge -->
		<Specimen
			file="src/lib/widgets/header/parts/NotificationBellLink.svelte · SyncStatusBadge.svelte"
			provenance="real"
			note="count/badgeText/ariaLabel и sync status — demo-props"
		>
			<div class="ub-state-grid chrome-parts-grid">
				<StateCell state="bell · 5" provenance="real">
					<NotificationBellLink
						href="#demo-notifications"
						count={5}
						badgeText="5"
						ariaLabel="Уведомления 5"
					/>
				</StateCell>
				<StateCell state="bell · 0" provenance="real">
					<NotificationBellLink
						href="#demo-notifications"
						count={0}
						badgeText="0"
						ariaLabel="Уведомления"
					/>
				</StateCell>
				<StateCell state="sync · header 3" provenance="real">
					<SyncStatusBadge
						variant="header"
						href="#demo-sync"
						status="idle"
						isSyncing={false}
						count={3}
						ariaLabel="Очередь синхронизации 3"
					/>
				</StateCell>
				<StateCell state="sync · inline error" provenance="real">
					<SyncStatusBadge variant="inline" status="error" isSyncing={false} count={0} />
				</StateCell>
				<StateCell state="sync · inline syncing" provenance="real">
					<SyncStatusBadge variant="inline" status="idle" isSyncing={true} count={0} />
				</StateCell>
			</div>
		</Specimen>
	</div>
</BoardSection>

<style>
	.chrome-layout {
		display: flex;
		align-items: flex-start;
		gap: 40px 56px;
		flex-wrap: wrap;
		max-width: 1480px;
	}

	.chrome-column {
		display: flex;
		flex-direction: column;
		gap: 44px;
		min-width: 0;
	}

	.chrome-sidebar-frame {
		position: relative;
		width: 280px;
		height: 760px;
		overflow: hidden;
		border: 1px solid var(--border);
		border-radius: 16px;
		background: var(--background);
		transform: translateZ(0);
	}

	/* Кадр фиксирует высоту: сайдбар компонента (h-screen) подстраивается под showcase-область. */
	.chrome-sidebar-frame :global(aside) {
		height: 100%;
		min-height: 0;
	}

	.chrome-breadcrumbs-frame {
		width: 640px;
		max-width: 100%;
		overflow: hidden;
		border: 1px solid var(--border);
		border-radius: 16px;
		background: var(--background);
	}

	.chrome-row {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 16px;
		border: 1px solid var(--border);
		border-radius: 16px;
		background: var(--background);
		width: max-content;
		max-width: 100%;
	}

	.chrome-player-frame {
		position: relative;
		width: 920px;
		max-width: 100%;
		min-height: 96px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
		overflow: hidden;
		border: 1px dashed var(--border);
		border-radius: 16px;
		background: var(--background);
		transform: translateZ(0);
	}

	.chrome-player-empty {
		max-width: 68ch;
		text-align: center;
		font-size: 12px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
	.chrome-player-empty code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.chrome-parts {
		margin-top: 64px;
		display: flex;
		flex-direction: column;
		gap: 36px;
		max-width: 1480px;
	}
	.chrome-parts-title {
		font-size: 20px;
		line-height: 1.3;
		font-weight: 700;
	}
	.chrome-parts-lede {
		max-width: 76ch;
	}
	.chrome-parts-grid {
		align-items: flex-start;
	}
	.chrome-breadcrumbs-demo {
		margin-top: 16px;
		width: 640px;
		max-width: 100%;
	}
	.chrome-links-frame {
		width: 240px;
	}
	.chrome-links-compact,
	.chrome-premium-compact,
	.chrome-broadcast-compact,
	.chrome-more-compact {
		width: 48px;
	}
	.chrome-profile-cell,
	.chrome-premium-cell,
	.chrome-broadcast-cell,
	.chrome-more-cell {
		width: 260px;
	}
</style>
