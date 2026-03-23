import { useWindowDimensions } from 'react-native';

export function useBreakpoint() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const isWide = width >= 1200;
  return { isDesktop, isWide, width };
}
