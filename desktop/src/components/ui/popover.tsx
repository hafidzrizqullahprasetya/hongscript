import * as React from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import { cn } from '@/lib/utils';

export const Popover = BasePopover.Root;
export const PopoverTrigger = BasePopover.Trigger;
export const PopoverClose = BasePopover.Close;

export interface PopoverContentProps extends React.ComponentProps<typeof BasePopover.Popup> {
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
}

export function PopoverContent({
  className,
  align = 'start',
  sideOffset = 8,
  ...props
}: PopoverContentProps) {
  return (
    <BasePopover.Portal>
      <BasePopover.Positioner align={align} sideOffset={sideOffset} className="z-50 outline-none">
        <BasePopover.Popup
          data-slot="popover-content"
          className={cn('tactile-floating rounded-xl p-3 text-sm outline-none', className)}
          {...props}
        />
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}
