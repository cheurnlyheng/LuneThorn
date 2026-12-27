import { mediaFile, type MediaStore } from "../../src/backend/admin";
import { responseHeaders } from "../../src/backend/headers";
import { createClient } from "@supabase/supabase-js";
import {
  dispatch,
  Problem,
  type Repository,
  type Actor,
} from "../../src/backend/api";
import type { R2Bucket } from "@cloudflare/workers-types";
type Env = {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  OWNER_ID: string;
  MEDIA: R2Bucket;
};
export const onRequest = async ({
  request,
  env,
}: {
  request: Request;
  env: Env;
}) => {
  const headers = {
    ...responseHeaders,
    "Content-Type": "application/json",
    "Cache-Control": "private, no-store",
  };
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers });
  try {
    const url = new URL(request.url),
      path = url.pathname.slice(5);
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const table = () => db.from("lunethorn_records");
    const repo: Repository = {
      async get(id) {
        const { data, error } = await table()
          .select("rev,value")
          .eq("id", id)
          .maybeSingle();
        if (error) throw error;
        return data;
      },
      async list(prefix) {
        const result = [];
        for (let i = 0; ; i += 500) {
          const { data, error } = await table()
            .select("rev,value")
            .like("id", prefix + "%")
            .order("id")
            .range(i, i + 499);
          if (error) throw error;
          result.push(...data);
          if (data.length < 500) return result;
        }
      },
      async put(id, value, rev) {
        const result = rev
          ? await table()
              .update({ value, rev: rev + 1 })
              .eq("id", id)
              .eq("rev", rev)
              .select("rev")
          : await table().insert({ id, rev: 1, value }).select("rev");
        if (result.error && result.error.code !== "23505") throw result.error;
        return !!result.data?.length;
      },
    };
    const bearer = request.headers
      .get("authorization")
      ?.replace(/^Bearer /, "");
    let actor: Actor | null = null;
    if (bearer) {
      const {
        data: { user },
        error,
      } = await db.auth.getUser(bearer);
      if (error || !user) return json({ error: "Session expired." }, 401);
      actor = {
        id: user.id,
        email: user.email || "",
        admin: user.id === env.OWNER_ID,
      };
    }
    const media: MediaStore = {
      async put(path, bytes) {
        await env.MEDIA.put(path, Uint8Array.from(bytes).buffer);
      },
      async get(path) {
        const obj = await env.MEDIA.get(path);
        return obj ? new Uint8Array(await obj.arrayBuffer()) : null;
      },
    };
    if (request.method === "GET" && path.startsWith("media/")) {
      const bytes = await mediaFile(repo, media, path, actor);
      if (!bytes) return json({ error: "Missing sound." }, 404);
      return new Response(Uint8Array.from(bytes), {
        headers: {
          ...responseHeaders,
          "Content-Type": "application/octet-stream",
          "Cache-Control": "no-store",
        },
      });
    }
    if (
      request.method !== "POST" ||
      request.headers.get("origin") !== url.origin ||
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      return json({ error: "Invalid request." }, 403);
    const raw = await request.text();
    if (raw.length > 4000000) return json({ error: "Payload too large." }, 413);
    return json(
      await dispatch(
        repo,
        actor,
        path,
        JSON.parse(raw),
        request.headers.get("cf-connecting-ip") || "unknown",
        media,
      ),
    );
  } catch (error) {
    return error instanceof Problem
      ? json({ error: error.message }, error.status)
      : json({ error: "Request failed." }, 400);
  }
};
