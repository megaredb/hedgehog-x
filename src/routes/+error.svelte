<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	import { strings } from '$lib/constants/strings';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>{pageTitle(String(page.status))}</title>
</svelte:head>

<div
	class="layout-content flex min-h-[60vh] flex-col items-center justify-center py-16 text-center"
>
	<p class="text-sm font-semibold tracking-widest text-muted-foreground">
		{strings.errors.codePrefix}
		{page.status}
	</p>
	<h1 class="mt-3 text-3xl font-bold tracking-tight">
		{page.status === 404 ? strings.errors.notFoundTitle : strings.errors.genericTitle}
	</h1>
	<p class="mt-3 max-w-md text-muted-foreground">
		{page.status === 404 &&
		(!page.error?.message ||
			page.error.message === 'Not Found' ||
			page.error.message === strings.errors.notFoundTitle ||
			page.error.message === 'Внутренняя ошибка сервера')
			? strings.errors.notFoundDescription
			: (page.error?.message ?? strings.errors.genericDescription)}
	</p>
	<a
		href={resolve('/')}
		class="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
	>
		{strings.common.backToHome}
	</a>
</div>
