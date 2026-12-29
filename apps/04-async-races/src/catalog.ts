import { createRandom } from "@lab/data-sim";

export interface Company {
  id: number;
  name: string;
}

const PLACES = ["Northern", "Southern", "Coastal", "Central", "Atlantic", "Pacific", "Alpine", "Iberian", "Nordic", "Baltic"];
const PRODUCTS = ["Copper", "Cotton", "Coffee", "Cobalt", "Timber", "Solar", "Marine", "Rail", "Paper", "Glass", "Steel", "Water"];
const KINDS = ["Holdings", "Partners", "Industries", "Group", "Trading", "Logistics", "Capital", "Works"];

export function createCatalog(size: number): Company[] {
  const random = createRandom(3);
  const pick = (words: string[]) => words[Math.floor(random() * words.length)]!;
  return Array.from({ length: size }, (_, id) => ({
    id,
    name: `${pick(PLACES)} ${pick(PRODUCTS)} ${pick(KINDS)} ${id + 1}`,
  }));
}
