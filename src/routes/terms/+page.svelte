<script lang="ts">
	import { LegalPage, buildTermsDocument } from '$lib/features/about/ui/legal-parts';

	const doc = buildTermsDocument();
</script>

<LegalPage {doc} />
