/**
 * Общий state-слой текстовых контролов: Input, Textarea, SelectTrigger.
 * Размеры и padding остаются локальными — рамка, фокус, disabled и invalid одни.
 */
export const formControlClass =
	'rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive dark:bg-input/30 dark:aria-invalid:border-destructive/50';

/** One height for single-line form controls: 32px on desktop, 44px on touch layouts. */
export const formControlHeightClass = 'h-8 max-sm:h-11';
