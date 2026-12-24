<script lang="ts">
	interface Props {
		percent: number;
		size?: 'sm' | 'lg';
		heard?: boolean;
		label?: string;
	}
	let { percent, size = 'sm', heard = true, label }: Props = $props();
	const normalized = $derived(Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0)));
	const rounded = $derived(Math.round(normalized));
	const sizeClass = $derived(size === 'lg' ? 'size-16' : 'size-10');
	const innerClass = $derived(size === 'lg' ? 'inset-[4px]' : 'inset-[3px]');
	const textClass = $derived(size === 'lg' ? 'text-lg' : 'text-[10px]');
	const percentClass = $derived(size === 'lg' ? 'text-[10px]' : 'text-[7px]');
</script>

<span
	class="relative grid {sizeClass} shrink-0 place-items-center rounded-full {heard
		? ''
		: 'border border-dashed border-muted-foreground/40 bg-muted'}"
	style={heard
		? `background: conic-gradient(var(--color-warning-400) ${normalized}%, var(--color-muted) 0)`
		: undefined}
	role="img"
	aria-label={label ?? (heard ? `Прослушано ${rounded}%` : 'Не звучала')}
>
	<span class="absolute {innerClass} rounded-full bg-card"></span>
	<span
		class="relative {textClass} font-extrabold tracking-tight tabular-nums {heard
			? 'text-foreground'
			: 'text-muted-foreground'}"
	>
		{rounded}<span class={percentClass}>%</span>
	</span>
</span>
