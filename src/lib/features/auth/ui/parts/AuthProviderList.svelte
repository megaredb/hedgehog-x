<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { AUTH_PROVIDERS, type AuthProvider } from '$lib/features/auth/providers';

	interface Props {
		providers?: AuthProvider[];
		submitting?: string | null;
		onSelect: (provider: AuthProvider) => void;
	}

	let { providers = AUTH_PROVIDERS, submitting = null, onSelect }: Props = $props();
</script>

<div class="space-y-3">
	{#each providers as provider (provider.id)}
		{@const Icon = provider.icon}
		<Button
			size="lg"
			class="w-full cursor-pointer gap-2.5 border-0 py-3 shadow-sm transition hover:brightness-110"
			style="background-color: {provider.brandColor}; color: {provider.brandForeground};"
			disabled={submitting !== null}
			onclick={() => onSelect(provider)}
		>
			<Icon class="h-5 w-5 shrink-0" />
			{#if submitting === provider.id}
				{strings.auth.connecting}
			{:else}
				{strings.auth.signInWith(provider.label)}
			{/if}
		</Button>
	{/each}
</div>
