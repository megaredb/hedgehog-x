<script lang="ts">
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import type { ComponentProps } from 'svelte';
	import { enhance } from '$app/forms';
	import { USERS_ERROR_BOX_CLASS, type RoleValue, type UserRow } from './users-page';

	let {
		target,
		role,
		formError = null,
		onClose,
		modal = true,
		portalProps
	}: {
		target: UserRow | null;
		role: RoleValue;
		formError?: string | null;
		onClose: () => void;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
	} = $props();

	let modalOpen = $state(true);
	let roleSubmitting = $state(false);

	function handleClose() {
		modalOpen = false;
		onClose();
	}
</script>

<BaseModal
	bind:open={modalOpen}
	title={adminStrings.usersRoleModalTitle}
	description={adminStrings.usersRoleModalDesc}
	widthClass="sm:max-w-md"
	onClose={handleClose}
	{modal}
	{portalProps}
>
	{#if target}
		<form
			method="POST"
			action="?/setRole"
			use:enhance={() => {
				roleSubmitting = true;
				return async ({ result, update }) => {
					await update();
					roleSubmitting = false;
					if (result.type === 'success') handleClose();
				};
			}}
			class="space-y-4"
		>
			<input type="hidden" name="id" value={target.id} />
			<input type="hidden" name="role" value={role} />
			<div class="rounded-lg border bg-muted/40 p-3 text-sm">
				<p class="font-semibold">{target.name}</p>
				<p class="truncate text-xs text-muted-foreground">{target.identityId}</p>
				<p class="mt-2 flex flex-wrap items-center gap-2 text-xs">
					<span class="text-muted-foreground">{adminStrings.usersRoleCurrentPrefix}</span>
					<strong
						>{target.role === 'admin'
							? adminStrings.usersRoleAdmin
							: adminStrings.usersRoleUser}</strong
					>
					<span class="text-muted-foreground">→</span>
					<strong
						class={role === 'admin'
							? 'text-success-600 dark:text-success-400'
							: 'text-warning-600 dark:text-warning-400'}
					>
						{role === 'admin' ? adminStrings.usersRoleAdmin : adminStrings.usersRoleUser}
					</strong>
				</p>
			</div>
			<div
				class="rounded-lg border border-warning-500/30 bg-warning-500/10 p-2.5 text-xs text-warning-800 dark:text-warning-200"
			>
				{#if role === 'admin'}
					{adminStrings.usersRoleGrantAdminWarn}
				{:else}
					{adminStrings.usersRoleRevokeAdminWarn}
				{/if}
			</div>
			{#if formError}
				<div class={USERS_ERROR_BOX_CLASS} role="alert">
					{formError}
				</div>
			{/if}
			<div class="flex justify-end gap-2">
				<Button type="button" variant="outline" onclick={handleClose}
					>{strings.common.cancel}</Button
				>
				<Button type="submit" disabled={roleSubmitting}>
					{roleSubmitting ? strings.common.saving : adminStrings.usersConfirmBtn}
				</Button>
			</div>
		</form>
	{/if}
</BaseModal>
