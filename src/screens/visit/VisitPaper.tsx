// Better help 4: the page for her doctor, on the screen, exactly as it prints.
// White paper with the food report's gold band; her words first, then her
// questions, then the days she noted. `large` is the one she hands over.

import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import type { PageRow, PageSection, VisitPage } from '@/visit/visitPage.ts';

function Row({ row, last, large }: { row: PageRow; last: boolean; large: boolean }) {
  const text = large ? 'body' : 'small';
  return (
    <View style={[styles.row, last ? styles.rowLast : null]} testID={`visit-row-${row.key}`} accessible>
      <View style={styles.rowTop}>
        <AppText variant={text} style={[styles.ink, styles.label]}>
          {row.label}
        </AppText>
        {row.value ? (
          <AppText variant={text} weight="semibold" align="right" style={[styles.ink, styles.value]}>
            {row.value}
          </AppText>
        ) : null}
      </View>
      {row.notes.map((note) => (
        <AppText key={note} variant={large ? 'small' : 'caption'} style={styles.soft}>
          {note}
        </AppText>
      ))}
    </View>
  );
}

function Part({ part, large }: { part: PageSection; large: boolean }) {
  const text = large ? 'body' : 'small';
  return (
    <View style={styles.part} testID={`visit-page-${part.key}`}>
      <View>
        <AppText variant={large ? 'bodyLarge' : 'body'} weight="semibold" accessibilityRole="header" style={styles.accent}>
          {part.title}
        </AppText>
        {part.line ? (
          <AppText variant={large ? 'small' : 'caption'} style={styles.soft}>
            {part.line}
          </AppText>
        ) : null}
      </View>
      {part.text ? (
        <AppText variant={part.key === 'main' ? 'bodyLarge' : text} weight={part.key === 'main' ? 'semibold' : 'regular'} style={styles.ink}>
          {part.text}
        </AppText>
      ) : null}
      {part.list.map((line, i) => (
        <View key={line} style={styles.item} testID={`visit-page-question-${i}`}>
          <AppText variant={text} weight="semibold" style={[styles.accent, styles.number]}>
            {`${i + 1}.`}
          </AppText>
          <AppText variant={text} style={[styles.ink, styles.flex]}>
            {line}
          </AppText>
        </View>
      ))}
      {part.rows.length > 0 ? (
        <View>
          {part.rows.map((row, i) => (
            <Row key={row.key} row={row} last={i === part.rows.length - 1} large={large} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function VisitPaper({ page, large = false }: { page: VisitPage; large?: boolean }) {
  return (
    <View style={styles.paper} testID="visit-paper" accessibilityLanguage={page.language}>
      <LinearGradient colors={gradient.printBand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.band} />
      <View>
        <AppText variant="title" weight="semibold" accessibilityRole="header" style={styles.ink} testID="visit-paper-title">
          {page.title}
        </AppText>
        {page.name ? (
          <AppText weight="semibold" style={styles.accent} testID="visit-paper-name">
            {page.name}
          </AppText>
        ) : null}
        <AppText variant={large ? 'small' : 'caption'} style={styles.soft}>
          {page.made}
        </AppText>
      </View>
      {page.sections.map((part) => (
        <Part key={part.key} part={part} large={large} />
      ))}
      {page.sections.length > 0 ? (
        <AppText variant="caption" style={styles.soft} testID="visit-paper-foot">
          {page.foot}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  paper: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: color.printPaper,
    shadowColor: color.shadow,
    shadowOpacity: opacity.soft,
    shadowRadius: radius.md,
    shadowOffset: { width: 0, height: spacing.sm },
    elevation: spacing.sm,
  },
  band: { height: size.reportBand, borderRadius: radius.pill },
  ink: { color: color.printInk },
  accent: { color: color.printAccent },
  soft: { color: color.printInkSoft },
  part: { gap: spacing.xs },
  item: { flexDirection: 'row', gap: spacing.xs },
  number: { minWidth: spacing.lg },
  row: { paddingVertical: spacing.xs, borderBottomWidth: size.hairline, borderBottomColor: color.printLine },
  rowLast: { borderBottomWidth: 0 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  label: { flexShrink: 1 },
  value: { flexShrink: 1, maxWidth: '62%' },
}));
