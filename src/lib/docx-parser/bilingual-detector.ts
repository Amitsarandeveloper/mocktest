/**
 * Bilingual detector - Devanagari script detection and language split.
 */

export function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

export function containsLatin(text: string): boolean {
  return /[A-Za-z]/.test(text);
}

export function isBilingual(text: string): boolean {
  return containsDevanagari(text) && containsLatin(text);
}

export { splitBilingual } from "./question-extractor";
