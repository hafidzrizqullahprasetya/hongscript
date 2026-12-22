import * as React from 'react';
import { DayPicker, type DayPickerProps } from 'react-day-picker';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { CalendarBlank, CaretLeft, CaretRight } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

export function Calendar({ className, classNames, ...props }: DayPickerProps) {
  return (
    <DayPicker
      locale={idLocale}
      showOutsideDays
      className={cn('select-none p-1', className)}
      classNames={{
        months: 'flex flex-col gap-3',
        month: 'grid gap-3',
        month_caption: 'relative flex items-center justify-center px-8 py-1',
        caption_label: 'text-sm font-semibold text-[var(--sk-ink)]',
        nav: 'absolute inset-x-0 top-0 flex items-center justify-between',
        button_previous:
          'tactile-control inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sk-ink)]',
        button_next:
          'tactile-control inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sk-ink)]',
        month_grid: 'w-full border-collapse',
        weekdays: 'grid grid-cols-7 gap-1',
        weekday: 'py-1 text-center text-[11px] font-semibold uppercase text-[var(--sk-muted)]',
        weeks: 'grid gap-1',
        week: 'grid grid-cols-7 gap-1',
        day: 'p-0 text-center',
        day_button:
          'inline-flex h-9 w-9 items-center justify-center rounded-lg text-xs font-medium text-[var(--sk-ink)] tabular-code hover:bg-[var(--sk-well)]',
        selected:
          '[&>button]:tactile-primary [&>button]:font-semibold [&>button]:text-white [&>button]:hover:brightness-105',
        today:
          '[&>button]:border [&>button]:border-[var(--sk-accent-edge)] [&>button]:bg-[var(--sk-accent-tint)] [&>button]:font-semibold [&>button]:text-[var(--sk-accent-bot)]',
        outside: '[&>button]:text-[var(--sk-subtle)] [&>button]:opacity-50',
        disabled: '[&>button]:opacity-35 [&>button]:pointer-events-none',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? (
            <CaretLeft size={15} weight="bold" aria-hidden="true" />
          ) : (
            <CaretRight size={15} weight="bold" aria-hidden="true" />
          ),
      }}
      {...props}
    />
  );
}

export interface DatePickerProps {
  value?: Date;
  onChange: (date?: Date) => void;
  placeholder?: string;
  id?: string;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  placeholder = 'Pilih tanggal syuting',
  id,
  className,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            variant="default"
            className={cn('w-full justify-start font-medium', !value && 'text-[var(--sk-muted)]', className)}
          >
            <CalendarBlank size={16} weight="duotone" aria-hidden="true" className="text-[var(--sk-accent)]" />
            <span className={cn('truncate', value && 'tabular-code')}>
              {value ? format(value, 'EEEE, dd MMM yyyy', { locale: idLocale }) : placeholder}
            </span>
          </Button>
        }
      />
      <PopoverContent align="start">
        <Calendar
          mode="single"
          selected={value}
          onSelect={(d) => {
            onChange(d);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
