/** Auto-reset times pass without any database change, so re-emit periodically. */
export function withRefresh(emit, ...stops) {
  const timer = setInterval(emit, 30000);
  return () => {
    clearInterval(timer);
    stops.forEach((stop) => stop());
  };
}
