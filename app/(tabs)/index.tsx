import { useFocusEffect } from '@react-navigation/native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/aurora/AuroraBackground';
import { GlassPanel } from '@/components/aurora/GlassPanel';
import { BodyText, CaptionText, HeroText, MutedText, TitleText } from '@/components/aurora/ThemedText';
import { useAuth } from '@/context/AuthContext';
import { colors, radii, spacing } from '@/constants/theme';
import type { ProviderSummary } from '@/lib/api';
import { favoritesApi, providersApi } from '@/lib/api';

export default function DiscoverScreen() {
  const { token } = useAuth();
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const load = useCallback(async () => {
    const list = await providersApi.list();
    setProviders(list);
    if (token) {
      const { providerIds } = await favoritesApi.list(token);
      setFavoriteIds(new Set(providerIds));
    } else {
      setFavoriteIds(new Set());
      setFavoritesOnly(false);
    }
  }, [token]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await load();
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      void (async () => {
        try {
          const { providerIds } = await favoritesApi.list(token);
          setFavoriteIds(new Set(providerIds));
        } catch {
          /* keep local state */
        }
      })();
    }, [token])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const categories = useMemo(() => {
    const set = new Set(providers.map((p) => p.category));
    return Array.from(set).sort();
  }, [providers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return providers.filter((p) => {
      if (favoritesOnly && !favoriteIds.has(p.id)) return false;
      if (category && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.tagline ?? '').toLowerCase().includes(q)
      );
    });
  }, [providers, query, category, favoritesOnly, favoriteIds]);

  const toggleFavorite = async (providerId: string) => {
    if (!token) {
      router.push('/(auth)/login');
      return;
    }
    const was = favoriteIds.has(providerId);
    const prev = favoriteIds;
    const next = new Set(favoriteIds);
    if (was) next.delete(providerId);
    else next.add(providerId);
    setFavoriteIds(next);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      if (was) await favoritesApi.remove(token, providerId);
      else await favoritesApi.add(token, providerId);
    } catch {
      setFavoriteIds(prev);
      Alert.alert('Could not update favorites', 'Check your connection and try again.');
    }
  };

  const onFavoritesChipPress = () => {
    if (!token) {
      router.push('/(auth)/login');
      return;
    }
    setFavoritesOnly((v) => !v);
    void Haptics.selectionAsync();
  };

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          showsVerticalScrollIndicator={false}>
          <View style={styles.top}>
            <View style={styles.topRow}>
              <View style={styles.topTitles}>
                <CaptionText>Curated for you</CaptionText>
                <HeroText style={styles.heroFont}>Find your{'\n'}next session</HeroText>
              </View>
              <Pressable
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push('/(tabs)/profile');
                }}
                style={styles.profileBtn}
                accessibilityRole="button"
                accessibilityLabel="Profile">
                <FontAwesome name="user-circle" size={46} color={colors.accent} />
              </Pressable>
            </View>
          </View>

          <GlassPanel style={styles.searchCard}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search by name, vibe, or category"
              placeholderTextColor={colors.textDim}
              style={styles.searchInput}
            />
          </GlassPanel>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
            style={styles.chipsScroll}>
            <Pressable
              onPress={() => {
                setCategory(null);
                setFavoritesOnly(false);
              }}
              style={[styles.chip, !category && !favoritesOnly && styles.chipActive]}>
              <CaptionText style={[styles.chipText, !category && !favoritesOnly && styles.chipTextActive]}>All</CaptionText>
            </Pressable>
            <Pressable onPress={onFavoritesChipPress} style={[styles.chip, favoritesOnly && styles.chipActive]}>
              <CaptionText style={[styles.chipText, favoritesOnly && styles.chipTextActive]}>
                ♥ Favorites{token && favoriteIds.size > 0 ? ` (${favoriteIds.size})` : ''}
              </CaptionText>
            </Pressable>
            {categories.map((c) => (
              <Pressable
                key={c}
                onPress={() => {
                  setFavoritesOnly(false);
                  setCategory((prev) => (prev === c ? null : c));
                }}
                style={[styles.chip, category === c && styles.chipActive]}>
                <CaptionText style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</CaptionText>
              </Pressable>
            ))}
          </ScrollView>

          {loading ? (
            <ActivityIndicator style={styles.loader} color={colors.accent} />
          ) : filtered.length === 0 ? (
            <GlassPanel style={styles.empty}>
              <TitleText style={styles.emptyTitle}>
                {favoritesOnly ? 'No favorites here' : 'No matches'}
              </TitleText>
              <MutedText style={styles.emptySub}>
                {favoritesOnly
                  ? token
                    ? 'Tap the heart on a provider to save them, or turn off the Favorites filter.'
                    : 'Sign in to save providers you love.'
                  : 'Try another search or category.'}
              </MutedText>
            </GlassPanel>
          ) : (
            filtered.map((p, i) => (
              <View key={p.id} style={styles.cardPress}>
                <GlassPanel style={styles.providerCard}>
                  <View style={styles.row}>
                    <Pressable onPress={() => router.push(`/provider/${p.id}`)} style={styles.avatarPress}>
                      <View style={styles.avatarWrap}>
                        <Image source={{ uri: p.imageUrl }} style={styles.avatar} contentFit="cover" />
                        <LinearGradient
                          colors={['transparent', 'rgba(7,10,18,0.85)']}
                          style={StyleSheet.absoluteFill}
                        />
                      </View>
                    </Pressable>
                    <View style={styles.meta}>
                      <View style={styles.metaTop}>
                        <View style={styles.badgeRow}>
                          <View style={[styles.dot, { backgroundColor: p.accentColor ?? colors.accent }]} />
                          <CaptionText style={styles.badge}>{p.category}</CaptionText>
                        </View>
                        <Pressable
                          onPress={() => toggleFavorite(p.id)}
                          hitSlop={12}
                          style={styles.heartBtn}
                          accessibilityLabel={favoriteIds.has(p.id) ? 'Remove from favorites' : 'Add to favorites'}>
                          <FontAwesome
                            name={favoriteIds.has(p.id) ? 'heart' : 'heart-o'}
                            size={22}
                            color={favoriteIds.has(p.id) ? colors.coral : colors.textDim}
                          />
                        </Pressable>
                      </View>
                      <Pressable onPress={() => router.push(`/provider/${p.id}`)}>
                        <TitleText style={styles.nameFont}>{p.name}</TitleText>
                        {p.tagline ? <MutedText numberOfLines={2}>{p.tagline}</MutedText> : null}
                        <BodyText style={styles.rating}>
                          ★ {p.rating.toFixed(1)} · {p.reviewCount} reviews
                        </BodyText>
                      </Pressable>
                    </View>
                  </View>
                  <Pressable onPress={() => router.push(`/provider/${p.id}`)} style={styles.cardFooter}>
                    <CaptionText style={styles.footerHint}>
                      {i % 2 === 0 ? 'High match for evening slots' : 'Popular this week'}
                    </CaptionText>
                    <CaptionText style={styles.openProfile}>Open profile →</CaptionText>
                  </Pressable>
                </GlassPanel>
              </View>
            ))
          )}

          <View style={{ height: 100 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  top: { marginBottom: spacing.lg },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  topTitles: { flex: 1, minWidth: 0 },
  profileBtn: {
    padding: spacing.md,
    marginTop: spacing.xl,
    marginRight: -spacing.xs,
  },
  heroFont: { fontFamily: 'Syne_700Bold', marginTop: spacing.sm, marginBottom: spacing.sm },
  searchCard: { padding: 0, marginBottom: spacing.md },
  searchInput: {
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    color: colors.text,
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
  },
  chipsScroll: { marginBottom: spacing.lg, marginHorizontal: -spacing.lg },
  chipsRow: { paddingHorizontal: spacing.lg, gap: spacing.sm, flexDirection: 'row', alignItems: 'center' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(124,240,212,0.12)',
  },
  chipText: { color: colors.textMuted },
  chipTextActive: { color: colors.accent },
  loader: { marginTop: spacing.xl },
  empty: { padding: spacing.lg, marginTop: spacing.sm },
  emptyTitle: { fontFamily: 'Syne_600SemiBold', marginBottom: spacing.sm },
  emptySub: {},
  cardPress: { marginBottom: spacing.md },
  providerCard: { padding: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  avatarPress: {},
  avatarWrap: {
    width: 96,
    height: 120,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: { width: '100%', height: '100%' },
  meta: { flex: 1, justifyContent: 'center' },
  metaTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: 4,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexShrink: 1 },
  heartBtn: { padding: 4, marginTop: -2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  badge: { color: colors.textMuted },
  nameFont: { fontFamily: 'Syne_600SemiBold', marginBottom: 4 },
  rating: { marginTop: 8, color: colors.textMuted, fontFamily: 'DMSans_500Medium' },
  cardFooter: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerHint: { color: colors.textDim, flex: 1, marginRight: spacing.sm },
  openProfile: { color: colors.accent },
});
