<script lang="ts">
	import {
		OfflineWarmBanner,
		PlayerBoundaryFallback,
		RouteErrorState,
		RouteProgressBar,
		SkipLink,
		UpdateAvailablePrompt,
		resolveRouteError,
		type OfflineWarmState
	} from '$lib/widgets/layout/route-shell-parts';
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';

	// Demo props only: real route-shell components, fixtures replace page state.
	const RUNNING_WARM: OfflineWarmState = {
		paused: false,
		completed: 128,
		total: 420,
		bytesDone: 13_500_000,
		bytesTotal: 52_000_000,
		etaSeconds: 42
	};

	const PAUSED_WARM: OfflineWarmState = {
		paused: true,
		completed: 17,
		total: 40,
		bytesDone: 0,
		bytesTotal: 0,
		etaSeconds: 0
	};

	const OFFLINE_VIEW = resolveRouteError({
		status: 503,
		message: null,
		offline: true,
		browser: true,
		online: false,
		forceOffline: false
	});

	const NOT_FOUND_VIEW = resolveRouteError({
		status: 404,
		message: 'Not Found',
		offline: false,
		browser: true,
		online: true,
		forceOffline: false
	});

	const GENERIC_VIEW = resolveRouteError({
		status: 500,
		message: null,
		offline: false,
		browser: true,
		online: true,
		forceOffline: false
	});
</script>

<Specimen
	file="src/lib/widgets/layout/route-shell-parts/OfflineWarmBanner.svelte"
	provenance="real"
	note="w31 route-shell: баннер прогрева офлайн-кэша — running, paused + resume/pause. demo-props (mock): OfflineWarmState и label подставлены, обработчики no-op"
>
	<div class="ub-state-grid">
		<StateCell state="running · 128/420 · 13.5 / 52 МБ" provenance="real">
			<OfflineWarmBanner
				state={RUNNING_WARM}
				label="Каталог книг"
				onResume={() => {}}
				onPause={() => {}}
				class="relative top-auto left-auto z-auto w-full max-w-[26rem] translate-x-0"
			/>
		</StateCell>
		<StateCell state="paused · fallback на completed/total" provenance="real">
			<OfflineWarmBanner
				state={PAUSED_WARM}
				label="Глава 4 · Встреча"
				onResume={() => {}}
				onPause={() => {}}
				class="relative top-auto left-auto z-auto w-full max-w-[26rem] translate-x-0"
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/layout/route-shell-parts/UpdateAvailablePrompt.svelte"
	provenance="real"
	note="w31 route-shell: запрос обновления PWA — готовая версия и применяемая (aria-busy, dismiss скрыт). demo-props (mock): updating и обработчики подставлены"
>
	<div class="ub-state-grid">
		<StateCell state="updateReady · Обновить + remind later" provenance="real">
			<UpdateAvailablePrompt
				updating={false}
				onApply={() => {}}
				onDismiss={() => {}}
				class="relative right-auto bottom-auto z-auto"
			/>
		</StateCell>
		<StateCell state="isUpdating · spinner, кнопка disabled, × скрыт" provenance="real">
			<UpdateAvailablePrompt
				updating
				onApply={() => {}}
				onDismiss={() => {}}
				class="relative right-auto bottom-auto z-auto"
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/layout/route-shell-parts/RouteProgressBar.svelte · SkipLink.svelte"
	provenance="real"
	note="w31 route-shell: индикатор навигации и skip-link к main-content. CTA-ссылки настоящие; skip-link показан вне focus-visible принудительным transform (forced), RouteProgressBar — position override demo-prop"
>
	<div class="ub-state-grid">
		<StateCell state="isNavigating · полоса у верха" provenance="real">
			<div class="relative h-8 overflow-hidden rounded-lg border border-border/60 bg-background">
				<RouteProgressBar class="relative z-auto" />
			</div>
		</StateCell>
		<StateCell state="skip-link · focus-visible (transform форсирован)" provenance="forced">
			<div class="flex h-12 items-center">
				<SkipLink class="relative top-auto left-auto z-auto inline-flex [transform:none]" />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/layout/route-shell-parts/PlayerBoundaryFallback.svelte"
	provenance="real"
	note="w31 route-shell: fallback svelte:boundary глобального плеера — title берётся из Error.message. demo-props (mock): error/reset подставлены, обработчик no-op"
>
	<div class="ub-state-grid">
		<StateCell state="Error · title из message" provenance="real">
			<PlayerBoundaryFallback
				error={new Error('Декодер недоступен')}
				reset={() => {}}
				class="relative inset-x-auto bottom-auto z-auto"
			/>
		</StateCell>
		<StateCell state="не-Error · без title" provenance="real">
			<PlayerBoundaryFallback
				error="boom"
				reset={() => {}}
				class="relative inset-x-auto bottom-auto z-auto"
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/layout/route-shell-parts/RouteErrorState.svelte · RouteErrorContent.svelte · RouteErrorActions.svelte"
	provenance="real"
	note="w31 route-shell: содержимое и действия ошибки из resolveRouteError — offline (иконка, назад/настройки/домой), 404 и generic. demo-props (mock): status/message/online подставлены, onBack no-op"
>
	<div class="ub-state-grid">
		<StateCell state="offline · 503 + online=false" provenance="real">
			<RouteErrorState view={OFFLINE_VIEW} onBack={() => {}} class="min-h-0 py-6" />
		</StateCell>
		<StateCell state="404 · Not Found → стандартное описание" provenance="real">
			<RouteErrorState view={NOT_FOUND_VIEW} onBack={() => {}} class="min-h-0 py-6" />
		</StateCell>
		<StateCell state="500 · generic · одно действие «На главную»" provenance="real">
			<RouteErrorState view={GENERIC_VIEW} onBack={() => {}} class="min-h-0 py-6" />
		</StateCell>
	</div>
</Specimen>
