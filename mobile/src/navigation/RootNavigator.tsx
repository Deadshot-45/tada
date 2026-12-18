import { ActivityIndicator, StyleSheet, View } from "react-native";
import { DarkTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { BookingDetailScreen } from "../screens/BookingDetailScreen";
import { CheckoutScreen } from "../screens/CheckoutScreen";
import { CinemaHallsScreen } from "../screens/CinemaHallsScreen";
import { EventBookingScreen } from "../screens/EventBookingScreen";
import { EventDetailScreen } from "../screens/EventDetailScreen";
import { EventsScreen } from "../screens/EventsScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { MyBookingsScreen } from "../screens/MyBookingsScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { colors } from "../theme/colors";
import { BlurView } from "expo-blur";
import type { AppStackParamList, MainTabParamList } from "./types";

const AppStack = createNativeStackNavigator<AppStackParamList>();
const MainTab = createBottomTabNavigator<MainTabParamList>();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.textPrimary,
    border: colors.border,
    primary: colors.primary,
  },
};

function MainTabs() {
  return (
    <MainTab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.textPrimary,
        sceneStyle: { backgroundColor: colors.background },
        animation: "shift",

        tabBarShowLabel: false,

        tabBarStyle: {
          position: "absolute",
          left: 16,
          right: 16,
          bottom: 14,
          height: 45,
          marginHorizontal: 30,

          backgroundColor: "transparent",
          borderRadius: 28,
          borderWidth: 1,
          borderColor: "rgba(255, 140, 40, 0.25)",
          borderTopWidth: 1,
          borderTopColor: "rgba(255, 140, 40, 0.25)",

          elevation: 0,
          shadowColor: "#FF7800",
          shadowOpacity: 0.15,
          shadowRadius: 14,
          shadowOffset: {
            width: 0,
            height: 4,
          },
        },

        tabBarBackground: () => (
          <BlurView
            intensity={85}
            tint="dark"
            style={{
              flex: 1,
              borderRadius: 28,
              overflow: "hidden",
              backgroundColor: "rgba(12, 12, 12, 0.65)",
            }}
          />
        ),

        tabBarActiveTintColor: "#FF8A00",
        tabBarInactiveTintColor: "#999999",

        tabBarItemStyle: {
          justifyContent: "center",
          alignItems: "center",
        },

        tabBarIcon: ({ focused, color }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "calendar-outline";

          if (route.name === "Events") {
            iconName = focused ? "calendar" : "calendar-outline";
          } else if (route.name === "MyBookings") {
            iconName = focused ? "ticket" : "ticket-outline";
          } else if (route.name === "Profile") {
            iconName = focused ? "person" : "person-outline";
          }

          return <Ionicons name={iconName} size={22} color={color} />;
        },
      })}
    >
      <MainTab.Screen
        name="Events"
        component={EventsScreen}
        options={{ title: "Tada Events" }}
      />

      <MainTab.Screen
        name="MyBookings"
        component={MyBookingsScreen}
        options={{ title: "My Bookings" }}
      />

      <MainTab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: "Profile" }}
      />
    </MainTab.Navigator>
  );
}

export function RootNavigator() {
  const { isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <AppStack.Navigator
        initialRouteName="MainTabs"
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          contentStyle: { backgroundColor: colors.background },
          animation: "fade_from_bottom",
          navigationBarColor: colors.background,
        }}
      >
        <AppStack.Screen
          name="MainTabs"
          component={MainTabs}
          options={{ headerShown: false }}
        />
        <AppStack.Screen
          name="EventDetail"
          component={EventDetailScreen}
          options={({ route }) => ({
            title: route.params.title ?? "Event Details",
          })}
        />
        <AppStack.Screen
          name="CinemaHalls"
          component={CinemaHallsScreen}
          options={({ route }) => ({
            title: route.params.title ?? "Select Cinema Hall",
          })}
        />
        <AppStack.Screen
          name="EventBooking"
          component={EventBookingScreen}
          options={({ route }) => ({
            title: route.params.title ?? "Book Tickets",
          })}
        />
        <AppStack.Screen
          name="Checkout"
          component={CheckoutScreen}
          options={{ title: "Checkout" }}
        />
        <AppStack.Screen
          name="BookingDetail"
          component={BookingDetailScreen}
          options={{ title: "Booking Details" }}
        />
        <AppStack.Screen
          name="Login"
          component={LoginScreen}
          options={{ presentation: "modal", title: "Sign In" }}
        />
        <AppStack.Screen
          name="Register"
          component={RegisterScreen}
          options={{ presentation: "modal", title: "Create Account" }}
        />
      </AppStack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
