"use client";
import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  triggerId: string;
  title: string;
  titleId: string;
  label: string;
  describedBy?: string;
  children: ReactNode;
  onClose: () => void;
};
// The resized calendar may get its weekly controls from a new range request.
function restoreWeekFocus(calendar: Element, triggerId: string) {
  const selector = `button[data-calendar-event-id="${CSS.escape(triggerId)}"]`;
  const restore = () => {
    const active = document.activeElement;
    if (
      !calendar.isConnected ||
      (active &&
        active !== document.body &&
        active !== document.documentElement)
    )
      return true;

    const trigger = [
      ...calendar.querySelectorAll<HTMLButtonElement>(selector),
    ].find(
      (button) =>
        !button.matches(":disabled") &&
        !button.closest("[inert]") &&
        button.getClientRects().length > 0 &&
        getComputedStyle(button).visibility === "visible",
    );
    if (!trigger) return false;
    trigger.focus();
    return document.activeElement === trigger;
  };

  if (restore()) return;

  const pending = new AbortController();
  const cancel = () => pending.abort();
  const observer = new MutationObserver(() => {
    if (restore()) cancel();
  });
  const timeout = window.setTimeout(cancel, 3000);
  pending.signal.addEventListener(
    "abort",
    () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    },
    { once: true },
  );

  // Yield to the next interaction or focus change, including another modal.
  const options = { capture: true, signal: pending.signal };
  document.addEventListener("focusin", cancel, options);
  document.addEventListener("keydown", cancel, options);
  document.addEventListener("pointerdown", cancel, options);
  observer.observe(calendar, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "data-calendar-event-id",
      "class",
      "style",
      "hidden",
      "disabled",
      "inert",
    ],
  });
}

export function DetailsDialog({
  triggerId,
  title,
  titleId,
  label,
  describedBy,
  children,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    const previousFocus = document.activeElement as HTMLElement | null;
    const calendarRegion = previousFocus?.closest(".calendar-region");
    const weekCalendar = triggerId.startsWith("week:")
      ? element.closest(".calendar-region")
      : null;
    element.showModal();
    heading.current?.focus();
    return () => {
      element.close();
      if (weekCalendar) {
        restoreWeekFocus(weekCalendar, triggerId);
        return;
      }
      // FullCalendar may replace the opener during a responsive view change.
      const trigger =
        previousFocus?.isConnected &&
        (previousFocus.dataset.calendarEventId === triggerId ||
          previousFocus.dataset.canonicalEventId === triggerId)
          ? previousFocus
          : (calendarRegion?.querySelector<HTMLElement>(
              `[data-calendar-event-id="${CSS.escape(previousFocus?.dataset.calendarEventId ?? triggerId)}"]`,
            ) ??
            document.querySelector<HTMLElement>(
              `[data-calendar-event-id="${CSS.escape(triggerId)}"]`,
            ));
      trigger?.focus();
    };
  }, [triggerId]);
  return (
    <dialog
      ref={dialog}
      className="event-dialog"
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDownCapture={(key) => {
        if (key.key !== "Escape") return;
        key.preventDefault();
        key.stopPropagation();
        key.nativeEvent.stopImmediatePropagation();
        onClose();
      }}
      onKeyDown={(key) => {
        // Escape dismisses this modal, not FullCalendar's underlying popover.
        if (key.key === "Escape") {
          key.stopPropagation();
          return;
        }
        if (key.key !== "Tab") return;
        const controls = Array.from(
          key.currentTarget.querySelectorAll<HTMLElement>(
            "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
          ),
        );
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (!first) return;
        if (!controls.includes(document.activeElement as HTMLElement)) {
          key.preventDefault();
          (key.shiftKey ? last : first).focus();
        } else if (key.shiftKey && document.activeElement === first) {
          key.preventDefault();
          last.focus();
        } else if (!key.shiftKey && document.activeElement === last) {
          key.preventDefault();
          first.focus();
        }
      }}
      onCancel={(cancel) => {
        // Native dismissal restores focus before its queued close notification.
        // Clear React's selection now, so immediate reactivation is not a no-op.
        cancel.preventDefault();
        cancel.stopPropagation();
        onClose();
      }}
      onClose={(event) => {
        // Strict Mode can close/reopen during effect replay before the queued
        // close event arrives. That old notification must not dismiss the new dialog.
        if (!event.currentTarget.open) onClose();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < box.left ||
          e.clientX > box.right ||
          e.clientY < box.top ||
          e.clientY > box.bottom
        )
          onClose();
      }}
    >
      <div className="dialog-top">
        <span className="eyebrow">{label}</span>
        <button
          className="control"
          onClick={onClose}
          aria-label={`Close ${label.toLowerCase()}`}
        >
          Close ×
        </button>
      </div>
      <h2 id={titleId} ref={heading} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
