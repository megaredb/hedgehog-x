import Actions from '$lib/shared/ui/item/item-actions.svelte';
import Content from '$lib/shared/ui/item/item-content.svelte';
import Description from '$lib/shared/ui/item/item-description.svelte';
import Footer from '$lib/shared/ui/item/item-footer.svelte';
import Group from '$lib/shared/ui/item/item-group.svelte';
import Header from '$lib/shared/ui/item/item-header.svelte';
import Media from '$lib/shared/ui/item/item-media.svelte';
import Separator from '$lib/shared/ui/item/item-separator.svelte';
import Title from '$lib/shared/ui/item/item-title.svelte';
import Root from '$lib/shared/ui/item/item.svelte';

export {
	Root,
	Group,
	Separator,
	Header,
	Footer,
	Content,
	Title,
	Description,
	Actions,
	Media,
	//
	Root as Item,
	Group as ItemGroup,
	Separator as ItemSeparator,
	Header as ItemHeader,
	Footer as ItemFooter,
	Content as ItemContent,
	Title as ItemTitle,
	Description as ItemDescription,
	Actions as ItemActions,
	Media as ItemMedia
};
