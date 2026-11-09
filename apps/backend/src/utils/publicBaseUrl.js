function firstForwardedValue(value) {
  return String(value ?? "")
    .split(",")[0]
    .trim();
}

export function resolvePublicBaseUrl({
  publicSiteUrl,
  forwardedProto,
  forwardedHost,
  protocol,
  host
}) {
  const configuredUrl = String(publicSiteUrl ?? "").trim();
  const resolvedProtocol = firstForwardedValue(forwardedProto) || protocol;
  const resolvedHost = firstForwardedValue(forwardedHost) || host;
  const candidate = configuredUrl || `${resolvedProtocol}://${resolvedHost}`;
  const parsedUrl = new URL(candidate);

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new TypeError("Public site URL must use HTTP or HTTPS.");
  }

  return parsedUrl.origin;
}
