<script lang="ts">
	import { resolve } from '$app/paths';
	import { strings } from '$lib/shared/constants';
</script>

<div class="space-y-3">
	<p class="text-center text-xs text-muted-foreground">
		{strings.auth.consentNotice}
	</p>
	<p class="text-center text-xs text-muted-foreground">
		<a class="underline" href={resolve('/privacy')}>{strings.auth.privacyPolicy}</a>
		<span aria-hidden="true"> · </span>
		<a class="underline" href={resolve('/terms')}>{strings.auth.termsOfUse}</a>
	</p>
</div>
