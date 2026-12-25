<script lang="ts">
	import { untrack } from 'svelte';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import type { BroadcastsNewPageData } from '$lib/server/broadcasts-new-page';
	import BroadcastFormFooter from './BroadcastFormFooter.svelte';

	interface Props {
		open: boolean;
		loading?: boolean;
		error?: string;
		data?: BroadcastsNewPageData | null;
		onClose: () => void;
		onRetry?: () => void;
	}

	let { open, loading = false, error = '', data = null, onClose, onRetry }: Props = $props();

	let step = $state(1);
	let dirty = $state(false);
	let confirmOpen = $state(false);
	let formSession = $state(0);
	type BroadcastFormComponent = typeof import('../BroadcastForm.svelte').default;
	let FormComponent = $state<BroadcastFormComponent | null>(null);
	let formRef = $state<{
		requestNext: () => void;
		requestBack: () => void;
		requestSubmit: () => void;
	} | null>(null);
	let formLoadFailed = $state(false);

	$effect(() => {
		if (!open || FormComponent) return;
		let cancelled = false;
		void import('../BroadcastForm.svelte')
			.then((module) => {
				if (!cancelled) FormComponent = module.default;
			})
			.catch(() => {
				if (!cancelled) formLoadFailed = true;
			});
		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		if (!open) return;
		step = 1;
		dirty = false;
		confirmOpen = false;
		formSession = untrack(() => formSession) + 1;
	});

	function closeNow() {
		confirmOpen = false;
		onClose();
	}

	function requestClose() {
		if (dirty) {
			confirmOpen = true;
			return;
		}
		closeNow();
	}

	const stepLabel = $derived(
		step === 1
			? strings.broadcasts.formStepDetails
			: step === 2
				? strings.broadcasts.formStepProgram
				: strings.broadcasts.formStepReview
	);
</script>

<BottomDrawer
	{open}
	title={strings.broadcasts.newPageTitle}
	onCloseRequest={requestClose}
	onResizeClose={closeNow}
	dismissible={!dirty}
>
	{#snippet trailing()}
		<p class="text-xs font-semibold text-muted-foreground tabular-nums">
			{stepLabel}
		</p>
	{/snippet}

	{#if loading}
		<div class="grid min-h-60 place-items-center text-center text-sm text-muted-foreground">
			<p>{strings.broadcasts.formDrawerLoading}</p>
		</div>
	{:else if error || formLoadFailed}
		<div class="mx-auto flex max-w-sm flex-col items-center gap-3 py-10 text-center">
			<p class="text-sm text-destructive" role="alert">
				{error || strings.broadcasts.formDrawerLoadError}
			</p>
			{#if onRetry}
				<Button type="button" variant="outline" onclick={onRetry}>
					{strings.broadcasts.formDrawerRetry}
				</Button>
			{/if}
		</div>
	{:else if data && data.hasActive}
		<div class="space-y-2 rounded-2xl border border-warning-500/30 bg-warning-500/10 p-5">
			<p class="text-sm font-semibold">{strings.broadcasts.alreadyHasActiveTitle}</p>
			<p class="text-xs text-muted-foreground">{strings.broadcasts.alreadyHasActiveDesc}</p>
		</div>
	{:else if data}
		{#if FormComponent}
			{#key formSession}
				<FormComponent
					bind:this={formRef}
					library={data.library}
					editing={data.editing}
					coverOptions={data.coverOptions}
					coverUploadsEnabled={data.coverUploadsEnabled}
					coverMaxBytes={data.coverMaxBytes}
					hideFooter
					hideSteps
					onStepChange={(next: number) => (step = next)}
					onDirtyChange={(next: boolean) => (dirty = next)}
				/>
			{/key}
		{:else}
			<div class="grid min-h-60 place-items-center text-center text-sm text-muted-foreground">
				<p>{strings.broadcasts.formDrawerLoading}</p>
			</div>
		{/if}
	{/if}

	{#snippet footer()}
		{#if !loading && !error && !formLoadFailed && data && !data.hasActive && FormComponent}
			<BroadcastFormFooter
				{step}
				editing={Boolean(data.editing)}
				onNext={() => formRef?.requestNext()}
				onBack={() => formRef?.requestBack()}
				onSubmit={() => formRef?.requestSubmit()}
			/>
		{/if}
	{/snippet}
</BottomDrawer>

<ConfirmModal
	bind:open={confirmOpen}
	title={strings.broadcasts.formDrawerCloseTitle}
	description={strings.broadcasts.formDrawerCloseDescription}
	confirmLabel={strings.broadcasts.formDrawerClose}
	cancelLabel={strings.broadcasts.formDrawerContinue}
	destructive
	onConfirm={closeNow}
	onCancel={() => (confirmOpen = false)}
/>
