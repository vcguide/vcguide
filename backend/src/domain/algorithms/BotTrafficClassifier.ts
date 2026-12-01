export type UserAgentCategory =
  | "human"
  | "search_crawler"
  | "ai_crawler"
  | "social_preview"
  | "automation_tool"
  | "malicious_bot";

export interface BotClassificationResult {
  category: UserAgentCategory;
  botName: string | null;
  browser: string | null;
  os: string | null;
}

const MALICIOUS_PATTERNS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /\bsqlmap\b/i, name: "sqlmap" },
  { pattern: /\bnikto\b/i, name: "nikto" },
  { pattern: /\bnmap\b/i, name: "nmap" },
  { pattern: /\bmasscan\b/i, name: "masscan" },
  { pattern: /\bzgrab\b/i, name: "zgrab" },
  { pattern: /\bnuclei\b/i, name: "nuclei" },
  { pattern: /\bdirbuster\b/i, name: "dirbuster" },
  { pattern: /\bgobuster\b/i, name: "gobuster" },
  { pattern: /\bwpscan\b/i, name: "wpscan" },
  { pattern: /\bacunetix\b/i, name: "acunetix" },
  { pattern: /\bnessus\b/i, name: "nessus" },
  { pattern: /\bhydra\b/i, name: "hydra" },
  { pattern: /\bhttrack\b/i, name: "httrack" },
  { pattern: /\bmj12bot\b/i, name: "MJ12bot" },
  { pattern: /\bdotbot\b/i, name: "DotBot" },
  { pattern: /\bblexbot\b/i, name: "BLEXBot" },
  { pattern: /\bbytespider\b/i, name: "Bytespider" },
  { pattern: /\bpetalbot\b/i, name: "PetalBot" },
];

const SEARCH_CRAWLERS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /googlebot-image/i, name: "Googlebot-Image" },
  { pattern: /googlebot/i, name: "Googlebot" },
  { pattern: /adsbot-google/i, name: "AdsBot-Google" },
  { pattern: /bingbot/i, name: "Bingbot" },
  { pattern: /applebot/i, name: "Applebot" },
  { pattern: /duckduckbot/i, name: "DuckDuckBot" },
  { pattern: /yandexbot|yandex/i, name: "YandexBot" },
  { pattern: /baiduspider/i, name: "Baiduspider" },
];

const AI_CRAWLERS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /oai-searchbot/i, name: "OAI-SearchBot" },
  { pattern: /chatgpt-user/i, name: "ChatGPT-User" },
  { pattern: /gptbot/i, name: "GPTBot" },
  { pattern: /claudebot|anthropic-ai/i, name: "ClaudeBot" },
  { pattern: /perplexitybot/i, name: "PerplexityBot" },
  { pattern: /google-extended/i, name: "Google-Extended" },
];

const SOCIAL_PREVIEW_BOTS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /twitterbot/i, name: "Twitterbot" },
  { pattern: /facebookexternalhit|facebot/i, name: "FacebookBot" },
  { pattern: /whatsapp/i, name: "WhatsApp" },
  { pattern: /discordbot/i, name: "Discordbot" },
  { pattern: /linkedinbot/i, name: "LinkedInBot" },
  { pattern: /telegrambot/i, name: "TelegramBot" },
  { pattern: /slackbot/i, name: "Slackbot" },
];

const AUTOMATION_TOOLS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /\bcurl\//i, name: "curl" },
  { pattern: /\bwget\b/i, name: "wget" },
  { pattern: /python-requests|python-urllib|aiohttp|httpx/i, name: "python-http" },
  { pattern: /go-http-client/i, name: "go-http-client" },
  { pattern: /node-fetch|undici|axios/i, name: "node-http" },
  { pattern: /postmanruntime/i, name: "Postman" },
  { pattern: /headlesschrome|puppeteer|playwright/i, name: "HeadlessBrowser" },
];

function detectBrowserAndOs(ua: string): {
  browser: string | null;
  os: string | null;
} {
  let browser: string | null = null;
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  let os: string | null = null;
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { browser, os };
}

/**
 * Classifies incoming User-Agent strings into clean observability categories
 * so Grafana can distinguish real visitors, search/social crawlers, and hostile bots.
 */
export function classifyUserAgent(userAgent?: string | null): BotClassificationResult {
  const ua = (userAgent ?? "").trim();
  if (!ua) {
    return {
      category: "automation_tool",
      botName: "empty-ua",
      browser: null,
      os: null,
    };
  }

  for (const rule of SEARCH_CRAWLERS) {
    if (rule.pattern.test(ua)) {
      return {
        category: "search_crawler",
        botName: rule.name,
        browser: null,
        os: null,
      };
    }
  }

  for (const rule of SOCIAL_PREVIEW_BOTS) {
    if (rule.pattern.test(ua)) {
      return {
        category: "social_preview",
        botName: rule.name,
        browser: null,
        os: null,
      };
    }
  }

  for (const rule of AI_CRAWLERS) {
    if (rule.pattern.test(ua)) {
      return {
        category: "ai_crawler",
        botName: rule.name,
        browser: null,
        os: null,
      };
    }
  }

  for (const rule of MALICIOUS_PATTERNS) {
    if (rule.pattern.test(ua)) {
      return {
        category: "malicious_bot",
        botName: rule.name,
        browser: null,
        os: null,
      };
    }
  }

  for (const rule of AUTOMATION_TOOLS) {
    if (rule.pattern.test(ua)) {
      return {
        category: "automation_tool",
        botName: rule.name,
        browser: null,
        os: null,
      };
    }
  }

  const { browser, os } = detectBrowserAndOs(ua);
  if (!browser && /bot|crawl|spider|slurp|scraper/i.test(ua)) {
    return {
      category: "automation_tool",
      botName: ua.slice(0, 60),
      browser: null,
      os: null,
    };
  }

  return {
    category: "human",
    botName: null,
    browser,
    os,
  };
}
