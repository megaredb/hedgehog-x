<script lang="ts">
	import { onMount } from 'svelte';
	import { Snowflake } from '@lucide/svelte';
	import { enqueuePreferencesUpdate } from '$lib/features/services';
	import {
		SNOWFALL_CHANGED_EVENT,
		getStoredSnowfall,
		setStoredSnowfall
	} from '$lib/shared/settings';
	import { strings } from '$lib/shared/constants';
	import SettingsSectionCard from './SettingsSectionCard.svelte';
	import SettingsToggleRow from './SettingsToggleRow.svelte';

	interface Props {
		active: boolean;
		snowfallEnabled: boolean;
	}

	let { active, snowfallEnabled }: Props = $props();

	let snowfall = $state(true);
	let ready = $state(false);

	onMount(() => {
		const read = () => {
			snowfall = getStoredSnowfall() ?? true;
		};
		read();
		ready = true;
		window.addEventListener(SNOWFALL_CHANGED_EVENT, read);
		window.addEventListener('hedgehog:user-data-synced', read);
		return () => {
			window.removeEventListener(SNOWFALL_CHANGED_EVENT, read);
			window.removeEventListener('hedgehog:user-data-synced', read);
		};
	});

	function handleSnowfallChange(enabled: boolean) {
		if (!snowfallEnabled) return;
		snowfall = enabled;
		setStoredSnowfall(enabled);
		void enqueuePreferencesUpdate({ snowfall: enabled });
	}
</script>

<SettingsSectionCard
	{active}
	title={strings.settings.appearanceSection}
	description={strings.settings.appearanceSectionDesc}
	icon={Snowflake}
>
	{#if snowfallEnabled}
		<SettingsToggleRow
			id="snowfall-toggle"
			label={strings.settings.snowfallToggleLabel}
			description={strings.settings.snowfallToggleDesc}
			checked={snowfall}
			disabled={!ready}
			onCheckedChange={handleSnowfallChange}
		/>
	{:else}
		<p class="text-sm text-muted-foreground">
			{strings.settings.appearanceUnavailable}
		</p>
	{/if}
</SettingsSectionCard>
