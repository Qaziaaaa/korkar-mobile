import "@testing-library/jest-dom";

jest.mock("next-intl", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const enMessages = require("./messages/en.json") as Record<string, unknown>;

  const resolveMessage = (namespace: string | undefined, key: string): unknown => {
    const fullKey = namespace ? `${namespace}.${key}` : key;
    return fullKey.split(".").reduce<unknown>((acc, part) => {
      if (acc && typeof acc === "object" && part in (acc as Record<string, unknown>)) {
        return (acc as Record<string, unknown>)[part];
      }
      return undefined;
    }, enMessages);
  };

  const interpolateMessage = (template: string, values?: Record<string, unknown>): string => {
    if (!values) return template;
    let result = template.replace(
      /\{(\w+),\s*plural,\s*one\s*\{([^}]*(?:\{[^}]*\}[^}]*)*)\}\s*other\s*\{([^}]*(?:\{[^}]*\}[^}]*)*)\}\}/g,
      (_, varName: string, oneForm: string, otherForm: string) => {
        const count = Number(values[varName]);
        return count === 1 ? oneForm : otherForm;
      },
    );
    for (const [k, v] of Object.entries(values)) {
      result = result.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
    return result;
  };

  const createTranslator = (namespace?: string) => {
    const t = (key: string, values?: Record<string, unknown>) => {
      const resolved = resolveMessage(namespace, key);
      if (typeof resolved === "string") {
        return interpolateMessage(resolved, values);
      }
      return key;
    };
    t.rich = (key: string, values?: Record<string, unknown>) => t(key, values);
    t.raw = (key: string) => resolveMessage(namespace, key) ?? key;
    t.has = (key: string) => resolveMessage(namespace, key) !== undefined;
    return t;
  };

  return {
    useLocale: () => "en",
    useTranslations: (namespace?: string) => createTranslator(namespace),
    useMessages: () => enMessages,
    useTimeZone: () => "Asia/Karachi",
    useNow: () => new Date("2026-01-01T00:00:00.000Z"),
    useFormatter: () => ({
      number: (value: number) => String(value),
      dateTime: (value: Date | number) => new Date(value).toISOString(),
      relativeTime: () => "just now",
    }),
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  };
});

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => "/en",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ locale: "en" }),
  redirect: jest.fn(),
  notFound: jest.fn(),
}));

jest.mock("@/i18n/navigation", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require("react");
  return {
    Link: ({
      href,
      children,
      ...rest
    }: {
      href: string;
      children: unknown;
      [key: string]: unknown;
    }) => React.createElement("a", { href, ...rest }, children),
    redirect: jest.fn(),
    usePathname: () => "/",
    useRouter: () => ({
      push: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
      back: jest.fn(),
      forward: jest.fn(),
      refresh: jest.fn(),
    }),
    getPathname: ({ href }: { href: string }) => href,
  };
});

Object.defineProperty(window, "localStorage", {
  value: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
  },
  writable: true,
});

Object.defineProperty(window, "matchMedia", {
  value: jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
  writable: true,
});
