import { clearAuthSession, getValidToken } from "@/lib/auth";

/** The envelope every MealApp API endpoint returns. */
export type ApiResponse<T> = {
  isSuccess: boolean;
  result: T;
  errorMessages: string[];
  /** Only for invalid input: the messages for each field, keyed by JSON field name ("email"). */
  validationErrors?: Record<string, string[]>;
  statusCode: number;
};

/** Messages for each form field, keyed by the field's JSON name. */
export type FieldErrors = Record<string, string>;

/** A failed API call. `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];
  readonly result: unknown;
  /** For invalid input: the first message for each field the server rejected. Empty otherwise. */
  readonly fieldErrors: FieldErrors;

  constructor(message: string, status: number, messages: string[] = [message], result: unknown = null, fieldErrors: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.messages = messages;
    this.result = result;
    this.fieldErrors = fieldErrors;
  }
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ApiRequestOptions = {
  method?: HttpMethod;
  /** Sent as JSON, or as-is when it is FormData. */
  body?: unknown;
  /**
   * "required": fail early when signed out. "optional" (default): send the token when there is one.
   * "none": never send the token.
   */
  auth?: "required" | "optional" | "none";
  /** Message used when the server gives no error text. */
  fallbackError?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
};

const DEFAULT_TIMEOUT_MS = 25000;
const SESSION_EXPIRED = "Your session has expired. Please log in again.";

export function getApiBaseUrl() {
  const url = process.env.NEXT_PUBLIC_API_URL;

  return url ? url.replace(/\/$/, "") : null;
}

/**
 * Calls the MealApp API and returns `result` from the response envelope.
 * Every failure becomes an ApiError with a message that can be shown to the user.
 * A 401 for a signed-in user clears the session, which sends protected pages to the login page.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    method = "GET",
    body,
    auth = "optional",
    fallbackError = "The request could not be completed. Please try again.",
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal
  } = options;

  const baseUrl = getApiBaseUrl();

  if (!baseUrl) {
    throw new ApiError("The app is not configured: NEXT_PUBLIC_API_URL is missing.", 0);
  }

  const token = auth === "none" ? null : getValidToken();

  if (auth === "required" && !token) {
    throw new ApiError(SESSION_EXPIRED, 401);
  }

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers: Record<string, string> = {};

  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  if (signal?.aborted) {
    controller.abort();
  }

  signal?.addEventListener("abort", abortFromCaller);

  try {
    let response: Response;
    let text: string;

    try {
      response = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store"
      });
      // Read the body while the timeout still applies.
      text = await response.text();
    } catch (error) {
      if (timedOut) {
        throw new ApiError("The server took too long to respond. Please try again.", 0);
      }

      if (signal?.aborted) {
        throw error;
      }

      throw new ApiError("Unable to connect to the server. Please try again.", 0);
    }

    if (response.status === 401 && token) {
      clearAuthSession("expired");
      throw new ApiError(SESSION_EXPIRED, 401);
    }

    let data: Partial<ApiResponse<T>> | null = null;

    if (text) {
      try {
        data = JSON.parse(text) as Partial<ApiResponse<T>>;
      } catch {
        data = null;
      }
    }

    if (!response.ok || data?.isSuccess !== true) {
      const messages = Array.isArray(data?.errorMessages)
        ? data.errorMessages.filter((message): message is string => typeof message === "string" && message.length > 0)
        : [];
      const message = messages.length > 0
        ? messages.join(" ")
        : response.ok
          ? "The server returned an invalid response. Please try again."
          : fallbackError;

      throw new ApiError(
        message,
        response.status,
        messages.length > 0 ? messages : [message],
        data?.result ?? null,
        readFieldErrors(data?.validationErrors)
      );
    }

    return data.result as T;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}

// Keeps the first usable message for each field; ignores anything that is not a list of strings.
export function readFieldErrors(value: unknown): FieldErrors {
  const fieldErrors: FieldErrors = {};

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fieldErrors;
  }

  for (const [field, messages] of Object.entries(value as Record<string, unknown>)) {
    const first = Array.isArray(messages)
      ? messages.find((message): message is string => typeof message === "string" && message.length > 0)
      : undefined;

    if (first) {
      fieldErrors[field] = first;
    }
  }

  return fieldErrors;
}

/** The text to show for any caught error. */
export function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** True when a request was cancelled on purpose (for example because the page was left). */
export function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}
