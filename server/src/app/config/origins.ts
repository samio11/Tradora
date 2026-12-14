export function getFrontendOrigins(primaryOrigin: string, additionalOrigins: string): string[] {
  return [
    ...new Set([
      primaryOrigin,
      ...additionalOrigins
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ]),
  ];
}

/**
 * Compile a configured origin into a RegExp. A pattern may contain the `*`
 * wildcard (e.g. `https://*.vercel.app`) so preview / alias deployments are
 * covered without listing every generated URL.
 */
function patternToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`, "i");
}

/**
 * Whether an incoming request `Origin` is allowed. Requests without an Origin
 * header (server-to-server calls, curl, same-origin navigations) are allowed so
 * only genuine browser cross-origin calls are gated.
 */
export function isOriginAllowed(origin: string | undefined, allowedPatterns: string[]): boolean {
  if (!origin) return true;
  return allowedPatterns.some((pattern) => patternToRegExp(pattern).test(origin));
}
