import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-medium text-gray-900 dark:text-white",
        nav: "space-x-1 flex items-center",
        nav_button: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
        ),
        nav_button_previous: "absolute left-1",
        nav_button_next: "absolute right-1",
        table: "w-full border-collapse space-y-1",
        head_row: "flex",
        head_cell:
          "text-gray-500 dark:text-gray-300 rounded-md w-9 font-normal text-[0.8rem]",
        row: "flex w-full mt-2",
        cell: "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
        day: cn(
          buttonVariants({ variant: "ghost" }),
          "h-9 w-9 p-0 font-medium aria-selected:opacity-100 hover:bg-blue-500/10 dark:hover:bg-blue-400/10 hover:rounded-lg rounded-none transition-all duration-200"
        ),
        day_range_start: "day-range-start !rounded-l-lg !rounded-r-none !bg-blue-600 !text-white dark:!bg-blue-500 [&.day-range-end]:!rounded-lg shadow-none",
        day_range_end: "day-range-end !rounded-r-lg !rounded-l-none !bg-blue-600 !text-white dark:!bg-blue-500 [&.day-range-start]:!rounded-lg shadow-none",
        day_selected:
          "!bg-blue-600 dark:!bg-blue-500 !text-white hover:!bg-blue-700 dark:hover:!bg-blue-600 hover:!text-white rounded-lg shadow-none",
        day_today: "text-blue-600 dark:text-blue-400 font-bold underline underline-offset-4 [&:not([aria-selected])]:bg-transparent",
        day_outside: "day-outside text-slate-400 dark:text-slate-600 opacity-50 aria-selected:bg-transparent aria-selected:text-slate-500",
        day_disabled: "text-slate-300 dark:text-slate-700 opacity-50",
        day_range_middle:
          "!bg-blue-500/[0.08] dark:!bg-blue-500/20 aria-selected:!text-black dark:aria-selected:!text-blue-300 !rounded-none shadow-none",
        day_hidden: "invisible",
        ...classNames,
      }}
      components={{
        IconLeft: ({ ..._props }) => <ChevronLeft className="h-4 w-4" />,
        IconRight: ({ ..._props }) => <ChevronRight className="h-4 w-4" />,
      }}
      {...props}
    />
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
