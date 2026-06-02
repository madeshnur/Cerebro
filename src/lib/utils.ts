import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type {
  WithElementRef,
  WithoutChild,
  WithoutChildren,
  WithoutChildrenOrChild,
} from 'bits-ui';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: number | string | Date, style = "time") { 
  return new Date(date).toLocaleTimeString(); 
}

export function getLocalDateString(date = new Date()) { 
  const d = new Date(date); 
  const year = d.getFullYear(); 
  const month = String(d.getMonth() + 1).padStart(2, "0"); 
  const day = String(d.getDate()).padStart(2, "0"); 
  return `${year}-${month}-${day}`; 
}
