import Root from '$lib/shared/ui/dialog/dialog.svelte';
import Portal from '$lib/shared/ui/dialog/dialog-portal.svelte';
import Title from '$lib/shared/ui/dialog/dialog-title.svelte';
import Footer from '$lib/shared/ui/dialog/dialog-footer.svelte';
import Header from '$lib/shared/ui/dialog/dialog-header.svelte';
import Overlay from '$lib/shared/ui/dialog/dialog-overlay.svelte';
import Content from '$lib/shared/ui/dialog/dialog-content.svelte';
import Description from '$lib/shared/ui/dialog/dialog-description.svelte';
import Trigger from '$lib/shared/ui/dialog/dialog-trigger.svelte';
import Close from '$lib/shared/ui/dialog/dialog-close.svelte';
import CloseButton from '$lib/shared/ui/dialog/dialog-close-button.svelte';

export {
	Root,
	Title,
	Portal,
	Footer,
	Header,
	Trigger,
	Overlay,
	Content,
	Description,
	Close,
	//
	Root as Dialog,
	Title as DialogTitle,
	Portal as DialogPortal,
	Footer as DialogFooter,
	Header as DialogHeader,
	Trigger as DialogTrigger,
	Overlay as DialogOverlay,
	Content as DialogContent,
	Description as DialogDescription,
	Close as DialogClose,
	CloseButton as DialogCloseButton
};
