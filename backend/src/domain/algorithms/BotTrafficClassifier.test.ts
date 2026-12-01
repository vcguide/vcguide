import { describe, expect, it } from "vitest";
import { classifyUserAgent } from "./BotTrafficClassifier.js";

describe("BotTrafficClassifier", () => {
  it("classifies search crawlers, AI crawlers, and social previews accurately", () => {
    expect(
      classifyUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")
    ).toEqual({
      category: "search_crawler",
      botName: "Googlebot",
      browser: null,
      os: null,
    });

    expect(
      classifyUserAgent("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)")
    ).toEqual({
      category: "search_crawler",
      botName: "Bingbot",
      browser: null,
      os: null,
    });

    expect(classifyUserAgent("Twitterbot/1.0")).toEqual({
      category: "social_preview",
      botName: "Twitterbot",
      browser: null,
      os: null,
    });

    expect(classifyUserAgent("WhatsApp/2.23.20 A")).toEqual({
      category: "social_preview",
      botName: "WhatsApp",
      browser: null,
      os: null,
    });

    expect(classifyUserAgent("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.0")).toEqual({
      category: "ai_crawler",
      botName: "GPTBot",
      browser: null,
      os: null,
    });
  });

  it("flags malicious scanners and automation scripts separately from human browsers", () => {
    expect(classifyUserAgent("sqlmap/1.7.2#stable")).toEqual({
      category: "malicious_bot",
      botName: "sqlmap",
      browser: null,
      os: null,
    });

    expect(classifyUserAgent("nuclei - Open-source project")).toEqual({
      category: "malicious_bot",
      botName: "nuclei",
      browser: null,
      os: null,
    });

    expect(classifyUserAgent("curl/8.6.0")).toEqual({
      category: "automation_tool",
      botName: "curl",
      browser: null,
      os: null,
    });

    expect(classifyUserAgent("")).toEqual({
      category: "automation_tool",
      botName: "empty-ua",
      browser: null,
      os: null,
    });

    expect(
      classifyUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
      )
    ).toEqual({
      category: "human",
      botName: null,
      browser: "Safari",
      os: "iOS",
    });
  });
});
