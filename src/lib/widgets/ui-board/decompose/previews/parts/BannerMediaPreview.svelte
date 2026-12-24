<script lang="ts">
	import { AdBannerMedia } from '$lib/widgets/ad-banner';
	import { demoAdBanner } from '../ad-demo';
</script>

<div class="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3">
	<AdBannerMedia banner={demoAdBanner} />
	<p class="text-[11px] text-muted-foreground">
		image → <code>/img/overlord.webp</code> (64×64, lazy)
	</p>
</div>
