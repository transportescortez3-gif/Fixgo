package com.fixxer.app;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class ServiceRequestAlertPolicyTest {

    @Test
    public void unlockedBackgroundRequestUsesSystemNotification() {
        assertEquals(
                ServiceRequestAlertPolicy.Presentation.NOTIFICATION,
                ServiceRequestAlertPolicy.presentation(90_000L, 30_000L, false, false));
    }

    @Test
    public void lockedScreenKeepsItsExistingPresentation() {
        assertEquals(
                ServiceRequestAlertPolicy.Presentation.LOCKED,
                ServiceRequestAlertPolicy.presentation(90_000L, 30_000L, false, true));
    }

    @Test
    public void foregroundKeepsTheInAppCardWithoutNativeNotification() {
        assertEquals(
                ServiceRequestAlertPolicy.Presentation.FOREGROUND,
                ServiceRequestAlertPolicy.presentation(90_000L, 30_000L, true, false));
    }

    @Test
    public void secondMinuteUsesTheQuietTrayNotification() {
        assertEquals(
                ServiceRequestAlertPolicy.Presentation.QUIET,
                ServiceRequestAlertPolicy.presentation(30_000L, 0L, false, false));
    }

    @Test
    public void expiredRequestIsNotPresented() {
        assertEquals(
                ServiceRequestAlertPolicy.Presentation.NONE,
                ServiceRequestAlertPolicy.presentation(0L, 0L, false, false));
    }
}
