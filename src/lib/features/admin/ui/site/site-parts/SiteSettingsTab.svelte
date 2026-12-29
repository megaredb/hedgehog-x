<script lang="ts">
	import { resolve } from '$app/paths';
	import { CloudDownload, ExternalLink, ListMusic, Radio, Snowflake, Trophy } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave, type AutosaveStatus } from '$lib/shared/lib/actions/autosave';
	import AutosaveStatusPill from '$lib/features/admin/ui/AutosaveStatusPill.svelte';
	import R2OrphanCleanupCard from '$lib/features/admin/ui/media/R2OrphanCleanupCard.svelte';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { SettingSelect } from '$lib/shared/ui/select-field';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import SiteSettingRow from './SiteSettingRow.svelte';
	import SiteSettingsCard from './SiteSettingsCard.svelte';
	import SiteSettingsForm from './SiteSettingsForm.svelte';

	let {
		hideChapterNavButtons = $bindable(false),
		snowfallEnabled = $bindable(false),
		offlineWarmAll = $bindable(false),
		timecodeSubmissionsEnabled = $bindable(false),
		timecodeSubmissionsAccessMode = $bindable<'all' | 'whitelist'>('all'),
		donorsPageEnabled = $bindable(false),
		donorsLeaderboardUnlimited = $bindable(false),
		donorsLeaderboardLimit = $bindable(100),
		broadcastWhatsAvailableItems = $bindable(''),
		feedbackUrl = $bindable(''),
		isFullAdmin = false
	}: {
		hideChapterNavButtons?: boolean;
		snowfallEnabled?: boolean;
		offlineWarmAll?: boolean;
		timecodeSubmissionsEnabled?: boolean;
		timecodeSubmissionsAccessMode?: 'all' | 'whitelist';
		donorsPageEnabled?: boolean;
		donorsLeaderboardUnlimited?: boolean;
		donorsLeaderboardLimit?: number;
		broadcastWhatsAvailableItems?: string;
		feedbackUrl?: string;
		isFullAdmin?: boolean;
	} = $props();

	let playerSettingsStatus = $state<AutosaveStatus>('idle');
	let snowfallStatus = $state<AutosaveStatus>('idle');
	let offlineWarmStatus = $state<AutosaveStatus>('idle');
	let timecodeSettingsStatus = $state<AutosaveStatus>('idle');
	let donorsStatus = $state<AutosaveStatus>('idle');
	let whatsAvailableStatus = $state<AutosaveStatus>('idle');
	let feedbackStatus = $state<AutosaveStatus>('idle');
	let timecodeAccessField = $state<HTMLDivElement | null>(null);

	const timecodeAccessOptions = [
		{ value: 'all', label: 'Все авторизованные' },
		{ value: 'whitelist', label: 'Только белый список' }
	];

	function updateTimecodeAccessMode(value: string) {
		if (value !== 'all' && value !== 'whitelist') return;
		if (value === timecodeSubmissionsAccessMode) return;
		timecodeSubmissionsAccessMode = value;
		notifyAutosave(timecodeAccessField);
	}
</script>

{#snippet donorsHeader()}
	<div class="flex items-center gap-2">
		<AutosaveStatusPill status={donorsStatus} />
		<a
			href={resolve('/donors')}
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
		>
			{adminStrings.siteDonorsOpenLink}
			<ExternalLink class="h-3 w-3" />
		</a>
	</div>
{/snippet}

<SiteSettingsCard
	title={adminStrings.sitePlayerTitle}
	description={adminStrings.sitePlayerDesc}
	icon={ListMusic}
	status={playerSettingsStatus}
>
	<SiteSettingsForm onStatusChange={(status) => (playerSettingsStatus = status)}>
		<input type="hidden" name="hideChapterNavButtons" value={String(hideChapterNavButtons)} />
		<SiteSettingRow
			label={adminStrings.sitePlayerHideChapterNavLabel}
			description={adminStrings.sitePlayerHideChapterNavDesc}
		>
			<Switch
				bind:checked={hideChapterNavButtons}
				aria-label={adminStrings.sitePlayerHideChapterNavLabel}
			/>
		</SiteSettingRow>
	</SiteSettingsForm>
</SiteSettingsCard>

<SiteSettingsCard
	title={adminStrings.siteSnowfallTitle}
	description={adminStrings.siteSnowfallDesc}
	icon={Snowflake}
	status={snowfallStatus}
>
	<SiteSettingsForm onStatusChange={(status) => (snowfallStatus = status)}>
		<input type="hidden" name="snowfallEnabled" value={String(snowfallEnabled)} />
		<SiteSettingRow
			label={adminStrings.siteSnowfallToggleLabel}
			description={adminStrings.siteSnowfallToggleDesc}
		>
			<Switch bind:checked={snowfallEnabled} aria-label={adminStrings.siteSnowfallToggleLabel} />
		</SiteSettingRow>
	</SiteSettingsForm>
</SiteSettingsCard>

<SiteSettingsCard
	title={adminStrings.siteOfflineTitle}
	description={adminStrings.siteOfflineDesc}
	icon={CloudDownload}
	status={offlineWarmStatus}
>
	<SiteSettingsForm onStatusChange={(status) => (offlineWarmStatus = status)}>
		<input type="hidden" name="offlineWarmAll" value={String(offlineWarmAll)} />
		<SiteSettingRow
			label={adminStrings.siteOfflineWarmAllLabel}
			description={adminStrings.siteOfflineWarmAllDesc}
		>
			<Switch bind:checked={offlineWarmAll} aria-label={adminStrings.siteOfflineWarmAllLabel} />
		</SiteSettingRow>
	</SiteSettingsForm>
</SiteSettingsCard>

<SiteSettingsCard
	title="Таймкоды сообщества"
	description="Позволяет участникам предлагать таймкоды сцен и привязки иллюстраций на модерацию."
	status={timecodeSettingsStatus}
>
	<SiteSettingsForm onStatusChange={(status) => (timecodeSettingsStatus = status)}>
		<input
			type="hidden"
			name="timecodeSubmissionsEnabled"
			value={String(timecodeSubmissionsEnabled)}
		/>
		<input
			type="hidden"
			name="timecodeSubmissionsAccessMode"
			value={timecodeSubmissionsAccessMode}
		/>
		<SiteSettingRow
			label="Приём таймкодов от пользователей"
			description="Включает кнопку «Предложить таймкод» в плеере и на вкладке иллюстраций."
		>
			<Switch
				bind:checked={timecodeSubmissionsEnabled}
				aria-label="Приём таймкодов от пользователей"
			/>
		</SiteSettingRow>
		<SiteSettingRow
			labelId="timecode-access-mode-label"
			label="Доступ участников"
			description="«Все авторизованные» — кроме чёрного списка. «Белый список» — только выбранные пользователи и админы."
		>
			<div bind:this={timecodeAccessField}>
				<SettingSelect
					ariaLabelledby="timecode-access-mode-label"
					value={timecodeSubmissionsAccessMode}
					options={timecodeAccessOptions}
					onValueChange={updateTimecodeAccessMode}
				/>
			</div>
		</SiteSettingRow>
	</SiteSettingsForm>
</SiteSettingsCard>

<SiteSettingsCard
	title={adminStrings.siteDonorsTitle}
	description={adminStrings.siteDonorsDesc}
	icon={Trophy}
	headerExtra={donorsHeader}
>
	<SiteSettingsForm onStatusChange={(status) => (donorsStatus = status)}>
		<input type="hidden" name="donorsPageEnabled" value={String(donorsPageEnabled)} />
		<input
			type="hidden"
			name="donorsLeaderboardUnlimited"
			value={String(donorsLeaderboardUnlimited)}
		/>
		<SiteSettingRow
			label={adminStrings.siteDonorsShowPageLabel}
			description={adminStrings.siteDonorsShowPageDesc}
		>
			<Switch bind:checked={donorsPageEnabled} aria-label={adminStrings.siteDonorsShowPageLabel} />
		</SiteSettingRow>
		<SiteSettingRow
			label={adminStrings.siteDonorsUnlimitedLabel}
			description={adminStrings.siteDonorsUnlimitedDesc}
		>
			<Switch
				bind:checked={donorsLeaderboardUnlimited}
				aria-label={adminStrings.siteDonorsUnlimitedLabel}
			/>
		</SiteSettingRow>
		<SiteSettingRow
			labelId="donors-limit-label"
			label={adminStrings.siteDonorsLimitLabel}
			description={adminStrings.siteDonorsLimitDesc}
		>
			<Input
				aria-labelledby="donors-limit-label"
				type="number"
				name="donorsLeaderboardLimit"
				min="1"
				max="1000"
				bind:value={donorsLeaderboardLimit}
				disabled={donorsLeaderboardUnlimited}
				class="w-28"
			/>
		</SiteSettingRow>
	</SiteSettingsForm>
</SiteSettingsCard>

<SiteSettingsCard
	title="Что будет доступно в эфире"
	description="Пункты списка на шаге создания трансляции. Каждый пункт — с новой строки."
	icon={Radio}
	status={whatsAvailableStatus}
>
	<SiteSettingsForm onStatusChange={(status) => (whatsAvailableStatus = status)}>
		<div class="space-y-1.5">
			<Label for="broadcast-whats-available">Пункты списка</Label>
			<Textarea
				id="broadcast-whats-available"
				name="broadcastWhatsAvailableItems"
				rows={6}
				maxlength={6000}
				bind:value={broadcastWhatsAvailableItems}
			/>
		</div>
	</SiteSettingsForm>
</SiteSettingsCard>

<SiteSettingsCard
	title={adminStrings.siteFeedbackTitle}
	description={adminStrings.siteFeedbackDesc}
	icon={Radio}
	status={feedbackStatus}
>
	<SiteSettingsForm
		action="?/saveFeedbackSettings"
		delay={1000}
		onStatusChange={(status) => (feedbackStatus = status)}
	>
		<div class="space-y-1.5">
			<Label for="feedback-url">{adminStrings.siteFeedbackUrlLabel}</Label>
			<Input
				id="feedback-url"
				name="feedbackUrl"
				bind:value={feedbackUrl}
				maxlength={1024}
				placeholder="https://t.me/..."
			/>
		</div>
	</SiteSettingsForm>
</SiteSettingsCard>

{#if isFullAdmin}
	<R2OrphanCleanupCard defaultScope="user_uploads" allowScopeSwitch={true} />
{/if}
