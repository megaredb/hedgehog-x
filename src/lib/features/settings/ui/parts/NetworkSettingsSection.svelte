<script lang="ts">
	import { ArrowUpDown, Check, Globe, Server } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import SettingsSectionCard from './SettingsSectionCard.svelte';
	import { rovingRadioIndex } from './settingsSections';

	interface MirrorOption {
		value: string;
		label: string;
		description: string;
	}

	interface Props {
		active: boolean;
		options: readonly MirrorOption[];
		preference: string;
		activeHost: string;
		pairedMirrorUrl: string | null;
		currentHostIsRu: boolean;
		isSwitching: boolean;
		onSelect: (value: string) => void;
		onSwitchHost: () => void | Promise<void>;
	}

	let {
		active,
		options,
		preference,
		activeHost,
		pairedMirrorUrl,
		currentHostIsRu,
		isSwitching,
		onSelect,
		onSwitchHost
	}: Props = $props();

	function handleMirrorKeydown(event: KeyboardEvent) {
		const current = event.currentTarget as HTMLButtonElement;
		const group = current.parentElement;
		const radios = group ? [...group.querySelectorAll<HTMLButtonElement>('[role="radio"]')] : [];
		const next = rovingRadioIndex(event.key, radios.indexOf(current), radios.length);
		if (next === null) return;
		event.preventDefault();
		radios[next]?.focus();
		radios[next]?.click();
	}
</script>

<SettingsSectionCard
	{active}
	title={strings.settings.networkSection}
	description={strings.settings.mirrorPreferenceDesc}
	icon={Globe}
	contentClass="space-y-4 pt-2"
>
	<div
		class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
		role="radiogroup"
		aria-label={strings.settings.mirrorGroupAria}
	>
		{#each options as opt (opt.value)}
			{@const isSelected = preference === opt.value}
			<button
				type="button"
				role="radio"
				aria-checked={isSelected}
				tabindex={isSelected ? 0 : -1}
				onkeydown={handleMirrorKeydown}
				class="flex flex-col justify-between rounded-xl border p-4 text-left transition hover:border-primary/50 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden {isSelected
					? 'border-primary bg-primary/5 shadow-xs'
					: 'border-border/60 bg-card'}"
				onclick={() => onSelect(opt.value)}
			>
				<div class="space-y-1">
					<div class="flex items-center justify-between">
						<span class="text-sm font-semibold {isSelected ? 'text-primary' : 'text-foreground'}">
							{opt.label}
						</span>
						{#if isSelected}
							<div
								class="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
							>
								<Check class="size-3 stroke-3" />
							</div>
						{/if}
					</div>
					<p class="text-xs leading-relaxed text-muted-foreground">
						{opt.description}
					</p>
				</div>
			</button>
		{/each}
	</div>

	<!-- Active host badge -->
	<div
		class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/30 p-3 sm:px-4"
	>
		<div class="flex items-center gap-2 text-xs text-muted-foreground">
			<Server class="size-4 text-primary" />
			<span>{strings.settings.activeHostLabel}</span>
		</div>
		<Badge variant="outline" class="font-mono text-xs font-medium">
			{activeHost}
		</Badge>
	</div>

	{#if pairedMirrorUrl}
		<div
			class="flex flex-col gap-3 rounded-xl border border-border/60 bg-muted/20 p-3.5 sm:flex-row sm:items-center sm:justify-between"
		>
			<div class="space-y-1">
				<p class="text-sm font-medium">
					{currentHostIsRu ? strings.settings.domainMainLabel : strings.settings.domainRuLabel}
				</p>
				<p class="text-xs text-muted-foreground">
					{strings.settings.domainSwitchDesc}
				</p>
			</div>
			<Button
				type="button"
				variant="outline"
				size="sm"
				class="shrink-0"
				disabled={isSwitching}
				onclick={onSwitchHost}
			>
				<ArrowUpDown class="mr-2 size-4" />
				{isSwitching
					? strings.settings.switchingMirror
					: currentHostIsRu
						? strings.settings.switchToMainDomain
						: strings.settings.switchToRuMirror}
			</Button>
		</div>
	{/if}
</SettingsSectionCard>
