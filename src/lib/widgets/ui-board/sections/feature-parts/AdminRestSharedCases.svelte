<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import { DEFAULT_AD_SCHEDULE, type AdSchedule, type CustomAdBanner } from '$lib/entities/ad';
	import { adminStrings, strings } from '$lib/shared/constants';
	import type { AutosaveStatus } from '$lib/shared/lib/actions/autosave';
	import AdBannerEditor from '$lib/features/admin/ui/ads/AdBannerEditor.svelte';
	import AdScheduleEditor from '$lib/features/admin/ui/ads/AdScheduleEditor.svelte';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import AutosaveStatusPill from '$lib/features/admin/ui/AutosaveStatusPill.svelte';
	import ConfirmDeleteForm from '$lib/features/admin/ui/ConfirmDeleteForm.svelte';
	import OnlineCard from '$lib/features/admin/ui/OnlineCard.svelte';
	import {
		AdminToastView,
		ConfirmDeleteDialog,
		OnlineMetricsGrid,
		type AdminToastMessage
	} from '$lib/features/admin/ui/shared-parts';

	const noop = () => {};

	// Demo props only: the components and helpers are real, the banner/schedule
	// objects below stand in for page load data and callbacks do nothing.
	let imageBanner = $state<CustomAdBanner>({
		id: 'w28-banner-image',
		enabled: true,
		placement: 'all',
		title: 'Летняя распродажа',
		description: 'Скидки на озвучку и подписку до 31 августа',
		ctaLabel: 'Перейти',
		targetUrl: '/subscription',
		imageUrl: '/img/overlord.webp',
		videoUrl: '',
		mediaType: 'image',
		accentColor: '',
		weight: 60
	});

	let videoBanner = $state<CustomAdBanner>({
		id: 'w28-banner-video',
		enabled: true,
		placement: 'catalog_top',
		title: 'Ночной эфир',
		description: 'Читаем главу 7 вместе в прямом эфире',
		ctaLabel: 'Слушать',
		targetUrl: 'https://hedgehog.audio/broadcast',
		imageUrl: '',
		videoUrl: '/video/overlord.webm',
		mediaType: 'video',
		accentColor: '#6366f1',
		weight: 40
	});

	let emptyBanner = $state<CustomAdBanner>({
		id: 'w28-banner-empty',
		enabled: true,
		placement: 'volume_below_chapters',
		title: '',
		description: '',
		ctaLabel: '',
		targetUrl: '',
		imageUrl: '',
		videoUrl: '',
		mediaType: 'image',
		accentColor: '',
		weight: 10
	});

	let enabledSchedule = $state<AdSchedule>({
		enabled: true,
		startsAt: '2026-12-01',
		endsAt: '2026-12-31',
		days: [1, 3, 5],
		startTime: '10:00',
		endTime: '22:00'
	});

	let disabledSchedule = $state<AdSchedule>({ ...DEFAULT_AD_SCHEDULE });

	const autosaveStatuses: AutosaveStatus[] = ['saving', 'saved', 'dirty', 'invalid', 'error'];

	const successToast: AdminToastMessage = { kind: 'success', text: adminStrings.savedToast };
	const errorToast: AdminToastMessage = { kind: 'error', text: adminStrings.deleteServerError };

	const demoSummary = { total: 12, registered: 5, listening: 3 };
	const zeroSummary = { total: 0, registered: 0, listening: 0 };
</script>

<Specimen
	file="src/lib/features/admin/ui/ads/AdBannerEditor.svelte"
	provenance="real"
	note="w28 admin-rest-shared: AdBannerEditor → AdBannerMediaField (превью/замена/удаление медиа), AdBannerEditableText (4 contenteditable поля), AdBannerAccentPicker (палитра). demo-props: баннеры — mock-фикстуры, onPickMedia no-op; правки текста и акцента меняют только локальный объект доски."
>
	<StateCell state="изображение · текст и CTA" provenance="real">
		<div class="w-[640px] max-w-full">
			<AdBannerEditor banner={imageBanner} onPickMedia={noop} />
		</div>
	</StateCell>
	<StateCell state="видео · выбран акцент" provenance="real">
		<div class="w-[640px] max-w-full">
			<AdBannerEditor banner={videoBanner} onPickMedia={noop} />
		</div>
	</StateCell>
	<StateCell state="без медиа · пустой выбор" provenance="real">
		<div class="w-[640px] max-w-full">
			<AdBannerEditor banner={emptyBanner} onPickMedia={noop} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/ads/AdScheduleEditor.svelte"
	provenance="real"
	note="w28 admin-rest-shared: AdScheduleEditor → AdScheduleFields (даты и время) + AdScheduleWeekdays (чипы дней через toggleAdScheduleDay). demo-props: расписания — mock-фикстуры; клик по дням меняет только локальный state доски."
>
	<StateCell state="включено · дни 1, 3, 5" provenance="real">
		<div class="w-[560px] max-w-full">
			<AdScheduleEditor bind:schedule={enabledSchedule} />
		</div>
	</StateCell>
	<StateCell state="выключено · свёрнуто" provenance="real">
		<div class="w-[560px] max-w-full">
			<AdScheduleEditor
				bind:schedule={disabledSchedule}
				label={adminStrings.siteAdsBlockScheduleLabel}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/AdminFormSaveBar.svelte"
	provenance="real"
	note="w28 admin-rest-shared: AdminFormSaveBar → AdminFormSaveStatus (StatusBadge) + AdminFormSaveActions (submit/cancel/extraActions) и чистый adminFormSaveState. demo-props: dirty/pending/justSaved — mock-состояния; форма на доске не отправляется (preventDefault), onCancel no-op."
>
	<form onsubmit={(event) => event.preventDefault()}>
		<div class="ub-state-grid">
			<StateCell state="есть изменения" provenance="real">
				<div class="w-[560px] max-w-full">
					<AdminFormSaveBar dirty={true} pending={false} onCancel={noop} />
				</div>
			</StateCell>
			<StateCell state="сохранение" provenance="real">
				<div class="w-[560px] max-w-full">
					<AdminFormSaveBar dirty={true} pending={true} onCancel={noop} />
				</div>
			</StateCell>
			<StateCell state="сохранено" provenance="real">
				<div class="w-[560px] max-w-full">
					<AdminFormSaveBar dirty={false} pending={false} justSaved={true} />
				</div>
			</StateCell>
			<StateCell state="чисто · всё сохранено" provenance="real">
				<div class="w-[560px] max-w-full">
					<AdminFormSaveBar dirty={false} pending={false} />
				</div>
			</StateCell>
		</div>
	</form>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/AutosaveStatusPill.svelte + shared-parts/AdminToastView.svelte"
	provenance="real"
	note="w28 admin-rest-shared: AutosaveStatusPill на autosaveStatusView (5 статусов) и AdminToastView (success/error, dismiss no-op). demo-props: статусы и тексты тостов — mock; toast показан в transform-контейнере, чтобы fixed не уезжал на всю доску."
>
	<div class="ub-state-grid">
		{#each autosaveStatuses as status (status)}
			<StateCell state={status} provenance="real">
				<AutosaveStatusPill {status} />
			</StateCell>
		{/each}
		<StateCell state="toast · success" provenance="real">
			<div
				class="relative h-24 w-[420px] max-w-full overflow-hidden rounded-xl bg-muted/40"
				style="transform: translateZ(0)"
			>
				<AdminToastView toast={successToast} onDismiss={noop} />
			</div>
		</StateCell>
		<StateCell state="toast · error" provenance="real">
			<div
				class="relative h-24 w-[420px] max-w-full overflow-hidden rounded-xl bg-muted/40"
				style="transform: translateZ(0)"
			>
				<AdminToastView toast={errorToast} onDismiss={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/shared-parts/ConfirmDeleteDialog.svelte"
	provenance="real"
	note="w28 admin-rest-shared: ConfirmDeleteDialog (ConfirmModal + AdminConfirmOption) с destructive-подтверждением; модалки открыты inline (modal=false, portalProps disabled). demo-props: глава и тексты — mock, onConfirm/onCancel no-op; триггеры — настоящий ConfirmDeleteForm, клик откроет портал."
>
	<StateCell state="открыто · нужно подтверждение" provenance="real">
		<div
			class="ub-inline-modal"
			style="background: linear-gradient(160deg, var(--muted), var(--background))"
		>
			<ConfirmDeleteDialog
				open={true}
				modal={false}
				portalProps={{ disabled: true }}
				title={strings.common.delete + ' «Глава 7. Тихий причал»?'}
				description={adminStrings.contentDeleteChapterDesc}
				confirmLabel={strings.common.delete}
				requireConfirmation={true}
				confirmationLabel={adminStrings.understandIrreversible}
				confirmationDescription={adminStrings.contentDeleteChapterModalDesc}
				checkboxName="deleteFiles"
				checkboxLabel={adminStrings.contentDeleteChapterFilesLabel}
				checkboxDescription={adminStrings.contentDeleteChapterFilesDesc}
				onConfirm={noop}
				onCancel={noop}
			/>
		</div>
	</StateCell>
	<StateCell state="открыто · отправка и оба чекбокса" provenance="real">
		<div
			class="ub-inline-modal"
			style="background: linear-gradient(160deg, var(--muted), var(--background))"
		>
			<ConfirmDeleteDialog
				open={true}
				modal={false}
				portalProps={{ disabled: true }}
				title={strings.common.delete + ' «Глава 7. Тихий причал»?'}
				description={adminStrings.contentDeleteChapterDesc}
				confirmLabel={strings.common.delete}
				pending={true}
				requireConfirmation={true}
				confirmed={true}
				confirmationLabel={adminStrings.understandIrreversible}
				confirmationDescription={adminStrings.contentDeleteChapterModalDesc}
				checkboxName="deleteFiles"
				checkboxLabel={adminStrings.contentDeleteChapterFilesLabel}
				checkboxDescription={adminStrings.contentDeleteChapterFilesDesc}
				checkboxChecked={true}
				onConfirm={noop}
				onCancel={noop}
			/>
		</div>
	</StateCell>
	<StateCell state="триггеры ConfirmDeleteForm · icon / text" provenance="real">
		<div class="flex items-center gap-2">
			<ConfirmDeleteForm id="w28-trigger-icon" onDeleted={noop} onError={noop} />
			<ConfirmDeleteForm
				id="w28-trigger-text"
				text={adminStrings.volumeDeleteBtn}
				onDeleted={noop}
				onError={noop}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/OnlineCard.svelte + shared-parts/OnlineMetricsGrid.svelte"
	provenance="real"
	note="w28 admin-rest-shared: OnlineCard → OnlineMetricsGrid + onlineMetrics (три счётчика); опрос /api/presence остаётся в OnlineCard. demo-props: summary 12/5/3 — mock; на доске опрос best-effort, при admin-сессии заменит числа живыми."
>
	<StateCell state="сводка · 12 / 5 / 3" provenance="real">
		<div class="w-[900px] max-w-full">
			<OnlineCard initial={demoSummary} />
		</div>
	</StateCell>
	<StateCell state="нули · OnlineMetricsGrid" provenance="real">
		<div class="w-[520px] max-w-full rounded-xl border border-border/60 p-3">
			<OnlineMetricsGrid summary={zeroSummary} />
		</div>
	</StateCell>
</Specimen>
