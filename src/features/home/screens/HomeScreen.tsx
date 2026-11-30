// src/screens/home/HomeScreen.tsx
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ScrollView,
    StatusBar,
    StyleSheet,
    ActivityIndicator,
    View,
    Text,
    TouchableOpacity,
    Linking,
    AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Bell, RefreshCw } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import * as Notifications from "expo-notifications";

import MessCard from "../components/MessCard";
import QRBottomSheet from "../components/QRBottomSheet";
import WeeklyMenuSheet from "../components/WeeklyMenuSheet";
import GreetingSection from "../components/GreetingSection";
import TimetableWidget from "../components/TimetableWidget";
import ServicesGrid from "../components/ServicesGrid";

import { useTheme } from "@core/theme";
import { useAuth } from "@/core/auth/useAuth";
import { registerPushDevice } from "@/features/notifications/services/pushRegistrationService";

import { useMessData } from "../hooks/useMessData";
import type { QRBottomSheetRef } from "../components/QRBottomSheet";
import type { WeeklyMenuSheetRef } from "../components/WeeklyMenuSheet";

const HomeScreen = () => {
    const qrSheetRef = useRef<QRBottomSheetRef>(null);
    const menuSheetRef = useRef<WeeklyMenuSheetRef>(null);
    const navigation = useNavigation<any>();
    const { user } = useAuth();
    const promptedForUser = useRef<string | null>(null);
    const [showEnableBanner, setShowEnableBanner] = useState(false);

    const { menuData, currentMeal, loading, error, manualRefresh } = useMessData();

    const theme = useTheme();
    const { colors } = theme;
    const styles = getStyles(theme);

    const refreshPermissionBanner = useCallback(async () => {
        try {
            const { status } = await Notifications.getPermissionsAsync();
            setShowEnableBanner(status !== "granted" && !!user?.email);
        } catch {
            /* ignore */
        }
    }, [user?.email]);

    // Instant OS permission dialog as soon as Home mounts after IITGN login.
    useEffect(() => {
        const email = user?.email;
        if (!email) {
            setShowEnableBanner(false);
            return;
        }
        if (promptedForUser.current === email) {
            void refreshPermissionBanner();
            return;
        }
        promptedForUser.current = email;

        void (async () => {
            const result = await registerPushDevice().catch((err) => {
                console.warn("Home: push registration / permission prompt failed:", err);
                return "denied" as const;
            });
            setShowEnableBanner(result === "denied");
        })();
    }, [user?.email, refreshPermissionBanner]);

    // If user enables notifications in system settings and returns, hide banner + re-register.
    useEffect(() => {
        const sub = AppState.addEventListener("change", (state) => {
            if (state !== "active" || !user?.email) return;
            void (async () => {
                const { status } = await Notifications.getPermissionsAsync();
                if (status === "granted") {
                    setShowEnableBanner(false);
                    void registerPushDevice().catch(() => undefined);
                } else {
                    setShowEnableBanner(true);
                }
            })();
        });
        return () => sub.remove();
    }, [user?.email]);

    const onEnableNotificationsPress = async () => {
        const current = await Notifications.getPermissionsAsync();
        if (current.status !== "granted" && current.canAskAgain) {
            const result = await registerPushDevice();
            setShowEnableBanner(result === "denied");
            return;
        }
        await Linking.openSettings();
    };

    return (
        <>
            <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />

            <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
                {loading && !menuData ? (
                    <View style={styles.centeredView}>
                        <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                ) : error && !menuData ? (
                    <View style={styles.centeredView}>
                        <Text style={styles.errTitle}>Connectivity Error</Text>
                        <Text style={styles.errSubtitle}>Could not resolve menu sync tracking files over IITGN infrastructure lanes.</Text>
                        <TouchableOpacity style={styles.retryBtn} onPress={manualRefresh}>
                            <RefreshCw size={16} color="white" />
                            <Text style={styles.retryText}>Retry Connection</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <ScrollView contentContainerStyle={styles.contentScroll} showsVerticalScrollIndicator={false}>
                        {showEnableBanner && (
                            <TouchableOpacity
                                style={styles.enableBanner}
                                onPress={onEnableNotificationsPress}
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                accessibilityLabel="Enable notifications"
                            >
                                <Bell size={22} color="#FFFFFF" />
                                <View style={styles.enableBannerTextWrap}>
                                    <Text style={styles.enableBannerTitle}>Enable notifications</Text>
                                    <Text style={styles.enableBannerBody}>
                                        One tap — get campus announcements and 10-min event reminders
                                    </Text>
                                </View>
                                <Text style={styles.enableBannerCta}>Enable</Text>
                            </TouchableOpacity>
                        )}

                        <GreetingSection onRefresh={manualRefresh} refreshing={loading} />

                        <MessCard
                            meal={currentMeal}
                            onShowQR={() => qrSheetRef.current?.expand()}
                            onShowMenu={() => menuSheetRef.current?.expand()}
                        />

                        <TimetableWidget />

                        <ServicesGrid />
                    </ScrollView>
                )}
                <QRBottomSheet ref={qrSheetRef} />
                <WeeklyMenuSheet ref={menuSheetRef} data={menuData} />
            </SafeAreaView>
        </>
    );
};

export default HomeScreen;

const getStyles = ({ colors, radius, spacing }: any) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.background,
        },
        contentScroll: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.md,
            paddingBottom: 120,
            gap: spacing.lg,
        },
        enableBanner: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            backgroundColor: colors.primary,
            borderRadius: radius.md,
            paddingHorizontal: 16,
            paddingVertical: 14,
        },
        enableBannerTextWrap: {
            flex: 1,
        },
        enableBannerTitle: {
            color: "#FFFFFF",
            fontWeight: "700",
            fontSize: 15,
        },
        enableBannerBody: {
            color: "rgba(255,255,255,0.9)",
            fontSize: 12,
            marginTop: 2,
            lineHeight: 16,
        },
        enableBannerCta: {
            color: "#FFFFFF",
            fontWeight: "800",
            fontSize: 14,
        },
        centeredView: {
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: spacing.xl,
            backgroundColor: colors.background,
        },
        errTitle: {
            fontSize: 18,
            fontWeight: "700",
            color: colors.text,
            marginBottom: 6,
        },
        errSubtitle: {
            fontSize: 14,
            color: colors.textSecondary,
            textAlign: "center",
            marginBottom: spacing.lg,
            lineHeight: 20,
        },
        retryBtn: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.primary,
            paddingHorizontal: spacing.lg,
            paddingVertical: 12,
            borderRadius: radius.md,
            gap: 8,
        },
        retryText: {
            color: "white",
            fontWeight: "600",
        },
    });