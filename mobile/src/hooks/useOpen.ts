import { useNavigation, useRouter, type Href } from 'expo-router';

/** Opens a screen once: the second tap of a double tap comes when the new screen is already in front. */
export function useOpen(): (href: Href) => void {
  const router = useRouter();
  const navigation = useNavigation();
  return (href) => { if (navigation.isFocused()) router.push(href); };
}
