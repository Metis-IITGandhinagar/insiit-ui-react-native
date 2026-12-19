import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TextInput, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { renderKeyboardAwareScroll } from '@/shared/components/KeyboardAware';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Check, Plus } from 'lucide-react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/core/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { timetableService } from '../services/timetableService';

export default function CourseSearchScreen() {
    const navigation = useNavigation();
    const theme = useTheme();
    const { colors, spacing } = theme;
    const styles = getStyles(theme);

    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [allCourses, setAllCourses] = useState<string[]>([]);
    const [selectedCourses, setSelectedCourses] = useState<Set<string>>(new Set());

    useEffect(() => {
        const initializeData = async () => {
            try {
                // Fetch saved selections
                const saved = await AsyncStorage.getItem('@selected_courses');
                if (saved) {
                    setSelectedCourses(new Set(JSON.parse(saved)));
                }

                // Fetch all available courses
                const courses = await timetableService.getAllCourses();
                setAllCourses(courses);
            } catch (error) {
                Alert.alert("Error", "Could not load courses from the server.");
            } finally {
                setLoading(false);
            }
        };
        initializeData();
    }, []);

    const filteredCourses = useMemo(() => {
        const matching = !search.trim()
            ? allCourses
            : allCourses.filter(course =>
                  course.toLowerCase().includes(search.toLowerCase())
              );

        // Selected courses float to the top so your picks stay visible instead of
        // scattering through a catalogue of hundreds. Partitioning rather than sorting
        // keeps the catalogue order intact within each group.
        const selected = matching.filter(course => selectedCourses.has(course));
        const unselected = matching.filter(course => !selectedCourses.has(course));

        return [...selected, ...unselected];
    }, [search, allCourses, selectedCourses]);

    const toggleCourse = (courseCode: string) => {
        setSelectedCourses(prev => {
            const newSet = new Set(prev);
            if (newSet.has(courseCode)) {
                newSet.delete(courseCode);
            } else {
                newSet.add(courseCode);
            }
            return newSet;
        });
    };

    const handleSave = async () => {
        const coursesArray = Array.from(selectedCourses);
        setSaving(true);

        try {
            await AsyncStorage.setItem('@selected_courses', JSON.stringify(coursesArray));

            navigation.goBack();

            if (coursesArray.length > 0) {
                timetableService.getTimetable(coursesArray).catch(err => {
                    console.error("Background timetable update failed:", err);
                });
            }
        } catch (error) {
            Alert.alert('Error', "Couldn't save your selection.");
        } finally {
            setSaving(false);
        }
    };

    const renderItem = ({ item }: { item: string }) => {
        const isSelected = selectedCourses.has(item);

        return (
            <TouchableOpacity
                style={[styles.courseRow, isSelected && styles.courseRowSelected]}
                onPress={() => toggleCourse(item)}
                activeOpacity={0.7}
            >
                <View style={styles.courseTextContainer}>
                    <Text
                        style={[styles.courseCode, isSelected && { color: colors.primary }]}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                    >
                        {item}
                    </Text>
                </View>

                <View style={[styles.checkbox, isSelected && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                    {isSelected ? <Check size={14} color="#FFF" /> : <Plus size={14} color="#999" />}
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={["left", "right"]}>
            <View style={styles.header}>
                <View style={styles.searchBarContainer}>
                    <Ionicons
                        name="search"
                        size={20}
                        color={colors.text}
                        style={styles.searchIcon}
                    />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search courses (e.g., ES 101)..."
                        placeholderTextColor={colors.text}
                        value={search}
                        onChangeText={setSearch}
                        autoCorrect={false}
                        returnKeyType="search"
                        autoFocus
                    />
                    {search.length > 0 && (
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => setSearch("")}
                        >
                            <Ionicons
                                name="close-circle"
                                size={20}
                                color={colors.text}
                            />
                        </TouchableOpacity>
                    )}
                </View>
                <TouchableOpacity onPress={handleSave} style={styles.saveButton} disabled={saving}>
                    <Text style={styles.saveText}>{saving ? 'Saving...' : 'Done'}</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.selectedCountBar}>
                <Text style={styles.selectedCountText}>
                    {selectedCourses.size} {selectedCourses.size === 1 ? 'course' : 'courses'} selected
                </Text>
            </View>

            <FlatList
                data={filteredCourses}
                renderScrollComponent={renderKeyboardAwareScroll}
                keyExtractor={(item, index) => `${item}-${index}`}
                contentContainerStyle={styles.listContent}
                initialNumToRender={20}
                windowSize={5}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        {loading ? (
                            <ActivityIndicator size="large" color={colors.primary} />
                        ) : (
                            <Text style={styles.emptyText}>No courses match : {search}</Text>
                        )}
                    </View>
                }
                renderItem={renderItem}
            />
        </SafeAreaView>
    );
}

const getStyles = ({ colors, spacing, radius, typography, shadows }: any) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
        flexDirection: 'row',
        padding: spacing.md,
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: '#EEE',
        gap: spacing.md,
    },
    searchBarContainer: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        height: 56,
        paddingHorizontal: spacing.md,
        ...(shadows?.card || {}),
    },
    searchIcon: {
        marginRight: 10,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: colors.text,
    },
    saveButton: {
        paddingVertical: 8,
    },
    saveText: { color: colors.primary, fontSize: 16, fontWeight: '700' },
    selectedCountBar: { backgroundColor: colors.primary + '15', padding: 10, alignItems: 'center' },
    selectedCountText: { color: colors.primary, fontWeight: '600', fontSize: 13 },
    listContent: { padding: spacing.md, paddingBottom: 100 },
    emptyState: { alignItems: 'center', marginTop: 40 },
    emptyText: { color: '#999', fontSize: 16 },
    courseRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 16,
        paddingHorizontal: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0'
    },
    courseRowSelected: {
        backgroundColor: colors.primary + '05',
        borderRadius: 8
    },
    courseTextContainer: {
        flex: 1,
        marginRight: 12,
    },
    courseCode: {
        ...typography.h3,
        color: colors.text,
        flexShrink: 1,
    },
    checkbox: {
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: '#DDD',
        justifyContent: 'center',
        alignItems: 'center'
    }
});