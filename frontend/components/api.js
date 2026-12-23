let refreshing;
export async function api(
  path,
  data,
  method = data ? "POST" : "GET",
  retry = true,
) {
  const multipart = data instanceof FormData;
  const response = await fetch("/api/v1/" + path, {
    method,
    headers: multipart ? {} : { "Content-Type": "application/json" },
    body: multipart ? data : JSON.stringify(data),
    cache: "no-store",
  });
  if (
    response.status === 401 &&
    retry &&
    !["auth/login", "auth/refresh"].includes(path)
  ) {
    refreshing ??= api("auth/refresh", {}).finally(() => {
      refreshing = undefined;
    });
    await refreshing;
    return api(path, data, method, false);
  }
  if (response.status === 429)
    throw Object.assign(
      Error("Too many requests. Please wait before retrying."),
      { status: 429 },
    );
  if (response.status === 204) return;
  const result = await response
    .json()
    .catch(() => ({ error: "Service unavailable" }));
  if (!response.ok)
    throw Object.assign(new Error(result.error || "Request failed"), {
      status: response.status,
    });
  return result;
}
