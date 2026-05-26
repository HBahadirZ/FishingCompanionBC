import { Resend } from "resend";
import type { StockingEvent } from "@/lib/types";

export async function sendStockingAlert(
  to: string,
  events: StockingEvent[],
  unsubscribeUrl: string,
) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL ?? "alerts@fishbc.app";
  if (!apiKey) {
    console.log("[email stub]", to, events.map((e) => e.lake).join(", "));
    return;
  }

  const resend = new Resend(apiKey);
  const list = events
    .map(
      (e) =>
        `<li><strong>${e.lake}</strong> (${e.region}) — ${e.count.toLocaleString()} ${e.species} on ${e.date}</li>`,
    )
    .join("");

  await resend.emails.send({
    from,
    to,
    subject: `New stocking near you — ${events[0]?.lake ?? "BC"}`,
    html: `
      <h2>New fish stocking in your regions</h2>
      <ul>${list}</ul>
      <p><a href="${process.env.NEXT_PUBLIC_APP_URL ?? ""}/stocking">View all stocking events</a></p>
      <p style="color:#666;font-size:12px">
        <a href="${unsubscribeUrl}">Unsubscribe</a> — no account required.
      </p>
    `,
  });
}
