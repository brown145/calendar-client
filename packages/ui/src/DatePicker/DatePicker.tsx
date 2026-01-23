import { useState } from "react";
import { DateTime } from "luxon";

export interface DatePickerProps {
  value: DateTime;
  onChange: (date: DateTime) => void;
  minDate?: DateTime;
  maxDate?: DateTime;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  minDate,
  maxDate,
  className = "",
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleDateSelect = (date: DateTime) => {
    onChange(date);
    setIsOpen(false);
  };

  const monthStart = value.startOf("month");
  const firstDayOfWeek = monthStart.weekday; // 1 = Monday
  const daysInMonth = monthStart.daysInMonth ?? 30;

  const days: (DateTime | null)[] = [];
  // Add empty cells for days before the first day of the month
  for (let i = 1; i < firstDayOfWeek; i++) {
    days.push(null);
  }
  // Add days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    days.push(monthStart.set({ day }));
  }

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="px-4 py-2 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
      >
        {value.toLocaleString(DateTime.DATE_MED)}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute z-20 mt-2 bg-white rounded-lg shadow-lg border border-gray-200 p-4 w-64">
            <div className="flex items-center justify-between mb-4">
              <button
                type="button"
                onClick={() => handleDateSelect(value.minus({ months: 1 }))}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
              </button>
              <div className="font-semibold">
                {value.toLocaleString({ month: "long", year: "numeric" })}
              </div>
              <button
                type="button"
                onClick={() => handleDateSelect(value.plus({ months: 1 }))}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1">
              {["M", "T", "W", "T", "F", "S", "S"].map((day) => (
                <div
                  key={day}
                  className="text-center text-xs font-medium text-gray-500 p-1"
                >
                  {day}
                </div>
              ))}
              {days.map((day, index) => {
                if (!day) {
                  return <div key={index} />;
                }

                const isSelected = day.hasSame(value, "day");
                const isToday = day.hasSame(DateTime.now(), "day");
                const isDisabled =
                  (minDate && day < minDate.startOf("day")) ||
                  (maxDate && day > maxDate.endOf("day"));

                return (
                  <button
                    key={day.toISODate()}
                    type="button"
                    onClick={() => !isDisabled && handleDateSelect(day)}
                    disabled={isDisabled}
                    className={`p-2 text-sm rounded ${
                      isSelected
                        ? "bg-blue-600 text-white"
                        : isToday
                        ? "bg-blue-100 text-blue-900"
                        : "text-gray-700 hover:bg-gray-100"
                    } ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    {day.day}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
