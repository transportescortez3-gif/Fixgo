package com.fixxer.app;

/** Pure policy shared with host-side regression tests (no Android dependencies). */
public final class ServiceRequestAlertPolicy {
    private ServiceRequestAlertPolicy() {}

    public enum Presentation { NONE, FOREGROUND, QUIET, LOCKED, NOTIFICATION }

    public static Presentation presentation(
            long remaining, long modalRemaining, boolean foreground, boolean locked) {
        if (remaining <= 0L) return Presentation.NONE;
        if (foreground) return Presentation.FOREGROUND;
        if (modalRemaining <= 0L) return Presentation.QUIET;
        if (locked) return Presentation.LOCKED;
        return Presentation.NOTIFICATION;
    }

    public static String budget(String phase, String value) {
        if (!"promax".equals(phase) || value == null || value.trim().isEmpty()) return "";
        // Keep the real value, not a fabricated amount or a truncated price.
        return value.trim().replace('\n', ' ').replace('\r', ' ');
    }
}
