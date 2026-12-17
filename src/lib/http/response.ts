import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, type ErrorCode } from "./errors";

export interface ApiSuccessEnvelope<T> {
  data: T;
  meta: {
    requestId: string;
    pagination?: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  };
}

export interface ApiErrorEnvelope {
  error: {
    code: ErrorCode;
    message: string;
    details?: Record<string, unknown>;
    requestId: string;
  };
}

export function getRequestId(request?: Request): string {
  return request?.headers.get("x-request-id") ?? crypto.randomUUID();
}

export function apiOk<T>(
  data: T,
  options?: {
    status?: number;
    requestId?: string;
    pagination?: ApiSuccessEnvelope<T>["meta"]["pagination"];
    headers?: HeadersInit;
  },
): NextResponse<ApiSuccessEnvelope<T>> {
  const requestId = options?.requestId ?? crypto.randomUUID();
  const response = NextResponse.json<ApiSuccessEnvelope<T>>(
    {
      data,
      meta: {
        requestId,
        ...(options?.pagination ? { pagination: options.pagination } : {}),
      },
    },
    { status: options?.status ?? 200, headers: options?.headers },
  );
  response.headers.set("X-Request-Id", requestId);
  return response;
}

export function apiError(
  error: unknown,
  request?: Request,
): NextResponse<ApiErrorEnvelope> {
  const requestId = getRequestId(request);

  if (error instanceof AppError) {
    const res = NextResponse.json<ApiErrorEnvelope>(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
          requestId,
        },
      },
      { status: error.statusCode },
    );
    res.headers.set("X-Request-Id", requestId);
    return res;
  }

  if (error instanceof ZodError) {
    const res = NextResponse.json<ApiErrorEnvelope>(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Input validation failed",
          details: {
            issues: error.issues.map((issue) => ({
              path: issue.path.join("."),
              message: issue.message,
            })),
          },
          requestId,
        },
      },
      { status: 400 },
    );
    res.headers.set("X-Request-Id", requestId);
    return res;
  }

  console.error(`[API Error][${requestId}]`, error);
  const res = NextResponse.json<ApiErrorEnvelope>(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred",
        requestId,
      },
    },
    { status: 500 },
  );
  res.headers.set("X-Request-Id", requestId);
  return res;
}
