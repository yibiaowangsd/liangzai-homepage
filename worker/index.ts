/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

export { NaiwaAuthority } from "./naiwa-authority";

interface Env {
  NAIWA_CA?: { idFromName(name: string): unknown; get(id: unknown): { fetch(req: Request): Promise<Response> } };
  NAIWA_ENROLL_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  ASSETS: { fetch(request: Request): Promise<Response> };
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // vinext config redirects drop query strings, including lab presets from old bookmarks.
    const path = url.pathname.replace(/\/$/, "");
    if (path === "/pqc-practice" || path === "/tracking") {
      url.pathname = path === "/pqc-practice" ? "/pqc-practice/index.html" : "/tracking/algorithms";
      return Response.redirect(url.href, 307);
    }

    if (url.pathname.startsWith("/api/naiwa-ca/")) {
      const failure = (error: string, status: number) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
      if (!env.NAIWA_CA) return failure("签发服务暂时无法受理，请稍后重试。", 503);
      if (request.method === "POST") {
        const origin = request.headers.get("Origin");
        if (origin && origin !== url.origin) return failure("请从本站提交申请。", 403);
        if (Number(request.headers.get("Content-Length")) > 32768) return failure("申请过大。", 413);
        if (env.NAIWA_ENROLL_LIMIT && !(await env.NAIWA_ENROLL_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") || "local" })).success)
          return failure("申请较频繁，请一分钟后再试。", 429);
      }
      try { return await env.NAIWA_CA.get(env.NAIWA_CA.idFromName("naiwa-post")).fetch(request); }
      catch { return failure("签发服务暂时无法完成处理，可用同一份申请重试。", 503); }
    }

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    return handler.fetch(request, env, ctx);
  },
};

export default worker;
