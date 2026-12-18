import { z } from "zod";
import { date } from "./index.js";
import { at, day } from "../availability-engine/index.js";
export const position = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export const place = position.extend({ name: z.string().min(1).max(250) });
export type Place = z.infer<typeof place>;
export const forecastRequest = position
  .extend({ from: date, to: date })
  .refine((x) => x.from <= x.to && at(x.to) - at(x.from) < 16 * day);
export type Conditions = {
  time: string;
  temp?: number;
  feels?: number;
  code?: number;
  humidity?: number;
  wind?: number;
  uv?: number;
  chance?: number;
  rain?: number;
  light?: number;
};
export type WeatherDay = {
  date: string;
  high?: number;
  low?: number;
  code?: number;
  sunrise?: string;
  sunset?: string;
  rain?: number;
  chance?: number;
  wind?: number;
  uv?: number;
  current?: Conditions;
  hours: Conditions[];
};
export type Report = { days: WeatherDay[]; until: string };
