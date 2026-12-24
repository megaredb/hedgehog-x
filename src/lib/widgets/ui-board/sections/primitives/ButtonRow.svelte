<script lang="ts">
	import { AlertCircle, Bookmark, Check, Loader2 } from '@lucide/svelte';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/shared/ui/button';
	import StateCell from '../../parts/StateCell.svelte';

	type Props = {
		variant?: ButtonVariant;
		size?: ButtonSize;
		pill?: boolean;
		iconOnly?: boolean;
		label?: string;
		loadingLabel?: string;
		doneLabel?: string;
		ariaLabel?: string;
	};

	let {
		variant = 'default',
		size = 'default',
		pill = false,
		iconOnly = false,
		label = 'Сохранить',
		loadingLabel = 'Загрузка…',
		doneLabel = 'Готово',
		ariaLabel = 'Действие'
	}: Props = $props();

	const pillClass = $derived(pill ? 'rounded-full' : '');
	const textOnlyLabel = $derived(iconOnly ? ariaLabel : undefined);
</script>

<div class="ub-state-row">
	<StateCell state="default" provenance="real">
		<Button {variant} {size} class={pillClass} aria-label={textOnlyLabel}>
			{#if iconOnly}<Bookmark class="size-4" aria-hidden="true" />{:else}{label}{/if}
		</Button>
	</StateCell>
	<StateCell state="hover" provenance="forced">
		<Button {variant} {size} class={pillClass} aria-label={textOnlyLabel}>
			{#if iconOnly}<Bookmark class="size-4" aria-hidden="true" />{:else}{label}{/if}
		</Button>
	</StateCell>
	<StateCell state="focus" provenance="forced">
		<Button {variant} {size} class={pillClass} aria-label={textOnlyLabel}>
			{#if iconOnly}<Bookmark class="size-4" aria-hidden="true" />{:else}{label}{/if}
		</Button>
	</StateCell>
	<StateCell state="pressed" provenance="forced">
		<Button {variant} {size} class={pillClass} aria-label={textOnlyLabel}>
			{#if iconOnly}<Bookmark class="size-4" aria-hidden="true" />{:else}{label}{/if}
		</Button>
	</StateCell>
	<StateCell state="selected" provenance="mock">
		<Button {variant} {size} class={pillClass} aria-pressed="true" aria-label={textOnlyLabel}>
			{#if iconOnly}<Bookmark class="size-4" aria-hidden="true" />{:else}{label}{/if}
		</Button>
	</StateCell>
	<StateCell state="disabled" provenance="real">
		<Button {variant} {size} class={pillClass} disabled aria-label={textOnlyLabel}>
			{#if iconOnly}<Bookmark class="size-4" aria-hidden="true" />{:else}{label}{/if}
		</Button>
	</StateCell>
	<StateCell state="loading" provenance="mock">
		<Button
			{variant}
			{size}
			class={pillClass}
			disabled
			aria-busy="true"
			aria-label={iconOnly ? 'Загрузка' : undefined}
		>
			<Loader2 class="size-4 animate-spin" aria-hidden="true" />
			{#if !iconOnly}{loadingLabel}{/if}
		</Button>
	</StateCell>
	<StateCell state="done" provenance="mock">
		<Button {variant} {size} class={pillClass} aria-label={iconOnly ? doneLabel : undefined}>
			<Check class="size-4" aria-hidden="true" />
			{#if !iconOnly}{doneLabel}{/if}
		</Button>
	</StateCell>
	<StateCell state="error" provenance="mock">
		<Button
			variant="destructive"
			{size}
			class={pillClass}
			aria-label={iconOnly ? 'Ошибка' : undefined}
		>
			<AlertCircle class="size-4" aria-hidden="true" />
			{#if !iconOnly}Ошибка{/if}
		</Button>
	</StateCell>
</div>
