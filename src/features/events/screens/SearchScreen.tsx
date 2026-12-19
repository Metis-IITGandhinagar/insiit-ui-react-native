import React, { useEffect, useMemo, useState } from "react";
import { FlatList, StatusBar, StyleSheet, Text, View, RefreshControl, Alert, TouchableOpacity } from "react-native";
import { renderKeyboardAwareScroll } from '@/shared/components/KeyboardAware';
import { SafeAreaView } from "react-native-safe-area-context";

import SearchBar from "../components/SearchBar";
import EventCard from "../components/EventCard";
import EventDetailModal from "../components/EventDetailModal";
import AddEventModal from "../components/AddEventModal";

import OfflineNotice from "@/shared/components/OfflineNotice";
import ScreenHeader from "@/shared/components/ScreenHeader";
import { useEventData } from "../hooks/useEventData";
import { eventService } from "../services/eventService";
import { Event } from "../services/searchTypes";
import { useTheme } from "@core/theme";
import { useAuth } from "@core/auth/useAuth";
import { consumePendingPushEvent } from "@/features/notifications/services/pushRegistrationService";

export default function SearchScreen() {
    const [search, setSearch] = useState("");
    const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
    const [modalVisible, setModalVisible] = useState(false);
    const [addModalVisible, setAddModalVisible] = useState(false);
    // Non-null while the form is open for an edit; null means "new event".
    const [editingEvent, setEditingEvent] = useState<Event | null>(null);

    const theme = useTheme();
    const { colors, spacing } = theme;
    const styles = getStyles(theme);

    const { user } = useAuth();
    const { eventsList, loading, refreshing, usingCachedData, lastUpdatedAt, refreshEvents } =
        useEventData();

    useEffect(() => {
        if (loading) return;
        const pendingId = consumePendingPushEvent();
        if (!pendingId) return;
        const event = eventsList.find((item) => item.id === pendingId);
        if (event) {
            setSelectedEvent(event);
            setModalVisible(true);
        } else {
            Alert.alert('Event unavailable', 'This event may have been removed or is no longer available.');
        }
    }, [eventsList, loading]);

    const filteredEvents = useMemo(() => {
        if (!search.trim()) return eventsList;
        return eventsList.filter((event) =>
            event.title.toLowerCase().includes(search.toLowerCase())
        );
    }, [search, eventsList]);

    const handleOpenDetail = (event: Event) => {
        setSelectedEvent(event);
        setModalVisible(true);
    };

    const handleDeleteEvent = (event: Event) => {
        Alert.alert(
            "Delete Event",
            `Remove "${event.title}" from campus feed?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await eventService.deleteEvent(event.id);
                            refreshEvents();
                        } catch {
                            Alert.alert(
                                "Error",
                                "You can only delete events that you created."
                            );
                        }
                    },
                },
            ]
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
            <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />

            <View style={styles.content}>
                <View style={styles.header}>
                    <ScreenHeader
                        title="Events"
                        subtitle="What's happening on campus"
                        right={
                            // Any authenticated user may add an event.
                            user ? (
                                <TouchableOpacity
                                    style={[styles.addButton, { backgroundColor: colors.primary }]}
                                    onPress={() => {
                                        setEditingEvent(null);
                                        setAddModalVisible(true);
                                    }}
                                >
                                    <Text style={styles.addButtonText}>+ Add</Text>
                                </TouchableOpacity>
                            ) : null
                        }
                    />

                    <View style={styles.searchWrap}>
                        <SearchBar value={search} onChangeText={setSearch} />
                    </View>

                    <Text style={styles.heading}>
                        {search.length === 0
                            ? `Upcoming (${filteredEvents.length})`
                            : `Results (${filteredEvents.length})`}
                    </Text>
                </View>

                <FlatList
                    data={filteredEvents}
                    renderScrollComponent={renderKeyboardAwareScroll}
                    keyExtractor={(item) => item.id}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.listContent}
                    ListHeaderComponent={
                        <OfflineNotice visible={usingCachedData} lastUpdatedAt={lastUpdatedAt} />
                    }
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={refreshEvents}
                            colors={[colors.primary]}
                            tintColor={colors.primary}
                        />
                    }
                    renderItem={({ item }) => {
                        const isAuthor = !!user?.email && user.email === item.addedByEmail;

                        return (
                            <EventCard
                                event={item}
                                onPress={() => handleOpenDetail(item)}
                                onBookmark={() => { }}
                                onEdit={isAuthor ? () => {
                                    setEditingEvent(item);
                                    setAddModalVisible(true);
                                } : undefined}
                                onDelete={isAuthor ? () => handleDeleteEvent(item) : undefined}
                            />
                        );
                    }}
                />
            </View>

            <EventDetailModal visible={modalVisible} event={selectedEvent} onClose={() => setModalVisible(false)} />

            <AddEventModal
                visible={addModalVisible}
                event={editingEvent}
                onClose={() => {
                    setAddModalVisible(false);
                    setEditingEvent(null);
                }}
                onSuccess={() => {
                    setAddModalVisible(false);
                    setEditingEvent(null);
                    refreshEvents();
                }}
            />
        </SafeAreaView>
    );
}

const getStyles = ({ colors, spacing, typography }: any) =>
    StyleSheet.create({
        container: { flex: 1, backgroundColor: colors.background },
        content: { flex: 1 },
        // No paddingTop: ScreenHeader owns the gap below the safe-area inset so every
        // tab starts at the same height.
        header: { backgroundColor: colors.background, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
        searchWrap: { marginTop: spacing.lg },
        listContent: { paddingHorizontal: spacing.lg, paddingBottom: 120 },
        heading: { ...typography.h3, color: colors.textSecondary, marginTop: spacing.lg },
        addButton: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
        addButtonText: { color: '#FFF', fontWeight: 'bold' }
    });
