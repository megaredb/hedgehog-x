<script lang="ts">
	import { AdSlotView } from '$lib/widgets/ad-banner';
	import { demoAdNow, demoAdSettings, demoAdViewer } from './ad-demo';
</script>

<div class="w-full">
	<AdSlotView
		placement="volume_below_chapters"
		settings={demoAdSettings}
		viewer={demoAdViewer}
		now={demoAdNow}
	/>
</div>
