<script lang="ts">
	import { AdCustomBanner } from '$lib/widgets/ad-banner';
	import { demoAdBanner } from '../ad-demo';
</script>

<div class="overflow-hidden rounded-xl border border-border/50 bg-card/60">
	<AdCustomBanner banner={demoAdBanner} hideForSubscribers />
</div>
