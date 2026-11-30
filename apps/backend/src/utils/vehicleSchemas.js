import { z } from "zod";

export const updateVehicleSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(1),
  seatCount: z.number().int().min(1),
  shortDescription: z.string().nullable().default(null),
  description: z.string().nullable().default(null),
  features: z.array(z.string()).default([]),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true)
});

export const createVehicleSchema = updateVehicleSchema.extend({
  slug: z.string().min(1)
});
