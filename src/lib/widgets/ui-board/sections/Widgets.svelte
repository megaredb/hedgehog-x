<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import SubscriptionStatusCard from './widget-parts/SubscriptionStatusCard.svelte';
	import AnalyticsActivityCard from './widget-parts/AnalyticsActivityCard.svelte';
	import AnalyticsRatingCard from './widget-parts/AnalyticsRatingCard.svelte';
</script>

<BoardSection
	id="level-feature-compositions"
	index="04"
	title="feature compositions — крупные сценарии"
	subtitle="Крупные feature-композиции из shared/ui и entities: статус подписки, график активности и рейтинг слушателей. Это не самостоятельные widgets: они остаются частью feature-сценариев и не имеют собственного widget-контракта. Сцены статичны (inert): аудио, сеть, Dexie и audioStore не затрагиваются."
>
	<p class="ub-small widgets-note">
		Feature composition описывает сценарий или секцию страницы и не переиспользуется как продуктовый
		блок. Продуктовые widgets лежат в <code>src/lib/widgets/*</code> (плеер, шапка тома, вкладки тома,
		реклама, медиабиблиотека, редакторы эфира) и показаны в разделах chrome / player / broadcast / dnd,
		а полный список файлов — в Inventory.
	</p>

	<!-- 1. Баннер подписки -->
	<Specimen
		file="src/lib/features/subscription/ui/SubscriptionPage.svelte"
		provenance="mock"
		note="Card/Badge/Button + статусные строки SubscriptionPage; состояния active/expiring/expired — демо-данные"
	>
		<div class="ub-state-grid widgets-grid">
			<StateCell state="active" provenance="mock">
				<div class="widgets-cell widgets-cell--sub"><SubscriptionStatusCard state="active" /></div>
			</StateCell>
			<StateCell state="expiring" provenance="mock">
				<div class="widgets-cell widgets-cell--sub">
					<SubscriptionStatusCard state="expiring" />
				</div>
			</StateCell>
			<StateCell state="expired" provenance="mock">
				<div class="widgets-cell widgets-cell--sub"><SubscriptionStatusCard state="expired" /></div>
			</StateCell>
			<StateCell state="loading" provenance="mock">
				<div class="widgets-cell widgets-cell--sub">
					<SubscriptionStatusCard state="loading" />
				</div>
			</StateCell>
			<StateCell state="error" provenance="mock">
				<div class="widgets-cell widgets-cell--sub"><SubscriptionStatusCard state="error" /></div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 2. График активности -->
	<Specimen
		file="src/lib/features/admin/ui/analytics/AdminAnalyticsPage.svelte"
		provenance="mock"
		note="Card/BarChart3 · 30 столбиков · активный день · Skeleton-загрузка и empty"
	>
		<div class="ub-state-grid widgets-grid">
			<StateCell state="data" provenance="mock">
				<div class="widgets-cell widgets-cell--activity">
					<AnalyticsActivityCard state="data" />
				</div>
			</StateCell>
			<StateCell state="loading" provenance="mock">
				<div class="widgets-cell widgets-cell--activity">
					<AnalyticsActivityCard state="loading" />
				</div>
			</StateCell>
			<StateCell state="empty" provenance="mock">
				<div class="widgets-cell widgets-cell--activity">
					<AnalyticsActivityCard state="empty" />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<!-- 3. Рейтинг слушателей -->
	<Specimen
		file="src/lib/features/admin/ui/analytics/AdminAnalyticsPage.svelte → рейтинг слушателей"
		provenance="mock"
		note="Card/Badge/UserAvatar/Progress; топ по времени прослушивания · Skeleton-загрузка"
	>
		<div class="ub-state-grid widgets-grid">
			<StateCell state="data" provenance="mock">
				<div class="widgets-cell widgets-cell--rating"><AnalyticsRatingCard state="data" /></div>
			</StateCell>
			<StateCell state="loading" provenance="mock">
				<div class="widgets-cell widgets-cell--rating"><AnalyticsRatingCard state="loading" /></div>
			</StateCell>
		</div>
	</Specimen>
</BoardSection>

<style>
	.widgets-note {
		max-width: 820px;
		margin-top: -28px;
	}
	.widgets-grid {
		max-width: 2150px;
	}
	.widgets-cell {
		min-width: 0;
	}
	.widgets-cell--sub {
		width: 900px;
	}
	.widgets-cell--activity {
		width: 960px;
	}
	.widgets-cell--rating {
		width: 620px;
	}
</style>
