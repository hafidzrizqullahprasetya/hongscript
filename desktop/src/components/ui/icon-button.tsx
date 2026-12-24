import { Tooltip } from '@base-ui/react/tooltip';
import type { Icon } from '@phosphor-icons/react';
import { Button, type ButtonProps } from './button';
import { cn } from '../../lib/utils';

type IconButtonProps = Omit<ButtonProps, 'children' | 'variant' | 'size' | 'type'> & {
  icon: Icon;
  'aria-label': string;
  'aria-description': string;
  destructive?: boolean;
};

export function IconButton({ icon: Glyph, destructive, className, ...props }: IconButtonProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        delay={350}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              'hs-icon-action bg-transparent p-0 shadow-none',
              destructive && 'text-[var(--sk-danger)]',
              className,
            )}
            {...props}
          >
            <Glyph size={18} aria-hidden="true" />
          </Button>
        }
      />
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-[80]">
          <Tooltip.Popup className="max-w-64 rounded-lg bg-[var(--hf-set-raised)] px-2.5 py-1.5 text-xs font-medium wrap-anywhere text-white shadow-sm">
            {props['aria-label']}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
