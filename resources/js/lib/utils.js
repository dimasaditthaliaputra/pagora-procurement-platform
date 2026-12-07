import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const OTHER_CATEGORY_NAMES = new Set(['lainnya', 'lain-lain', 'other']);

export function sortCategoriesWithLainnyaLast(categories = []) {
  return [...categories].sort((a, b) => {
    const aOther = OTHER_CATEGORY_NAMES.has(String(a?.name ?? '').trim().toLowerCase());
    const bOther = OTHER_CATEGORY_NAMES.has(String(b?.name ?? '').trim().toLowerCase());
    if (aOther !== bOther) {
      return aOther ? 1 : -1;
    }

    return String(a?.name ?? '').localeCompare(String(b?.name ?? ''), 'id');
  });
}