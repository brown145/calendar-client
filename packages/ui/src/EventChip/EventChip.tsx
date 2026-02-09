import { DateTime } from "luxon";

export interface EventLike {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  calendarId?: string;
}

export interface EventChipProps {
  event: EventLike;
  onClick?: () => void;
  className?: string;
  color?: string;
}

export function EventChip({ event, onClick, className = "", color }: EventChipProps) {
  const start = DateTime.fromISO(event.start);
  const end = DateTime.fromISO(event.end);
  const timeStr = event.allDay
    ? "All day"
    : `${start.toLocaleString(DateTime.TIME_SIMPLE)} - ${end.toLocaleString(DateTime.TIME_SIMPLE)}`;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full truncate rounded border border-black/10 px-2 py-1 text-left text-xs transition-opacity hover:opacity-90 dark:border-white/10 ${className}`}
      style={{
        backgroundColor: color || "var(--primary)",
        color: "white",
      }}
      title={`${event.title} - ${timeStr}`}
    >
      <div className="font-medium truncate">{event.title}</div>
      {!event.allDay && (
        <div className="text-xs opacity-90 truncate">{timeStr}</div>
      )}
    </button>
  );
}
