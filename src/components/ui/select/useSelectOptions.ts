import React, { useMemo } from 'react';
import { SelectOption } from './selectTypes';

export function useSelectOptions(
    options: SelectOption[] = [],
    children?: React.ReactNode,
    searchQuery: string = '',
    selectedValue?: any
) {
    const childOptions: SelectOption[] = useMemo(() => {
        return React.Children.toArray(children)
            .filter(child => React.isValidElement(child))
            .map((child: any) => {
                const val = child.props.value !== undefined ? child.props.value : child.key;
                const label = child.props.children;
                return {
                    id: val,
                    value: val,
                    name: label,
                    label: label,
                    image: child.props['data-image'] || child.props.image,
                    icon: child.props['data-icon'] || child.props.icon
                };
            })
            .filter(opt => opt.id !== undefined);
    }, [children]);

    const finalOptions: SelectOption[] = useMemo(() => {
        const rawList = options && options.length > 0 ? options : childOptions;
        const mapped = rawList.map((opt: any) => {
            if (typeof opt === 'string' || typeof opt === 'number') {
                return {
                    id: opt,
                    value: opt,
                    name: String(opt),
                    label: String(opt),
                };
            }
            const id = opt.value !== undefined ? opt.value : (opt.id !== undefined ? opt.id : opt.key);
            const name = opt.label !== undefined ? opt.label : (opt.name !== undefined ? opt.name : (opt.title ?? (id !== undefined ? String(id) : '')));
            return {
                ...opt,
                id,
                value: id,
                name,
                label: name,
                image: opt.image || opt['data-image'],
                icon: opt.icon || opt['data-icon'],
            };
        });

        if (selectedValue !== null && selectedValue !== undefined && selectedValue !== '' && !Array.isArray(selectedValue)) {
            const valStr = String(selectedValue).trim();
            const valLower = valStr.toLowerCase();
            const exists = mapped.some(opt =>
                String(opt.id).toLowerCase().trim() === valLower ||
                String(opt.value).toLowerCase().trim() === valLower ||
                (opt.key && String(opt.key).toLowerCase().trim() === valLower) ||
                (opt.name && String(opt.name).toLowerCase().trim() === valLower) ||
                (opt.label && String(opt.label).toLowerCase().trim() === valLower)
            );
            if (!exists) {
                mapped.unshift({
                    id: valStr,
                    value: valStr,
                    name: valStr,
                    label: valStr,
                });
            }
        }

        return mapped;
    }, [options, childOptions, selectedValue]);

    const filteredOptions = useMemo(() => {
        if (!searchQuery.trim()) return finalOptions;
        const normalizeText = (value: string) =>
            value
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase();
        const q = normalizeText(searchQuery.trim());
        return finalOptions.filter(opt => {
            const nameStr = typeof opt.name === 'string' ? opt.name : '';
            const labelStr = typeof opt.label === 'string' ? opt.label : '';
            const searchStr = typeof opt.searchText === 'string' ? opt.searchText : '';
            const subtitleStr = typeof opt.subtitle === 'string' ? opt.subtitle : '';
            const badgeStr = typeof opt.badge === 'string' ? opt.badge : '';
            const valStr = opt.value !== undefined ? String(opt.value) : '';
            const idStr = opt.id !== undefined ? String(opt.id) : '';
            return (
                normalizeText(nameStr).includes(q) ||
                normalizeText(labelStr).includes(q) ||
                normalizeText(searchStr).includes(q) ||
                normalizeText(subtitleStr).includes(q) ||
                normalizeText(badgeStr).includes(q) ||
                normalizeText(valStr).includes(q) ||
                normalizeText(idStr).includes(q)
            );
        });
    }, [finalOptions, searchQuery]);

    return {
        finalOptions,
        filteredOptions,
    };
}
