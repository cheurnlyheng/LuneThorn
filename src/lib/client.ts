import { createClient } from "@supabase/supabase-js";
export const hosted = process.env.NEXT_PUBLIC_LUNETHORN_HOSTED === "1";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const supabase = !hosted && url && key ? createClient(url, key) : null;
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, data: unknown = {}): Promise<T> {
  const token = supabase
    ? (await supabase.auth.getSession()).data.session?.access_token
    : hosted
      ? null
      : localStorage.getItem("lt:session");
  const result = await fetch("/api/" + path, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(data),
  });
  if (!result.headers.get("content-type")?.includes("application/json"))
    throw Error(
      hosted
        ? "Could not reach Lunethorn. Refresh and try again."
        : "Start the local app with npm start to use accounts and links.",
    );
  const value = await result.json();
  if (!result.ok)
    throw new ApiError(value.error || "Request failed", result.status);
  return value as T;
}
