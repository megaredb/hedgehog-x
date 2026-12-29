import type { ComponentProps } from 'svelte';
import type BroadcastCard from '../BroadcastCard.svelte';

/** Props of one broadcast list card (`data.broadcasts` rows in the list page). */
export type BroadcastCardData = ComponentProps<typeof BroadcastCard>['broadcast'];
