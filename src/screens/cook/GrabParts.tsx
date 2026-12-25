// Recipe from a link (Stage 38): the pieces of the screen. The site badges
// (they pop in, and the one a pasted link is from lights up), the orb that
// spins while a link is read with its steps ticking off, the protein number
// that bumps as power-ups go on, the power-up chips, the ingredients (power-ups
// glow), and the creator's credit. Still with Reduce Motion.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { hostLabel, type IngredientLine, type LinkPowerUp, type LinkSite, parseLink, type RecipeSource } from '@core/recipeLink.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { loopOf } from '@/components/loopOf.ts';
import { PlateView } from '@/components/Material.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy } from '@/copy/en-US.ts';
import { openOriginal } from '@/cook/recipeLink.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { perLook } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export const SITE_ICON: Record<LinkSite, IconName> = {
  tiktok: 'logo-tiktok',
  instagram: 'logo-instagram',
  youtube: 'logo-youtube',
  pinterest: 'logo-pinterest',
  web: 'globe-outline',
};

/** The badges shown: Pinterest and every other site light up "Any site". */
const BADGES: readonly LinkSite[] = ['tiktok', 'instagram', 'youtube', 'web'];
const TINTS = perLook(() => [color.protein, color.gold, color.energy, color.swap] as const);

function SiteBadge({ site, index, lit, dim }: { site: LinkSite; index: number; lit: boolean; dim: boolean }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [glow] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduceMotion) return;
    const spring = Animated.spring(pop, { toValue: 1, delay: index * duration.grabSiteStagger, friction: 5, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [pop, index, reduceMotion]);
  useEffect(() => {
    if (reduceMotion) return;
    const spring = Animated.spring(glow, { toValue: lit ? size.grabLitScale : 1, friction: 4, tension: 160, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [glow, lit, reduceMotion]);
  const tint = TINTS()[index % TINTS().length];
  return (
    <Animated.View
      testID={`grab-site-${site}`}
      accessibilityState={{ selected: lit }}
      style={[
        styles.site,
        { opacity: dim ? opacity.muted : opacity.full },
        { transform: [{ scale: Animated.multiply(pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }), glow) }] },
      ]}
    >
      {lit ? (
        <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.siteDisc}>
          <Icon name={SITE_ICON[site]} tint={color.onPrimary} />
        </LinearGradient>
      ) : (
        <View style={[styles.siteDisc, { borderColor: tint }]}>
          <Icon name={SITE_ICON[site]} tint={tint} />
        </View>
      )}
      <AppText variant="caption" weight="semibold" tone={lit ? 'protein' : 'muted'} align="center" numberOfLines={1}>
        {copy.grab.sites[site]}
      </AppText>
    </Animated.View>
  );
}

/** TikTok, Instagram, YouTube and any site; the one a link is from lights up. */
export function SiteBadges({ lit }: { lit: LinkSite | null }) {
  const shown = lit === 'pinterest' ? 'web' : lit;
  return (
    <View style={styles.sites} testID="grab-sites">
      {BADGES.map((s, i) => (
        <SiteBadge key={s} site={s} index={i} lit={shown === s} dim={shown !== null && shown !== s} />
      ))}
    </View>
  );
}

/** A spinning ring of sparks round the link while it's read, and the steps ticking off below. */
export function GrabbingOrb({ done }: { done: boolean }) {
  const reduceMotion = useReduceMotion();
  const [spin] = useState(() => new Animated.Value(0));
  const [step, setStep] = useState(0);
  const last = copy.grab.reading.length - 1;
  useEffect(() => {
    if (reduceMotion) return;
    const loop = loopOf(Animated.timing(spin, { toValue: 1, duration: duration.grabSpin, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin, reduceMotion]);
  useEffect(() => {
    // The last step waits for the answer.
    const timer = setInterval(() => setStep((n) => Math.min(last, n + 1)), duration.grabStep);
    return () => clearInterval(timer);
  }, [last]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const sparks = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <View style={styles.grabbing} testID="grab-reading">
      <View style={styles.orbBox}>
        <Animated.View style={[styles.orbRing, { transform: [{ rotate }] }]}>
          {sparks.map((i) => (
            <View
              key={i}
              style={[
                styles.spark,
                { backgroundColor: TINTS()[i % TINTS().length], transform: [{ rotate: `${i * 45}deg` }, { translateY: -(size.grabOrbRing / 2) + spacing.xs }] },
              ]}
            />
          ))}
        </Animated.View>
        <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.orb}>
          <Icon name={done ? 'checkmark' : 'link'} tint={color.onPrimary} big />
        </LinearGradient>
      </View>
      <View style={styles.steps} accessibilityLiveRegion="polite">
        {copy.grab.reading.map((line, i) => {
          const ticked = done || i < step;
          const now = !done && i === step;
          return (
            <View key={line} style={[styles.stepRow, !ticked && !now && styles.stepLater]} testID={`grab-step-${i}`}>
              <Icon name={ticked ? 'checkmark-circle' : now ? 'ellipse' : 'ellipse-outline'} tint={ticked ? color.protein : now ? color.gold : color.textMuted} small />
              <AppText variant={now ? 'bodyLarge' : 'body'} weight={now || ticked ? 'bold' : 'regular'} tone={ticked ? 'protein' : now ? 'default' : 'muted'}>
                {line}
              </AppText>
            </View>
          );
        })}
        {done ? (
          <AppText variant="title" weight="bold" tone="gold" align="center" testID="grab-got-it">
            {copy.grab.readingDone}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

/** The protein in a serving, big, bumping up each time a power-up goes on. */
export function ProteinHero({ proteinG, from, packed, added }: { proteinG: number; from: number; packed: boolean; added: number }) {
  const reduceMotion = useReduceMotion();
  const [bump] = useState(() => new Animated.Value(1));
  const last = useRef(proteinG);
  useEffect(() => {
    if (proteinG === last.current) return;
    const grew = proteinG > last.current;
    last.current = proteinG;
    if (reduceMotion || !grew) return;
    bump.setValue(size.grabBumpScale);
    const spring = Animated.spring(bump, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [proteinG, bump, reduceMotion]);
  return (
    <PlateView colors={gradient.protein} style={styles.hero}>
      <Animated.View style={{ transform: [{ scale: bump }] }}>
        <RollingNumber value={proteinG} from={from} format={(n) => copy.grab.proteinBig(n)} variant="display" weight="bold" tone="onPrimary" testID="grab-protein" />
      </Animated.View>
      <View style={styles.heroText}>
        <AppText weight="semibold" tone="onPrimary">
          {copy.grab.perServing}
        </AppText>
        {added > 0 ? (
          <AppText variant="small" weight="semibold" tone="onPrimary" testID="grab-protein-added">
            {copy.grab.powerAdded(added)}
          </AppText>
        ) : null}
        {packed ? (
          <View style={styles.packed} testID="grab-packed">
            <Icon name="trophy" tint={color.gold} small />
            <AppText variant="caption" weight="semibold" tone="gold">
              {copy.grab.packed}
            </AppText>
          </View>
        ) : null}
      </View>
    </PlateView>
  );
}

/** Power-up chips: each adds protein to a serving. */
export function PowerChips({ ups, on, onToggle }: { ups: readonly LinkPowerUp[]; on: readonly string[]; onToggle: (key: string) => void }) {
  return (
    <View style={styles.ups}>
      {ups.map((u, i) => {
        const active = on.includes(u.key);
        return (
          <Pressable
            key={u.key}
            testID={`grab-up-${i}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: active }}
            accessibilityLabel={copy.grab.powerUp(u.name, u.proteinG)}
            hitSlop={size.hitSlop}
            onPress={() => {
              playHaptic(active ? 'select' : 'stepDone');
              onToggle(u.key);
            }}
            style={({ pressed }) => [styles.up, active && styles.upOn, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name={active ? 'flash' : 'add'} tint={active ? color.onPrimary : color.protein} small />
            <AppText variant="small" weight="semibold" tone={active ? 'onPrimary' : 'protein'}>
              {copy.grab.powerUp(u.name, u.proteinG)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The ingredients; the ones a power-up swapped in or added glow. */
export function IngredientRows({ lines }: { lines: readonly IngredientLine[] }) {
  return (
    <View style={styles.lines} testID="grab-ingredients">
      {lines.map((l, i) => (
        <View key={`${i}-${l.text}`} style={[styles.line, l.powered && styles.linePowered]} testID={l.powered ? `grab-line-powered-${i}` : `grab-line-${i}`}>
          <Icon name={l.powered ? 'flash' : 'ellipse'} tint={l.powered ? color.protein : color.textMuted} small />
          <AppText variant="small" weight={l.powered ? 'bold' : 'regular'} tone={l.powered ? 'protein' : 'default'} style={styles.flex}>
            {l.text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** "From Chef Maya on TikTok": the creator's credit, opening the original. */
export function SourceRow({ source, testID }: { source: RecipeSource; testID: string }) {
  const site = source.site === 'web' ? hostLabel(parseLink(source.url)?.host ?? '') : copy.grab.siteNames[source.site];
  const label = source.author ? copy.grab.fromAuthor(source.author, site) : copy.grab.fromSite(site);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="link"
      accessibilityLabel={`${label}. ${copy.grab.openOriginal}`}
      hitSlop={size.hitSlop}
      onPress={() => openOriginal(source.url)}
      style={({ pressed }) => [styles.source, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name={SITE_ICON[source.site]} tint={color.swap} small />
      <AppText variant="small" weight="semibold" tone="swap" numberOfLines={1} style={styles.flexShrink}>
        {label}
      </AppText>
      <Icon name="open-outline" tint={color.swap} small />
    </Pressable>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  sites: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  site: { flex: 1, alignItems: 'center', gap: spacing.xs },
  siteDisc: {
    width: size.grabSite,
    height: size.grabSite,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.borderWidth,
    borderColor: color.protein,
    backgroundColor: color.surfaceRaised,
  },
  grabbing: { alignItems: 'center', gap: spacing.xl },
  orbBox: { width: size.grabOrbRing, height: size.grabOrbRing, alignItems: 'center', justifyContent: 'center' },
  orbRing: { position: 'absolute', width: size.grabOrbRing, height: size.grabOrbRing, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', width: size.grabSpark, height: size.grabSpark, borderRadius: radius.pill },
  orb: { width: size.grabOrb, height: size.grabOrb, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  steps: { alignSelf: 'stretch', gap: spacing.sm },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepLater: { opacity: opacity.muted },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.xl },
  heroText: { flex: 1, gap: spacing.xxs },
  packed: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: color.background,
  },
  ups: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  up: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.protein,
  },
  upOn: { backgroundColor: color.chosen },
  lines: { gap: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxs, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  linePowered: { backgroundColor: color.proteinSoft },
  source: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', maxWidth: '100%' },
}));
