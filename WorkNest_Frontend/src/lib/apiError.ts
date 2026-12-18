import axios from "axios";

interface ApiErrorResponse {
  message?: string;
}

export function getApiErrorMessage(error: unknown): string | undefined {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) return undefined;
  const { status, data } = error.response ?? {};
  // Only show short client-facing responses. Network and server errors use the translated fallback.
  if (!status || status < 400 || status >= 500 || typeof data?.message !== "string") return undefined;
  const message = data.message.trim();
  if (!message || message.length > 320 || /[<>]|exception|stacktrace|jdbc:|bearer\s/i.test(message)) return undefined;
  return message;
}
