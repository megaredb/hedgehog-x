<script lang="ts">
	import { LegalPage, buildPrivacyDocument } from '$lib/features/about/ui/legal-parts';

	const doc = buildPrivacyDocument();
</script>

<LegalPage {doc} />
