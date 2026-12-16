import { z } from 'zod';
import { publicPath } from '@/lib/click-tracking';
import { CLICKS_MAX } from '@/lib/heatmap';

/** Osobno od `heatmap.ts`, żeby biblioteka walidacji nie trafiała do skryptów strony publicznej. */
export const heatmapInput = z.object({
  path: z.string().max(170).transform((value, context) => publicPath(value) ?? (context.addIssue({ code: 'custom', message: 'path' }), z.NEVER)),
  viewport: z.enum(['desktop', 'mobile']),
  clicks: z.array(z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100), element: z.string().min(1).max(80).regex(/^[\p{L}\d ".:…-]+$/u), interactive: z.boolean(), rage: z.boolean() })).max(CLICKS_MAX),
  view: z.boolean(),
  reached: z.array(z.union([z.literal(25), z.literal(50), z.literal(75), z.literal(100)])).max(4).transform((values) => [...new Set(values)]),
});
