import { getEventUid } from "../model/ICalEvent";
import type { Component } from "../model/ICalEvent";

export interface DeleteEventCommand {
  vevent: Component;
  url?: string; // CalDAV resource URL
}

export interface DeleteEventResult {
  success: boolean;
  uid: string;
  url?: string;
}

/**
 * Delete an event command
 * Returns the UID and URL for removal from storage
 */
export function executeDeleteEvent(
  command: DeleteEventCommand
): DeleteEventResult {
  const uid = getEventUid(command.vevent);
  return {
    success: true,
    uid,
    url: command.url,
  };
}
