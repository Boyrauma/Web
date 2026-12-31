import { Router } from "express";
import compression from "compression";
import { z } from "zod";
import { createHash } from "node:crypto";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { createIpRateLimit } from "../middlewares/ipRateLimit.js";
import { publishBookingEvent } from "../services/bookingEvents.js";
import { sendBookingCreatedTelegramNotification } from "../services/telegramService.js";
import { createBookingCaptchaChallenge, verifyBookingCaptcha } from "../utils/captcha.js";
import {
  MIN_CAPTCHA_AGE_MS,
  reserveBookingCooldown,
  validateBookingSubmissionTiming
} from "../utils/bookingProtection.js";
import {
  BOOKING_PROOF_OF_WORK_DIFFICULTY,
  verifyBookingProofOfWork
} from "../utils/proofOfWork.js";
import { createCustomerBooking } from "../services/createCustomerBooking.js";
import {
  ensureDefaultSiteSettings,
  PUBLIC_SITE_SETTING_KEYS
} from "../utils/siteSettings.js";
import { verifyTurnstileToken } from "../utils/turnstile.js";

const router = Router();
const compressCatalogue = compression({ threshold: 512 });

function sendCatalogue(response, data) {
  return response.set("Cache-Control", "private, max-age=30, must-revalidate").json(data);
}
const captchaRateLimit = createIpRateLimit({
  windowMs: 60 * 1000,
  maxRequests: 24,
  message: "Bạn tải captcha quá nhanh. Vui lòng thử lại sau 1 phút."
});
const bookingRateLimit = createIpRateLimit({
  windowMs: 10 * 60 * 1000,
  maxRequests: 12,
  message: "Bạn gửi booking quá nhiều trong thời gian ngắn. Vui lòng thử lại sau ít phút."
});

function parseTripDate(value) {
  const matchedDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");

  if (!matchedDate) {
    return null;
  }

  const [, year, month, day] = matchedDate;
  const tripDate = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

  if (
    tripDate.getUTCFullYear() !== Number(year) ||
    tripDate.getUTCMonth() !== Number(month) - 1 ||
    tripDate.getUTCDate() !== Number(day)
  ) {
    return null;
  }

  const currentDateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts();
  const datePartMap = Object.fromEntries(
    currentDateParts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
  );
  const today = Date.UTC(datePartMap.year, datePartMap.month - 1, datePartMap.day);

  return tripDate.getTime() < today ? null : tripDate;
}

const bookingSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  phoneNumber: z.string().trim().min(8).max(20),
  pickupLocation: z.string().trim().min(2).max(200),
  dropoffLocation: z.string().trim().min(2).max(200),
  tripDate: z.string().trim().length(10),
  passengerCount: z
    .union([z.string(), z.number()])
    .transform((value) => {
      return Number(value);
    })
    .refine((value) => Number.isInteger(value) && value > 0 && value <= 200),
  note: z.string().trim().max(2000).optional().nullable(),
  requestedVehicleSlug: z.string().trim().min(1).max(200).optional(),
  submissionId: z.uuid().optional(),
  bookingCaptchaToken: z.string().min(1).max(512),
  bookingCaptchaAnswer: z.union([z.string().max(16), z.number()]),
  bookingProofNonce: z.string().regex(/^\d+$/).max(32),
  turnstileToken: z.string().max(4096).optional().nullable(),
  website: z.string().max(200).optional().nullable()
});

function getRequestIp(request) {
  return request.ip ?? request.socket?.remoteAddress ?? "";
}

function getPublicSubmissionKey(data) {
  if (!data.submissionId) return null;

  // Verification tokens rotate independently of the booking being retried.
  return createHash("sha256").update(JSON.stringify([
    data.submissionId.toLowerCase(),
    data.customerName,
    data.phoneNumber,
    data.pickupLocation,
    data.dropoffLocation,
    data.tripDate,
    data.passengerCount,
    data.note || null,
    ...(data.requestedVehicleSlug ? [data.requestedVehicleSlug] : [])
  ])).digest("hex");
}

async function alreadyReceivedBooking(publicSubmissionKey) {
  if (!publicSubmissionKey) return false;

  return Boolean(await prisma.bookingRequest.findUnique({
    where: { publicSubmissionKey },
    select: { id: true }
  }));
}

router.get("/site-settings", compressCatalogue, asyncHandler(async (request, response) => {
  await ensureDefaultSiteSettings(prisma);

  const settings = await prisma.siteSetting.findMany({
    where: {
      key: {
        in: PUBLIC_SITE_SETTING_KEYS
      }
    },
    orderBy: { key: "asc" }
  });

  return sendCatalogue(response, settings);
}));

router.get("/services", compressCatalogue, asyncHandler(async (request, response) => {
  const services = await prisma.service.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
  });

  return sendCatalogue(response, services);
}));

router.get("/vehicle-categories", compressCatalogue, asyncHandler(async (request, response) => {
  const categories = await prisma.vehicleCategory.findMany({
    where: { isPublished: true },
    include: {
      vehicles: {
        where: { isPublished: true },
        include: {
          images: {
            orderBy: { sortOrder: "asc" }
          }
        },
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }]
      }
    },
    orderBy: { sortOrder: "asc" }
  });

  return sendCatalogue(response, categories);
}));

router.get("/vehicles/:slug", compressCatalogue, asyncHandler(async (request, response) => {
  const vehicle = await prisma.vehicle.findUnique({
    where: { slug: request.params.slug },
    include: {
      category: true,
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }]
      }
    }
  });

  if (!vehicle || !vehicle.isPublished) {
    return response.status(404).json({ message: "Vehicle not found" });
  }

  return sendCatalogue(response, vehicle);
}));

router.get("/booking-captcha", captchaRateLimit, (request, response) => {
  const challenge = createBookingCaptchaChallenge();

  return response.json({
    ...challenge,
    minimumAgeMs: MIN_CAPTCHA_AGE_MS,
    proofOfWork: {
      challenge: challenge.token,
      difficulty: BOOKING_PROOF_OF_WORK_DIFFICULTY
    },
    turnstile: {
      enabled: env.turnstileEnabled,
      siteKey: env.turnstileEnabled ? env.turnstileSiteKey : ""
    }
  });
});

router.post("/booking-requests", bookingRateLimit, asyncHandler(async (request, response) => {
  const parsed = bookingSchema.safeParse(request.body);

  if (!parsed.success) {
    return response.status(400).json({
      message: "Vui lòng nhập đầy đủ thông tin liên hệ hợp lệ.",
      errors: parsed.error.flatten()
    });
  }

  if (parsed.data.website?.trim()) {
    return response.status(400).json({
      message: "Xác thực captcha không hợp lệ. Vui lòng thử lại."
    });
  }

  const publicSubmissionKey = getPublicSubmissionKey(parsed.data);
  if (await alreadyReceivedBooking(publicSubmissionKey)) {
    return response.json({ received: true });
  }

  const tripDate = parseTripDate(parsed.data.tripDate);

  if (!tripDate) {
    return response.status(400).json({
      message: "Ngày đi không hợp lệ hoặc đã qua. Vui lòng chọn lại ngày đi."
    });
  }

  const captchaResult = verifyBookingCaptcha({
    token: parsed.data.bookingCaptchaToken,
    answer: parsed.data.bookingCaptchaAnswer
  });

  if (!captchaResult.ok) {
    return response.status(400).json({
      message: "Xác thực captcha không hợp lệ. Vui lòng thử lại."
    });
  }

  const isProofValid = verifyBookingProofOfWork({
    challenge: parsed.data.bookingCaptchaToken,
    nonce: parsed.data.bookingProofNonce
  });

  if (!isProofValid) {
    return response.status(400).json({
      message: "Xác thực chống bot không hợp lệ. Vui lòng thử lại."
    });
  }

  const timingValidation = validateBookingSubmissionTiming(captchaResult.issuedAt);

  if (!timingValidation.ok) {
    return response.status(400).json({
      message: timingValidation.message
    });
  }

  const turnstileResult = await verifyTurnstileToken({
    token: parsed.data.turnstileToken,
    remoteIp: getRequestIp(request)
  });

  if (!turnstileResult.ok) {
    return response.status(turnstileResult.statusCode ?? 400).json({
      message: turnstileResult.message
    });
  }

  const requestedVehicle = parsed.data.requestedVehicleSlug
    ? await prisma.vehicle.findFirst({
        where: { slug: parsed.data.requestedVehicleSlug, isPublished: true, category: { isPublished: true } },
        select: { name: true }
      })
    : null;
  if (parsed.data.requestedVehicleSlug && !requestedVehicle) {
    return response.status(400).json({ message: "Mẫu xe này hiện không còn hiển thị. Vui lòng chọn lại xe." });
  }

  const cooldownValidation = reserveBookingCooldown(request, parsed.data.phoneNumber);

  if (!cooldownValidation.ok) {
    if (cooldownValidation.retryAfter) {
      response.setHeader("Retry-After", String(cooldownValidation.retryAfter));
    }

    return response.status(cooldownValidation.statusCode ?? 429).json({
      message: cooldownValidation.message,
      retryAfter: cooldownValidation.retryAfter
    });
  }

  let booking;
  try {
    booking = await prisma.$transaction((tx) => createCustomerBooking(tx, {
      customerName: parsed.data.customerName,
      phoneNumber: parsed.data.phoneNumber,
      pickupLocation: parsed.data.pickupLocation,
      dropoffLocation: parsed.data.dropoffLocation,
      passengerCount: parsed.data.passengerCount,
      requestedVehicleName: requestedVehicle?.name ?? null,
      note: parsed.data.note ?? null,
      publicSubmissionKey,
      tripDate,
      pickupTimeConfirmed: false
    }));
  } catch (error) {
    cooldownValidation.release();
    if (error.code === "P2002" && await alreadyReceivedBooking(publicSubmissionKey)) {
      return response.json({ received: true });
    }
    throw error;
  }

  publishBookingEvent("booking.created", booking);
  void sendBookingCreatedTelegramNotification(booking).catch((error) => {
    console.error("[telegram][booking.created]", error.message);
  });

  const { publicSubmissionKey: _key, ...publicBooking } = booking;
  return response.status(201).json(publicBooking);
}));

export default router;
