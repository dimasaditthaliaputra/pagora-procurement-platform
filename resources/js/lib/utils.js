import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const OTHER_CATEGORY_NAMES = new Set(['lainnya', 'lain-lain', 'other']);

export function sortCategoriesWithLainnyaLast(categories = []) {
  return [...categories]
    .filter((cat) => !OTHER_CATEGORY_NAMES.has(String(cat?.name ?? '').trim().toLowerCase()))
    .sort((a, b) => String(a?.name ?? '').localeCompare(String(b?.name ?? ''), 'id'));
}