// planReminderEmail — pure: the plan reminder email (subject, text, HTML) naming a student's one next step, with links back and a way to stop
import type { UpNextItem } from "@/app/cat-prep/models/learner";
import { MY_PLAN_PATH, PROFILE_PATH } from "@/constants/routes";

/** Tags the links so analytics can tell visits from this email apart from the rest. */
const REMINDER_UTM = { utm_source: "email", utm_medium: "reminder", utm_campaign: "plan" } as const;
const BUTTON_COLOR = "#0a675f";

export type PlanReminderInput = {
  firstName: string | null;
  /** Whole days since the student's last live answer. */
  daysAway: number;
  item: UpNextItem;
  siteUrl: string;
};

export type PlanReminderContent = {
  subject: string;
  text: string;
  html: string;
  /** Where updates are turned off, for the List-Unsubscribe header too. */
  stopUrl: string;
};

function trackedUrl(path: string, siteUrl: string): string {
  const url = new URL(path, siteUrl);
  for (const [key, value] of Object.entries(REMINDER_UTM)) url.searchParams.set(key, value);
  return url.toString();
}

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

export function planReminderEmail({ firstName, daysAway, item, siteUrl }: PlanReminderInput): PlanReminderContent {
  const itemUrl = trackedUrl(item.href, siteUrl);
  const planUrl = trackedUrl(MY_PLAN_PATH, siteUrl);
  const stopUrl = new URL(PROFILE_PATH, siteUrl).toString();
  const greeting = firstName ? `Hi ${firstName},` : "Hi,";
  const leftOff = `Your last practice on StudyNaksha was ${daysAway} days ago. Your plan has the next step ready:`;
  const stop = "You get these reminders because you turned on StudyNaksha updates. To stop them, untick Updates on your profile:";

  const text = [
    greeting,
    leftOff,
    `${item.title}\n${item.why}`,
    `Start it: ${itemUrl}`,
    `See your whole plan: ${planUrl}`,
    `${stop} ${stopUrl}`,
  ].join("\n\n");

  const p = (inner: string) => `<p style="margin:0 0 16px">${inner}</p>`;
  const link = (href: string, label: string) => `<a href="${escapeHtml(href)}" style="color:${BUTTON_COLOR}">${escapeHtml(label)}</a>`;
  const html = [
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;max-width:520px">`,
    p(escapeHtml(greeting)),
    p(escapeHtml(leftOff)),
    p(`<strong>${escapeHtml(item.title)}</strong><br>${escapeHtml(item.why)}`),
    p(
      `<a href="${escapeHtml(itemUrl)}" style="display:inline-block;background:${BUTTON_COLOR};color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none">Start this step</a>`
    ),
    p(link(planUrl, "See your whole plan")),
    `<p style="margin:24px 0 0;font-size:13px;color:#5a6478">${escapeHtml(stop)} ${link(stopUrl, "your profile")}</p>`,
    `</div>`,
  ].join("");

  return { subject: `Your next step: ${item.title}`, text, html, stopUrl };
}
