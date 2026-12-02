import path from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigRegistry } from "../../config/ConfigRegistry.js";
import { VideoUrlParser } from "./VideoUrlParser.js";

describe("VideoUrlParser", () => {
  const registry = new ConfigRegistry(
    path.resolve(import.meta.dirname, "../../../../config")
  );
  const providers = registry.getVideoProvidersConfig();

  it("parses standard YouTube watch & youtu.be URLs with timestamps", () => {
    const res1 = VideoUrlParser.parse(
      "https://www.youtube.com/watch?v=QdBZY2fkU-0&t=1m25s",
      providers
    );
    expect(res1).toMatchObject({
      provider: "youtube",
      videoId: "QdBZY2fkU-0",
      startSeconds: 85,
    });

    const res2 = VideoUrlParser.parse(
      "https://youtu.be/QdBZY2fkU-0?t=42",
      providers
    );
    expect(res2).toMatchObject({
      provider: "youtube",
      videoId: "QdBZY2fkU-0",
      startSeconds: 42,
    });
  });

  it("parses YouTube Shorts, TikTok and Instagram Reels", () => {
    const shorts = VideoUrlParser.parse(
      "https://www.youtube.com/shorts/AbCdEf12345",
      providers
    );
    expect(shorts?.provider).toBe("youtube_shorts");
    expect(shorts?.videoId).toBe("AbCdEf12345");

    const tiktok = VideoUrlParser.parse(
      "https://www.tiktok.com/@gta6br/video/7321987654321098765",
      providers
    );
    expect(tiktok?.provider).toBe("tiktok");
    expect(tiktok?.videoId).toBe("7321987654321098765");

    const reels = VideoUrlParser.parse(
      "https://www.instagram.com/reel/C8xYz123AbC/",
      providers
    );
    expect(reels?.provider).toBe("instagram_reels");
    expect(reels?.videoId).toBe("C8xYz123AbC");

    const xPost = VideoUrlParser.parse(
      "https://x.com/n1Yousf/status/2127810282634281422/video/6",
      providers
    );
    expect(xPost?.provider).toBe("x_twitter");
    expect(xPost?.videoId).toBe("2127810282634281422");
  });

  it("rejects non-whitelisted hosts, userinfo, oversized IDs, and normalizes http:// to https://", () => {
    expect(
      VideoUrlParser.parse("https://evil.example.com/watch?v=12345678901", providers)
    ).toBeNull();
    expect(VideoUrlParser.parse("javascript:alert(1)", providers)).toBeNull();
    expect(
      VideoUrlParser.parse("https://user:pass@www.youtube.com/watch?v=QdBZY2fkU-0", providers)
    ).toBeNull();
    expect(
      VideoUrlParser.parse(
        "https://www.youtube.com/shorts/12345678901234567890EXTRA",
        providers
      )
    ).toBeNull();

    const canonical = VideoUrlParser.parse(
      "http://www.youtube.com/watch?v=QdBZY2fkU-0&t=foo10m",
      providers,
      Number.POSITIVE_INFINITY
    );
    expect(canonical?.originalUrl.startsWith("https://")).toBe(true);
    expect(canonical?.startSeconds).toBe(0);
  });
});
