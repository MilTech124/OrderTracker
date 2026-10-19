import { Stack } from 'expo-router';
import { RoutesProvider } from '../../src/routes/RoutesContext.jsx';
import { useTheme } from '../../src/ui/ThemeContext.jsx';

export default function AppLayout() {
  const { colors } = useTheme();
  return (
    <RoutesProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }} />
    </RoutesProvider>
  );
}
