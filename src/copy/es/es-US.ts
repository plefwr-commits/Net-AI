// Stage 53: every string the app shows, in Spanish (neutral US and Latin
// American Spanish, using tú). Same keys, same functions and the same list
// lengths as ../en-US.ts (Widen<Copy> checks it as it compiles, and
// tests/guards/spanish.test.ts checks the shape and the copy rules).

import type { Copy } from '../en-US.ts';
import type { Widen } from '../types.ts';
import { calmCopyEs } from './calmCopy.ts';
import { coachMemoryCopyEs } from './coachMemoryCopy.ts';
import { cookAlongCopyEs } from './cookAlongCopy.ts';
import { cycleCopyEs } from './cycleCopy.ts';
import { feelCopyEs } from './feelCopy.ts';
import { feelGoodCopyEs } from './feelGoodCopy.ts';
import { kindCopyEs } from './kindCopy.ts';
import { comebackCopyEs } from './comebackCopy.ts';
import { freezeCopyEs } from './freezeCopy.ts';
import { inviteCopyEs } from './inviteCopy.ts';
import { firstWeekCopyEs } from './firstWeekCopy.ts';
import { gardenCopyEs } from './gardenCopy.ts';
import { glp1CopyEs } from './glp1Copy.ts';
import { grabCopyEs } from './grabCopy.ts';
import { legalCopyEs } from './legalCopy.ts';
import { esPart1 } from './main1.ts';
import { esPart2 } from './main2.ts';
import { esPart3 } from './main3.ts';
import { esPart4 } from './main4.ts';
import { esPart5 } from './main5.ts';
import { esPart6 } from './main6.ts';
import { esPart7 } from './main7.ts';
import { plusCopyEs } from './plusCopy.ts';
import { muscleCopyEs, recoveryCopyEs } from './recoveryCopy.ts';
import { reportCopyEs } from './reportCopy.ts';
import { kitchensCopyEs } from './kitchensCopy.ts';
import { siriCopyEs } from './siriCopy.ts';
import { babyCopyEs } from './babyCopy.ts';
import { gentleWeekCopyEs } from './gentleWeekCopy.ts';
import { mealCopyEs } from './mealCopy.ts';
import { moveCopyEs } from './moveCopy.ts';
import { perimenopauseCopyEs } from './perimenopauseCopy.ts';
import { safeFoodCopyEs } from './safeFoodCopy.ts';
import { visitCopyEs } from './visitCopy.ts';
import { dinnerCopyEs } from './dinnerCopy.ts';
import { rewardsCopyEs } from './rewardsCopy.ts';
import { eatCopyEs } from './eatCopy.ts';
import { menuCopyEs } from './menuCopy.ts';
import { scanCopyEs } from './scanCopy.ts';
import { whyCopyEs } from './whyCopy.ts';
import { weekStoryCopyEs } from './weekStoryCopy.ts';
import { weekTestCopyEs } from './weekTestCopy.ts';
import { photosCopyEs } from './photosCopy.ts';
import { valueCopyEs } from './valueCopy.ts';
import { widgetCopyEs } from './widgetCopy.ts';

export const spanishCopy: Widen<Copy> = {
  ...esPart1,
  ...esPart2,
  ...esPart3,
  ...esPart4,
  ...esPart5,
  ...esPart6,
  ...esPart7,
  widget: widgetCopyEs,
  grab: grabCopyEs,
  coachMemory: coachMemoryCopyEs,
  cookAlong: cookAlongCopyEs,
  legal: legalCopyEs,
  garden: gardenCopyEs,
  feel: feelCopyEs,
  calm: calmCopyEs,
  glp1: glp1CopyEs,
  cycle: cycleCopyEs,
  feelGood: feelGoodCopyEs,
  kind: kindCopyEs,
  perimenopause: perimenopauseCopyEs,
  move: moveCopyEs,
  plates: mealCopyEs,
  gentleWeek: gentleWeekCopyEs,
  baby: babyCopyEs,
  safeFood: safeFoodCopyEs,
  visit: visitCopyEs,
  why: whyCopyEs,
  weekTest: weekTestCopyEs,
  weekStory: weekStoryCopyEs,
  dinner: dinnerCopyEs,
  rewards: rewardsCopyEs,
  eat: eatCopyEs,
  scan: scanCopyEs,
  menu: menuCopyEs,
  recovery: recoveryCopyEs,
  muscle: muscleCopyEs,
  value: valueCopyEs,
  photos: photosCopyEs,
  plus: plusCopyEs,
  firstWeek: firstWeekCopyEs,
  comeback: comebackCopyEs,
  freezes: freezeCopyEs,
  invites: inviteCopyEs,
  report: reportCopyEs,
  siri: siriCopyEs,
  kitchens: kitchensCopyEs,
};
