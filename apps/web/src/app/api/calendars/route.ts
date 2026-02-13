/**
 * POST: Create a new calendar (uses env CalDAV credentials).
 * PATCH: Rename calendar (update displayname, uses env CalDAV credentials).
 */

import { getLogger } from "@offline-calendar/shared";
import { NextResponse } from "next/server";
import { createAccount, makeCalendar } from "tsdav";

export const dynamic = "force-dynamic";

const logger = getLogger().child({ feature: "calendars", component: "api-calendars" });

function getCredentials(): { username: string; password: string } | null {
  const username = process.env.CALDAV_USERNAME || process.env.NEXT_PUBLIC_CALDAV_USERNAME;
  const password = process.env.CALDAV_PASSWORD || process.env.NEXT_PUBLIC_CALDAV_PASSWORD;
  if (!username?.trim() || !password?.trim()) return null;
  return { username: username.trim(), password };
}

export async function POST(request: Request) {
  const credentials = getCredentials();
  if (!credentials) {
    return NextResponse.json(
      { error: "CalDAV credentials not configured. Set CALDAV_USERNAME and CALDAV_PASSWORD." },
      { status: 401 }
    );
  }
  const { username, password } = credentials;

  let body: { displayName?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const displayName =
    typeof body?.displayName === "string" ? body.displayName.trim() || "Calendar" : "Calendar";

  const caldavUrl =
    process.env.CALDAV_URL || process.env.NEXT_PUBLIC_CALDAV_URL || "http://localhost:5232";
  const baseAuth = Buffer.from(`${username}:${password}`).toString("base64");

  let account;
  try {
    account = await createAccount({
      account: {
        serverUrl: caldavUrl,
        accountType: "caldav",
        credentials: { username, password },
      },
      headers: { Authorization: `Basic ${baseAuth}` },
    });
  } catch (error) {
    logger.error("Calendars POST: createAccount failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ error: "Failed to create calendar" }, { status: 500 });
  }

  if (!account.homeUrl || account.homeUrl.includes("undefined")) {
    const baseUrl = caldavUrl.replace(/\/$/, "");
    account.homeUrl = `${baseUrl}/${encodeURIComponent(username)}/`;
  }

  const safeName = displayName.replace(/[/\\]/g, "-").trim() || "Calendar";
  const targetUrl = `${account.homeUrl.replace(/\/$/, "")}/${encodeURIComponent(safeName)}/`;

  try {
    await makeCalendar({
      url: targetUrl,
      props: { displayname: displayName },
      headers: { Authorization: `Basic ${baseAuth}` },
    });
  } catch (error) {
    logger.error("Calendars POST: makeCalendar failed", {
      targetUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ error: "Failed to create calendar" }, { status: 500 });
  }

  return NextResponse.json({ url: targetUrl });
}

export async function PATCH(request: Request) {
  const credentials = getCredentials();
  if (!credentials) {
    return NextResponse.json(
      { error: "CalDAV credentials not configured. Set CALDAV_USERNAME and CALDAV_PASSWORD." },
      { status: 401 }
    );
  }
  const { username, password } = credentials;

  let body: { url?: string; displayName?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const calendarUrl = typeof body?.url === "string" ? body.url.trim() : null;
  const displayName = typeof body?.displayName === "string" ? body.displayName.trim() : null;
  if (!calendarUrl || !displayName) {
    return NextResponse.json({ error: "url and displayName are required" }, { status: 400 });
  }

  const baseAuth = Buffer.from(`${username}:${password}`).toString("base64");
  const urlToPatch = calendarUrl.endsWith("/") ? calendarUrl : `${calendarUrl}/`;

  const escapedDisplayName = displayName
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const propPayload = `<?xml version="1.0" encoding="UTF-8"?>
<d:propertyupdate xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:set>
    <d:prop>
      <d:displayname>${escapedDisplayName}</d:displayname>
    </d:prop>
  </d:set>
</d:propertyupdate>`;

  const res = await fetch(urlToPatch, {
    method: "PROPPATCH",
    headers: {
      Authorization: `Basic ${baseAuth}`,
      "Content-Type": "application/xml",
    },
    body: propPayload,
  });

  if (!res.ok) {
    logger.warn("Calendars PATCH: PROPPATCH failed", {
      status: res.status,
      calendarUrl: urlToPatch,
    });
    return NextResponse.json(
      { error: "Failed to rename calendar" },
      { status: res.status >= 500 ? 500 : 400 }
    );
  }
  return NextResponse.json({ ok: true });
}
