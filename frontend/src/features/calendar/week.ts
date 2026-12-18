import { at, day, fmt } from "../../../../packages/availability-engine/index";
export function monday(date: string) {
  return at(date) - (Number(fmt(at(date), "i")) - 1) * day;
}
