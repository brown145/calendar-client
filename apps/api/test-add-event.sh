#!/bin/bash
# Example script to add a test event to Radicale via CalDAV
# This demonstrates how to add an event using curl

CALDAV_URL="http://localhost:5232"
CALENDAR_NAME="test-calendar"
EVENT_UID="test-event-$(date +%s)"

# Create a simple test event in iCal format
ICAL_EVENT="BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Test//EN
BEGIN:VEVENT
UID:${EVENT_UID}
DTSTART:20260127T100000Z
DTEND:20260127T110000Z
SUMMARY:Test Event
DESCRIPTION:This is a test event added via CalDAV
END:VEVENT
END:VCALENDAR"

# Add the event to the calendar
# Note: Replace 'test-calendar' with your actual calendar name
curl -X PUT \
  "${CALDAV_URL}/${CALENDAR_NAME}/${EVENT_UID}.ics" \
  -H "Content-Type: text/calendar" \
  -d "${ICAL_EVENT}"

echo ""
echo "Event added! Check your calendar at: ${CALDAV_URL}/.web/#"
