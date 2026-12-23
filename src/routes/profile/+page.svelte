<script lang="ts">
	import ProfilePage from '$lib/features/profile/ui/ProfilePage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<ProfilePage {data} />
