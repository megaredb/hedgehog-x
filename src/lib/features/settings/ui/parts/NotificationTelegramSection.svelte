<script lang="ts">
	import { VolumeX } from '@lucide/svelte';
	import { TelegramIcon } from '$lib/shared/ui/brand-icons';
	import type { NotificationPreferenceFieldKey } from '$lib/shared/settings';
	import type { NotificationPreferences } from '$lib/shared/types';
	import NotificationSection from './NotificationSection.svelte';
	import NotificationToggleRow from './NotificationToggleRow.svelte';
	import { telegramStatusText } from './notificationPreferences';

	interface Props {
		telegramLinked: boolean;
		telegramConfigured: boolean;
		preferences: NotificationPreferences;
		saving: string | null;
		onToggle: (key: NotificationPreferenceFieldKey, next: boolean) => void;
	}

	let { telegramLinked, telegramConfigured, preferences, saving, onToggle }: Props = $props();
</script>

<NotificationSection title="Telegram">
	<div class="divide-y divide-border/50">
		<NotificationToggleRow
			id="settings-telegram-notifications"
			label="Уведомления в Telegram"
			description={telegramStatusText(telegramLinked, telegramConfigured)}
			icon={TelegramIcon}
			iconClass="h-5 w-5"
			tone="info"
			checked={preferences.telegramNotifications}
			disabled={!telegramLinked || !telegramConfigured || saving === 'telegramNotifications'}
			ariaLabel="Уведомления в Telegram"
			onCheckedChange={(checked) => onToggle('telegramNotifications', checked)}
		/>
		<NotificationToggleRow
			id="settings-telegram-quiet"
			label="Тихая доставка в Telegram"
			description="Отправлять сообщения бота без звука и всплывающего уведомления."
			icon={VolumeX}
			tone="muted"
			checked={preferences.telegramQuiet}
			disabled={saving === 'telegramQuiet' || !preferences.telegramNotifications}
			ariaLabel="Тихая доставка в Telegram"
			onCheckedChange={(checked) => onToggle('telegramQuiet', checked)}
		/>
	</div>
</NotificationSection>
