import { useFocusEffect } from '@react-navigation/native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/aurora/AuroraBackground';
import { GlassPanel } from '@/components/aurora/GlassPanel';
import { PrimaryButton } from '@/components/aurora/PrimaryButton';
import { BodyText, CaptionText, HeroText, MutedText, TitleText } from '@/components/aurora/ThemedText';
import { useAuth } from '@/context/AuthContext';
import { colors, radii, spacing } from '@/constants/theme';
import type { ProviderDetail, ReviewsPayload } from '@/lib/api';
import { providersApi } from '@/lib/api';

function formatReviewDate(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(
      new Date(iso)
    );
  } catch {
    return '';
  }
}

export default function ProviderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const [p, setP] = useState<ProviderDetail | null>(null);
  const [rev, setRev] = useState<ReviewsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [draftRating, setDraftRating] = useState(5);
  const [draftComment, setDraftComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const [detail, reviews] = await Promise.all([
        providersApi.get(String(id)),
        providersApi.reviews(String(id), token),
      ]);
      setP(detail);
      setRev(reviews);
      if (token) {
        const mine = await providersApi.myReview(token, String(id));
        if (mine.review) {
          setDraftRating(mine.review.rating);
          setDraftComment(mine.review.comment ?? '');
        } else {
          setDraftRating(5);
          setDraftComment('');
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load])
  );

  const submitReview = async () => {
    if (!token || !id) {
      router.push('/(auth)/login');
      return;
    }
    setSavingReview(true);
    try {
      await providersApi.submitReview(token, String(id), {
        rating: draftRating,
        comment: draftComment.trim() || undefined,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const [detail, reviews] = await Promise.all([
        providersApi.get(String(id)),
        providersApi.reviews(String(id), token),
      ]);
      setP(detail);
      setRev(reviews);
    } catch (e) {
      Alert.alert('Could not save review', e instanceof Error ? e.message : 'Try again');
    } finally {
      setSavingReview(false);
    }
  };

  const stats =
    rev && rev.reviewCount > 0
      ? { rating: rev.averageRating, count: rev.reviewCount }
      : p
        ? { rating: p.rating, count: p.reviewCount }
        : { rating: 0, count: 0 };

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <CaptionText style={styles.backText}>← Back</CaptionText>
        </Pressable>
        {loading && !p ? (
          <ActivityIndicator color={colors.accent} style={styles.loader} />
        ) : error && !p ? (
          <MutedText style={styles.pad}>{error}</MutedText>
        ) : p ? (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            <View style={styles.heroImgWrap}>
              <Image source={{ uri: p.imageUrl }} style={styles.heroImg} contentFit="cover" />
              <LinearGradient colors={['transparent', colors.bg]} style={styles.heroFade} />
            </View>
            <View style={styles.content}>
              <View style={styles.badgeRow}>
                <View style={[styles.dot, { backgroundColor: p.accentColor ?? colors.accent }]} />
                <CaptionText>{p.category}</CaptionText>
              </View>
              <HeroText style={styles.name}>{p.name}</HeroText>
              {p.tagline ? <TitleText style={styles.tag}>{p.tagline}</TitleText> : null}
              <BodyText style={styles.rating}>
                ★ {stats.rating.toFixed(1)} · {stats.count} reviews · {p.slotMinutes} min sessions
              </BodyText>
              <GlassPanel style={styles.bio}>
                <CaptionText>About</CaptionText>
                <BodyText style={styles.bioText}>{p.bio || 'This provider crafts focused sessions tailored to you.'}</BodyText>
              </GlassPanel>
              <PrimaryButton title="Pick a time" onPress={() => router.push(`/book/${p.id}`)} />

              <CaptionText style={styles.sectionLabel}>Reviews</CaptionText>
              {rev && rev.reviews.length > 0 ? (
                rev.reviews.map((r) => (
                  <GlassPanel key={r.id} style={styles.reviewCard}>
                    <View style={styles.reviewHead}>
                      <BodyText style={styles.reviewAuthor}>
                        {r.authorName}
                        {r.isYours ? ' · You' : ''}
                      </BodyText>
                      <CaptionText style={styles.reviewDate}>{formatReviewDate(r.createdAt)}</CaptionText>
                    </View>
                    <Text style={styles.reviewStars}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</Text>
                    {r.comment ? <BodyText style={styles.reviewBody}>{r.comment}</BodyText> : null}
                  </GlassPanel>
                ))
              ) : (
                <MutedText style={styles.noReviews}>No written reviews yet — be the first to share how it went.</MutedText>
              )}

              <CaptionText style={[styles.sectionLabel, styles.formLabel]}>Your review</CaptionText>
              {token ? (
                <GlassPanel style={styles.formCard}>
                  <CaptionText style={styles.rateLabel}>Rating</CaptionText>
                  <View style={styles.starRow}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Pressable
                        key={n}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setDraftRating(n);
                        }}
                        hitSlop={6}
                        style={styles.starHit}>
                        <Text style={[styles.starGlyph, n <= draftRating ? styles.starOn : styles.starOff]}>★</Text>
                      </Pressable>
                    ))}
                  </View>
                  <CaptionText style={[styles.rateLabel, styles.mt]}>Comment (optional)</CaptionText>
                  <TextInput
                    value={draftComment}
                    onChangeText={setDraftComment}
                    placeholder="Session vibe, outcomes, tips for others…"
                    placeholderTextColor={colors.textDim}
                    multiline
                    style={styles.commentInput}
                  />
                  <PrimaryButton
                    title={rev?.reviews.some((x) => x.isYours) ? 'Update review' : 'Post review'}
                    loading={savingReview}
                    onPress={submitReview}
                  />
                </GlassPanel>
              ) : (
                <GlassPanel style={styles.signInCard}>
                  <BodyText style={styles.signInText}>Sign in to rate this provider and help others choose.</BodyText>
                  <PrimaryButton title="Sign in" variant="ghost" onPress={() => router.push('/(auth)/login')} />
                </GlassPanel>
              )}
            </View>
            <View style={{ height: 48 }} />
          </ScrollView>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1 },
  back: { alignSelf: 'flex-start', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  backText: { color: colors.accent },
  loader: { marginTop: spacing.xl },
  pad: { paddingHorizontal: spacing.lg },
  scroll: { paddingBottom: spacing.xxl },
  heroImgWrap: { height: 280, marginHorizontal: -spacing.lg },
  heroImg: { ...StyleSheet.absoluteFillObject },
  heroFade: { ...StyleSheet.absoluteFillObject },
  content: { paddingHorizontal: spacing.lg, marginTop: -spacing.xl },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { fontFamily: 'Syne_700Bold', fontSize: 32, lineHeight: 36 },
  tag: { fontFamily: 'Syne_600SemiBold', marginTop: spacing.sm, color: colors.textMuted },
  rating: { marginTop: spacing.md, color: colors.textMuted, fontFamily: 'DMSans_500Medium' },
  bio: { marginTop: spacing.lg, marginBottom: spacing.lg, padding: spacing.lg },
  bioText: { marginTop: spacing.sm, color: colors.textMuted },
  sectionLabel: { marginTop: spacing.xl, marginBottom: spacing.sm, color: colors.textMuted },
  formLabel: { marginTop: spacing.lg },
  reviewCard: { padding: spacing.md, marginBottom: spacing.sm },
  reviewHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  reviewAuthor: { fontFamily: 'DMSans_700Bold', flex: 1, marginRight: spacing.sm },
  reviewDate: { color: colors.textDim },
  reviewStars: { fontSize: 14, color: colors.accent, letterSpacing: 2, marginBottom: 6 },
  reviewBody: { color: colors.textMuted },
  noReviews: { marginBottom: spacing.md },
  formCard: { padding: spacing.lg },
  rateLabel: { marginBottom: spacing.sm },
  mt: { marginTop: spacing.md },
  starRow: { flexDirection: 'row', gap: 4 },
  starHit: { paddingHorizontal: 4, paddingVertical: 2 },
  starGlyph: { fontSize: 32, lineHeight: 36 },
  starOn: { color: colors.accent },
  starOff: { color: colors.textDim },
  commentInput: {
    minHeight: 88,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    color: colors.text,
    textAlignVertical: 'top',
    marginBottom: spacing.lg,
    fontFamily: 'DMSans_400Regular',
  },
  signInCard: { padding: spacing.lg, gap: spacing.md },
  signInText: { color: colors.textMuted },
});
