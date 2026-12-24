import { Redirect } from 'expo-router';

/** The season is on the Rewards page now; older links still work. */
export default function SeasonRoute() {
  return <Redirect href="/rewards" />;
}
