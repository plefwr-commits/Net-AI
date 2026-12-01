// The "+" in the tab bar opens the quick-log menu instead of a screen, so this
// route is never shown. If it is reached by a link, it goes to Today.

import { Redirect } from 'expo-router';

export default function AddTab() {
  return <Redirect href="/home" />;
}
