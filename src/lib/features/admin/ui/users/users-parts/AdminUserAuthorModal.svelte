<script lang="ts">
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import type { ComponentProps } from 'svelte';
	import { enhance } from '$app/forms';
	import type { UserRow } from './users-page';

	let {
		target,
		authorUser,
		onClose,
		modal = true,
		portalProps
	}: {
		target: UserRow | null;
		authorUser: { id: string; name: string } | null;
		onClose: () => void;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
	} = $props();

	let modalOpen = $state(true);
	let authorSubmitting = $state(false);

	function handleClose() {
		modalOpen = false;
		onClose();
	}
</script>

<BaseModal
	bind:open={modalOpen}
	title={adminStrings.usersAuthorModalTitle}
	description={adminStrings.usersAuthorModalDesc}
	widthClass="sm:max-w-lg"
	onClose={handleClose}
	{modal}
	{portalProps}
>
	{#if target}
		<form
			method="POST"
			action="?/setAuthor"
			use:enhance={() => {
				authorSubmitting = true;
				return async ({ result, update }) => {
					await update();
					authorSubmitting = false;
					if (result.type === 'success') handleClose();
				};
			}}
			class="space-y-4"
		>
			<input type="hidden" name="userId" value={target.id} />
			<div class="rounded-lg border bg-muted/30 p-3 text-sm">
				<p class="font-semibold">{target.name}</p>
				<p class="mt-1 text-xs text-muted-foreground">{adminStrings.usersAuthorWillBecome}</p>
			</div>
			{#if authorUser && authorUser.id !== target.id}
				<div
					class="rounded-lg border border-warning-500/30 bg-warning-500/10 p-3 text-xs text-warning-800 dark:text-warning-200"
				>
					{adminStrings.usersAuthorCurrentPrefix}<strong>{authorUser.name}</strong
					>{adminStrings.usersAuthorCurrentSuffix}
				</div>
			{/if}
			<p class="text-xs text-muted-foreground">
				{adminStrings.usersAuthorStatsNote}
			</p>
			<div class="flex justify-end gap-2">
				<Button type="button" variant="outline" onclick={handleClose}
					>{strings.common.cancel}</Button
				>
				<Button type="submit" disabled={authorSubmitting}>
					{authorSubmitting ? adminStrings.usersAssigning : adminStrings.usersConfirmBtn}
				</Button>
			</div>
		</form>
	{/if}
</BaseModal>
