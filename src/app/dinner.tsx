import { Redirect } from 'expo-router';

/** Dinner lives on the Tonight page of "What should I eat?" now. An older link still lands on it. */
export default function DinnerRoute() {
  return <Redirect href={{ pathname: '/eat', params: { when: 'tonight' } }} />;
}
