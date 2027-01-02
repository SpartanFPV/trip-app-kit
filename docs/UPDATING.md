# Updating a copy

For the agent, when the person asks to "check the original repo for any major updates or fixes".

The original is https://github.com/SpartanFPV/trip-app-kit. A copy never sends anything there. These steps only download, and they never add it as a remote.

## 1. Check

```bash
npm run update-check
```

If the copy is too old to have that command, compare the `version` in its `package.json` with the [original's](https://raw.githubusercontent.com/SpartanFPV/trip-app-kit/main/package.json), and read the [changelog](https://raw.githubusercontent.com/SpartanFPV/trip-app-kit/main/CHANGELOG.md) from their version up.

## 2. Tell the person, and wait

In plain words: which version they have, what is new, and whether you would take it. Recommend security updates and fixes that touch what they use. Features are their choice. If they are traveling, say that waiting is fine unless something is broken for them. **Change nothing until they say yes.**

## 3. Save a way back

The copy needs to be a git repository with nothing uncommitted. This stays on their computer.

```bash
git status --short
```

If it is not a repository, run `git init`. Commit whatever is not saved yet. Check that no `.env` or `.dev.vars` file is included (`.gitignore` already leaves them out).

## 4. Apply

Put their version and the new one in the first line.

```bash
OLD=v1.0.0 NEW=v1.1.0
git fetch --no-tags https://github.com/SpartanFPV/trip-app-kit "refs/tags/${OLD}:refs/tags/${OLD}" "refs/tags/${NEW}:refs/tags/${NEW}"
git diff --binary "$OLD" "$NEW" -- . ':!trip' | git apply --3way
```

This applies only what changed between the two versions, so their own changes to colors, wording or the app's name stay. `trip/` is left out. If a file reports conflicts, open it and keep both: their customization and the update. Do not settle a conflict by overwriting the whole file with the original's.

`git diff --stat HEAD -- trip` must print nothing.

## 5. Trip file

Read "After updating" in each changelog entry you crossed. Offer anything new that needs information in `trip/trip.json`, and fill it in with them.

## 6. Test and look

```bash
npm install
npm test
npm run check
npm run build
npm run local
```

Look at the overview, one day and its map at phone width. The version at the top of the page should be the new one, and match the `version:` line the build printed. Then commit.

## 7. Publish

Ask first, then publish as in [HOSTING.md](HOSTING.md), and check that a visitor who is not signed in still gets 401. From 1.3.0 on, an app that is already open offers a Reload button. Coming from an older version, reload once by hand. Their ticks, saved order and times stay on their phones.

**To go back:** return to the commit from step 3, build and publish again.
