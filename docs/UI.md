# UI

What each page does and how it looks, as the approved [mockups](../ARCHITECTURE.md#mockups) show. The desktop app bar also has a Search link, which the mockups do not show, so search can be reached from any page.

## Design Language

The look comes from a printed study Bible: blue-black ink on thin paper, red verse numbers, a ribbon marker, and a thumb index.

**The thumb index is the signature element.** Stepped tabs for each section of the Bible (Law, History, Wisdom, Prophets, Gospels, Letters, Revelation) sit on the right edge of the page, and the current section sticks out further. On phones they move into a menu that slides in from the left, opened with a menu button: the tabs step along the drawer's edge, and selecting one lists its books. Everything around them stays quiet, so avoid adding other decoration.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| Page | `#F6F7F5` | `#0F1830` | Background |
| Ink | `#16213A` | `#E8EAF0` | Text |
| Muted | `#55607A` | `#A5AEC4` | Secondary text |
| Line | `#D5DAE3` | `#2A3556` | Borders |
| Accent (lapis) | `#1F3F94` | `#9DB4F5` | Actions, links, current tab |
| Rubric | `#A8231C` | `#F4978B` | Verse numbers, references, selected words |
| Ribbon | `#A8231C` | `#D9584C` | Bookmark ribbon |
| Highlight yellow | `#F7E7AE` | `#51451C` | Yellow highlights, and matched words in search results |
| Highlight green | `#D3EBC6` | `#24482E` | Green highlights |
| Highlight blue | `#CFE0F7` | `#1F3B6B` | Blue highlights |
| Highlight orange | `#F9D5B3` | `#5C3518` | Orange highlights |
| Highlight purple | `#E3D5F2` | `#44295F` | Purple highlights |
| Panel | `#ECEFF4` | `#16213F` | Study panel, notices |
| Field | `#FFFFFF` | `#16213F` | Inputs |

| Role | Typeface |
| --- | --- |
| Scripture and headings | Literata |
| Interface | Schibsted Grotesk |
| Hebrew | Noto Serif Hebrew |
| Greek | Gentium Book Plus |

Other rules:

- Left-align content, with scripture line lengths under about 70 characters.
- Touch targets are at least 44px, and focus is always visible.
- Use sentence case. Avoid all-caps labels and decorative numbering.
- Hebrew reads right to left and is never reversed or flattened.

**The site icon** is a white page with a red ribbon on a lapis tile, drawn in `apps/web/public/favicon.svg`. After changing it, run `npm run icons` to regenerate the PNGs that Safari and iOS use for bookmarks and the home screen.

## Global

- A blocked account can still read, search, practice and study words. Wherever it would save something, a notice says it is blocked, with the support address, in place of the controls. A save refused because the account was blocked during the visit says so in the same words.
- Toggle between light and dark mode, in the app bar at every width. The system setting applies until the user chooses.
- Works at phone widths.
- Pages showing data credit their source: OpenBible, STEP Bible, or the translation.
- The footer links About Bible Center and the privacy policy, at every width.
- On phones, the menu button opens the phone menu: Search, Read, Topics, Memorize, Boards (once signed in), and the sections of the Bible with their books. Account pages and deleting the account are only in the account menu.

## Pages

| Page | Purpose | Signed in? |
| --- | --- | --- |
| Home (`/`) | Verse of the Day, the search box, and the common topics with a link to more. The verse is for the viewer's own date, in their translation, with its reference linking to the verse in the reader, "Read the chapter", and "Memorize". Admins also get "Set verse of the day", a dialog to pick a date, then choose automatically or type a verse or passage, with a preview of what visitors will see. | No (admins can set the verse) |
| Reader (`/read/:book/:chapter`) | One chapter of a translation, with book, chapter and translation pickers, and arrows that cross between books. `/read`, where Read in the app bar and phone menu leads, opens the last chapter opened in this browser, or Genesis 1 for a new visitor | No |
| Reader annotations | Anyone can tap a verse to select it, for its original words. Signed in, tap another to make a range, then highlight, bookmark or add a note. The tools start with "Highlight" and a swatch for each of the five colors, set off by a line (on phones, on a row of their own). Choosing one highlights the selected verses in that color, and only those: clearing one verse of a highlighted range keeps the verses either side. When every selected verse has one color, it is checked and the label says, for example, "John 1:1 is highlighted green. Choose another color to change it, or green again to remove it." A link to a verse outlines it until a verse is tapped, which also drops `#v3` from the URL. Bookmark opens a popover (a sheet on phones) titled "Save Psalm 23:3 to", listing every collection with its bookmark count, as `ReaderBookmarkCollections` shows. Nothing is checked for a verse not yet bookmarked, and Save stays disabled until something is; for a bookmarked one, the collections holding it are checked, and the tool reads "Bookmarked". Save adds the selection to each newly checked collection and takes it out of each unchecked one; with every box unchecked it becomes a red "Remove bookmark". "New collection" adds a name field, and the new collection is checked once added. Someone with no collections sees "Bookmarks", which their first bookmark creates. The label names the collections, such as "Psalm 23:3 is bookmarked in Bookmarks and Comfort." Anyone can choose Memorize for the selection. Highlights show on the text in their color, a bookmark shows a marker on its first verse and the ribbon, and a note shows beneath its last verse with a link to edit it. An account keeps up to 5,000 annotations; at that point the reader says so and links to My verses. | Yes |
| My verses (`/my-verses`) | All of a user's highlights, bookmarks and notes, each labelled with its kind, which names a highlight's color ("Green highlight"), filtered by type and ordered by recently added or Bible order, in the selected translation, 20 at a time with "Show more". Under Bookmarks, the collection shown is named in a heading with its bookmark count (left out on phones) and kept in the URL (`?show=bookmark&collection=<id>`). The heading opens a list of every collection with its count, the one shown checked, and "New collection" at the end; a long list scrolls above it. A "⋯" menu beside the heading has Rename and Delete collection, at every width, as `MyVersesCollectionMenu` and `PhoneMyVersesCollectionMenu` show. Renaming and creating edit the name in place of the heading. Deleting asks first, saying how many bookmarks go with it, and that verses also saved to other collections stay in those; then a note says what was deleted. In All, a bookmark is labelled "Bookmark in <collection>", and a verse in two collections is listed twice. A bookmark's remove button reads "Remove from <collection>". Removing one asks first. On narrow phones the translation picker shows initialisms, such as KJV. Reached from the account menu, once allowed to annotate. | Yes |
| Original languages | A panel beside the reader with the selected verse's words, which stays in view as the chapter scrolls: Hebrew (or Aramaic) in the Old Testament, Greek in the New, following the Greek the selected translation translates. Selecting a word shows its transliteration, English, dictionary form, meaning, grammar and Strong's number, linked to STEP Bible. With several verses selected, the panel starts on the first, with arrows to step through the rest and a line such as "Verse 2 of the 3 selected", and the verse it is on has its number underlined in the text. Before a verse is selected, and after it is deselected, the panel says to select one; it keeps the verse's words when a highlight, bookmark or note closes the tools. On phones, a "Hebrew words" or "Greek words" button among the verse's tools opens it in a sheet. Credits STEP Bible. | No |
| Search (`/search?q=`) | Passages for references, or the closest verses for wording with matched words highlighted, in the selected translation. Opened from the home page box, the app bar or the phone menu. A search that is exactly a topic's name, such as "marriage", links to that topic first. | No |
| Topics (`/topics`) | Find a topic by name, the common topics, and every topic from A to Z (`?letter=g`). A name with no topic offers to start it. | No |
| Topic (`/topics/:slug`) | Ranked verses for "What does the Bible say about ___?", 20 at a time, with OpenBible's counts and credit. Signed in, upvote or remove an upvote, add a verse (which counts as an upvote, and starts the topic if nobody has), and report one for review. A second report within a minute, or a second new topic within ten minutes, says when the next can be sent. An account less than a week old sees when it can vote, such as "You can upvote and add verses after November 23 at 2:15 PM", with its vote boxes turned off and no Add button, and can still report. Signed out, the vote boxes lead to sign in. A topic with no verses says so. Verses a reviewer removed are left out and cannot be added back, and a rejected topic says it is not available. | To vote, add or report |
| Sign in (`/sign-in`) | Google or email and password, registering, password reset and confirming an email. Anyone with a verified email can sign up. Registering says the minimum age, 13, and links the privacy policy. An account with two-step sign-in is asked for its authenticator app's code after its password or Google, with a way back and the support address for a lost phone. A sign-up from a temporary email service is refused and told why. | No |
| Review (`/review`) | Reported verses, grouped by verse and topic, to remove from the topic or keep, and topics people started, to approve or reject. A decision shows its outcome in place of the buttons. Nothing waiting says "Nothing to review". Reached from the account menu, with a count of what is waiting. Admins also see when the account behind each reported verse, report and new topic joined, with "Block this account". Until the reviewer has signed in with two-step sign-in, the page offers to set it up instead: confirm it is them, scan a QR code or type a key, enter a code, then sign in again. | Reviewers and admins |
| People (`/people`) | Reviewers and admins: give a role by email (refused if the email already has one), change it, or make someone a member again. Admins cannot change their own. Below, blocked accounts: block one by email, which asks first and offers to remove its upvotes, verses, topics and reports, and unblock any, each noting when and by whom it was blocked. Reached from the account menu. Like Review, it needs two-step sign-in first. | Admins |
| Memorize (`/memorize`) | Start practicing any one reference, and, signed in, the memory list: "Ready to review" (memorized verses a week after they were last practiced), "Learning" and "Memorized", each with Practice and Remove. Signed out, it offers sign-in; with nothing on the list, it says how to start. In the app bar and phone menu. | For the list |
| Practice (`/memorize/practice?passage=`) | One verse or passage in the selected translation, as a flash card (the reference, then the verse, then "Did you have it?") or fading words (`&mode=fading`: five steps from every word to none, selecting a blank shows its word). Beneath, add it to the memory list, or mark it memorized or still learning. A reference that does not exist says so. The list holds up to 500 verses; a full list says so, and practice still works. | For the list |
| Boards (`/boards`) | A signed-in user's boards, most recently edited first, as cards with a picture of the board, its title, how many items it holds and when it was last edited, as `Boards` shows. "New board" beside the heading, or "Start a board" when there are none, asks for a title. A card's "⋯" menu has Rename and Delete board; deleting asks first, saying how many items and photos go with it. Afterwards a note says what was done, with "Open it" for a new board. At 100 boards, New board says that is the most an account can keep. A blocked account sees its boards but cannot change them. In the app bar and phone menu once signed in. | Yes |
| Board (`/boards/:boardId`) | One board, filling the window under its own bar: Back to boards, the title, search, the translation for its verses, the theme and "Add item", as `Board` shows. Its dotted paper pans by dragging empty space or scrolling, and zooms with the buttons at the bottom right (out, the percentage to reset, in, and "Show every item"), with Ctrl or ⌘ and the wheel, or by pinching. Add item offers Text (a note in one of the five highlight colors) and Verse (one verse or several from one chapter, shown in the chosen translation with a link to the reader); each opens the item's form, as `BoardItemEditor` shows, with up to 10 tags and the board's other tags to pick from, and the new item appears in the middle of the view. Dragging an item moves it; selecting it shows "Edit and tag", "Bring to front" and "Delete" (which asks first) above it and a resize handle at its corner. Tab reaches each item's handle, where the arrow keys move it and Shift and the arrow keys resize it. Search lists the items whose tags, text or reference match, and choosing one moves the view to it and selects it. A new board says it is empty, with "Add an item". A board that is missing or someone else's says it could not be found. A blocked account sees its board but cannot change it. Photos, videos, carousels and the phone layout come next. | Yes |
| About | A shorter version of the [README](../README.md), with data credits, in a dialog opened from the "About Bible Center" link in every page's footer. | No |
| Privacy (`/privacy`) | The privacy policy: what is kept and why, who sees it, the services used, deleting an account, the minimum age of 13, and the contact address. Linked from the footer and the register screen. | No |
| Delete account | From the account menu, below a divider, for anyone signed in. A dialog lists what is removed and what stays, and turns on its button once the person types "delete". Afterwards they are signed out, and the home page says the account is gone. | Yes |
