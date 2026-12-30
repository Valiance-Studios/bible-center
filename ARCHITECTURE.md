# Architecture

How Bible Center is designed, why, and where the work stands. This is the main handoff document between sessions.

## Project Status

**V1 and boards are complete.** For what comes next, see [Next Steps](#next-steps).

| Area | Status |
| --- | --- |
| V1: reading, search, annotations, My verses, topics and voting, Hebrew and Greek study, memorization, Verse of the Day, accounts and sign-up, roles and review, blocking, privacy and account deletion, About | Built and released. [UI.md](docs/UI.md) describes each page |
| Security: Firestore rules and indexes, App Check, two-step sign-in for staff, refusing temporary emails, write limits | Built and released; see [Security](#security) |
| Environments: staging (`vs-bible-center-dev`) and production (`vs-bible-center-prod`, at `vs-bible-center.web.app`), CI in `.github/workflows/ci.yml` and releases in `release.yml` | Live. Production was first released November 16, 2026. Merging to `main` releases to both, automatically since #39; see [Releasing](#releasing) |
| Design mockups for V1 | Approved |
| Highlight colors and bookmark collections | Released (#46, #48), with their data migrated in both projects |
| Simpler collection controls on My verses | Released (#51) |
| Boards | Released: the data, rules, `deleteBoard`, the Boards page, and the board with photos, videos, text, verses and carousels, its limits and its phone layout (#53, #54, #56), and board links (#58). See [Boards](#boards) |
| Sample board for everyone, signed in or not | Released (#67). See [Sample Boards](#sample-boards) |
| The handle that moves a board's item, above it rather than over it | Released (#68). See [Boards](#boards) |
| Privacy policy covers boards, videos and backups, with a notice of the change | Released (#69). See [Privacy Policy Changes](#privacy-policy-changes) |
| Printing a board, or one item from it | Released (#70). A fix for Safari, where it could do nothing, is released when its pull request merges. See [Printing](#printing) |
| AI topic suggestions | After boards |
| Plugins, paraphrase search (embeddings) | After V1, if there is demand |

### Current State

Last updated December 28, 2026.

- **Repository:** [Valiance-Studios/bible-center](https://github.com/Valiance-Studios/bible-center) is public. Everything in V1 is merged. Check what has merged before starting new work.
- **Hosted projects:** staging is `vs-bible-center-dev`, at [vs-bible-center-dev.web.app](https://vs-bible-center-dev.web.app). Production is `vs-bible-center-prod`, at [vs-bible-center.web.app](https://vs-bible-center.web.app), released automatically when a pull request merges to `main`. Branches are tried on staging by hand first; see [DEPLOYMENT.md](docs/DEPLOYMENT.md), which also covers the API key's restrictions and moving the debug token aside before deploying Hosting by hand.
- **Set up in production:** Firebase, the `vs-bible-center` Hosting site, Firestore `(default)` in `nam5`, Google and email/password sign-in, Identity Platform with the password policy, reCAPTCHA for email and password, two-step sign-in and email enumeration protection, authorized domains (without `localhost`), the billing budget and both alerts, the Cloud Functions APIs, the `sa-bc-*-prod` service accounts and the build role, the App Check reCAPTCHA key (in `apps/web/.env.production`), the API key's restrictions and the web app. The owner is its first admin, with two-step sign-in, and App Check is enforced for Firestore and Authentication.
- **Set up in staging:** billing, Firestore `(default)` in `nam5`, Hosting, the web app, the reCAPTCHA Enterprise key, App Check registration, Google and email/password sign-in, and the APIs for Cloud Functions, Cloud Run, Cloud Build, Artifact Registry, Eventarc and Secret Manager. The owner's account is the first admin, set in the console as [DEPLOYMENT.md](docs/DEPLOYMENT.md#roles) describes.

### Next Steps

V1 and boards are complete. Build what comes next one branch at a time, from `main` or from the latest unmerged branch:

1. **AI topic suggestions:** the first function with a secret; see [AI Suggestions](#ai-suggestions).

Later, if there is demand: plugins, and embeddings for search by meaning.

### Open Items

Waiting on the owner:

- Choose whether to keep the KJV source, the Pure Cambridge Edition from OpenBible, or swap to one with a clearer license statement. Review the UK Crown patent before a wider launch; see [Translations](#translations).
- Try the password reset email on the hosted site. Registering by email, with its confirmation email, works there; password reset has only run against the emulators.

To do when reached:

- Move the SCSS modules' `px` font sizes to `rem`, so text follows the browser's text-size setting, as the Modern Web Guidance skill's `respect-os-text-scale` guide asks.
- Add a skip link to the main content ahead of the header's navigation (WCAG 2.4.1), after its mockup is approved.
- Check the first phrase search on a real phone, and move indexing to a Web Worker if it is slow.
- Common topics are a fixed list for now. Later they could follow what people search for, which changes through the year (such as "resurrection" around Easter).

## Mockups

[**Open the mockups**](https://claude.ai/artifact/D12B3TA5t5Hahvs9wXbL9v). The canvas is private to its owner until shared from its Share menu, so this link only opens for people given access.

| Artboard | Shows |
| --- | --- |
| `Main.dc.html` | Home with Verse of the Day, search and topics |
| `Reader.dc.html` | Reader with annotations and the Hebrew word panel |
| `ReaderGreek.dc.html` | The reader's Greek word panel, with the dictionary form, which the Hebrew panel shows too |
| `ReaderRange.dc.html` | The word panel with several verses selected, stepping through them with arrows |
| `ReaderDark.dc.html` | The reader in dark mode |
| `Topic.dc.html` | Topic results. Upvoting re-ranks live with the real formula |
| `TopicAi.dc.html` | A topic with few results, showing AI suggestions |
| `SetVerse.dc.html` | The admin dialog for Verse of the Day |
| `PhoneHome.dc.html` | Home on a phone |
| `PhoneMenu.dc.html` | The phone menu, with sections and their books |
| `PhoneReader.dc.html` | The reader and word panel on a phone |
| `SearchReferences.dc.html` | Search results for references |
| `SearchPhrase.dc.html` | Search results for a paraphrase, an exact phrase, and a word that is also a topic |
| `SearchEmpty.dc.html` | A search with no matches |
| `PhoneSearch.dc.html` | Search results on a phone |
| `MyVerses.dc.html` | All of a user's highlights, bookmarks and notes, with filters and ordering |
| `MyVersesEmpty.dc.html` | My verses with nothing saved yet |
| `PhoneMyVerses.dc.html` | My verses on a phone |
| `Topics.dc.html` | All topics: find one, common topics, and A to Z |
| `TopicAddVerse.dc.html` | Adding a verse to a topic, with a preview and the problems it can report |
| `TopicReport.dc.html` | Reporting a verse on a topic |
| `TopicEmpty.dc.html` | A topic nobody has added a verse to yet |
| `PhoneTopic.dc.html` | A topic on a phone, signed out |
| `Review.dc.html` | Reviewers remove or keep reported verses, and approve or reject new topics |
| `AccountMenuRoles.dc.html` | The account menu for an admin, with Review and People |
| `PhoneReview.dc.html` | Review on a phone |
| `Memorize.dc.html` | Memorize: start a verse, and the memory list in its sections, or empty, or signed out |
| `MemorizeCard.dc.html` | Practicing with a flash card, and the memory list box |
| `MemorizeFading.dc.html` | Practicing with fading words, in five steps |
| `PhoneMemorize.dc.html` | A flash card on a phone |
| `About.dc.html` | The About dialog, from the home page's footer |
| `SignInOpen.dc.html` | Sign in and register once sign-up is open to everyone, with the age and privacy line |
| `TopicNewAccount.dc.html` | A topic for an account too new to vote, saying when it can |
| `Limits.dc.html` | The messages when a cooldown or a limit on what one account keeps is reached |
| `PeopleOpen.dc.html` | Admins give roles, and block and unblock accounts, once sign-up is open |
| `ReviewBlock.dc.html` | Admins block the account behind a reported verse, a report or a new topic |
| `Privacy.dc.html` | The privacy policy |
| `PolicyNotice.dc.html`, `PhonePolicyNotice.dc.html` | The notice that the privacy policy changed, under the app bar |
| `DeleteAccount.dc.html` | Deleting your account from the account menu |
| `BlockedAccount.dc.html` | What a blocked account sees wherever it would save |
| `TwoStepSetup.dc.html` | Staff set up two-step sign-in from the Review or People page |
| `TwoStepSignIn.dc.html` | The authenticator app's code at sign-in |
| `SignUpRefused.dc.html` | A sign-up from a temporary email service refused |
| `ReaderHighlightColors.dc.html` | The reader's five highlight swatches, and changing or removing a highlight's color |
| `ReaderBookmarkCollections.dc.html` | Bookmarking a verse to one or more collections, or a new one |
| `MyVersesCollectionMenu.dc.html` | My verses' collection heading, which lists and creates collections, and its menu to rename or delete one |
| `PhoneReaderCollections.dc.html` | The swatches and the bookmark sheet on a phone |
| `PhoneMyVersesCollectionMenu.dc.html` | The same collection heading and menu on a phone |
| `Boards.dc.html` | the boards page, with new, rename and delete, and with no boards (its Tweaks) |
| `Board.dc.html` | a board, with panning, zoom, moving and resizing items, carousels, adding, editing and deleting |
| `BoardSearch.dc.html` | search results on a board; selecting one jumps to the item |
| `BoardEmpty.dc.html` | a new board with nothing on it |
| `BoardItemEditor.dc.html` | the form for each kind of item, with tags, which the board opens |
| `BoardLimits.dc.html` | the messages at the limits on boards, items and photo storage |
| `PhoneBoard.dc.html` | a board on a phone, with search behind an icon |
| `PhoneBoardAdd.dc.html` | the sheet for adding an item on a phone |
| `PhoneBoardEditor.dc.html` | adding a verse on a phone |
| `BoardLink.dc.html` | board links on a board: a selected one with Open board, another, and one whose board was deleted, with Board link in Add item |
| `BoardLinkEditor.dc.html` | the board link form: adding, editing, and with no other boards (its Tweaks) |
| `PhoneBoardLink.dc.html` | a selected board link on a phone, with its shorter tools, and the add sheet (its Tweaks) |
| `BoardsSample.dc.html` | the sample board after your own on the Boards page, with Hide in its menu |
| `BoardsSampleNew.dc.html`, `PhoneBoardsSample.dc.html` | the Boards page for a new account, with the sample beside "No boards yet" |
| `BoardsSampleHidden.dc.html` | the sample hidden, with the way to show it again |
| `BoardsSignedOut.dc.html` | the Boards page signed out |
| `SampleBoard.dc.html`, `PhoneSampleBoard.dc.html` | the sample board to try, with nothing saved |
| `SampleBoardDavid.dc.html` | the second sample board, which the first one's board link opens |
| `BoardMove.dc.html`, `BoardMoveSelected.dc.html`, `BoardMovePlaying.dc.html`, `PhoneBoardMove.dc.html` | the handle that moves an item, above it: pointed at, selected, and with a video playing, on a phone too |
| `BoardPrint.dc.html`, `BoardPrintDialog.dc.html`, `PhoneBoardPrint.dc.html`, `PhoneBoardPrintDialog.dc.html` | Print in a board's bar and on a selected item, and the dialog that asks how to print the board, on a phone too |
| `PrintDialog.dc.html`, `PrintDialogStates.dc.html` | that dialog alone, for a large board, while photos load, and when one could not be |
| `PrintSheets.dc.html`, `PrintList.dc.html`, `PrintItems.dc.html` | the pages on paper: a board as a picture, a board as a list, and single items |

The canvas is the source of truth for the design. To work from it in a new session, read `project/canvas.json` and any `project/<artboard>` from that URL with the Artifact tool. The design language is in [UI.md](docs/UI.md#design-language).

Scripture in the mockups is the public-domain BSB and OpenBible counts are real. Bible Center upvotes, dates and accounts are samples. The Hebrew word entries are illustrative; the Greek ones are from STEPBible's data, with meanings shortened by hand.

## Scope

Bible Center is a free, public, one-stop Bible resource. The [README](README.md) is the public introduction.

**V1**

- A Verse of the Day on the home page, chosen by an admin or automatically.
- Read the Bible and switch between translations.
- Search by reference (`John 1:1`, `John 1:1-5`, `John 1:1; Acts 2:3-4; Revelation 22:13`) or by a remembered phrase.
- Signed-in users can highlight, bookmark and otherwise annotate verses.
- See the Hebrew and Greek behind the English.
- "What does the Bible say about ___?" topic search, ranked by community upvotes.
- Google sign-in and email/password registration, open to anyone with a verified email.
- Memorize scripture with flash cards and fading words, and keep a memory list; see [Memorization](#memorization).
- An About dialog with the data credits.

**Since V1: highlight colors and bookmark collections.** Highlights in five colors, and bookmarks grouped into named collections that My verses can switch between, rename and delete.

**After V1: AI topic suggestions.** Designed below, and come after boards.

**After V1: boards.** Signed-in users create titled boards that pan and zoom in every direction, holding photos, embedded videos, text, verses and titled carousels whose navigation wraps in both directions. Items can be tagged and searched. Selecting a result jumps to the item, and for an item in a carousel, makes that item active. Links to other boards come later. See [Boards](#boards).

**Later, if there is demand: plugins.** Translations and search sit behind interfaces so a plugin system could be added. None is built now.

## System Overview

Public-domain Bible text and OpenBible data are static files, so reading costs almost nothing and needs no backend. Firestore holds only what users create. Cloud Storage holds only the photos on boards. Cloud Functions exist only for what a browser cannot be trusted with: private API keys, spending limits, acting on other people's accounts, such as blocking one, and changes the security rules cannot check in one write, such as deleting a bookmark collection with all its bookmarks, or a board with its items and photos.

```mermaid
flowchart LR
  browser["React app<br/>apps/web"]

  subgraph firebase["Firebase project: vs-bible-center-dev (staging) or vs-bible-center-prod (production)"]
    hosting["Hosting<br/>app and static data"]
    auth["Authentication<br/>Google, email/password"]
    firestore[("Firestore<br/>roles, blocked accounts, annotations, collections,<br/>votes, reports, daily verses, memory lists, boards, AI cache")]
    storage[("Cloud Storage<br/>photos on boards")]
    appcheck["App Check<br/>reCAPTCHA Enterprise"]
    functions["Cloud Functions<br/>apps/functions: blockAccount, deleteAccount,<br/>deleteCollection, deleteBoard, checkSignUpEmail"]
    secrets["Secret Manager<br/>(planned)"]
  end

  claude["Claude API"]

  browser --> hosting
  browser --> auth
  browser --> firestore
  browser --> storage
  browser --> appcheck
  browser --> functions
  functions --> secrets
  functions --> firestore
  functions --> storage
  functions --> auth
  functions --> claude
```

### App Loading

Reading needs no account, so a page shows before Firebase loads. The home page comes with the app, and every other page is its own file, loaded by `lazyPage` when first opened.

```mermaid
flowchart TD
  main["main.tsx, App.tsx<br/>layout and home page"] -- "route opened" --> page["lazyPage<br/>the page's own file"]
  main -- "after the first render<br/>useAuthStore init" --> client["firebase/authClient.ts<br/>Firebase Auth"]
  client -- "signed in, email verified" --> firestore["firebase/firestore.ts<br/>Firestore"]
  page -- "a query or save that needs it" --> firestore
  main -- "the day's verse, if not saved in the browser" --> firestore
  client --> app["firebase/app.ts<br/>starts App Check"]
  firestore --> app
  page -- "file missing, as after a release" --> error["PageError<br/>reloads the tab once, then offers Try again"]
```

- **Keeping it that way:** code that a signed-out page or the layout uses imports the modules in `apps/web/src/firebase/` that need Firebase with `import()`, inside the query or save. A plain `import` there would put Firebase back in every visit. `writeLimit.ts` and `memoryKey.ts` hold what those pages need without it. Pages only for signed-in people, such as `BoardPage`, can import them plainly. `apps/web/e2e/loading.spec.ts` checks that reading a chapter signed out does not load Firestore, and `sampleBoard.spec.ts` that the Boards page and a [sample board](#sample-boards) do not either.
- **After a release,** the previous release's files are gone, so a tab left open cannot load a page it has not opened yet. `PageError` reloads the tab, once until a page loads, so it cannot reload forever.
- **If Firebase Auth cannot load,** reading still works, and the status is `accessCheckFailed`, so the sign-in page offers to check again.

### Repository Layout

| Path | Holds |
| --- | --- |
| `apps/web` | The React app, with its env files, Vite and Playwright config, unit tests in `tests` and E2E specs in `e2e`. `@/` is an alias for its `src`. |
| `packages/core` | `@bible-center/core`: types and pure logic shared across the repo, with no browser or Firebase dependencies. |
| `scripts` | Emulator helpers, the deploy checks and the list of hosted projects (`environments.ts`), and the data generators. |
| `tests` | Tests that belong to the repo as a whole: security rules and scripts. Workspace unit tests live in each workspace's `tests` folder. |
| `apps/functions` | `@bible-center/functions`: the Cloud Functions, each with its own service account named in `.env.<project id>`. They share only types with `@bible-center/core`, since a deploy uploads this folder alone. Built to `lib` with `npm run build:functions`, which the emulator and deploy commands run first. |

## Tech Stack

| Concern | Choice |
| --- | --- |
| UI | React, TypeScript, Mantine, SCSS |
| Routing | React Router |
| State | Zustand for app state, TanStack Query for fetched data |
| Backend | Firebase Authentication, Firestore, Cloud Storage, Hosting, App Check; Cloud Functions when needed |
| Build | Vite+ (Vite), npm workspaces |
| Tests | Vitest (through Vite+) with React Testing Library, Playwright, Firebase emulators |
| Linting and formatting | Oxlint and Oxfmt (through Vite+) |

## Bible Text

### Translations

| Translation | Source | Delivery | Status |
| --- | --- | --- | --- |
| Berean Standard Bible (default) | [bereanbible.com/bsb.txt](https://bereanbible.com/bsb.txt), public domain (CC0) | Static files | Built |
| King James Version | [openbible.com/textfiles/kjv.txt](https://openbible.com/textfiles/kjv.txt), the Pure Cambridge Edition. Public domain in the US; see below | Static files | Built |

NIV and NKJV are out of scope: both need paid or publisher licensing.

**KJV outside the US:** in the United Kingdom the KJV remains under a perpetual Crown patent, administered by Cambridge University Press, even though it is public domain elsewhere. The site is reachable from the UK, so review this before any wider launch. The source file brackets words its translators added; the build removes the brackets and keeps the words.

The default is BSB until a visitor picks another translation, which is remembered in that browser (`apps/web/src/stores/translation.ts`). For signed-in users it is also saved to `users/{uid}`, so it follows them between devices (`apps/web/src/stores/useTranslationSync.ts`).

### Copyrighted Text

This repository is public, so only public-domain text is committed: no copyrighted translation enters it, including fixtures, seeds, logs and mockups. Tests use public-domain or invented text. A copyrighted translation would need a license, and would be reached through a Cloud Function with its key in Secret Manager, never stored here.

### Reading Flow

Translations are interchangeable behind one interface. The reader never knows where text came from, and a new translation means a new provider rather than changes to the reader.

```mermaid
flowchart TD
  read["/read<br/>ContinueReading"] -- "last chapter, or Genesis 1" --> reader
  reader -- "saveLastReading" --> saved[("localStorage<br/>bible-center-last-reading")]
  saved -- "lastReading" --> read
  build["scripts/build-bible-data.ts"] --> files["apps/web/public/bible/translation/book/chapter.json"]
  reader["ReaderPage"] --> interface["TranslationProvider<br/>apps/web/src/bible/translations.ts"]
  reader -- "selected verse" --> words["WordStudy<br/>see Original Languages"]
  interface --> staticProvider["staticTranslation<br/>BSB, KJV"]
  staticProvider --> files
```

`ReaderPage` saves each chapter it opens in `localStorage` through `apps/web/src/bible/lastReading.ts`, in place of the one before, and `/read` goes back to it. It is kept by chapter, not verse, and in the browser only, signed in or not, so it does not follow someone between devices.

`scripts/build-bible-data.ts` downloads each source, checks that every chapter is present, and writes one JSON file per chapter. The output is committed, so a build needs no network and every change to the text is reviewable. It adds about 14 MB across 2,378 small files, marked as generated in `.gitattributes`. Run `npm run bible-data` only to change a source.

Source files run a psalm's title into verse 1 (`A Psalm of David. The LORD is my shepherd`), so the reader shows it that way rather than as the separate line in the mockup. A verse a translation omits, such as Matthew 17:21 in the BSB, is left out and the numbering shows the gap.

### Verse Identity

Annotations and votes are stored against a `VerseId`, never verse text, so they carry across translations and copyrighted text is not copied into Firestore. A `VerseId` is OpenBible's eight-digit `bbcccvvv` format: John 1:1 is `43001001`. See `packages/core/src/verseId.ts`.

Translations occasionally number verses differently. STEPBible's versification data (TVTMS) is the planned source for mapping them; the first non-matching translation will decide whether it is needed.

### Search

One search box handles references and remembered wording, at `/search?q=` (`apps/web/src/pages/SearchPage.tsx`). It searches the selected translation only. A search that is exactly a topic's name also links to that topic, through `findTopic`.

```mermaid
flowchart TD
  query["Search box"] --> parse{"parseReferences:<br/>all valid references?"}
  parse -- "Yes" --> chapters["Load each chapter through TranslationProvider"]
  chapters --> passages["Show the passages"]
  parse -- "No" --> load["Load the translation's verses.json<br/>once, on the first phrase search"]
  load --> index["buildPhraseIndex"]
  index --> matches["Closest verses, exact wording first"]
  parse -- "No" --> topic{"Topic with this name?"}
  topic -- "Yes" --> link["Also link to the topic first<br/>findTopic"]
```

- **References** (`packages/core/src/references.ts`) accept book names and common abbreviations, ranges, whole chapters, and lists like `John 1:1; Acts 2:3-4; Revelation 22:13`. A search counts as references only if all of it is valid, so everything else falls through to phrase search.
- **Phrases** (`apps/web/src/bible/phraseSearch.ts`) use MiniSearch in the browser over `apps/web/public/bible/<translation>/verses.json`, about 4.5 MB per translation, or 1.3 MB compressed. Exact wording ranks first. Words of four or more letters tolerate typos and match by prefix, shorter ones must match exactly, and a verse needs at least half of the search's words.
- **Paraphrases** often work without AI. Against the real BSB, `I do not consider my life of any value nor as precious to myself` ranks Acts 20:24 first, and `the lord is my sheperd` finds Psalm 23:1 in the top two. Embeddings remain a possible later addition for wording that shares few words with any translation.

Indexing takes about 300 ms on a laptop and happens once per translation, and most searches take under 40 ms. It runs on the main thread, so move it to a Web Worker if it proves noticeable on phones. Selecting a phrase result opens the verse in the reader, scrolled to and marked via `#v<verse>`.

## Annotations

Signed-in users can highlight, bookmark and add notes to a verse or a range of verses within a chapter, and keep bookmarks in named collections. Annotations store verse ids rather than text, so they appear in every translation and copy no scripture into Firestore.

```mermaid
erDiagram
  USER ||--o| USER_RECORD : "users/{uid}"
  USER ||--o{ ANNOTATION : "users/{uid}/annotations/{id}"
  USER ||--o{ COLLECTION : "users/{uid}/collections/{id}"
  COLLECTION ||--o{ ANNOTATION : "bookmarks, by collectionId"
  USER_RECORD {
    string translationId "optional"
    boolean isSampleBoardHidden "optional"
    string policyChangeSeen "optional, the change's date"
    timestamp createdAt "first sign-in, set once by the server"
    int annotationCount "see Write Limits"
    string annotationChange "the last one deleted"
    int memoryVerseCount
    string memoryVerseChange
    int collectionCount
    string collectionChange
    timestamp lastReportAt "for the cooldown"
    timestamp lastTopicAt
  }
  ANNOTATION {
    string type "highlight, bookmark or note"
    string chapterId "bbccc"
    string startVerse "bbcccvvv"
    string endVerse "bbcccvvv"
    string text "notes only, up to 2000 characters"
    string color "highlights only: yellow, green, blue, orange or purple"
    string collectionId "bookmarks only"
    timestamp createdAt
    timestamp updatedAt
  }
  COLLECTION {
    string name "up to 50 characters; the default one's id is default"
    timestamp createdAt
    timestamp updatedAt
  }
```

```mermaid
stateDiagram-v2
  direction LR
  [*] --> None
  None --> OneVerse: tap a verse
  OneVerse --> None: tap it again
  OneVerse --> Range: tap another verse
  Range --> OneVerse: tap any verse
  OneVerse --> None: annotate or clear
  Range --> None: annotate or clear
```

- **Selecting:** `selectVerse` in `packages/core/src/annotations.ts` implements this state diagram, for taps and for the verse number buttons, which are how keyboards reach it. Dragging across words to copy them does not select a verse. Anyone can select a verse, to see its [original words](#original-languages); only signed-in users with a verified email get the annotation tools. `ReaderPage` holds the selection, so the word panel beside the text can follow it. A link to a verse (`#v3`) outlines it until the reader selects a verse; that first tap drops the hash from the URL, so deselecting leaves no outline.
- **Reading a chapter:** `useChapterAnnotations` queries by `chapterId`, the first five digits of a verse id. A range cannot cross chapters, since the reader shows one at a time.
- **Highlighting** works like a highlighter pen: only the selected verses change. The tools show a swatch for each of `HIGHLIGHT_COLORS`. When every selected verse is highlighted in one color (`selectionHighlightColor`), that swatch shows as chosen, and choosing it again clears those verses; any other color paints them. `paintHighlights` turns that into writes: a highlight reaching past the selection keeps its other verses, so clearing the middle of one trims it and adds a document for the part after, and pieces of one color that end up side by side, including a highlight just beside the selection, join into one. It reuses the existing documents where it can, so a split is the only change that adds to the [count](#write-limits). `writeHighlights` saves the last new piece in one transaction with every trim and recolor, so a split happens whole or not at all. Any other new pieces go first, one transaction each, since the rules accept one change to the count per write, and removals go last. So a change that stops partway, as when the list is full, has trimmed nothing, and at most leaves a piece repeating verses that were already highlighted.
- **Bookmarking** saves the selection to one or more [collections](#bookmark-collections) through a popover, or a sheet on phones. Selecting over a note opens that note for editing.
- **Colors** are stored by name, and the `--bc-highlight-*` tokens in `styles/main.scss` give each a light and a dark shade, so the theme can change them without touching data. `HighlightMark` draws them in the reader and on My verses, which names a highlight's color, such as "Green highlight", so color is never the only sign of it.
- **Rules:** `firestore.rules` limits access to the owner, with a verified email. It also validates every field, requires server timestamps, keeps both ends of a range in the chapter, and only lets a note's text change. `tests/rules/users.spec.ts` covers this.
- **Loading:** actions stay disabled until a chapter's annotations load, since they cannot know what is already marked, and could add a duplicate instead of removing. Offline, the Firestore SDK answers queries from its empty cache instead of failing, so `listChapterAnnotations` treats a cached answer as a failure and retries with backoff. That way an outage shows an error rather than looking like having no annotations.
- **My verses:** `useAnnotationPages` reads 20 annotations at a time through `listAnnotationPage`, with Firestore doing the filtering and ordering, and "Show more" continues from the last one. Recently added orders by `createdAt`, and Bible order by `startVerse` then `endVerse`, since verse ids sort canonically as strings. Bookmarks are listed one collection at a time, filtered by `collectionId` alone, since only bookmarks have one. Each ordering, alone and after a type or collection filter, needs a composite index in `firestore.indexes.json`. The emulators do not check indexes, so a query added without one passes every test and fails only on the hosted project. Each entry loads its chapter in the selected translation through the same `chapterQuery` the reader uses, so a chapter is fetched once however many entries it has. The filter, collection and order live in the URL (`?show=bookmark&collection=<id>&order=bible`), so they survive a trip to the reader and back. Removing asks for confirmation first, since a removed note's words cannot be recovered.
- **Keeping pages in step:** every annotation and collection query key starts with `annotationQueryKeys.forUser`, and every change invalidates that prefix, so a change on either page refreshes the other's cached data, including the collections' counts.

```mermaid
flowchart LR
  reader["ReaderPage<br/>useChapterAnnotations"] -- "where chapterId ==" --> firestore[("users/{uid}/annotations")]
  myVerses["MyVersesPage<br/>useAnnotationPages"] -- "listAnnotationPage<br/>20 at a time" --> firestore
  myVerses -- "chapterQuery per entry" --> text["/bible/{translation}/..."]
  reader -- "chapterQuery" --> text
  reader -- "add, update, remove" --> invalidate["invalidate<br/>annotationQueryKeys.forUser"]
  myVerses -- "remove" --> invalidate
  invalidate -. "refetch" .-> reader
  invalidate -. "refetch" .-> myVerses
```

- **Limits:** a user can keep up to 5,000 annotations, counted on their `users/{uid}` record; see [Write Limits](#write-limits).

### Bookmark Collections

Every bookmark is in a collection, and a verse can be in several: each bookmark document is one range in one collection, so a verse in three collections is three documents, each counted toward the 5,000. A user's first bookmark goes into "Bookmarks", with the fixed id `default` (`DEFAULT_COLLECTION_ID`), which can be renamed and deleted like any other; if every collection is deleted, the next bookmark makes it again. A user keeps up to 100 collections, with names of up to 50 characters, counted as `collectionCount` on `users/{uid}`; see [Write Limits](#write-limits).

- **The popover** (`BookmarkChoices`, in a Mantine `Popover`, or a bottom `Drawer` on phones) lists every collection with its bookmark count, which `listCollections` gets with a count query per collection. The collections whose bookmarks overlap the selection start checked (`collectionsHolding`), and nothing remembers the last one used. Save stays disabled until something is checked, and becomes "Remove bookmark" when a bookmarked selection has every box unchecked. `planBookmarkSave` turns the boxes into writes: a newly checked collection gets the selection, an unchecked one loses every bookmark overlapping it (even one reaching past the selection), and one left checked is not touched. "New collection" adds a checked name to the list, which is saved only with the bookmark.
- **Saving** (`saveBookmarks`) adds to each collection one transaction at a time, then removes, since the rules accept one change to a count per write. `addBookmark` creates the collection in the same transaction when it does not exist yet, raising both counts in one write to the record (`addToCounts`); the rules check that a bookmark's `collectionId` names one of the user's collections after the write (`existsAfter`). Someone with no collections is offered the default one before it exists, with a count of 0.
- **My verses**, under Bookmarks, names the collection shown in a heading (`CollectionPicker`). It opens a Mantine `Menu` of every collection with its count, ending with New collection, and a "⋯" menu beside it has Rename and Delete. Rename and New edit the name in place. In All, a bookmark is labelled "Bookmark in <collection>", and its remove button reads "Remove from <collection>".
- **Deleting a collection** asks first, saying how many bookmarks go with it (`DeleteCollectionDialog`), then calls the `deleteCollection` function. The app cannot do it, since it would lower `annotationCount` by more than one in a write, so the rules refuse every delete of a collection. The function checks App Check and that the caller can write (`requireWriter`: a verified email, not blocked), and reaches only `users/{caller}/collections`. It deletes the bookmarks in transactions of up to 499 with the lowered count, then the collection with its count, then sweeps once more for any bookmark added meanwhile, which the rules refuse once the collection is gone. Bookmarks go first, so a failure partway leaves the collection to delete again. It runs as `sa-bc-delete-collection-<env>`.

```mermaid
sequenceDiagram
  actor Person
  participant Page as MyVersesPage
  participant Fn as deleteCollection
  participant Firestore

  Person->>Page: Delete, then confirm
  Page->>Fn: Call with App Check and ID tokens
  Fn->>Fn: requireWriter, parseDeleteCollectionRequest
  Fn->>Firestore: Does users/uid/collections/id exist?
  alt No
    Fn-->>Page: not-found
  else Yes
    loop Until a batch comes back short
      Fn->>Firestore: Transaction: delete up to 499 of its bookmarks, annotationCount - n
    end
    Fn->>Firestore: Transaction: delete the collection, and collectionCount - 1
    Fn->>Firestore: Sweep again for bookmarks added meanwhile
    Fn-->>Page: deletedBookmarks
    Page->>Person: "Deleted Comfort and its 3 bookmarks."
  end
```

`tests/rules/collections.spec.ts`, `tests/functions/deleteCollection.spec.ts` and `apps/web/e2e/bookmark-collections.spec.ts` cover this.

## Verse of the Day

The home page shows one verse or short passage each day. An admin can choose it for any date, and any date without a choice gets an automatic pick, so the home page never needs attention.

```mermaid
flowchart TD
  home["VerseOfTheDay on the home page<br/>dateKeyOf: the viewer's local date"] --> hook["useVerseOfTheDay"]
  hook -- "savedChosenDailyVerseQuery" --> saved{"savedDailyVerseFor:<br/>read today in this browser?"}
  saved -- "No: read it, then saveDailyVerse" --> doc[("dailyVerses/YYYY-MM-DD")]
  saved -- "Yes" --> chosen
  hook -- "automaticListQuery" --> list["/daily-verses.json on Hosting"]
  doc --> chosen{"Admin chose one?"}
  chosen -- "Yes" --> show["useDailyVerseText: the passage<br/>in the viewer's translation"]
  chosen -- "No, or it could not be loaded" --> pick["automaticDailyVerse:<br/>the date's place in a leap year"]
  list --> pick
  pick --> show
  dialog["SetVerseDialog, admins only"] -- "setDailyVerse" --> doc
  dialog -- "clearDailyVerse: choose automatically" --> doc
  dialog -- "updateSavedDailyVerse" --> saved
```

- **Choosing:** admins get "Set verse of the day" beside the verse, which opens `SetVerseDialog` on today's date. It loads what is set for the chosen date, then offers "Choose automatically" or a verse or passage, checked with `useReferenceSpan` (shared with adding a verse to a topic), and previews what visitors will see. Choosing automatically deletes the date's document. An admin has a `roles/{email}` entry with the `admin` role (see [Roles and Review](#roles-and-review)); `firestore.rules` lets only `isAdmin` write to `dailyVerses`, and `tests/rules/dailyVerses.spec.ts` covers it.
- **Dates:** each viewer sees the verse for their own date (`dateKeyOf`), so it changes at their midnight. `dayOfLeapYear` gives each month and day a fixed place from 0 to 365, so a date gets the same automatic verse every year, and only February 29 is skipped outside leap years. Everyone on the same date sees the same verse, and nothing runs on a schedule.
- **Storage:** a `VerseId` range, not text, so the verse appears in the viewer's translation. The list and documents hold no scripture. A document holds `startVerse`, `endVerse`, `setBy` and `setAt`, and a passage stays within one book.
- **Reading:** anyone can read a single date's document, but not list the collection. If it cannot be read, the automatic pick shows instead, so the home page always has a verse.
- **Saving in the browser:** the home page keeps its last successful read of the date's document in `localStorage` (`bible-center-verse-of-the-day`, in `savedDailyVerse.ts`), including a date with no choice as `null`, so a returning visitor reads Firestore at most once a date. Only one date is kept, so the viewer's midnight starts a new read, and a failed read is not kept. The trade-off: a visitor who already read a date does not see an admin's later change to it until their next date. An admin's own browser updates its saved copy when they save (`updateSavedDailyVerse`).

Building the automatic list, once:

```mermaid
flowchart LR
  topics["topic-data/slug.json<br/>DEVOTIONAL_TOPICS only"] --> script["scripts/build-daily-verses.ts<br/>chooseDailyVerses"]
  bsb["bible/bsb/book/chapter.json"] --> script
  excluded["EXCLUDED_PASSAGES"] --> script
  script --> list["apps/web/public/daily-verses.json<br/>366 verse id ranges"]
```

`npm run daily-verses` adds up each passage's OpenBible votes across about 50 encouraging topics, such as hope, comfort, strength and God's love. Counting every topic brought in verses on divorce and idolatry, since OpenBible's votes measure how well a verse fits a topic, not how encouraging it is. It keeps passages of up to 3 verses and 160 BSB characters that read as whole sentences, with no quotation left open. It leaves out a psalm's first verse, which often begins with the psalm's title, and anything in `EXCLUDED_PASSAGES`. Of overlapping passages, it keeps the most-voted. The top 366 are shuffled with a fixed seed, so the best-loved verses are spread across the year and a rebuild from the same data gives the same order. The list is committed, and the owner approved it on November 10, 2026. To leave a passage out later, add it to `EXCLUDED_PASSAGES` and run `npm run daily-verses`; to change which topics count, edit `DEVOTIONAL_TOPICS`. An admin can also override any single date from the home page.

## Topic Search

"What does the Bible say about ___?" ranks verses using three sources: Bible Center upvotes, OpenBible's votes as a starting point, and AI suggestions to fill gaps.

```mermaid
sequenceDiagram
  actor User
  participant App as React app
  participant Hosting as Static topic file
  participant Firestore
  participant Fn as suggestVerses Cloud Function
  participant Claude as Claude API

  User->>App: Search "marriage"
  App->>Hosting: Fetch OpenBible votes for the topic
  App->>Firestore: Read upvote counts and cached AI suggestions
  App->>App: Merge and rank by topicVerseScore
  alt Few results and signed in
    App->>Fn: Request suggestions (App Check token, Auth token)
    Fn->>Firestore: Check cache, per-user limit, monthly budget
    Fn->>Claude: Ask for verse references only
    Fn->>Fn: Check every reference exists
    Fn->>Firestore: Cache suggestions for the topic
    Fn-->>App: Suggestions
  end
  App-->>User: Ranked verses, text from our own Bibles
```

### Ranking

Implemented in `packages/core/src/topicScore.ts`:

```text
seedScore = 20 × log(1 + openBibleVotes) / log(1 + topicMaxOpenBibleVotes)
score     = seedScore + upvotes
```

OpenBible's counts are too large to add directly: Genesis 2:24 has 2,953 votes for "marriage", so Bible Center's votes could never change the order. The log scale keeps OpenBible's order but compresses each topic to a 0-20 starting score. For "marriage", the top verse starts at 20 and a verse with 14 votes starts at about 7.

Each upvote adds 1, so 21 upvotes put a verse with no OpenBible votes ahead of that topic's top verse. As the community grows, its votes outweigh the seed without any migration. To change how quickly that happens, change `MAX_SEED_SCORE`.

The app shows OpenBible and Bible Center counts separately rather than the combined score.

### Voting

- Upvotes only. Users can remove their own upvote, and can report an entry that does not belong.
- Signed-in users can upvote an existing verse or associate a verse with a topic, once their account is at least `VOTER_MIN_ACCOUNT_DAYS` (7) days old, so a crowd of new accounts cannot move a verse. `recordFirstSignIn` in `apps/web/src/firebase/settings.ts` sets `createdAt` on `users/{uid}` the first time the auth store sees an allowed user, as the server's time, and the rules never let it change. `isEstablished` in `firestore.rules` checks it on every new vote, which covers adding a verse, since that creates its adder's vote. Removing an upvote has no such check. A newer account's topic pages say when it can vote, from `accountCreatedAt` in the auth store and `votingOpensAt`, with its vote boxes turned off and no way to add a verse; it can still report. Upvotes are not capped against the OpenBible seed, since the ranking formula is settled; the account age, reports and reviewers handle abuse instead.
- One vote per user for each verse and topic, enforced by the document path and security rules.
- Counts are checked by the security rules rather than kept by a Cloud Function. `upvoteVerse` and `removeUpvote` in `apps/web/src/firebase/topics.ts` change a vote and its count in one transaction, and the rules use `existsAfter` and `getAfter` to accept a count change only when that user's vote is created (+1) or deleted (-1) in the same write, and a vote only when its count moves with it. Adding a verse to a topic creates its count at 1 alongside the adder's vote. A transaction retries when someone else votes at the same moment, so no vote is lost. `tests/rules/topics.spec.ts` tries each way of changing a count without a vote.
- Anyone can read the counts. A user's own votes are found with one collection-group query on `uid` and `topic`, and nobody else can read them.
- Reports go to `reports` for review, with a reason from `REPORT_REASONS` and up to 500 characters of details. They do not change the ranking, so they cannot be used to bury verses. Only reviewers can read them; see [Roles and Review](#roles-and-review).
- Topic names are normalized (trimmed, lowercased, single spaces). Adding the first verse to a topic OpenBible does not have starts it, as a `topics/{slug}` document with `status: 'pending'`. It works by its link, but is not listed or linked from search until a reviewer approves it. A rejected topic's page says it is not available, and nobody can add verses to it.
- A verse a reviewer removed from a topic has a `topics/{slug}/removed/{key}` document. `rankTopicVerses` leaves it out, which hides OpenBible's verses too, and nobody can add it back.
- A verse someone adds starts with one vote, so it usually ranks low. The page grows to include it and scrolls to it, so the person sees it was added.

```mermaid
erDiagram
  TOPIC ||--o{ TOPIC_VERSE : "topics/{slug}/verses/{key}"
  TOPIC ||--o{ REMOVED_VERSE : "topics/{slug}/removed/{key}"
  TOPIC_VERSE ||--o{ VOTE : "votes/{uid}"
  REPORT }o--|| TOPIC_VERSE : "topic, verseKey"
  TOPIC {
    string name "only for topics people start"
    string status "pending, approved or rejected"
    string createdBy
    timestamp createdAt
    string reviewedBy "once decided"
    timestamp reviewedAt
  }
  REMOVED_VERSE {
    string removedBy "a reviewer"
    timestamp removedAt
  }
  TOPIC_VERSE {
    string startVerse "bbcccvvv"
    string endVerse "bbcccvvv"
    int upvotes "moves by one, with a vote"
    string createdBy
    timestamp createdAt
  }
  VOTE {
    string uid
    string topic "slug, for finding a user's votes"
    timestamp createdAt
  }
  REPORT {
    string topic
    string verseKey
    string reason "fit, reference or other"
    string details "optional, up to 500"
    string reportedBy
    timestamp createdAt
    string status "open, removed or kept"
    string resolvedBy "once resolved"
    timestamp resolvedAt
  }
```

```mermaid
sequenceDiagram
  actor User
  participant Page as TopicPage
  participant Fn as upvoteVerse
  participant Firestore
  participant Rules as firestore.rules

  User->>Page: Upvote Psalm 147:3
  Page->>Fn: useTopicVotes.upvote
  Fn->>Firestore: Transaction: read the verse's count
  Fn->>Firestore: Write count + 1 (or create at 1), and votes/{uid}
  Firestore->>Rules: Check each write against the state after both
  alt Count moved by one, this user's vote appeared, and their account is a week old
    Rules-->>Firestore: Allow
    Firestore-->>Page: Done, refetch counts and my votes
  else Anything else
    Rules-->>Firestore: Deny the whole transaction
    Firestore-->>Page: Error, nothing changed
  end
```

### OpenBible Data

[OpenBible.info's topic data](https://www.openbible.info/topics/) is licensed CC BY, so the app must credit it with a link wherever it is shown. The [vote file](https://a.openbible.info/data/topic-votes.txt) is refreshed weekly upstream and contains only topics, verse references and vote counts, with no scripture text. As of November 2026 it has about 470,000 rows across 6,751 topics. Each row may be a range (`Topic`, `Start Verse ID`, `End Verse ID`, `Votes`).

`scripts/build-topic-data.ts` (`npm run topic-data`) splits it into one static JSON file per topic on Hosting, so reading a topic costs no Firestore reads. Names are normalized (trimmed, lowercased, single spaces), and spellings that share a slug, such as "self control" and "self-control", become one topic named by the more-voted spelling, keeping a passage's higher count where both list it. That leaves 6,739 topics. Rows naming a verse that does not exist are dropped. `_index.json` lists every name, for the Topics page and for spotting a search that names a topic, and `topicNamesQuery` adds the approved topics people started from Firestore. If those cannot be loaded, OpenBible's topics still show; no slug starts with an underscore, so it never collides with a topic. The output is committed, like the Bible text: about 13 MB across 6,740 small files, marked as generated in `.gitattributes`. Refreshing means rerunning the script and committing the result. Bible Center votes are unaffected, since they are keyed by topic slug and verse ids.

```mermaid
flowchart LR
  source["topic-votes.txt<br/>OpenBible.info"] --> script["scripts/build-topic-data.ts<br/>parseTopicVotes"]
  script --> files["apps/web/public/topic-data/slug.json"]
  script --> index["apps/web/public/topic-data/_index.json"]
  files -- "topicQuery" --> topicPage["TopicPage<br/>rankTopicVerses"]
  index --> names["topicNamesQuery"]
  approved[("Firestore topics<br/>status approved")] -- "listApprovedTopicNames" --> names
  names --> topicsPage["TopicsPage"]
  names -- "findTopic" --> searchPage["SearchPage topic link"]
  removed[("Firestore topics/slug/removed")] -- "listRemovedVerseKeys" --> topicPage
  topicPage -- "usePassage" --> text["/bible/translation/..."]
```

Hosting and the dev server answer a missing file with the app's HTML page rather than a 404, so `fetchTopicData` treats any answer that is not JSON as "no such topic". A topic OpenBible does not have shows as empty, ready for someone to add the first verse.

### AI Suggestions

Claude Opus 5.5 fills gaps only. OpenBible already covers the common topics.

- Only signed-in users can trigger a lookup, with a per-user limit and a hard **$10 monthly** cap.
- Each topic is looked up once. The cached result is shared with everyone.
- The model returns references only. Every reference is checked, and verse text always comes from our own Bibles.
- Suggestions are labeled as AI-suggested, start with a low score, and appear only for topics with few results. Upvotes raise them like any other verse.

Estimated cost at the time of the decision is about $0.03 per new topic ($4 / $20 per million input / output tokens, about 500 input and 1,500 output tokens). Replace this with measured numbers once it runs.

## Boards

Settled with the owner on December 21, 2026; the approved mockups under "Boards" on the canvas show it, except that on a phone search keeps its own row, with the plus that adds an item beside it, rather than opening from an icon (the owner's change, the same day).

- **Pages:** `/boards` (`BoardsPage`), linked as Boards from the app bar and phone menu for everyone, lists a user's boards, most recently edited first, as cards with a preview, item count and last edit, to open, create, rename or delete (after a confirmation that counts the items and photos going with it). Each card's preview draws up to 20 of its board's items (`listPreviewItems`, leaving out those in carousels), read when the card is shown, rather than a summary kept on the board, which every edit would have to write and the rules check. A board (`/boards/:boardId`, `BoardPage`) fills the window under its own bar, in place of the app's: Back to boards, the title, search, the translation for its verses, the theme, and Add item. After the user's boards, and for anyone signed out, comes the [sample board](#sample-boards).
- **The canvas:** drag empty space to pan, and zoom with the buttons, Ctrl or ⌘ and the scroll wheel, or pinching. Items are moved and resized freely and may overlap, with Bring to front. The handle that moves an item sits just above it, so it covers nothing of the item, such as a video player's controls (settled with the owner on December 28, 2026). It shows when the item is pointed at, selected or playing a video, over every other item, which is why `BoardItemView` puts an item's `z` on its frame and not on the whole item. New items appear in the middle of the view. There is no grid snapping, rotation, arrows between items or minimap. Keyboards reach each item by Tab, move it with the arrow keys and resize it with Shift and the arrow keys. Phones can edit too.
- **Items:** photos (JPEG, PNG or WebP, with required alt text and an optional caption), videos from YouTube (through `youtube-nocookie.com`), Vimeo or Facebook (with no player loaded until Play is pressed; a YouTube video shows its still image from `i.ytimg.com` before then, through `VideoStill`), plain text in one of the five highlight colors, verses (one verse or a range in one chapter, readable on the board, stored as a reference and shown in the board's selected translation, so no Bible text is stored), carousels, and board links. A carousel has a title and one or more photos, videos, text or verses, without carousels or board links inside carousels. A board link opens another of the owner's boards, showing its picture, title, item count and last edit; settled with the owner on December 21, 2026 (issue #57). A video keeps only its provider and its id there, which the rules check against `VIDEO_ID_PATTERNS`, so no saved value can point an embed anywhere else.
- **Tags and search:** each item, including each item in a carousel, can have up to 10 tags, lowercase and without `|` (`normalizeTag`), with suggestions from the tags already on the board. Search covers the current board: tags, text, captions, verse references, carousel titles and the titles of linked boards, including the items in carousels; choosing one in a carousel opens the carousel at it. A photo's description is for people who cannot see it, and is not searched.
- **Limits:** 100 boards per account, 500 items per board (each item in a carousel counts, as does the carousel), photos up to 10 MB each and 1 GB per account; see [Write Limits](#write-limits).
- **Sharing** is not built. Only the owner can see or edit a board, apart from the sample boards, which are nobody's, so a board link can only open another of the owner's boards.

### Board Data

A board is a top-level `boards/{boardId}` document naming its `ownerId`, rather than one under `users/{uid}`, so sharing can be added later without moving anything. Its items are in its `items` subcollection, each either placed on the board (`x`, `y`, `w`, `h`, `z`) or in a carousel on it (`carouselId`, `position`). A board link keeps only the id of the board it opens (`linkedBoardId`). `packages/core/src/boards.ts` has the types, and `firestore.rules` checks every field. A photo's file is in Cloud Storage at `boards/{boardId}/{itemId}` (`photoPath`), and `storage.rules` reads the board and item in Firestore to decide who may reach it and how large it may be.

```mermaid
erDiagram
  USER ||--o{ BOARD : owns
  BOARD ||--o{ ITEM : holds
  ITEM ||--o{ ITEM : "a carousel holds"
  ITEM ||--o| PHOTO_FILE : "a photo has"
  ITEM }o--o| BOARD : "a board link opens"

  USER {
    int boardCount "users/{uid}, below 100"
    int photoBytes "below 1 GB"
    string photoChange "boardId/itemId"
  }
  BOARD {
    string ownerId "boards/{boardId}"
    string title
    int itemCount "below 500"
    string itemChange
  }
  ITEM {
    string kind "photo, video, text, verse, carousel, boardLink"
    string linkedBoardId "a board link's board"
    list tags "up to 10"
    fields placement "x, y, w, h, z, or carouselId and position"
  }
  PHOTO_FILE {
    string path "boards/{boardId}/{itemId} in Cloud Storage"
  }
```

- **Counts:** adding or deleting an item moves its board's `itemCount` by one in the same write, naming it in `itemChange` (`countsItem`), as the user's record counts annotations. Only `deleteBoard` deletes boards, so `boardCount` only rises in the app.
- **Photo sizes:** Storage rules cannot add up a user's files, so a photo's size is reserved on its owner's `photoBytes` in the same write that creates its item, naming it in `photoChange` (`movesPhotoBytes`). Replacing a photo moves the reservation by the difference, and deleting it frees it. The file is uploaded after, and `storage.rules` accepts it only at or below its item's `bytes` and of its `contentType`. Storage rules may read only two Firestore documents per request, a limit the emulator does not copy, so an upload reads just the board and the item and leaves the blocked check to `firestore.rules`, which refuses a blocked account the item an upload needs. If the upload fails, the app deletes the item, freeing the size.
- **Tags** are checked joined by `|`, since the rules cannot loop and checking ten one by one passes their limit of 1,000 expressions in a request.
- **Deleting a carousel:** the app deletes its items first, one write each, then the carousel.
- **Board links:** `firestore.rules` (`linksMyBoard`) accepts a link only to one of the owner's other boards, reading it with `get`, and only on the board itself, never in a carousel. It checks the board as the link is added or pointed elsewhere, but not on other changes, so a link whose board was deleted can still be moved, tagged or deleted. A link counts toward the 500 like any item.

```mermaid
sequenceDiagram
  actor Owner
  participant App
  participant Firestore
  participant Storage as Cloud Storage

  Owner->>App: Choose a photo
  App->>App: Make it smaller, so its size is known
  App->>Firestore: One write: the item with its bytes, itemCount + 1, photoBytes + bytes
  alt Over 500 items, or over 1 GB of photos
    Firestore-->>App: Denied, nothing written
  else Within the limits
    App->>Storage: Upload to boards/boardId/itemId
    Storage->>Firestore: Read the board and item (storage.rules)
    alt No larger than its bytes, and its type
      Storage-->>App: Stored
    else Anything else
      Storage-->>App: Denied, and the app deletes the item
    end
  end
```

### On the Board

`BoardPage` reads the board and its items once (`useBoard`), those on the board and those in its carousels, and keeps them in the query cache as they change. Moving or resizing shows at once and saves in the background: a drag when it ends, the arrow keys once they stop for 600 ms. Each save writes the item's place and the board's `updatedAt` in one batch, so the Boards page orders boards by their last edit. If a save fails, the board says so and reads its items again. While a save is waiting, the browser asks before the page is left. Adding and deleting an item go through a transaction that moves the board's `itemCount` and names the item, and for a photo moves the owner's `photoBytes`, as the rules require; editing one writes its content and tags. These wait for the write, so their forms can say if it failed, or that a limit was reached.

```mermaid
sequenceDiagram
  actor Owner
  participant Canvas as BoardCanvas
  participant Hook as useBoard (query cache)
  participant Firestore

  Owner->>Canvas: Drag an item, or press arrow keys on its handle
  Canvas->>Hook: moveLocally: show it moved
  alt A drag ends
    Hook->>Hook: savePlacement now
  else Arrow keys stop
    Hook->>Hook: savePlacement after 600 ms
  end
  Hook->>Firestore: One batch: the item's x, y, w, h, z, and the board's updatedAt
  alt Refused or offline
    Firestore-->>Hook: Error
    Hook->>Firestore: Read the items again
    Hook-->>Owner: "A change could not be saved"
  else Saved
    Firestore-->>Hook: Done
  end
```

Photos are read with `getBlob` through `storage.rules` (`usePhotoFile`), not by download URLs, which work for anyone holding one, and kept in the query cache; a photo just uploaded goes straight in. `BlobImage` shows each from a short-lived address made in the browser, so the bucket needs a CORS setting for the site ([DEPLOYMENT.md](docs/DEPLOYMENT.md#cloud-storage)). Before a photo uploads, `preparePhoto` refuses other types and files over 10 MB, and draws it again at no more than 2048 pixels on its longest side, which also leaves out where it was taken. A video keeps only its provider and id, parsed from the pasted link by `parseVideoLink`; the player, from `youtube-nocookie.com` for YouTube, loads only when Play is pressed.

A board with a link, or with the link form open, reads the owner's boards in one query (`useLinkedBoards`, sharing `boardsQuery` with the Boards page), at most 100 documents, rather than one read per link. That gives each card its board's title, item count and last edit, and the form its list. Each card's picture comes from `BoardPreview`, the same 20 items the Boards page reads for that board's card, cached by board. While the boards are read, a card shows a loader; if the read fails, it says so. A link whose board is not among them shows that its board was deleted.

```mermaid
flowchart TD
  page["BoardPage"] --> needs{"A board link on the board,<br/>or the link form open?"}
  needs -- No --> none["No read"]
  needs -- Yes --> boards["useLinkedBoards: the owner's boards, one query<br/>(boardsQuery, shared with the Boards page)"]
  boards --> found{"The link's linkedBoardId among them?"}
  found -- Yes --> card["Card: title, item count, last edit"]
  card --> preview["BoardPreview: up to 20 of that board's items,<br/>cached by board"]
  found -- "No, read" --> deleted["The board this linked to was deleted"]
  found -- "Not read yet, or failed" --> wait["A loader, or that it could not be loaded"]
  boards --> form["BoardLinkEditor: every other board, with a filter"]
  boards --> search["BoardSearch: linked boards' titles"]
```

A carousel's form keeps its items until the carousel is saved. Saving (`saveCarousel`) compares them with what is saved and writes each difference on its own, since every item added or deleted moves the board's `itemCount` in its own write. Items taken out go first, so they make room. A failure partway keeps what was saved, and saving again carries on from there. Deleting a carousel deletes its items first, then the carousel.

```mermaid
flowchart TD
  save["saveCarousel: the title and the items, in order"] --> saved{"Is the carousel saved?"}
  saved -- No --> add["Add the carousel: itemCount + 1"]
  saved -- "Yes, with another title" --> retitle["Save its title"]
  saved -- "Yes, the same" --> out
  add --> out
  retitle --> out
  out["Delete each saved item no longer in the form:<br/>itemCount − 1, its photo's bytes freed, its file deleted"] --> each["Each item in the form, at its position"]
  each --> known{"Saved before?"}
  known -- No --> put["Add it: itemCount + 1, a photo's bytes reserved,<br/>then upload its file (deleting the item if that fails)"]
  known -- "Yes, changed" --> change["Save it: a photo's change in size moved,<br/>then upload a new file (putting the item back if that fails)"]
  known -- "Yes, the same" --> keep["Leave it"]
```

### Sample Boards

Settled with the owner on December 28, 2026. Everyone, signed in or not, has a sample board about Psalm 23 on the Boards page, showing every kind of item, with a board link to a second, smaller one about David. They are files in the app (`apps/web/src/components/boards/sample/`), the same for everyone, so no account is given a copy or a pointer, sign-up does nothing about them, and the rules for boards and photos have no exception for them. They do not count toward the 100 boards. Changing one is a change to `sampleBoards.ts`, released like any other.

```mermaid
flowchart TD
  content["sampleBoards.ts<br/>two boards and their photos, in the app"] --> card["BoardsPage: SampleBoardCard"]
  content --> page["SampleBoardPage<br/>/boards/sample/:sampleId"]
  record[("users/{uid}<br/>isSampleBoardHidden")] -- "useSampleBoardHidden, signed in" --> card
  card -- "Hide sample board, Show the sample board" --> record
  card -- "opened" --> page
  page --> state["useSampleBoard<br/>moves and sizes, in memory only"]
  state --> canvas["BoardCanvas and BoardSearch<br/>shared with BoardPage"]
  photos["loadSamplePhoto<br/>the app's own files"] -- "PhotoLoaderContext" --> canvas
  links["SAMPLE_LINKS<br/>the other sample board"] --> canvas
```

- **Trying it:** items can be dragged, resized and brought to the front, carousels stepped through, videos played and the board searched, as on any board. There is no adding, editing or deleting. Moves last until the page is left, and "Put everything back" undoes them.
- **What is shared:** `BoardCanvas`, `BoardItemView` and `BoardSearch` take what a board's links open (`LinkTargets`) and what can be done to its items (`ItemEditing`), print through the same `useBoardPrint` and `BoardPrint`, and read photos through `PhotoLoaderContext`, which is Cloud Storage unless a page gives another. `useBoardBrowsing` and `placedItems.ts` hold the view and the moving that both pages use.
- **Hiding it** saves `isSampleBoardHidden` on `users/{uid}`, the only thing kept about it. A blocked account cannot save, so its menu is left out. If the setting cannot be read, the sample shows.
- **Without an account,** neither the Boards page nor a sample board loads Firestore or Cloud Storage. The YouTube still loads from `i.ytimg.com`, as on any board.
- **Its content** is the BSB or KJV by reference, notes written for it, and artworks in the public domain from the Cleveland Museum of Art and the Art Institute of Chicago, credited in their captions. `apps/web/tests/sampleBoards.spec.ts` checks that it holds only what a person could make themselves.

### Printing

Settled with the owner on December 28, 2026. A board prints as a picture (every item where it was placed, shrunk to fit one page, turned sideways when that shows it larger) or as a list (every item in full, on as many pages as it takes). A verse, text, photo or carousel also prints by itself, from its tools. Videos and board links have no Print of their own, but show in a printed board: a video by its caption, still and web address, and a board link by its title. It works on the sample boards too, and a blocked account can print its boards. It uses the browser's own print window, so it needs no service, and nothing about it is saved.

```mermaid
flowchart TD
  bar["PrintButton, in the board's bar"] --> ask["PrintDialog: as a picture or as a list"]
  tool["Print, in an item's tools"] --> load
  ask -- "Print" --> load["loadContents: every photo and chapter to be printed,<br/>from the query cache or read now"]
  load --> all{"All read?"}
  all -- No --> failed["PrintDialog: what could not be loaded"]
  failed -- "Try again" --> load
  failed -- "Print without it" --> sheet
  all -- Yes --> sheet["PrintSheet, unseen beside the app:<br/>a picture, a list or one item"]
  sheet --> drawn["whenDrawn: fonts and pictures are ready"]
  drawn --> print["openPrintWindow: window.print,<br/>or the print command in Safari"]
  print -- "The next press or key" --> gone["PrintSheet goes"]
```

- **The sheet** (`PrintSheet`) is laid out on the page but not visible, so its fonts and pictures load, and its print styles put it on paper in the app's place. It carries the light theme's `data-mantine-color-scheme`, so it prints in light colors in dark mode too. It stays until the next press or key rather than going at `afterprint`, since phones can fire that while their preview is still being drawn from the page.
- **Safari** gets the older `document.execCommand('print')` (`openPrintWindow`). Its `window.print` silently waits while any request is open, and Firestore keeps its connection open for a minute after each read or save. WebKit [fixed that](https://bugs.webkit.org/show_bug.cgi?id=136335) in November 2026, so this can go once the Safari versions in use have the fix.
- **The picture** draws the same `BoardItemView` as the board, without its tools, so the two look alike. `fitPicture` in `printLayout.ts` fits it into the room that both US Letter and A4 have inside half-inch margins. Below 7-point text the dialog says it will print very small. A carousel shows the item it is open at.
- **The list** goes in the order the board is laid out in (`inLayoutOrder`): by rows where a clear gap runs across the board, or by columns where one runs down it, and so on within each part. A carousel prints everything in it.
- **The footer**, the board's title and the translation, repeats on each page as a table's footer does. A browser that does not repeat those shows it once, at the end.

### Deleting a Board

`deleteBoard` in `apps/functions` deletes one of the caller's boards: its photos (by prefix), then its items in transactions of up to 498 that lower `itemCount` and `photoBytes` as they go, then the board, lowering `boardCount`. A failure partway leaves the board to delete again. Once the board is gone the rules refuse items on it, and a last sweep catches any added meanwhile. Links to it on the owner's other boards are left, since finding them would need a collection group query and its index; their cards say the board was deleted, to point elsewhere or delete. Someone else's board answers as missing. It runs as `sa-bc-delete-board-<env>`; see [DEPLOYMENT.md](docs/DEPLOYMENT.md#cloud-functions). `tests/functions/deleteBoard.spec.ts` covers it, and `tests/rules/boards.spec.ts` and `storage.spec.ts` the rules.

```mermaid
flowchart LR
  call["deleteBoard(boardId)"] --> owner{"The caller's board?"}
  owner -- No --> missing["not-found"]
  owner -- Yes --> photos["Delete boards/boardId/* in Cloud Storage"]
  photos --> items["Delete items in batches,<br/>lowering itemCount and photoBytes"]
  items --> board["Delete the board,<br/>lowering boardCount"]
  board --> sweep["Sweep photos and items again"]
```

## Memorization

Anyone can practice a verse or passage by heart at `/memorize/practice?passage=Psalm 23:1-2`, reached from the Memorize page, the reader's verse tools, or beside the verse of the day. Signed-in users also keep a memory list.

```mermaid
flowchart LR
  reader["Reader verse tools"] -- "memorizePath" --> practice["MemorizePracticePage<br/>useReferenceSpan"]
  votd["Verse of the day"] -- "memorizePath" --> practice
  memorize["MemorizePage<br/>start form"] -- "memorizePath" --> practice
  practice -- "?mode=card" --> card["FlashCard"]
  practice -- "?mode=fading" --> fading["FadingWords<br/>fadeWords"]
  card -- "an answer" --> record["recordPractice<br/>if on the list"]
  fading -- "the last step" --> record
  practice --> box["MemoryListBox<br/>add, mark memorized"]
  box --> list[("users/uid/memoryVerses")]
  record --> list
  memorize -- "useMemoryList<br/>groupMemoryVerses" --> list
```

- **Flash card:** the reference, then the verse when turned over, and "Did you have it?" with "Not yet" and "I knew it". A count of answers lasts for the visit only.
- **Fading words:** `fadeWords` in `packages/core/src/memorize.ts` gives five steps: every word, one in three hidden, two in three, first letters only, then none. Punctuation stays in view, and selecting a blank shows that word.
- **The passage** is any one reference, checked with `useReferenceSpan`, the same check as adding a verse to a topic, and shown in the selected translation. A psalm's first verse includes its title, as the source text runs them together.
- **The memory list:** each entry is learning or memorized. A memorized verse is due for review `REVIEW_AFTER_DAYS` (7) after it was last practiced, and `groupMemoryVerses` lists due verses first, then learning, then memorized. Answering the flash card or reaching the last fading step updates `practicedAt` for a verse on the list, so practicing a due verse moves it back among the memorized ones. There is no spaced-repetition schedule beyond this.
- **Rules:** as with annotations, only the owner with a verified email can read or change their list. An entry is keyed like a topic's verse, starts as learning, and only its `status` and `practicedAt` can change, with `practicedAt` set by the server. `tests/rules/memoryVerses.spec.ts` covers this. The list holds up to 500 verses; see [Write Limits](#write-limits).

```mermaid
erDiagram
  USER ||--o{ MEMORY_VERSE : "users/{uid}/memoryVerses/{key}"
  MEMORY_VERSE {
    string startVerse "bbcccvvv"
    string endVerse "bbcccvvv, same book"
    string status "learning or memorized"
    timestamp createdAt
    timestamp practicedAt "server time, on adding and practicing"
  }
```

## Original Languages

| Data | Source | License |
| --- | --- | --- |
| Hebrew and Greek tagged text (TAHOT, TAGNT) | [STEPBible](https://github.com/STEPBible/STEPBible-Data), from Tyndale House | CC BY 4.0. Credit STEP Bible and Tyndale House with a link to [STEPBible.github.io/STEPBible-Data](https://stepbible.github.io/STEPBible-Data/), and note any changes |
| Brief lexicons (TBESH, TBESG) and morphology expansions (TEHMC, TEGMC) | STEPBible | CC BY 4.0 |

Anyone can select a verse in the reader, signed in or not, to see its words in the original language: Hebrew for the Old Testament, with Daniel's and Ezra's Aramaic labeled as Aramaic, and Greek for the New. Selecting a word shows its transliteration, English, dictionary form, main senses, grammar and Strong's number, which links to STEP Bible. On desktop the panel sits beside the text, stays in view as the chapter scrolls, and follows the selection, emptying when it is deselected. With several verses selected, it starts on the first and arrows step through the rest, the verse it is on marked in the text; on phones a "Hebrew words" or "Greek words" button among the verse's tools opens it in a sheet.

Building the data, once:

```mermaid
flowchart LR
  step["STEPBible-Data<br/>pinned commit"] --> script["scripts/build-word-data.ts"]
  script --> chapters["word-data/book/chapter.json<br/>words, numbered as the BSB and KJV"]
  script --> lexicon["word-data/_lexicon/group.json<br/>entries by Strong's hundreds"]
  script --> grammar["word-data/_grammar/language.json"]
```

Reading it, for the verse the panel is on:

```mermaid
flowchart LR
  reader["ReaderPage<br/>study: selected span, current verse"] -- "verse, steps" --> panel["WordStudy<br/>useVerseWords"]
  panel -- "onStep" --> reader
  panel -- "wordChapterQuery, wordsOfVerse" --> chapters["word-data/book/chapter.json"]
  panel -- "lexiconQuery per group" --> lexicon["word-data/_lexicon/group.json"]
  panel -- "grammarQuery" --> grammar["word-data/_grammar/language.json"]
```

- **Building:** `scripts/build-word-data.ts` (`npm run word-data`) downloads a pinned commit of STEPBible-Data and writes about 28 MB across 1,346 files, committed and marked as generated in `.gitattributes`. A chapter's file holds its words; dictionary entries are shared in 155 files by Strong's number in hundreds (`lexiconGroup`), so a common word is stored once; and one file per language describes the grammar codes. To update, change `STEPBIBLE_COMMIT` and rerun.
- **Changes to STEPBible's data,** which its license asks to be noted: Hebrew cantillation marks and STEPBible's prefix and suffix dividers are removed, vowels kept; lexicon definitions are shortened to up to three main senses; grammar codes are spelled out in plain English; and words are renumbered to the BSB's and KJV's verses, as below.
- **Which Greek:** the panel follows the translation being read. The BSB translates the Nestle-Aland text and the KJV the Textus Receptus, so a word only one has is marked with that translation. Where they read differently at the same place, as in John 1:18 ("God" or "Son"), the KJV's word comes from STEPBible's meaning variants. The BSB also translates Mark 16:9-20 and John 7:53-8:11, which Nestle-Aland brackets.
- **Numbering:** STEPBible numbers verses by the NRSV. A Psalm's title, its verse 0, joins verse 1, as the BSB and KJV print it. In 52 places the KJV puts Greek words in the next or previous verse; each word records the KJV's verse, and `BSB_FOLLOWS_KJV` lists the 20 where the BSB does the same, found by comparing its verses with the words' English. At Revelation 12:18 both start chapter 13. The script refuses to write anything if a verse of either translation has no words, or words land in a verse it does not have.
- **Fonts:** Noto Serif Hebrew for Hebrew and Aramaic, read right to left, and Gentium Book Plus for Greek.
- **Not yet:** selecting an English word to find its source word needs tagging data for each translation; BSB's translation tables are the candidate, and their contents have yet to be checked.

## Authentication and Access

Anyone can read the Bible without an account. Anyone with a verified email can sign up, with Google or by email and password, and signing in unlocks annotations, the memory list and voting. Roles are kept separately; see [Roles and Review](#roles-and-review).

```mermaid
flowchart TD
  start["User signs in"] --> method{"Method"}
  method -- "Google" --> twoStep{"Second step set up?"}
  method -- "Email and password" --> register["Firebase stores a salted scrypt hash<br/>and sends a verification email"]
  register --> twoStep
  twoStep -- "Yes" --> code["Ask for the authenticator app's code<br/>finishTwoStep"]
  twoStep -- "No" --> verified{"Email verified?"}
  code --> verified
  verified -- "No" --> prompt["status: unverified<br/>Ask them to verify"]
  prompt -- "recheckAccess refreshes the token" --> verified
  verified -- "Yes" --> role{"Read roles/email"}
  role -- "Check failed" --> failed["status: accessCheckFailed<br/>Read only, offer to retry"]
  role -- "Read" --> access["status: allowed, a member unless roles/email says otherwise<br/>Annotations, memory list and voting"]
  failed -- "recheckAccess" --> role
```

`apps/web/src/stores/auth.ts` holds this status and the role, and `SignInPage` shows the panel for the status. The status only shapes the interface; the security rules enforce access.

**The verified-email check is what keeps sign-up safe.** Anyone can register a password account using someone else's address, so an unverified email proves nothing. `isVerified()` in `firestore.rules` requires `email_verified` before accepting any write, and `tests/rules/access.spec.ts` covers this. Abuse by accounts that are real but unwanted is handled by the [write limits](#write-limits), the week before an account can vote, [blocking](#blocking), and reviewing whatever becomes public.

Firebase handles the password storage. The app never sees or stores a password. Firebase keeps one account per email by default, and a Google sign-in takes over an unverified password account with the same address, removing the password.

### Two-Step Sign-In

Reviewers and admins sign in with a second step, a code from an authenticator app (TOTP), so a stolen password or Google account alone cannot act as them. Members never need it.

- **Rules:** `hasSecondFactor()` in `firestore.rules` checks that this sign-in used a second step (`firebase.sign_in_second_factor` in the token), and `isReviewer()` and `isAdmin()` require it. `requireAdmin` in `apps/functions` checks the same. The project offers only authenticator apps; the Auth emulator offers only SMS, which the rules accept the same way, so the E2E tests can act as staff.
- **Setting it up:** `RoleGate` shows `TwoStepSetup` in place of the Review and People pages until the person has a second step on this sign-in. They confirm it is them (`confirmItIsYou`, by password or Google), scan a QR code or type the key (`startAuthenticatorSetup`, with `qrcode-generator`), and enter a code (`finishAuthenticatorSetup`). Only a new sign-in carries the second step, so they then sign in again. Someone who has it set up but signed in before setting it up is asked to sign in again.
- **Signing in:** when an account with a second step signs in, Firebase asks for it. The auth store keeps the `twoStepResolver` (`signInWith`), and `SignInPage` shows `TwoStepCodePanel` until `finishTwoStep` succeeds. `apps/web/src/firebase/twoStep.ts` holds these Firebase calls.
- **Losing the app:** `scripts/reset-two-step.ts` turns it off for one account; see [DEPLOYMENT.md](docs/DEPLOYMENT.md#resetting-two-step-sign-in).
- **Temporary emails:** `checkSignUpEmail`, an Identity Platform blocking function, refuses a new account whose email is on mailchecker's list of temporary email services. Firebase passes the refusal to the app as an internal error with `TEMPORARY_EMAIL_ERROR` in its message, which `authErrorMessage` explains. Its service account has no roles.

```mermaid
sequenceDiagram
  actor Staff as Reviewer or admin
  participant Gate as RoleGate
  participant Setup as TwoStepSetup
  participant Auth as Authentication
  participant Rules as firestore.rules

  Staff->>Gate: Open Review or People
  Gate->>Setup: No second step on this sign-in
  Setup->>Auth: confirmItIsYou, then generateSecret
  Setup-->>Staff: QR code and key
  Staff->>Setup: Code from the authenticator app
  Setup->>Auth: enroll, then sign out
  Staff->>Auth: Sign in, then the code (finishTwoStep)
  Auth-->>Staff: Token with sign_in_second_factor
  Staff->>Rules: Review or People actions
  Rules-->>Staff: Allowed: hasSecondFactor()
```

`tests/rules/access.spec.ts`, `tests/functions/checkSignUpEmail.spec.ts`, `apps/web/tests/TwoStepSetup.spec.tsx` and `apps/web/e2e/two-step.spec.ts` cover this.

## Roles and Review

Reviewers and admins have an entry in `roles/{lowercase email}` holding their `role`. Everyone else is a member, so members have no entry. Roles are keyed by email rather than account id because admins grant them by email, often before the person has signed in. Each role can do everything the ones before it can:

| Role | Can also |
| --- | --- |
| Member | Highlight, bookmark, take notes, vote, add verses, start topics and report verses |
| Reviewer | Remove reported verses or keep them, and approve or reject topics people start, on the Review page (`/review`) |
| Admin | Give, change and remove roles and block accounts, on the People page (`/people`), and set the [verse of the day](#verse-of-the-day) from the home page |

- **Roles in code:** `ROLES`, `canReview` and `isAdmin` in `packages/core/src/roles.ts`. `getAccess` in `apps/web/src/firebase/access.ts` reads the person's `roles` entry once their email is verified, and the auth store keeps it. `RoleGate` shows a page only to its roles and `useAccountLinks` lists the pages each role can open. These only shape the interface; `myRole`, `isReviewer` and `isAdmin` in `firestore.rules` enforce it.
- **Managing roles:** only admins can read or change `roles`, and never their own entry, so there is always an admin and nobody can promote themselves. Each write records `updatedBy` and `updatedAt`. On the People page, `apps/web/src/firebase/people.ts` gives a role by email (`giveRole`, refused if the email already has one, so it is changed in the list instead), changes it (`changeRole`), or makes someone a member again by deleting the entry (`removeRole`). A role can be given before the person has signed in. The first admin is set in the console; see [DEPLOYMENT.md](docs/DEPLOYMENT.md#roles).
- **The queue:** `useReviewQueue` loads the open reports and pending topics, oldest first, which needs the two `status, createdAt` indexes. `groupReports` gathers reports by topic and verse, so a reviewer decides once for each. The account menu shows how many are waiting. A decision stays on the page, with its outcome, until the queue next loads.
- **Resolving reports:** `resolveReports` closes every report in a group in one transaction. Removing also creates `topics/{slug}/removed/{key}` in the same write, and the rules only accept a report closed as removed when that document exists afterwards.
- **Deciding topics:** `decideTopic` sets a pending topic to approved or rejected, once. Approved topics join the Topics page and search links; rejected ones are hidden and closed to new verses.
- **Undoing a decision:** the app cannot. In the console, delete a removed verse's `removed` document, or set a topic back to `pending` so it returns to the queue.

```mermaid
flowchart LR
  entry[("roles/email<br/>reviewers and admins")] --> getAccess["getAccess<br/>auth store role"]
  getAccess --> links["useAccountLinks<br/>account menu"]
  getAccess --> gate["RoleGate"]
  gate -- "canReview" --> review["ReviewPage<br/>useReviewQueue"]
  gate -- "isAdmin" --> people["PeoplePage<br/>usePeople"]
  review -- "resolveReports" --> reports[("reports")]
  review -- "resolveReports" --> removed[("topics/slug/removed")]
  review -- "decideTopic" --> topics[("topics/slug")]
  people -- "giveRole, changeRole, removeRole" --> entry
```

`firestore.rules` checks every write in this diagram with `isReviewer` or `isAdmin`.

```mermaid
stateDiagram-v2
  direction LR
  state "Topic someone started" as topic {
    [*] --> pending: first verse added
    pending --> approved: Approve
    pending --> rejected: Reject
  }
  state "Report" as report {
    [*] --> open: Report
    open --> removed: Remove from topic
    open --> kept: Keep it
  }
```

```mermaid
sequenceDiagram
  actor Reviewer
  participant Page as ReviewPage
  participant Fn as resolveReports
  participant Firestore
  participant Rules as firestore.rules

  Reviewer->>Page: Remove from topic
  Page->>Fn: useReviewQueue.resolve(group, removed)
  Fn->>Firestore: Transaction: is the verse already removed?
  Fn->>Firestore: Create topics/slug/removed/key, and close each report in the group
  Firestore->>Rules: Check each write against the state after all of them
  alt Reviewer, and the removed document exists after the write
    Rules-->>Firestore: Allow
    Firestore-->>Page: Done, mark the item removed and refresh the topic
  else Anything else
    Rules-->>Firestore: Deny the whole transaction
    Firestore-->>Page: Error, nothing changed
  end
```

### Blocking

Admins block an account that misuses Bible Center. A blocked account can still read, but the rules refuse everything it writes, at once, unlike disabling the account in the console, which waits for its sign-in token to expire.

- **Records:** `blockedUsers/{uid}` holds the account's email, who blocked it and when, and whether its content was removed (`BlockedAccountRecord` in `packages/core/src/accounts.ts`). `isBlocked()` in `firestore.rules` checks it in `canWrite()`, which every write rule uses, and in `isReviewer()` and `isAdmin()`, so a blocked reviewer or admin cannot act either. Admins list and unblock; nobody writes the records directly.
- **The function:** `blockAccount` in `apps/functions` is a callable function, so it can find an account by email with the Admin SDK, which the People page needs. It checks the caller as `isAdmin` does (`requireAdmin`), refuses to block the caller, and writes the record. With `removeContent`, `userContent.ts` also takes away the account's upvotes (each with its count, as the rules require of people), deletes its reports and the verses it added, and rejects the topics it started. Those queries need the collection-group single-field indexes on `votes.uid` and `verses.createdBy` in `firestore.indexes.json`.
- **In the app:** the People page blocks by email and lists blocked accounts with Unblock (`BlockedAccounts`). On the Review page, admins see when the account behind each reported verse, report and new topic joined, read from `users/{uid}.createdAt`, which the rules let admins read, and can block it there (`AccountLine`). Both use `BlockDialog` and `useBlockedAccounts`.
- **For the blocked account:** the auth store reads its own `blockedUsers` entry at sign-in (`isAccountBlocked`), and checks again whenever a save is refused for permission (`wasRefusedForBlock`, from the query client's mutation cache and from the report and add-verse dialogs). While `isBlocked`, each place that would save says why it cannot, with `BlockedNotice` and the support address in `SupportContact`, and turns its controls off: topic votes, adding and reporting; the reader's annotation tools and note editing; the memory list; Remove on My verses and Memorize; and, for staff, the Review and People pages through `RoleGate` and setting the verse of the day. Reading, practicing and the word study work as before.
- **Service account:** `blockAccount` runs as `sa-bc-block-account-<env>`, which can read and write Firestore and look up accounts, and nothing else; see [DEPLOYMENT.md](docs/DEPLOYMENT.md#cloud-functions).

```mermaid
sequenceDiagram
  actor Admin
  participant Page as People or Review page
  participant Fn as blockAccount
  participant Auth as Authentication
  participant Firestore

  Admin->>Page: Block, by email or from an item
  Page->>Fn: Call with App Check and ID tokens
  Fn->>Firestore: requireAdmin: roles/email is admin, not blocked
  alt By email
    Fn->>Auth: getUserByEmail
  end
  Fn->>Firestore: Set blockedUsers/uid
  opt Also remove its content
    Fn->>Firestore: Remove its votes and counts, delete its reports and verses, reject its topics
  end
  Fn-->>Page: Blocked
  Note over Firestore: From now on, canWrite() refuses every write from that account
```

`tests/rules/blockedUsers.spec.ts` and `tests/functions/blockAccount.spec.ts` cover this.

### Account Deletion

Anyone signed in can delete their account from the account menu, as the privacy policy at `/privacy` (`PrivacyPage`, linked from the footer and the register screen) promises. `DeleteAccountDialog` lists what goes and what stays, and asks the person to type "delete". It calls the `deleteAccount` function, then signs out, and the home page says the account is gone.

- **What goes:** `deleteAccount` in `apps/functions` takes away the account's upvotes with their counts and deletes its reports (shared with [blocking](#blocking) in `userContent.ts`), deletes its boards with their items and photos (`deleteBoardsOf`), then deletes `users/{uid}` with its annotations, bookmark collections and memory list, its `blockedUsers` entry, and its `roles` entry, then the account itself. The account goes last, so a failure partway leaves the person signed in to try again.
- **What stays:** the verses it added and the topics it started, which others may have upvoted or added to, with `createdBy` removed (`unlinkAddedContent`), so nothing links them to the person.
- **The role**, keyed by email, is removed only for a verified email (`requireSignedIn`), since anyone can register an unverified account with someone else's address.
- **Service account:** it runs as `sa-bc-delete-account-<env>`, the only one allowed to delete accounts; see [DEPLOYMENT.md](docs/DEPLOYMENT.md#cloud-functions).

```mermaid
sequenceDiagram
  actor Person
  participant Dialog as DeleteAccountDialog
  participant Fn as deleteAccount
  participant Firestore
  participant Storage as Cloud Storage
  participant Auth as Authentication

  Person->>Dialog: Delete account, then type "delete"
  Dialog->>Fn: Call with App Check and ID tokens
  Fn->>Firestore: Remove its votes and counts, delete its reports
  Fn->>Firestore: Unlink the verses and topics it added
  Fn->>Storage: Delete the photos on its boards
  Fn->>Firestore: Delete its boards and their items
  Fn->>Firestore: Delete users/uid with its annotations, collections and memory list, and its block record
  opt Verified email
    Fn->>Firestore: Delete roles/email
  end
  Fn->>Auth: deleteUser, last
  Fn-->>Dialog: Done
  Dialog->>Person: Sign out, and the home page says the account is gone
```

`tests/functions/deleteAccount.spec.ts` and `apps/web/e2e/account.spec.ts` cover this.

### Privacy Policy Changes

Settled with the owner on December 28, 2026. The policy promises that a change to what is kept is shown at the next sign-in, so `PolicyNotice`, in `AppLayout`, tells people who joined before the change.

```mermaid
flowchart TD
  change["policyChange.ts<br/>POLICY_CHANGE: id, joinedBefore, summary"] --> due{"shouldTell"}
  record[("users/{uid}<br/>createdAt, policyChangeSeen")] -- "loadUserSettings, once signed in" --> due
  due -- "Joined before it, not seen" --> notice["PolicyNotice, under the app bar"]
  due -- "Joined since, or seen" --> none["Nothing shown"]
  notice -- "Got it: savePolicyChangeSeen" --> record
  notice -- "Got it, account blocked" --> visit["Hidden until the page is loaded again"]
```

- **Changing the policy:** set `POLICY_LAST_UPDATED` in `policyChange.ts` with every change. When what is kept changes, replace `POLICY_CHANGE` too, with a `joinedBefore` a little after the release, so nobody who joined just before it is missed; someone who joins just after may see a notice they did not need.
- **What the policy says about backups** comes from the Google Cloud settings, not the code: Cloud Storage's soft delete keeps deleted photos for 7 days, and production's Firestore backups, daily and weekly, are kept for 14 weeks. Change the policy if those change.

`apps/web/tests/policyChange.spec.ts`, `apps/web/e2e/account.spec.ts` and `tests/rules/users.spec.ts` cover this.

## Security

This repository and the app are public, so assume hostile use. Vulnerabilities are reported privately through GitHub, as [SECURITY.md](SECURITY.md) describes.

- **Firestore** denies everything unless a collection opts in. Rules validate each field and tests cover them.
- **Cloud Storage** holds only the photos on boards, and `storage.rules` denies everything else. Only a board's owner can reach its photos, and only up to the size reserved for each in Firestore.
- **App Check** starts before any Firebase service makes requests, since each takes its app from `apps/web/src/firebase/app.ts`, which starts it, and stays off against the emulators. It is enforced for Firestore and Authentication, and Cloud Storage covers it from its first deploy, so requests from anything but the deployed app, or a machine with a registered debug token, are rejected. See [DEPLOYMENT.md](docs/DEPLOYMENT.md#app-check-setup).
- **Deploys** are refused without a site key, or with a debug token or emulator flag (`scripts/check-firebase-config.ts`).
- **Secrets** live in Secret Manager. `VITE_` variables end up in the public bundle, so they never hold secrets.
- **Paid or limited services** are reached only through Cloud Functions with App Check, sign-in where appropriate, per-user limits, and a budget cap.
- **Hosting** sends `nosniff`, `X-Frame-Options` and `Referrer-Policy` headers, and the Content Security Policy below.

### Content Security Policy

`firebase.json` sends one policy with every page, for both projects. The browser blocks whatever it does not list, so text that somehow became a script could not run, load code from elsewhere or send data to another site.

| Directive | Allows, besides the site itself | For |
| --- | --- | --- |
| `script-src` | `apis.google.com`, and `/recaptcha/` on `www.google.com` and `www.gstatic.com` | Google sign-in's popup, App Check |
| `style-src`, `font-src` | Google Fonts, and inline styles | Fonts; Mantine adds its styles inline |
| `img-src` | `data:`, `blob:`, `i.ytimg.com` | The two-step QR code, board photos, YouTube stills |
| `connect-src` | Each Firebase service's address, both projects' Cloud Functions, reCAPTCHA | Firebase, App Check |
| `frame-src` | Both projects' `firebaseapp.com`, reCAPTCHA, YouTube, Vimeo and Facebook | Sign-in, App Check, board videos |
| `object-src`, `base-uri`, `frame-ancestors` | Nothing at all | Plugins, changed base addresses, and other sites framing the app |

- **A list of hosts, not nonces.** Hosting serves static files, so it cannot put a new nonce in each response. A list is weaker if a listed host serves something abusable, which is why the Google hosts are limited to `/recaptcha/` where they can be. The app also never inserts HTML from text (no `dangerouslySetInnerHTML`).
- **Not used:** Trusted Types, since Mantine writes its styles through `innerHTML`, and violation reports, since there is no service to receive them.
- **The dev server sends it too,** with Vite's inline script and the emulators added (`scripts/content-security-policy.ts`), so every E2E test runs under it.
- **To use a new outside address,** such as another video provider, add it to the policy in `firebase.json`, to the narrowest directive that works, and restart the dev server.

### Write Limits

One account cannot flood reviewers or run up Firestore costs. The limits are in `packages/core/src/limits.ts`, and `firestore.rules` enforces the same numbers:

| Limit | Value | Kept on `users/{uid}` |
| --- | --- | --- |
| Annotations kept | 5,000 | `annotationCount` |
| Memory list verses kept | 500 | `memoryVerseCount` |
| Bookmark collections kept | 100 | `collectionCount` |
| Boards kept | 100 | `boardCount` |
| Photos on boards, together | 1 GB | `photoBytes`, with `photoChange` |
| Items on one board | 500 | `itemCount` on `boards/{boardId}`, with `itemChange` |
| Time between reports | 1 minute | `lastReportAt` |
| Time between starting topics | 10 minutes | `lastTopicAt` |

- **Counts** work like upvotes: creating a counted document must raise its count by one in the same write, below the limit (`addsToCount`), and deleting one must lower it (`takesFromCount`). A write may raise two counts at once, as a first bookmark does with its collection. Only `deleteCollection` deletes collections, lowering both counts through the Admin SDK, since that can take away many bookmarks at once. Lowering a count is only accepted when the document named in `annotationChange` or `memoryVerseChange` is deleted in that write, so nobody can lower their count to get past the limit. Raising it alone only hurts the person doing it. Records from before counts start at 0, so older documents are not counted until the person deletes some.
- **Cooldowns** stamp the server's time on the record in the same write as the report or topic (`stampsAfterCooldown`), and need the last stamp to be old enough. The stamp can only move to now, so it cannot be cleared or backdated.
- **In the app**, `apps/web/src/firebase/userRecord.ts` makes these changes inside each write's transaction, and throws `WriteLimitError` before writing when a limit is reached. `removeAnnotations` removes several one after another, since the rules accept one count change per write and simultaneous ones would be refused rather than retried. The same applies to two tabs saving at once, which is rare enough to leave.
- **Messages** follow the approved `Limits` mockup. `limitOf` tells a `WriteLimitError` from a failed connection: `ReportDialog` and `AddVerseDialog` say when the next report or topic can be sent (`formatTime`) and turn off their buttons, and the reader and `MemoryListBox` say the list is full and link to where to make room.

```mermaid
sequenceDiagram
  actor User
  participant Fn as addAnnotation
  participant Firestore
  participant Rules as firestore.rules

  User->>Fn: Highlight a verse
  Fn->>Firestore: Transaction: read users/uid
  alt annotationCount has reached WRITE_LIMITS.annotations
    Fn-->>User: WriteLimitError, nothing written
  else Below the limit
    Fn->>Firestore: Create the annotation, and set annotationCount + 1
    Firestore->>Rules: Check each write against the state after both
    alt The count rose by one, below 5,000
      Rules-->>Firestore: Allow
    else Anything else
      Rules-->>Firestore: Deny the whole transaction
    end
  end
```

`tests/rules/users.spec.ts`, `memoryVerses.spec.ts`, `collections.spec.ts` and `topics.spec.ts` try each way around the limits.

### What Is Public

Anything one account writes that others can read is checked here, since open sign-up lets anyone write it. Everything else, including annotations, notes, memory lists, settings and who voted for what, is readable only by its owner.

| Collection | Others can read | Free text | Reviewed before others see it |
| --- | --- | --- | --- |
| `topics/{slug}` | The name, status, and the starter's account id | The name: up to 80 lowercase characters, which must reduce to the topic's slug, so its letters and digits are the ones in its link | Yes. A pending topic is not listed or linked from search until a reviewer approves it |
| `topics/{slug}/verses/{key}` | The reference, its upvote count, and the adder's account id | None | No. A reviewer removes a verse that does not belong when it is reported |
| `topics/{slug}/removed/{key}` | Which verses reviewers removed | None | Written only by reviewers |
| `dailyVerses/{date}` | The reference | None | Written only by admins |
| `reports/{id}` | Reviewers only | Details, up to 500 characters | Not public |

A pending topic is still reachable by its link, which is deliberate, since its starter shares it to gather votes. That is no more exposure than the URL itself: `/topics/<any words>` shows "What does the Bible say about <those words>" even when no topic exists, so hiding pending names would not stop someone from sharing an offensive link. What matters is that no free text an account writes is listed, searchable or linked from the app until a reviewer approves it. Verses added to a topic show at once, but they are only references to text Bible Center already has, and each one keeps the account id of whoever added it.

## Environments and Delivery

Staging and production are separate Firebase projects, with separate accounts, data, roles and service accounts. `scripts/environments.ts` gives each project its Vite mode, so a deploy builds only that project's config. Locally, commands talk to the emulators, and only `dev:staging` and a deploy by hand reach a real project:

```mermaid
flowchart LR
  dev["npm run dev"] -- ".env.development" --> emulators["Local emulators<br/>demo-bible-center"]
  e2e["npm run test:e2e"] -- ".env.development" --> emulators
  rules["npm run test:emulator"] --> emulators
  devStaging["npm run dev:staging"] -- ".env.staging<br/>.env.staging.local" --> staging["vs-bible-center-dev<br/>vs-bible-center-dev.web.app"]
  deployStaging["npm run deploy:staging<br/>any branch, to try it"] --> buildStaging["build-hosting.ts<br/>vp build --mode staging"]
  buildStaging --> staging
```

### Releasing

Merging a pull request releases it. `main` only takes pull requests whose CI checks pass and that are up to date with it, so what merges is what was tried on staging. The tests do not run again after the merge: `release.yml` deploys the commit to staging, then production, signing in through each project's Workload Identity pool, which trusts only this repository's `main`:

```mermaid
flowchart LR
  pr["Pull request<br/>tried on staging by hand"] --> checks["ci.yml: checks,<br/>emulator-tests"]
  checks --> merge["Merge to main<br/>branch protection"]
  merge --> deployStaging["release.yml: deploy-staging<br/>deploy.yml"]
  deployStaging --> deployProd["release.yml: deploy-production<br/>deploy.yml"]
  deployStaging -- "pool github<br/>sa-bc-github-deploy-dev" --> stagingHooks["build-hosting.ts<br/>--mode staging"]
  stagingHooks --> staging["vs-bible-center-dev<br/>vs-bible-center-dev.web.app"]
  deployProd -- "pool github<br/>sa-bc-github-deploy-prod" --> prodHooks["check-release.ts<br/>build-hosting.ts<br/>--mode production"]
  prodHooks --> production["vs-bible-center-prod<br/>vs-bible-center.web.app"]
```

Each deploy runs `firebase.json`'s predeploy hooks, whether from CI or a laptop: `check-release.ts` refuses a production deploy of anything but a clean checkout of `main` as it is on GitHub, and `build-hosting.ts` refuses a build with the wrong project's config, a missing App Check key or a debug token. Details are in [DEVELOPMENT.md](docs/DEVELOPMENT.md#environment-files) and [DEPLOYMENT.md](docs/DEPLOYMENT.md#releasing).

## Licensing

The code is under [PolyForm Noncommercial 1.0.0](LICENSE): anyone may use, change and share it for noncommercial purposes, but not sell it or charge for it. It is source-available rather than OSI open source, and it does not require people to publish their changes.

Bible text and datasets keep their own licenses, and the app must credit OpenBible and STEP Bible. The word panel credits STEP Bible and Tyndale House with a link to STEPBible's data, and [Original Languages](#original-languages) notes the changes made to it.

## Diagram Index

Before finishing a change, check whether it touches a source below, and update that diagram in the same change. "Planned" diagrams show the approved design; check them against the code when building that feature.

| Diagram | Sources | State |
| --- | --- | --- |
| [System Overview](#system-overview) | `firebase.json`, `apps/web/src/firebase/`, `apps/functions/`, `storage.rules` | Partly built |
| [App Loading](#app-loading) | `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/src/pages/lazyPage.tsx`, `apps/web/src/pages/PageError.tsx`, `apps/web/src/stores/auth.ts`, `apps/web/src/firebase/` | Built |
| [Reading Flow](#reading-flow) | `apps/web/src/pages/ReaderPage.tsx`, `apps/web/src/bible/lastReading.ts`, `apps/web/src/components/reader/ContinueReading.tsx`, `apps/web/src/bible/translations.ts`, `scripts/build-bible-data.ts` | Built |
| [Search](#search) | `apps/web/src/pages/SearchPage.tsx`, `packages/core/src/references.ts`, `apps/web/src/bible/phraseSearch.ts`, `scripts/build-bible-data.ts` | Built |
| [Annotations](#annotations), data model, selection and pages | `firestore.rules`, `packages/core/src/annotations.ts`, `packages/core/src/collections.ts`, `apps/web/src/firebase/annotations.ts`, `apps/web/src/components/reader/ChapterVerses.tsx`, `apps/web/src/firebase/settings.ts`, `firestore.indexes.json`, `apps/web/src/components/annotationQueryKeys.ts`, `apps/web/src/components/myVerses/`, `apps/web/src/pages/MyVersesPage.tsx` | Built |
| [Memorization](#memorization), flow and data model | `packages/core/src/memorize.ts`, `apps/web/src/firebase/memoryVerses.ts`, `apps/web/src/components/memorize/`, `apps/web/src/pages/MemorizePage.tsx`, `apps/web/src/pages/MemorizePracticePage.tsx`, `firestore.rules` | Built |
| [Verse of the Day](#verse-of-the-day), choosing and building the list | `packages/core/src/dailyVerses.ts`, `apps/web/src/firebase/dailyVerses.ts`, `apps/web/src/components/verseOfTheDay/`, `scripts/build-daily-verses.ts`, `firestore.rules` | Built |
| [Topic Search](#topic-search) | `packages/core/src/topicScore.ts`, `packages/core/src/topics.ts`, `apps/web/src/pages/TopicPage.tsx`, `suggestVerses` | Built, AI suggestions planned |
| [Voting](#voting), data model and upvoting | `firestore.rules`, `firestore.indexes.json`, `apps/web/src/firebase/topics.ts`, `apps/web/src/components/topics/` | Built |
| [Original Languages](#original-languages) | `scripts/build-word-data.ts`, `packages/core/src/words.ts`, `apps/web/src/bible/wordData.ts`, `apps/web/src/components/reader/WordStudy.tsx`, `apps/web/src/components/reader/useVerseWords.ts`, `apps/web/src/pages/ReaderPage.tsx` | Built |
| [Roles and Review](#roles-and-review), structure, statuses and resolving a report | `packages/core/src/roles.ts`, `packages/core/src/review.ts`, `apps/web/src/firebase/review.ts`, `apps/web/src/firebase/people.ts`, `apps/web/src/components/review/`, `apps/web/src/components/people/`, `apps/web/src/components/RoleGate.tsx`, `apps/web/src/components/useAccountLinks.ts`, `apps/web/src/pages/ReviewPage.tsx`, `apps/web/src/pages/PeoplePage.tsx`, `firestore.rules` | Built |
| [OpenBible Data](#openbible-data) | `scripts/build-topic-data.ts`, `apps/web/src/topics/topicData.ts`, `apps/web/src/pages/TopicPage.tsx`, `apps/web/src/pages/TopicsPage.tsx`, `apps/web/src/pages/SearchPage.tsx` | Built |
| [Authentication and Access](#authentication-and-access) | `firestore.rules`, `apps/web/src/stores/auth.ts`, `apps/web/src/firebase/access.ts`, `apps/web/src/pages/SignInPage.tsx` | Built |
| [Two-Step Sign-In](#two-step-sign-in) | `firestore.rules`, `apps/web/src/firebase/twoStep.ts`, `apps/web/src/components/account/TwoStepSetup.tsx`, `apps/web/src/components/RoleGate.tsx`, `apps/web/src/stores/auth.ts`, `apps/functions/src/checkSignUpEmail.ts` | Built |
| [Account Deletion](#account-deletion) | `apps/functions/src/deleteAccount.ts`, `apps/functions/src/userContent.ts`, `apps/functions/src/deleteBoard.ts`, `apps/web/src/components/account/`, `apps/web/src/firebase/account.ts` | Built |
| [Privacy Policy Changes](#privacy-policy-changes) | `apps/web/src/components/privacy/`, `apps/web/src/firebase/settings.ts`, `firestore.rules` | Built |
| [Blocking](#blocking) | `apps/functions/src/`, `firestore.rules`, `apps/web/src/firebase/blocking.ts`, `apps/web/src/components/blocking/`, `apps/web/src/components/review/AccountLine.tsx`, `apps/web/src/components/people/BlockedAccounts.tsx` | Built |
| [Bookmark Collections](#bookmark-collections), deleting one | `packages/core/src/collections.ts`, `apps/web/src/firebase/collections.ts`, `apps/web/src/components/collections/`, `apps/web/src/components/reader/BookmarkChoices.tsx`, `apps/web/src/components/myVerses/CollectionPicker.tsx`, `apps/functions/src/deleteCollection.ts`, `firestore.rules` | Built |
| [Boards](#boards): [data model and adding a photo](#board-data), [saving on the board, reading board links and saving a carousel](#on-the-board), [sample boards](#sample-boards), [printing](#printing), [deleting a board](#deleting-a-board) | `packages/core/src/boards.ts`, `firestore.rules`, `storage.rules`, `apps/functions/src/deleteBoard.ts`, `apps/web/src/firebase/boards.ts`, `apps/web/src/firebase/boardItems.ts`, `apps/web/src/firebase/photos.ts`, `apps/web/src/components/boards/`, `apps/web/src/pages/BoardsPage.tsx`, `apps/web/src/pages/BoardPage.tsx`, `apps/web/src/pages/SampleBoardPage.tsx`, `apps/web/src/firebase/settings.ts` | Built |
| [Write Limits](#write-limits) | `packages/core/src/limits.ts`, `packages/core/src/boards.ts`, `apps/web/src/firebase/userRecord.ts`, `apps/web/src/firebase/annotations.ts`, `apps/web/src/firebase/collections.ts`, `apps/web/src/firebase/memoryVerses.ts`, `apps/web/src/firebase/topics.ts`, `firestore.rules` | Built |
| [Environments and Delivery](#environments-and-delivery) and [Releasing](#releasing) | `package.json`, `apps/web/.env.*`, `firebase.json`, `.firebaserc`, `scripts/environments.ts`, `scripts/build-hosting.ts`, `scripts/check-release.ts`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `.github/workflows/deploy.yml`, the Workload Identity pools and branch protection | Built |
