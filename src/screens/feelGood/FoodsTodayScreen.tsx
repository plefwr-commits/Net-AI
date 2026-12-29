// Women part 1: Foods for today. What today's check-in says back, dishes for the
// next meal and a snack with why each is here, a craving to flip, a question for
// Coach written but not sent, iron, calcium and fiber, the last seven days, and
// the help they chose. Before the check-in, it asks. Several heavy days in a row
// bring a way to talk to someone, always free.

import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { CALL_SIGNS } from '@core/baby.ts';
import { feelSlot } from '@core/feel.ts';
import { type FeelLevel, helpTopicsFor, roughPatch } from '@core/feelGood.ts';
import { NUTRIENTS_SAID_FROM } from '@core/nutrients.ts';

import { useCheckins } from '@/checkin/dayCheckin.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { useDinnerShows } from '@/dinner/useDinnerAsk.ts';
import { answerFor } from '@/feelGood/answer.ts';
import { bodyToday } from '@/feelGood/body.ts';
import { chosenTopics } from '@/feelGood/feelGood.ts';
import { useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { CallLine } from '@/screens/baby/CallLine.tsx';
import { nextLine } from '@/screens/cycle/CycleParts.tsx';
import { MealsRow } from '@/screens/plates/MealsRow.tsx';
import { WhyButton } from '@/screens/why/WhyLink.tsx';

import { FeelGoodQuestions, FlowerAnswer } from './FeelGoodCard.tsx';
import { openTopic } from './openTopic.ts';
import { FeelWeek, PickRows, TOPIC_ICON, topicLine } from './parts.tsx';
import { RoughPatchCard } from './RoughPatchCard.tsx';

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function FoodsTodayScreen() {
  const foods = useFoodsNow();
  const checkins = useCheckins();
  const [editing, setEditing] = useState(false);
  /** They have just answered here, so the day's flower opens now. */
  const [fresh, setFresh] = useState(false);
  const dinnerShows = useDinnerShows(foods?.profile ?? null);
  if (!foods) return <Redirect href="/" />;
  if (foods.waiting) return <HoldingScreen />;

  const { now, data, today, minutes, profile, cycle, cycleNow, change, baby } = foods;
  const { day, needs, picks, snack, meal, week } = now;
  const need = needs[0] ?? 'good';
  const answer = day ? answerFor(need, today) : null;
  const asking = !day || editing;
  const topics = chosenTopics(data.topics, helpTopicsFor(profile), cycle.on);
  const body = bodyToday(cycle, cycleNow, change, baby, today);

  return (
    <Screen back={goBack} leaveID="foods-back">
      <ScreenHeader title={copy.feelGood.foodsTitle} line={asking ? copy.feelGood.foodsUnasked : null} testID="foods-title" />
      {asking ? (
        <Card testID="foods-ask">
          <FeelGoodQuestions
            today={today}
            slot={feelSlot(minutes)}
            sleep={(checkins[today]?.quality as FeelLevel | undefined) ?? null}
            body={body}
            onDone={() => {
              setEditing(false);
              setFresh(true);
            }}
          />
        </Card>
      ) : answer ? (
        <Card testID="foods-answer">
          <FlowerAnswer today={today} day={day} title={answer.title} line={answer.line} fresh={fresh} testID="foods-day" />
          {baby.signs.some((s) => CALL_SIGNS.includes(s)) ? <CallLine /> : null}
          <WhyButton day={day} testID="foods-why" />
          <TextLink inline testID="foods-change" label={copy.feelGood.change} onPress={() => setEditing(true)} />
        </Card>
      ) : null}

      {roughPatch(data.days, today) ? <RoughPatchCard testID="foods" /> : null}

      <Section title={copy.feelGood.meals[meal]} testID="foods-meal">
        {picks.length > 0 ? <PickRows picks={picks} /> : <AppText tone="secondary">{copy.feelGood.noDishes}</AppText>}
      </Section>
      {snack ? (
        <Section title={copy.feelGood.alsoSnack} testID="foods-snack">
          <PickRows picks={[snack]} />
        </Section>
      ) : null}

      <LinkGroup>
        {now.hers ? <MealsRow testID="foods-plates" hers={now.hers} /> : null}
        {dinnerShows ? <LinkRow testID="foods-dinner" icon="restaurant-outline" title={copy.dinner.row} line={copy.dinner.rowLine} onPress={() => router.push({ pathname: '/eat', params: { when: 'tonight' } })} /> : null}
        <LinkRow testID="foods-coach" icon="chatbubble-ellipses-outline" title={copy.feelGood.coachTitle} line={copy.feelGood.coachLine} onPress={() => router.push({ pathname: '/coach', params: { ask: need } })} />
        <LinkRow testID="foods-flip" icon="swap-horizontal-outline" title={copy.feelGood.flipTitle} line={copy.feelGood.flipLine} onPress={() => router.push('/swap')} />
        <LinkRow
          testID="foods-nutrients"
          icon="nutrition-outline"
          title={copy.feelGood.nutrientsTitle}
          line={week.loggedDays >= NUTRIENTS_SAID_FROM ? copy.feelGood.nutrientsRow(week.iron.daysHad, week.calcium.daysHad) : copy.feelGood.nutrientsRowEmpty}
          onPress={() => router.push('/nutrients')}
        />
      </LinkGroup>

      <Section title={copy.feelGood.weekTitle} line={data.days.length > 0 ? null : copy.feelGood.weekEmpty}>
        {data.days.length > 0 ? <FeelWeek days={data.days} today={today} /> : null}
      </Section>

      <Section title={copy.feelGood.helpTitle}>
        <LinkGroup testID="foods-topics">
          {topics.map((topic) => (
            <LinkRow
              key={topic}
              testID={`foods-topic-${topic}`}
              icon={TOPIC_ICON[topic]}
              title={copy.feelGood.topics[topic].label}
              line={topic === 'cycle' && cycleNow ? nextLine(cycleNow) : topicLine(topic, change, baby.now)}
              onPress={() => openTopic(topic)}
            />
          ))}
          <LinkRow testID="foods-choose" icon="options-outline" title={topics.length > 0 ? copy.feelGood.helpChange : copy.feelGood.helpChoose} onPress={() => router.push('/settings/feel-good')} />
        </LinkGroup>
      </Section>
      <AppText variant="small" tone="secondary">
        {copy.feelGood.estimates}
      </AppText>
    </Screen>
  );
}
