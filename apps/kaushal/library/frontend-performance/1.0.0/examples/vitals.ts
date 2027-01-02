import { onCLS, onINP, onLCP, type CLSMetricWithAttribution, type INPMetricWithAttribution, type LCPMetricWithAttribution } from "web-vitals/attribution";

type Vital = CLSMetricWithAttribution | INPMetricWithAttribution | LCPMetricWithAttribution;

/** The element to look at first when this metric is poor. */
function culprit(metric: Vital): string | undefined {
  switch (metric.name) {
    case "LCP": return metric.attribution.target;
    case "INP": return metric.attribution.interactionTarget;
    case "CLS": return metric.attribution.largestShiftTarget;
  }
}

/** @param route the pattern ("/orders/:id"), never the real URL, which can contain ids */
export function reportVitals(endpoint: string, route: () => string): void {
  const send = (metric: Vital) => {
    const body = JSON.stringify({
      name: metric.name,
      value: Math.round(metric.name === "CLS" ? metric.value * 1000 : metric.value),
      rating: metric.rating,
      route: route(),
      culprit: culprit(metric)?.slice(0, 120),
    });
    // sendBeacon survives the page being closed, which is when most values are final.
    if (!navigator.sendBeacon(endpoint, new Blob([body], { type: "application/json" })))
      void fetch(endpoint, { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } });
  };
  onLCP(send);
  onINP(send);
  onCLS(send);
}
