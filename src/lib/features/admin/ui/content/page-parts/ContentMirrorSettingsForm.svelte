<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { enhance } from '$app/forms';
	import { tick, untrack } from 'svelte';
	import { Plus, Server, Trash2 } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { configureMediaProxy, configureMirrors } from '$lib/shared/lib/utils';
	import type { MirrorAutoRole, SiteMirror } from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { SettingSelect } from '$lib/shared/ui/select-field';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { createSettingsEnhance } from './content-enhance';

	let {
		mirrors: initialMirrors,
		mediaProxyEnabled: initialMediaProxyEnabled
	}: { mirrors: SiteMirror[]; mediaProxyEnabled: boolean } = $props();

	let mirrors = $state<SiteMirror[]>(untrack(() => structuredClone(initialMirrors)));
	let mediaProxyEnabled = $state(untrack(() => initialMediaProxyEnabled));
	let mirrorsForm = $state<HTMLFormElement | null>(null);

	const autoRoleOptions = [
		{ value: 'default', label: adminStrings.contentMirrorAutoDefault },
		{ value: 'ru', label: adminStrings.contentMirrorAutoRu },
		{ value: 'none', label: adminStrings.contentMirrorAutoNone }
	];

	// Visibility switches save on change. Text/url edits still use the explicit
	// "Сохранить зеркала" button so a half-typed host is never persisted.
	async function autosaveMirrorSwitches() {
		await tick();
		mirrorsForm?.requestSubmit();
	}

	function addMirror() {
		mirrors = [
			...mirrors,
			{
				id: crypto.randomUUID(),
				label: '',
				host: '',
				description: '',
				enabled: true,
				autoRole: 'none'
			}
		];
	}

	function removeMirror(id: string) {
		mirrors = mirrors.filter((mirror) => mirror.id !== id);
	}
</script>

<form
	method="POST"
	action="?/saveMirrors"
	use:enhance={createSettingsEnhance(adminStrings.contentMirrorsSaved, () => {
		configureMirrors(mirrors);
		configureMediaProxy(Boolean(mediaProxyEnabled));
	})}
	bind:this={mirrorsForm}
	class="space-y-4 border-t border-border/50 pt-4"
>
	<div class="flex items-center gap-2">
		<Server class="h-4 w-4 text-primary" />
		<p class="text-sm font-semibold">{adminStrings.contentNetworkAndMirrors}</p>
	</div>
	<input type="hidden" name="mirrors" value={JSON.stringify(mirrors)} />
	<input type="hidden" name="mediaProxyEnabled" value={String(mediaProxyEnabled)} />
	<label
		class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
	>
		<span>
			<span class="block text-sm font-semibold">{adminStrings.contentViaSiteLabel}</span>
			<span class="text-xs text-muted-foreground">
				{adminStrings.contentViaSiteDesc}
			</span>
		</span>
		<Switch
			bind:checked={mediaProxyEnabled}
			onCheckedChange={() => void autosaveMirrorSwitches()}
			aria-label={adminStrings.contentViaSiteAria}
		/>
	</label>
	{#each mirrors as mirror (mirror.id)}
		<Card class="gap-0 p-4">
			<div class="flex items-center gap-2">
				<Input
					bind:value={mirror.label}
					placeholder={adminStrings.contentMirrorTitlePlaceholder}
					maxlength={120}
					class="min-w-0 flex-1"
				/>
				<label class="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
					{adminStrings.adScheduleEnabledLabel}
					<Switch
						bind:checked={mirror.enabled}
						onCheckedChange={() => void autosaveMirrorSwitches()}
						aria-label={`${adminStrings.contentShowMirrorAriaPrefix}${mirror.label}`}
					/>
				</label>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					class="text-muted-foreground hover:text-destructive"
					onclick={() => removeMirror(mirror.id)}
					aria-label={`${adminStrings.contentDeleteMirrorAriaPrefix}${mirror.label}`}
				>
					<Trash2 class="h-4 w-4" />
				</Button>
			</div>
			<div class="mt-2 grid gap-2 sm:grid-cols-[1fr_190px]">
				<Input bind:value={mirror.host} placeholder="files.example.com" maxlength={255} />
				<SettingSelect
					value={mirror.autoRole}
					options={autoRoleOptions}
					ariaLabel={`${adminStrings.contentAutoSelectMirrorAriaPrefix}${mirror.label}`}
					onValueChange={(value) => (mirror.autoRole = value as MirrorAutoRole)}
				/>
			</div>
			<Textarea
				bind:value={mirror.description}
				placeholder={adminStrings.contentMirrorDescPlaceholder}
				rows={2}
				maxlength={500}
				class="mt-2"
			/>
		</Card>
	{/each}
	<div class="flex flex-wrap gap-2">
		<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={addMirror}>
			<Plus class="h-4 w-4" />
			{adminStrings.contentAddMirrorBtn}
		</Button>
		<Button type="submit" size="sm">{adminStrings.contentSaveMirrorsBtn}</Button>
	</div>
</form>
