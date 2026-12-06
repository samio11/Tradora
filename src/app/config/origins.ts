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
