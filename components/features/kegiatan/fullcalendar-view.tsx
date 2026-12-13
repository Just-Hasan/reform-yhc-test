"use client";

import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import rrulePlugin from "@fullcalendar/rrule";

const PLUGINS = [dayGridPlugin, timeGridPlugin, interactionPlugin, rrulePlugin];

interface FullCalendarViewProps {
  events: any[];
  onDateClick: (info: { dateStr: string }) => void;
  onEventClick: (info: any) => void;
}

export default function FullCalendarView({
  events,
  onDateClick,
  onEventClick,
}: FullCalendarViewProps) {
  return (
    <FullCalendar
      plugins={PLUGINS}
      initialView="dayGridMonth"
      headerToolbar={{
        left: "prev,next today",
        center: "title",
        right: "dayGridMonth,timeGridWeek,timeGridDay",
      }}
      locale="id"
      timeZone="local"
      events={events}
      editable={false}
      selectable={true}
      selectMirror={true}
      dayMaxEvents={3}
      weekends={true}
      dateClick={onDateClick}
      eventClick={onEventClick}
      buttonText={{
        today: "Hari Ini",
        month: "Bulan",
        week: "Minggu",
        day: "Hari",
      }}
      eventDisplay="block"
      height="auto"
    />
  );
}
