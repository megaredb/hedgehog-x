<script lang="ts">
	import { notificationTabClass, notificationTabCountClass } from './notifications-view';

	let {
		href,
		label,
		count,
		active,
		compact = false,
		onSelect
	}: {
		href: string;
		label: string;
		count: number;
		active: boolean;
		compact?: boolean;
		onSelect?: () => void;
	} = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- href is composed from a resolved route plus a query string -->
<a
	{href}
	onclick={onSelect}
	aria-current={active ? 'page' : undefined}
	class={notificationTabClass(active, compact)}
>
	{label}
	<span class={notificationTabCountClass(compact)}>{count}</span>
</a>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
