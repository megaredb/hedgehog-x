<script lang="ts">
	import { AdRtbSlot } from '$lib/widgets/ad-banner';
</script>

<div class="rounded-lg border border-border/60 bg-card/60 p-1 text-[10px] text-muted-foreground">
	<AdRtbSlot containerId="dc-demo-rtb-slot" heightPx={112} hideForSubscribers />
	<p class="px-2 pb-1 text-[10px] leading-relaxed">
		Настоящий AdRtbSlot; RTB-скрипт не подключается — контейнер пуст до scheduleYandexRtb.
	</p>
</div>
