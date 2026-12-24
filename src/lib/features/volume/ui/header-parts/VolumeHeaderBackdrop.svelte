<script lang="ts">
	interface Props {
		isPlaying: boolean;
	}

	let { isPlaying }: Props = $props();
</script>

<div
	class="volume-glow pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full blur-3xl transition-opacity duration-700"
></div>

{#if isPlaying}
	<div
		class="volume-iridescent-bg pointer-events-none absolute inset-0 opacity-20 transition-opacity duration-1000 dark:opacity-30"
	></div>

	<div class="pointer-events-none absolute inset-0 overflow-hidden">
		<div class="volume-orb volume-orb-1"></div>
		<div class="volume-orb volume-orb-2"></div>
		<div class="volume-orb volume-orb-3"></div>
	</div>
{/if}

<style>
	.volume-glow {
		background: radial-gradient(circle, rgb(var(--vol-accent) / 0.22) 0%, transparent 70%);
	}

	.volume-iridescent-bg {
		background: linear-gradient(
			-45deg,
			rgb(var(--vol-accent) / 0.3),
			rgba(236, 72, 153, 0.25),
			rgba(139, 92, 246, 0.25),
			rgba(59, 130, 246, 0.25),
			rgb(var(--vol-accent) / 0.3)
		);
		background-size: 100% 100%;
	}

	.volume-orb {
		position: absolute;
		border-radius: 9999px;
		filter: blur(20px);
		pointer-events: none;
	}

	.volume-orb-1 {
		top: -20%;
		right: -10%;
		width: 260px;
		height: 260px;
		background: radial-gradient(circle, rgb(var(--vol-accent) / 0.45) 0%, transparent 70%);
		animation: float-orb 10s ease-in-out infinite;
	}

	.volume-orb-2 {
		bottom: -20%;
		left: 15%;
		width: 220px;
		height: 220px;
		background: radial-gradient(circle, rgba(236, 72, 153, 0.35) 0%, transparent 70%);
		animation: float-orb 14s ease-in-out infinite reverse;
	}

	.volume-orb-3 {
		top: 25%;
		right: 30%;
		width: 180px;
		height: 180px;
		background: radial-gradient(circle, rgba(139, 92, 246, 0.35) 0%, transparent 70%);
		animation: float-orb 8s ease-in-out infinite 2s;
	}

	@media (pointer: coarse), (prefers-reduced-motion: reduce) {
		.volume-orb {
			display: none;
		}
		.volume-iridescent-bg {
			animation: none;
		}
	}

	@keyframes float-orb {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
		}
		50% {
			transform: translate(25px, -20px) scale(1.1);
		}
	}
</style>
