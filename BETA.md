# Beta, then launch

What to do, in order, to get Dayli to friends and then to everyone. Test on Android first if the Apple account is still pending.

## 1. Before the first build

- [ ] Store accounts (task 18): Apple Developer and Google Play Console.
- [ ] Bring Supabase up to date: `supabase db push`. This includes the function behind **Delete account**.
- [ ] Deploy the functions the app uses: `supabase functions deploy parse-routine`, and the same for `transcribe` and `travel-time`.
- [ ] Set their secrets with `supabase secrets set NAME=value`: `ANTHROPIC_API_KEY` (task 14, needed for onboarding), `OPENAI_API_KEY` (voice notes), `GOOGLE_MAPS_API_KEY` (journey times). Without the last two, those features say they aren't set up.
- [ ] `npm i -g eas-cli`, `eas login`, then `eas init` once. It adds the project id to `app.json`; commit that.
- [ ] Add the two public Supabase values to the store build: `eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL`, and the same for `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## 2. iPhone: TestFlight

1. `eas build -p ios --profile production`
2. `eas submit -p ios --latest`. The first time, it helps you create the app in App Store Connect.
3. App Store Connect → TestFlight → add friends. Internal testers (people on your team) get it straight away. External testers need a short review by Apple first, and a feedback email address.
4. If Apple asks for a way to sign in, make a test account just for them.

## 3. Android: Play testing

1. `eas build -p android --profile production`
2. Create the app in Play Console and upload the first build there by hand. Google needs that once.
3. Later builds: `eas submit -p android --latest`. It arrives as a draft on the internal testing track; open Play Console to release it.
4. Check in Play Console whether your account must run a closed test before going public. New personal accounts usually need one, with a minimum number of testers for two weeks.

## 4. What friends should try

- [ ] Describe their week in onboarding and approve it.
- [ ] Add a task, a fixed commitment and "remind me at 4 to…", then close the app. Does the reminder arrive? Do Done and Snooze work?
- [ ] Use it for three mornings. Is the plan right? Did unfinished tasks move to a sensible day?
- [ ] Turn on airplane mode, change something, go back online. Is it still there?
- [ ] Sign in on a second phone. Is the plan the same?
- [ ] Turn on a place reminder and leave that place with the app closed.
- [ ] Use dark mode and large text.
- [ ] Delete a test account in More → Account, then try to sign in with it. It should fail.

TestFlight testers can send a screenshot with a note from the TestFlight app. Add each problem to `TASKS.md` as its own small task.

## 5. What to answer in the store forms

Check these against the app before you send them.

| Data                                                         | Where it goes                                                                      |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Email                                                        | Your Supabase project, for sign-in                                                 |
| Tasks, commitments, reminders, goals, chapters, saved places | Your Supabase project, only when signed in                                         |
| What people type in onboarding                               | Anthropic, to turn it into a routine                                               |
| Voice notes                                                  | OpenAI, to turn them into text; Dayli doesn't keep the audio                       |
| Location and addresses                                       | Google, for journey times; Dayli doesn't keep the current location                 |
| Phone calendars                                              | Read on the phone                                                                  |
| Usage counts and crash reports                               | Your Supabase project, with no account or device id; can be turned off in Settings |

- No ads and no tracking across other apps.
- Google asks why Dayli needs location in the background: for place reminders, which are off until someone turns them on. It wants a short video of that.
- Google also wants a web page where people can ask for their account to be deleted. Put it with the privacy policy (task 38).

## 6. Before going public

- [ ] Nothing serious left from the beta, and no new crashes for a week (Supabase → `app_events`, name `crash`).
- [ ] Store listing, privacy policy and support email (task 38), linked in the app and in both stores.
- [ ] Dayli Plus either works (tasks 34 and 35) or is hidden. Apple can turn down an app that shows a price nobody can pay.
- [ ] Widgets and the lock screen alert either work (tasks 28 and 29) or their previews are hidden, for the same reason.
- [ ] Fill in `[YOUR NAME]`, `[PRICING]` and `[LAUNCH DATE]` on the website and add the store links.
- [ ] Set `version` in `app.json` to `1.0.0`, build and submit again, then release from each store.
