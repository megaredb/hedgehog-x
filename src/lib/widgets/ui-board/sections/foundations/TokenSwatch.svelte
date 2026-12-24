<script lang="ts">
	let { token }: { token: string } = $props();

	const pair = $derived.by(() => {
		if (token === '--foreground') return '--background';
		if (token.endsWith('-foreground')) return token.slice(0, -'-foreground'.length);
		return null;
	});
</script>

<div class="token" title={token}>
	<div
		class="token-chip"
		style={pair ? `color: var(${token}); background: var(${pair});` : `background: var(${token});`}
		aria-hidden="true"
	>
		{#if pair}Aa{/if}
	</div>
	<code class="token-name">{token}</code>
</div>

<style>
	.token {
		display: flex;
		flex-direction: column;
		gap: 6px;
		width: 104px;
	}
	.token-chip {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 104px;
		height: 52px;
		border-radius: 10px;
		border: 1px solid color-mix(in oklab, var(--foreground) 22%, transparent);
		font: 700 15px/1 var(--font-sans, sans-serif);
	}
	.token-name {
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
		overflow-wrap: anywhere;
	}
</style>
