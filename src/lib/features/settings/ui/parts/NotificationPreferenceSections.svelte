<script lang="ts">
	import type { Component } from 'svelte';
	import {
		Bell,
		Clock,
		Hourglass,
		Radio,
		Settings2,
		Smartphone,
		Trophy,
		Users,
		VolumeX,
		Wallet
	} from '@lucide/svelte';
	import type { NotificationPreferenceFieldKey } from '$lib/shared/settings';
	import type { NotificationPreferences } from '$lib/shared/types';
	import NotificationSection from './NotificationSection.svelte';
	import NotificationToggleRow from './NotificationToggleRow.svelte';
	import {
		NOTIFICATION_PREFERENCE_GROUPS,
		type NotificationToggleIcon
	} from './notificationPreferences';

	const ICONS: Record<NotificationToggleIcon, Component<{ class?: string }>> = {
		bell: Bell,
		clock: Clock,
		hourglass: Hourglass,
		radio: Radio,
		users: Users,
		wallet: Wallet,
		settings: Settings2,
		'volume-x': VolumeX,
		smartphone: Smartphone,
		trophy: Trophy
	};

	interface Props {
		preferences: NotificationPreferences;
		saving: string | null;
		onToggle: (key: NotificationPreferenceFieldKey, next: boolean) => void;
	}

	let { preferences, saving, onToggle }: Props = $props();
</script>

{#each NOTIFICATION_PREFERENCE_GROUPS as group (group.id)}
	<NotificationSection title={group.title}>
		<div class="divide-y divide-border/50">
			{#each group.rows as row (row.key)}
				<NotificationToggleRow
					id={row.id}
					label={row.label}
					description={row.description}
					icon={ICONS[row.icon]}
					tone={row.tone}
					checked={preferences[row.key]}
					disabled={saving === row.key}
					ariaLabel={row.ariaLabel}
					onCheckedChange={(checked) => onToggle(row.key, checked)}
				/>
			{/each}
		</div>
	</NotificationSection>
{/each}
