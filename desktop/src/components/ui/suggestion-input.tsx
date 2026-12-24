import { useImperativeHandle, useRef, useState, type ComponentProps } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { Plus } from '@phosphor-icons/react';

type SuggestionProps = Omit<
  ComponentProps<typeof Autocomplete.Input>,
  'value' | 'defaultValue' | 'onChange'
> & {
  items: string[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (text: string) => void;
  onPick?: (text: string) => void;
  'aria-description': string;
  'data-example': string;
};

// The input owns the form value. New names are committed only with the parent form.
export function SuggestionInput({
  items,
  value,
  defaultValue,
  onValueChange,
  onPick,
  name,
  required,
  ref,
  ...input
}: SuggestionProps) {
  const field = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => field.current!, []);
  const [draft, setDraft] = useState(defaultValue ?? '');
  const text = value ?? draft;
  const title = text.trim();
  const choices = [...new Set(items.filter(Boolean))];
  const create = title && !choices.some((s) => s.trim().toLowerCase() === title.toLowerCase());
  if (create) choices.push(title);
  return (
    <Autocomplete.Root
      items={choices}
      name={name}
      required={required}
      openOnInputClick
      value={text}
      onValueChange={(next, details) => {
        if (value === undefined) setDraft(next);
        onValueChange?.(next);
        if (details.reason === 'item-press') {
          // An existing suggestion can be picked without a single keystroke.
          field.current?.dispatchEvent(new Event('input', { bubbles: true }));
          onPick?.(next);
        }
      }}
    >
      <Autocomplete.Input ref={field} autoComplete="off" {...input} />
      <Autocomplete.Portal>
        <Autocomplete.Positioner align="start" sideOffset={5} className="z-[70] outline-none">
          <Autocomplete.Popup className="hs-choice-popup tactile-floating">
            <Autocomplete.Empty className="px-3 py-2 text-sm text-[var(--sk-muted)] empty:hidden">
              Ketik nama baru
            </Autocomplete.Empty>
            <Autocomplete.List>
              {(option: string) => (
                <Autocomplete.Item className="hs-choice-option" key={option} value={option}>
                  {create && option === title ? (
                    <span>
                      <Plus className="mr-1 inline" aria-hidden="true" /> Tambah “{title}”
                    </span>
                  ) : (
                    option
                  )}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
