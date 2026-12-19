import React, { createContext, forwardRef, useContext, useEffect } from 'react';
import {
    KeyboardAwareScrollView,
    KeyboardProvider,
    type KeyboardAwareScrollViewProps,
    type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';

/**
 * App-wide keyboard handling.
 *
 * Android is always edge-to-edge on this SDK, and an edge-to-edge window is no longer
 * resized for the keyboard (`adjustResize` has no effect), in screens or in Modals.
 * React Native's KeyboardAvoidingView with `behavior="height"` / `undefined` therefore did
 * nothing on Android, and a plain ScrollView never brought the focused field into view
 * on iOS. Everything that shows text inputs goes through the pieces in this file instead,
 * which read the keyboard frame directly on both platforms, Modals included.
 */

/** Gap kept between the bottom of the focused field and the top of the keyboard. */
const FOCUSED_INPUT_GAP = 24;

/**
 * Mounted once at the root. The translucent flags keep the existing edge-to-edge layout
 * (screens already pad themselves with safe-area insets); without them the library would
 * add status- and navigation-bar margins around the whole app.
 */
export function AppKeyboardProvider({ children }: { children: React.ReactNode }) {
    return (
        <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
            {children}
        </KeyboardProvider>
    );
}

/**
 * Provided by SheetModal. A KeyboardAwareScroll inside a sheet calls it to say it makes
 * room for the keyboard itself, so the sheet doesn't also lift and count the keyboard twice.
 * Returns the matching release function.
 */
export const SheetKeyboardContext = createContext<(() => () => void) | null>(null);

/**
 * Drop-in ScrollView for anything with inputs: forms, form modals and sheets. It leaves
 * room for the keyboard and scrolls the focused field above it, including when focus
 * moves between fields. Also usable as a list's `renderScrollComponent` so results under
 * a search box stay reachable while the keyboard is open.
 */
export const KeyboardAwareScroll = forwardRef<KeyboardAwareScrollViewRef, KeyboardAwareScrollViewProps>(
    (props, ref) => {
        const claimSheetKeyboard = useContext(SheetKeyboardContext);
        useEffect(() => claimSheetKeyboard?.(), [claimSheetKeyboard]);

        return (
            <KeyboardAwareScrollView
                ref={ref}
                bottomOffset={FOCUSED_INPUT_GAP}
                keyboardShouldPersistTaps="handled"
                {...props}
            />
        );
    }
);
KeyboardAwareScroll.displayName = 'KeyboardAwareScroll';

/** For FlatList / SectionList: `renderScrollComponent={renderKeyboardAwareScroll}`. */
export const renderKeyboardAwareScroll = (props: KeyboardAwareScrollViewProps) => (
    <KeyboardAwareScroll {...props} />
);
