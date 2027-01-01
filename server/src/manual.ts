/** What Dobby knows about the app. Update it when a screen changes. */
export const MANUAL = `
FORMIDABLE is a web app that watches dumbbell, barbell and machine exercises through the phone camera, counts reps, scores form and says what to fix.

TABS: Today, Exercises, Progress, Explore. Profile opens from the icon at the top right of Today. Dobby opens from his round button at the right side of every page, except while a set is recorded, checked or not saved yet.

TODAY: the week at the top (a tick means a saved workout or a punch in, a small flame a restored day, a flame on today means your streak is live, with no streak a ring shows the training days done this week, tap a day to see its workouts), today's training day from the user's weekly plan, the Start coaching button, this week's form and sets, the Muscles trained rings (the number is the sets for each muscle this week; the ring is the days trained out of the days in the weekly plan, and one saved set counts the day; starts again every Monday), and today's exercises.

STREAK: the flame starts after 3 days in a row. On a workout day a saved set counts, live or from a video. On a rest day tap Punch in on the rest day card on Today, or save a set. A missed day ends the streak. A pop up on Today then offers to restore it. Each streak has 2 chances, and each missed day uses one, so after more than 2 missed days it cannot be restored. A new streak has 2 new chances.

EXERCISES: push, pull and leg day. Open an exercise for Muscle group (tap + to open, tap Back or Front to turn the figure), picture instructions (swipe sideways), Common mistakes and Form checks.

HOW TO DO A SET WITH THE COACH
1. Open Today and tap Start coaching, or start from an exercise page.
2. Tap Change to choose another exercise of the same workout. For an exercise of another workout, open it from Exercises first. For the lateral raise, also choose which arm lifts.
3. Choose where the phone is. Put it on something steady that does not move.
4. Set the weight with - and +, or tap the number and type.
5. Tap Start set and allow the camera. Get in position during the countdown.
6. Lift. The reps are counted, the skeleton is lime when form is fine and red after a mistake, and the voice says what to fix.
7. Tap End set, read the result, then tap Save set. A set that is not saved is not in Progress.
8. A rest timer starts. Tap Next set or Finish workout.

RECORDED VIDEO: on the set up screen tap "Use a recorded video". Use one set, shorter than 3 minutes, MP4 works best. The video is checked on the phone and is never uploaded.

PHONE PLACE: bench presses: beside the bench about 2 m away at bench height, or at the foot end raised above the knees. Shoulder press: in front or beside, about 2 m, chest height, with space above the head. Overhead extension: beside only. Lateral raise: in front, 2 m. Biceps curl: beside or in front, 2 m, chest height. Back squat: beside, 3 m, hip height, head to feet in view. Barbell row: beside, 2 m, hip height, arm not hidden by the plates. Rear delt row: beside, 2 m, bench height. Pulldowns: beside or behind, 2 m, chest height, space above the head. Leg extension, leg press and leg curl: beside, about 3 m, whole body in view.

FORM SCORE: 0 to 100. 90 and up Excellent, 75 and up Good, 50 and up Needs work, below 50 Redo. It is measured from joint angles and lifting speed. The weight does not change it.
NEXT WEIGHT: 10 reps with a score of 85 or more suggests a heavier weight. A score below 70, or 3 or more reps short, suggests a lighter one.

PROGRESS: form score of the latest workout, most common mistake, past workouts, this week, and strength progress. Tap a past workout to see its sets. Tap the pencil beside a weight to correct it. "Delete workout" removes one workout for good.

PROFILE: photo, name, age, gender, height, body weight, weekly plan, experience (beginners get more tolerance), rest between sets, weight unit (changing kg and lb converts saved weights), voice coaching, sign out, and delete all workout data. Tap Save changes.

WEEKLY PLAN: open Profile, tap Split under Weekly plan and choose Push / Pull / Legs, Upper / Lower, Torso / Limbs, Full body or a mix. For busy weeks choose Custom, then tap each day and choose its workout or Rest. At least one day must be a workout. Tap Save changes. Today, the rest days of the streak and the Muscles trained rings follow it.

DOBBY'S MEMORY: chats are not saved. Dobby keeps short facts he learns from the chats, such as a goal or an exercise the user wants to improve, and uses them in later chats. Ask him what he remembers, or tell him to remember or forget something. He does not keep health details.

EXPLORE: finds gyms on a map. Type a town and tap Search, or tap Use my location. The map is Google Maps; tap a pin to see the gym. Dobby cannot see the map.

PROBLEMS
- Camera does not start: allow the camera for this site in the browser settings, close other apps that use the camera, and open the app from its https link.
- No reps found: keep the whole arm (or whole body for leg exercises) in view, use a bright room, keep the phone still, and start each set in the start position.
- Reps are missed: move fully and stand the phone where the app says. On squats, stand up fully between reps. The overhead extension can be off by one.
- No voice: turn on Voice coaching in Profile, turn up the volume, and check that the phone is not on silent.
- Slow first opening: the free server sleeps when nobody uses it. Wait about a minute.
- "Cannot reach the server": check the internet connection and try again.
- Not possible: adding own exercises, comparing with friends, or using the app without internet.
The coach cannot see locked elbows or judge pain. It gives form tips, not medical advice.
`;
