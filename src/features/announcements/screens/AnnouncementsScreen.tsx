import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Image,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { Megaphone } from 'lucide-react-native';

import { useTheme } from '@/core/theme';
import { formatBackendDateTime } from '@/core/api/backendTime';
import { resolveBackendAsset } from '@/core/api/apiClient';
import OfflineNotice from '@/shared/components/OfflineNotice';
import { notificationService } from '../../notifications/services/notificationService';
import { useAnnouncements } from '../hooks/useAnnouncements';
import type { RootStackParamList } from '@/core/navigation/types';

export default function AnnouncementsScreen() {
    const theme = useTheme();
    const { colors } = theme;
    const styles = getStyles(theme);
    const { announcements, loading, refreshing, error, usingCachedData, lastUpdatedAt, refresh } =
        useAnnouncements();
    const route = useRoute<RouteProp<RootStackParamList, 'Announcements'>>();
    const targetId = route.params?.announcementId;
    const scrollRef = useRef<ScrollView>(null);
    const cardOffsets = useRef<Record<string, number>>({});
    const [highlightedId, setHighlightedId] = useState<string | undefined>(undefined);
    const scrolledFor = useRef<string | undefined>(undefined);

    // Opened from a notification: bring that announcement into view once its card is laid out.
    const scrollToTarget = () => {
        if (!targetId || scrolledFor.current === targetId) return;
        const y = cardOffsets.current[targetId];
        if (y === undefined) return;
        scrolledFor.current = targetId;
        setHighlightedId(targetId);
        scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
    };
    // Also covers a second notification tapped while this screen is already open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(scrollToTarget, [targetId, announcements]);

    useEffect(() => {
        for (const announcement of announcements) {
            notificationService.markAsRead(`announcement-${announcement.id}`);
        }
    }, [announcements]);

    return (
        <>
            <StatusBar
                barStyle={theme.isDark ? 'light-content' : 'dark-content'}
                backgroundColor={colors.background}
            />
            <SafeAreaView style={styles.container} edges={["left", "right"]}>
                <ScrollView
                    ref={scrollRef}
                    contentContainerStyle={styles.content}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={refresh}
                            tintColor={colors.primary}
                        />
                    }
                >
                    <OfflineNotice visible={usingCachedData} lastUpdatedAt={lastUpdatedAt} />

                    {loading && announcements.length === 0 ? (
                        <View style={styles.centered}>
                            <ActivityIndicator size="large" color={colors.primary} />
                        </View>
                    ) : error ? (
                        <View style={styles.centered}>
                            <Text style={styles.errorText}>{error}</Text>
                            <Text style={styles.emptyHint}>Pull down to try again.</Text>
                        </View>
                    ) : announcements.length === 0 ? (
                        <View style={styles.centered}>
                            <Megaphone size={32} color={colors.textSecondary} />
                            <Text style={styles.emptyTitle}>No announcements</Text>
                            <Text style={styles.emptyHint}>
                                Notices from the student bodies will appear here.
                            </Text>
                        </View>
                    ) : (
                        announcements.map((announcement) => (
                            <View
                                key={announcement.id}
                                style={[
                                    styles.card,
                                    highlightedId === String(announcement.id) && styles.cardHighlighted,
                                ]}
                                onLayout={(e) => {
                                    cardOffsets.current[String(announcement.id)] = e.nativeEvent.layout.y;
                                    if (String(announcement.id) === targetId) scrollToTarget();
                                }}
                            >
                                {!!announcement.img_url && (
                                    <Image
                                        source={{ uri: resolveBackendAsset(announcement.img_url) }}
                                        style={styles.image}
                                        resizeMode="cover"
                                    />
                                )}

                                <View style={styles.cardHeader}>
                                    <Megaphone size={18} color={colors.primary} />
                                    <Text style={styles.cardTitle}>{announcement.title}</Text>
                                </View>

                                <Text style={styles.cardBody}>{announcement.description}</Text>

                                <Text style={styles.metaText}>
                                    {announcement.added_by_email}
                                    {!!formatBackendDateTime(announcement.added_on_timestamp) &&
                                        ` · ${formatBackendDateTime(announcement.added_on_timestamp)}`}
                                </Text>
                            </View>
                        ))
                    )}
                </ScrollView>
            </SafeAreaView>
        </>
    );
}

const getStyles = ({ colors, spacing, radius }: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    content: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: 120,
        gap: spacing.md,
    },
    centered: {
        paddingVertical: spacing.xxl,
        alignItems: 'center',
        gap: spacing.xs,
    },
    errorText: {
        color: colors.danger,
        fontWeight: '600',
        fontSize: 15,
    },
    emptyTitle: {
        color: colors.text,
        fontWeight: '700',
        fontSize: 15,
        marginTop: spacing.sm,
    },
    emptyHint: {
        color: colors.textSecondary,
        fontSize: 13,
        textAlign: 'center',
    },
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.lg,
        overflow: 'hidden',
    },
    cardHighlighted: {
        borderColor: colors.primary,
        borderWidth: 2,
    },
    image: {
        width: '100%',
        height: 160,
        borderRadius: radius.md,
        marginBottom: spacing.md,
        backgroundColor: colors.background,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginBottom: spacing.sm,
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: colors.text,
        flexShrink: 1,
    },
    cardBody: {
        color: colors.textSecondary,
        fontSize: 14,
        lineHeight: 20,
        marginBottom: spacing.sm,
    },
    metaText: {
        color: colors.textSecondary,
        fontSize: 12,
    },
});
