import React from "react";
import { ThemeProvider } from "@/core/theme"; 
import RootNavigator from "./src/core/navigation/RootNavigator"; 
import { AuthProvider } from './src/core/context/AuthProvider';
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppKeyboardProvider } from "@/shared/components/KeyboardAware";

export default function App() {
    return (
        <SafeAreaProvider>
        <AppKeyboardProvider>
        <AuthProvider>
        <ThemeProvider>
                <RootNavigator />
        </ThemeProvider>
        </AuthProvider>
        </AppKeyboardProvider>
        </SafeAreaProvider>
    );
}