import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/Components/ui/button';
import {
    Command,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/Components/ui/command';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/Components/ui/popover';

export function Combobox({
    id,
    options = [],
    value,
    onChange,
    placeholder = 'Pilih...',
    searchPlaceholder = 'Cari...',
    emptyMessage = 'Tidak ditemukan.',
    error,
    disabled = false,
    searchable = true,
    className,
}) {
    const [open, setOpen] = React.useState(false);
    const [searchQuery, setSearchQuery] = React.useState('');
    const listRef = React.useRef(null);

    // Normalize options if passed as array of strings
    const normalizedOptions = React.useMemo(() => {
        return options.map((opt) =>
            typeof opt === 'string' ? { value: opt, label: opt } : opt
        );
    }, [options]);

    // Filter explicitly while preserving original option order when search is cleared
    const filteredOptions = React.useMemo(() => {
        const trimmed = searchQuery.trim().toLowerCase();
        if (!trimmed) {
            return normalizedOptions;
        }

        return normalizedOptions.filter((o) =>
            o.label.toLowerCase().includes(trimmed)
        );
    }, [normalizedOptions, searchQuery]);

    const selected = normalizedOptions.find((o) => o.value === value);

    const handleOpenChange = (nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
            setSearchQuery('');
        }
    };

    React.useEffect(() => {
        if (open && listRef.current) {
            listRef.current.scrollTop = 0;
        }
    }, [open, searchQuery]);

    return (
        <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    aria-invalid={Boolean(error)}
                    disabled={disabled}
                    className={cn(
                        'w-full justify-between font-normal h-9 px-3 text-sm rounded-lg',
                        !selected && 'text-muted-foreground',
                        error && 'border-destructive focus-visible:ring-destructive',
                        className
                    )}
                >
                    <span className="truncate">{selected?.label ?? placeholder}</span>
                    <ChevronDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                className="w-[var(--radix-popover-trigger-width)] p-0"
                align="start"
                side="bottom"
                avoidCollisions={false}
                sideOffset={4}
            >
                <Command shouldFilter={false}>
                    {searchable && (
                        <CommandInput
                            placeholder={searchPlaceholder}
                            value={searchQuery}
                            onValueChange={setSearchQuery}
                            className="h-9"
                        />
                    )}
                    <CommandList ref={listRef}>
                        {filteredOptions.length === 0 ? (
                            <div className="py-6 text-center text-sm text-muted-foreground">
                                {emptyMessage}
                            </div>
                        ) : (
                            <CommandGroup>
                                {filteredOptions.map((o) => (
                                    <CommandItem
                                        key={o.value}
                                        value={o.label}
                                        disabled={Boolean(o.disabled)}
                                        onSelect={() => {
                                            if (o.disabled) return;
                                            onChange(o.value === value ? '' : o.value);
                                            setSearchQuery('');
                                            setOpen(false);
                                        }}
                                        className={cn(o.disabled && 'opacity-50')}
                                    >
                                        <Check
                                            className={cn(
                                                'mr-2 size-4 shrink-0',
                                                value === o.value ? 'opacity-100' : 'opacity-0'
                                            )}
                                        />
                                        <span className="truncate">{o.label}</span>
                                        {o.disabled && o.disabledHint && (
                                            <span className="ml-auto pl-2 text-[11px] text-muted-foreground shrink-0">
                                                {o.disabledHint}
                                            </span>
                                        )}
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
