export function friendlyError(e: any): string {
  const m = e?.response?.data?.message;
  if (typeof m === "string" && m) return m;
  if (e?.code === "ERR_NETWORK" || e?.message === "Network Error") return "Can't reach the server. Check your connection.";
  if (e?.code === "ECONNABORTED") return "The server took too long to respond. Try again.";
  if (e?.message) return String(e.message);
  return "Something went wrong";
}
