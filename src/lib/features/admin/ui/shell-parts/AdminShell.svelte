<script lang="ts">
	import type { Snippet } from 'svelte';
	import AdminToastHost from '$lib/features/admin/ui/AdminToastHost.svelte';
	import AdminFormToastSync from './AdminFormToastSync.svelte';
	import AdminNavBar from './AdminNavBar.svelte';
	import AdminShellHeader from './AdminShellHeader.svelte';

	let {
		r2Configured,
		pendingMomentsCount = 0,
		pathname,
		form,
		children
	}: {
		r2Configured: boolean;
		pendingMomentsCount?: number;
		pathname: string;
		form: unknown;
		children: Snippet;
	} = $props();
</script>

<div class="admin-root min-h-screen min-w-0 overflow-x-clip bg-background text-foreground">
	<AdminShellHeader {r2Configured} />
	<AdminNavBar {pathname} {pendingMomentsCount} />
	<div class="mx-auto max-w-7xl p-4 sm:p-6">
		{@render children()}
	</div>
	<AdminToastHost />
	<AdminFormToastSync {form} {pathname} />
</div>

<style>
	:global(.admin-root [class*='overflow-x-auto']:not(.admin-scrollbar-visible)) {
		scrollbar-width: none;
		-ms-overflow-style: none;
	}

	:global(.admin-root [class*='overflow-x-auto']:not(.admin-scrollbar-visible)::-webkit-scrollbar) {
		display: none;
		height: 0;
		width: 0;
	}
</style>
