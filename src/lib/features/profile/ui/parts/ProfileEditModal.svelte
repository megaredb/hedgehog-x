<script lang="ts">
	import { Camera } from '@lucide/svelte';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { strings } from '$lib/shared/constants';

	interface Props {
		open: boolean;
		userName: string;
		userImage?: string | null;
		premium: boolean;
		online: boolean;
		/** Saves the editor payload and returns an error message, or null on success. */
		onSave: (payload: {
			name: string;
			file: File | null;
			removeAvatar: boolean;
		}) => Promise<string | null>;
	}

	let {
		open = $bindable(false),
		userName,
		userImage = null,
		premium,
		online,
		onSave
	}: Props = $props();

	let name = $state('');
	let file = $state<File | null>(null);
	let preview = $state<string | null>(null);
	let removeAvatar = $state(false);
	let saving = $state(false);
	let error = $state<string | null>(null);
	let wasOpen = false;

	$effect(() => {
		if (open && !wasOpen) {
			name = userName;
			file = null;
			removeAvatar = false;
			error = null;
			if (preview) URL.revokeObjectURL(preview);
			preview = null;
		}
		wasOpen = open;
	});

	$effect(() => {
		const url = preview;
		return () => {
			if (url) URL.revokeObjectURL(url);
		};
	});

	function handleFile(event: Event) {
		const next = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
		file = next;
		removeAvatar = false;
		if (preview) URL.revokeObjectURL(preview);
		preview = next ? URL.createObjectURL(next) : null;
	}

	function restorePlatformAvatar() {
		file = null;
		removeAvatar = true;
		if (preview) URL.revokeObjectURL(preview);
		preview = null;
	}

	async function save() {
		if (saving || !online) return;
		saving = true;
		error = null;
		try {
			const message = await onSave({ name, file, removeAvatar });
			if (message) {
				error = message;
				return;
			}
			open = false;
		} finally {
			saving = false;
		}
	}
</script>

<BaseModal
	bind:open
	title={strings.profile.editProfileTitle}
	description={strings.profile.editProfileDesc}
	widthClass="sm:max-w-md"
>
	<div class="space-y-4">
		<div class="flex items-center gap-4">
			<UserAvatar src={preview || userImage} name={userName} {premium} size={80} decorative />
			<div class="space-y-2">
				<label
					for="profile-avatar-input"
					class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium transition hover:bg-muted"
				>
					<Camera class="h-3.5 w-3.5" />
					{strings.profile.changeAvatarBtn}
				</label>
				<input
					id="profile-avatar-input"
					type="file"
					accept="image/png,image/jpeg,image/webp,image/gif"
					class="sr-only"
					onchange={handleFile}
				/>
				{#if file || removeAvatar}
					<button
						type="button"
						class="block text-[11px] text-muted-foreground underline"
						onclick={restorePlatformAvatar}
					>
						{strings.profile.restorePlatformAvatarBtn}
					</button>
				{/if}
			</div>
		</div>

		<div class="space-y-1.5">
			<Label for="profile-name-input">{strings.profile.nameLabel}</Label>
			<Input
				id="profile-name-input"
				bind:value={name}
				maxlength={80}
				placeholder={strings.profile.namePlaceholder}
			/>
			<p class="text-[11px] text-muted-foreground">
				{strings.profile.nameHint}
			</p>
		</div>

		{#if error}
			<p class="text-sm text-destructive">{error}</p>
		{/if}

		<div class="flex justify-end gap-2">
			<Button variant="outline" onclick={() => (open = false)}>{strings.common.cancel}</Button>
			<Button onclick={save} loading={saving} disabled={saving || !online}>
				{saving ? strings.common.saving : strings.common.save}
			</Button>
		</div>
	</div>
</BaseModal>
