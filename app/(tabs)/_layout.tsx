import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HapticTab } from "@/components/haptic-tab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Platform, View } from "react-native";
import { useColors } from "@/hooks/use-colors";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { Sidebar } from "@/components/Sidebar";

export default function TabLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useBreakpoint();
  const bottomPadding = Platform.OS === "web" ? 12 : Math.max(insets.bottom, 8);
  const tabBarHeight = 56 + bottomPadding;

  // On desktop web: hide tab bar (Sidebar handles navigation)
  const isDesktopWeb = Platform.OS === "web" && isDesktop;

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {/* Sidebar only on desktop web */}
      {isDesktopWeb && <Sidebar />}

      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            tabBarActiveTintColor: colors.primary,
            headerShown: false,
            tabBarButton: HapticTab,
            tabBarStyle: isDesktopWeb
              ? { display: "none" }
              : {
                  paddingTop: 8,
                  paddingBottom: bottomPadding,
                  height: tabBarHeight,
                  backgroundColor: colors.surface,
                  borderTopColor: colors.border,
                  borderTopWidth: 0.5,
                },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: "Dashboard",
              tabBarIcon: ({ color }) => (
                <IconSymbol size={26} name="house.fill" color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="devedores"
            options={{
              title: "Devedores",
              tabBarIcon: ({ color }) => (
                <IconSymbol size={26} name="person.2.fill" color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="relatorios"
            options={{
              title: "Relatórios",
              tabBarIcon: ({ color }) => (
                <IconSymbol size={26} name="chart.bar.fill" color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="auditoria"
            options={{
              title: "Auditoria",
              tabBarIcon: ({ color }) => (
                <IconSymbol size={26} name="list.bullet" color={color} />
              ),
            }}
          />
        </Tabs>
      </View>
    </View>
  );
}
