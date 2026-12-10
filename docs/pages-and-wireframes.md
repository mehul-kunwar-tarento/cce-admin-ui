# UI Pages & Wireframes

Every screen of the admin console: what it is for, its address, the API calls it makes, a
wireframe, and what each button and message does. Types and endpoints: [api-integration.md](api-integration.md).

Rules that hold on every screen:
- A save button is disabled and shows "Saving…" until the server answers; nothing changes on screen before that.
- A 403 shows the inline note "You don't have permission to <action>. Ask an administrator if you need access." in place of the content, with the server's own words underneath in small grey text. The page's heading, the sidebar and the header stay.
- A 502 `KEYCLOAK_SYNC_FAILED` shows the amber `SyncFailedBanner` with the server's message.
- Messages from the server are shown as sent.

## Table of Contents
1. [Shell: sidebar and header](#1-shell-sidebar-and-header)
2. [Login failed](#2-login-failed)
3. [Users list](#3-users-list)
4. [New user](#4-new-user)
5. [User page](#5-user-page)
6. [Roles list](#6-roles-list)
7. [Role detail](#7-role-detail)
8. [Role detail: Menus tab](#8-role-detail-menus-tab)
9. [Role detail: Permissions tab](#9-role-detail-permissions-tab)
10. [Menus catalog](#10-menus-catalog)

---

## 1. Shell: sidebar and header

### APIs used
- `GET /me` (header)

### Wireframe
```
┌──────────────┬───────────────────────────────────────────────────────────────┐
│ CCE Admin    │                          superadmin · SUPER_ADMIN  [Sign out] │
│              ├───────────────────────────────────────────────────────────────┤
│ ▶ Users      │                                                               │
│   Roles      │   <page>                                                      │
│   Menus      │                                                               │
└──────────────┴───────────────────────────────────────────────────────────────┘
```

### Behaviour
- The sidebar is the same for every user and needs no API call. The open screen's link is highlighted.
- `/` and any unknown address go to `/users`.
- Header from `/me`: `username · ROLE_A, ROLE_B`; a user with no roles shows `username · no roles`. While `/me` is loading, the username from the token.
- `/me` refused (403): the username from the token and "Roles not available: " followed by the refusal's own words. From the gateway, "Access denied: Insufficient permissions" (the role has no GET row for `/admin/v1/me`); from the admin service, "Your account is not active. Ask an administrator to activate it." (the user is INACTIVE or LOCKED). Any other failure: the username from the token and "Profile could not be loaded". The rest of the app works either way. A role saved before `GET /admin/v1/me/**` became the default may lack it; give it that row on its Permissions tab.
- Sign out ends the Keycloak session.

---

## 2. Login failed

Shown instead of the app when Keycloak can't be reached during start-up.
```
┌──────────────────────────────────────────┐
│  Login failed                            │
│  Could not reach the login server.       │
│                               [Retry]    │
└──────────────────────────────────────────┘
```
**Retry** loads the page again, which starts the login from the beginning.

### Missing setting

Shown instead of the app, before any login, when `VITE_KEYCLOAK_REALM` was not set when the app
was built (or `npm run dev` started).
```
┌──────────────────────────────────────────┐
│  The admin console can't start           │
│  Missing setting VITE_KEYCLOAK_REALM     │
│  Add it to the app's settings, then      │
│  build or start the app again.           │
└──────────────────────────────────────────┘
```

---

## 3. Users list

`/users` · *Who can sign in, and with which roles.*

### APIs used
- `GET /users?page&pageSize=20&q&status&roleId&facilityScope`
- `GET /roles` (every page, for the Role filter)
- `PATCH /users/{id}/status`, `POST /users/{id}/reset-password` (row buttons)
- `GET /me` (to know the caller's own row)

Each part of the page loads on its own: the filters, the row message box and the table. If the
roles can't be read, only the Role filter is affected: it is greyed out, with `Roles can't be listed:
<server message>` under it, while Search, Status and Facility keep working; if `/me` fails, only the
own-row check is.

### Wireframe
```
Users                                                                          [ + New user ]
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ Search [name, username or email]  Status [All ▾]  Role [All roles ▾]                        │
│ Facility scope (exact) [e.g. KE-002]  [Search]                                              │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
alice deactivated.                                       ← the last row button's message
┌────────────┬──────────────────────┬──────────┬──────────────┬──────────┬───────────────────┬─────────────────────────────────────┐
│ Username   │ Email                │ Status   │ Roles        │ Facility │ Last login        │                                     │
├────────────┼──────────────────────┼──────────┼──────────────┼──────────┼───────────────────┼─────────────────────────────────────┤
│ alice      │ alice@example.org    │ INACTIVE │ DOCTOR, NURSE│ KE-002   │ 30 Nov 2026, 02:48│ [View] [Activate] [Reset password ⓘ]│
│ bob        │ bob@example.org      │ ACTIVE   │ NURSE        │ —        │ Not recorded      │ [View] [Deactivate] [Reset password]│
│ superadmin │ superadmin@cce.local │ ACTIVE   │ SUPER_ADMIN  │ —        │ 2 Dec 2026, 10:05 │ [View] [Deactivate ⓘ] [Reset password]│
└────────────┴──────────────────────┴──────────┴──────────────┴──────────┴───────────────────┴─────────────────────────────────────┘
                                                                   ‹ Prev  Page 1 of 1  Next ›
```
The table scrolls sideways inside its own box when it is wider than the page (e.g. long role
names), so the sidebar never covers a column. Rows are sorted by username (the server's order).

**+ New user** opens the New user page (§4); **View** opens the user's page (§5).

### Filters
| Filter | Sent as | Applies |
|---|---|---|
| Search | `q` (contains, in username, first and last name, email; capitals ignored), trimmed; left out when empty | on Enter or Search |
| Status | `status`: All, ACTIVE, INACTIVE, LOCKED | when picked |
| Role | `roleId` (every role is listed, read page by page). If the roles can't be read, the box is greyed out and its tooltip says why; the other filters still work | when picked |
| Facility scope (exact) | `facilityScope`, trimmed; left out when empty (an empty value would match nobody) | on Enter or Search |

"Trimmed" removes spaces, tabs and line breaks at both ends, the way the server trims (not other
Unicode spaces). Each apply sends every box as it is, so text typed but not applied yet goes too.
Any filter change goes back to page 1. Filters and page are kept in the address
(`/users?status=ACTIVE&page=2`; page 1 is not written), so refresh and Back keep them; after Back
the boxes show the filters of that address. An unknown status in the address counts as All. No
match: "No users match these filters."

### Last login
A time such as `2 Dec 2026, 11:20` in the browser's time zone, the full time on hover. Empty
(`null`) shows grey "Not recorded", with the tooltip "Recorded only when the user signs in and
reaches the admin service. Users of other consoles show this until those consoles call the admin
service." It is the most recent login, including the current one. It stays on one line.

### Row buttons
| Button | When | Does |
|---|---|---|
| View | always | opens `/users/:id` |
| Deactivate | ACTIVE | asks "Deactivate <username>? They will be logged out of every console and cannot log in until activated again." (Cancel has the focus) then `PATCH {status:"INACTIVE"}` → "<username> deactivated.". Disabled on the caller's own row (known from `GET /me`), tooltip "You can't change your own status." If `/me` failed, it stays enabled and the server's 400 shows |
| Activate | INACTIVE or LOCKED | `PATCH {status:"ACTIVE"}`, no question → "<username> activated." |
| Reset password | ACTIVE (otherwise disabled, tooltip "Activate the user first.") | `POST …/reset-password`; 204 → "Password reset email sent to <email>." The email arrives from Keycloak (locally in Mailpit, `http://localhost:8025`) |

While a button waits it shows "Activating…", "Deactivating…" or "Sending…"; each row waits on its
own. When the server answers, the list is read again, so the row shows the new status.

Row messages show in one box above the table. A success is a green line. A failure starts with
"<username>:" and then shows the server's message: a 502 in the amber `SyncFailedBanner`
**without a button** (nothing was changed, or only Keycloak was; nothing to retry from here),
anything else (e.g. the server's "You can't change your own status. Ask another administrator.")
in red. The tooltips on disabled buttons sit on a wrapper, because a disabled button ignores the
mouse in some browsers.

---

## 4. New user

`/users/new`

### APIs used
- `GET /roles` (every page, for the role checkboxes)
- `POST /users`

### Wireframe
```
← Users
New user
┌──────────────────────────────────────────────────────────────────────┐
│ Username *        [__________]                                       │
│                   3–255 characters. Saved in lowercase. Can never be changed.
│ Email *           [__________]                                       │
│                   Saved in lowercase.                                │
│ First name *      [__________]                                       │
│ Last name *       [__________]                                       │
│ Facility scope    [__________]                                       │
│                   Optional, e.g. KE-002.                             │
│ Roles *           ☐ DOCTOR   ☐ NURSE   ☐ PHARMACIST   ☐ SUPER_ADMIN 🔒│
│                   (every role, A→Z; the name of each on hover)       │
│ No password: the user sets one from the reset email.                 │
│                                                [Cancel] [Create user]│
└──────────────────────────────────────────────────────────────────────┘
```

### Behaviour
- No password field: Keycloak's account is created without one, and the user sets it from the reset email.
- One submit sends one `POST`: the server creates the Keycloak account, gives the roles and saves the user. The button shows "Creating…" while waiting.
- The browser checks the server's simple rules, never more strictly, so it never refuses what the server would accept:

  | Field | Checked in the browser | Message |
  |---|---|---|
  | Username | not blank; 3–255 characters after trimming and lowercasing, as the server counts | "Username is required." / "Use 3–255 characters (spaces at the ends don't count)." |
  | Email | not blank; some text before the last `@` and some after it; at most 255 after trimming | "Email is required." / "Enter a valid email address." / "At most 255 characters." |
  | First name, Last name | not blank (spaces, tabs and line breaks only don't count); at most 255 as typed | "First name is required." / "At most 255 characters." |
  | Roles | at least one | "Pick at least one role." |

  The email check is loose on purpose: the server accepts addresses such as `a@b` or `é@x.org`, and it judges the rest (its message shows at the top). Uniqueness and Keycloak's own rules are left to the server.
- Sent: username, email and names as typed (the server trims and lowercases username and email); facility scope trimmed, left out when blank, so it can be found with the exact facility filter; the ticked role ids.
- Leaving with something typed (Cancel, ← Users, the sidebar) asks "You have unsaved changes on New user. Leave without saving?". After a 201 the page leaves without asking.

| Reply | Screen |
|---|---|
| 201 | The user's page (replacing the form in the history, so Back goes to the list), with "User created. They have no password yet: use Reset password to send them the set-password email." The note travels in the navigation state |
| 409 `EMAIL_IN_USE` | Under Email, the server's message (also Keycloak's "…already has an account with this username or email…") |
| 409 `USERNAME_IN_USE` | Under Username, the server's message |
| 400 | Top of the form, the server's message |
| 502 | `SyncFailedBanner` without a button: the message says nothing was created, or that an operator must remove a leftover Keycloak account. What was typed stays |

If the roles can't be read, the "no permission to view roles" note shows where the checkboxes
would be.

---

## 5. User page

`/users/:id`

### APIs used
- `GET /users/{id}`, `GET /roles` (every page), `GET /me`
- `PUT /users/{id}`, `PUT /users/{id}/roles`, `PATCH /users/{id}/status`, `POST /users/{id}/reset-password`

### Wireframe
```
← Users
alice   ACTIVE
Created 19 Nov 2026 · Last login: Not recorded

┌ Profile ───────────────────────────────────────────────────────────────┐
│ Username      alice  (can't be changed)                                │
│ First name *  [Alice      ]                                            │
│ Last name *   [Otieno     ]                                            │
│ Email *       [alice@example.org]   Saved in lowercase.                │
│ Facility scope [KE-002]   Optional, e.g. KE-002. Empty clears it.      │
│ [Save profile]                                                         │
└────────────────────────────────────────────────────────────────────────┘
┌ Roles ─────────────────────────────────────────────────────────────────┐
│ ☑ DOCTOR   ☐ NURSE   ☐ PHARMACIST   ☐ SUPER_ADMIN 🔒                   │
│ [Save roles]                                                           │
└────────────────────────────────────────────────────────────────────────┘
┌ Status ────────────────────────────────────────────────────────────────┐
│ (•) ACTIVE   ( ) INACTIVE   ( ) LOCKED                                 │
│ INACTIVE and LOCKED both close the Keycloak account; only the label    │
│ differs.                                                               │
│ [Save status]                                                          │
└────────────────────────────────────────────────────────────────────────┘
┌ Password ──────────────────────────────────────────────────────────────┐
│ Sends Keycloak's set-password email to alice@example.org.              │
│                                                   [Send reset email]   │
└────────────────────────────────────────────────────────────────────────┘
```

### Behaviour
- The page is made of independent boxes. Each has its own Save, its own "Saving…" and its own messages.
- Each box copies the user **once**, when it first shows, and keeps its own starting point. After its own save it starts again from the server's answer. Any other read of the user (another box's save, the network coming back) leaves its unsaved edits alone. So saving one box keeps unsaved edits in the others. The header and the Password box read the latest user directly, so they always show the current status.
- **Profile:** username read-only; sends the whole profile (`PUT`) with the names and email as typed and the facility trimmed (blank → `null`, which clears it). The same browser checks as on New user. Save is disabled until something differs from the box's starting point. Email taken → under Email. Allowed on the caller's own page.
- **Roles:** every role as a checkbox (system roles with 🔒); sends the full set, at least one ("Pick at least one role."). Save is disabled until the ticked set differs from the box's starting set (order doesn't matter). On the caller's own page the boxes are greyed, with "You can't change your own roles." and no Save.
- **Status:** ACTIVE / INACTIVE / LOCKED; Save is disabled until the pick changes. Only ACTIVE → INACTIVE or LOCKED asks first: "Change <username> to <status>? They will be logged out of every console and cannot log in until activated again." (title "Close the account"). INACTIVE ↔ LOCKED (the account is already closed) and → ACTIVE don't ask. On the caller's own page greyed, with "You can't change your own status." and no Save.
- **Password:** "Send reset email", only for ACTIVE users (otherwise greyed, tooltip "Activate the user first."); 204 → "Password reset email sent to <email>."
- The caller's own page is known from `GET /me`. While it loads or if it failed, the boxes stay usable and the server's 400 ("You can't change your own …. Ask another administrator.") shows in the box.
- Success → "Saved." and the user is read again. A 502 → `SyncFailedBanner` in that box only, without a button (the message says not changed, or only partly applied and an operator must fix it); the box keeps its edits. Other errors show at the top of that box.
- Leaving the page with unsaved edits in any box asks once, naming the boxes: "You have unsaved changes on Profile, Roles. Leave without saving?".
- Arriving from New user shows the "User created…" note above the header.
- Unknown id → the server's "No user with id <id>." and the ← Users link. An id that is not a UUID → the server's "Invalid request: id has an invalid value."

---

## 6. Roles list

`/roles` · *Who can do what.*

### APIs used
- `GET /roles?page&pageSize=20`
- `POST /roles`, `POST /roles/{id}/sync` (after a failed sync on create)

### Wireframe
```
Roles
┌ New role ─────────────────────────────────────────────────────────────────┐
│ Name * ⓘ       [FACILITY_ADMIN]                                           │
│          └ on hover / focus: "The name can never be changed. It is used   │
│            in Keycloak and the gateway."                                  │
│ Display name * [Facility admin]                                           │
│ Description    [Runs one facility]                       [Create role]    │
└───────────────────────────────────────────────────────────────────────────┘
Name               Display name      Description
SUPER_ADMIN 🔒     Super admin       System role                  [Open]
DOCTOR             Doctor            —                            [Open]
NURSE              Nurse             —                            [Open]
                                                     ‹ Prev  1  Next ›
```

### Behaviour
- The ⓘ next to Name shows "The name can never be changed. It is used in Keycloak and the gateway." while the pointer is on it or it has keyboard focus (Esc hides it); a screen reader also hears it on the Name box. No screen offers a rename: the role page shows the name as text, and its Details box sends only display name and description.
- Name is turned into capitals as it is typed; the browser checks `^[A-Z][A-Z0-9_]*$`, at most 100, and a display name that is not blank, at most 255. A form that fails these sends nothing.
- Every new role gets one permission from the server, `GET /admin/v1/me/**` (opens `/me` and `/me/menus`).
- The page number is in the address (`/roles?page=2`). **Open** goes to `/roles/:id`.
- A 403 on the list shows "You don't have permission to view roles." in place of the table; the sidebar keeps working.
- After a delete on the role page, the list shows "Role <NAME> deleted." (or the 502 banner). The browser keeps this note with that history entry, so a refresh shows it again; moving on drops it.

| Reply | Screen |
|---|---|
| 201 | "Role <NAME> created.", form cleared, list refreshed; the note goes as soon as anything is typed again |
| 409 `DUPLICATE_ROLE_NAME` | Under Name (taken by a role, or by a permission set in the gateway) |
| 502 | The role **is** saved and listed; `SyncFailedBanner` with **Re-sync**; Re-sync 204 → "✓ Synced". The 502 carries no id, so the page finds the new role by its name among all roles; the button appears once it is found. A Re-sync that fails again shows its own message |

---

## 7. Role detail

`/roles/:id` (Menus tab) · `/roles/:id/permissions` (Permissions tab)

### APIs used
- `GET /roles/{id}`, `PUT /roles/{id}`, `DELETE /roles/{id}`

### Wireframe
```
← Roles
FACILITY_ADMIN                                        (name can't be changed)
┌ Details ──────────────────────────────────────────────────────────────┐
│ Display name * [Facility admin        ]                               │
│ Description    [Runs one facility     ]                  [Save details]│
└───────────────────────────────────────────────────────────────────────┘
[ Menus ]  [ Permissions ]
   …
┌ Delete role ──────────────────────────────────────────────────────────┐
│ Only possible when no user holds this role.              [Delete role]│
└───────────────────────────────────────────────────────────────────────┘
```

### Behaviour
- **Details** sends display name and description (an empty description clears it); Save is disabled until something changes, and again once the boxes are back to what was saved. 200 → "Saved."; any error stays at the top of the box.
- **Delete** asks "Delete <NAME>? Its menus and permissions are removed too, and the gateway deletes its Keycloak role." 204 → the Roles list with "Role <NAME> deleted." 409 `ROLE_IN_USE` → the server's message in the box. 502 → the role is deleted; the Roles list shows the banner without a button.
- **System role** (SUPER_ADMIN): Details read-only, no Delete box, the note "System role: it can't be changed or deleted."
- Leaving a tab or the page with unsaved changes asks "You have unsaved changes on <tab>. Leave without saving?" [Stay] [Leave].
- Unknown id → "No role with id <id>." and the "← Roles" link. An address whose id is not a UUID (e.g. `/roles/abc`) shows the server's own text, "Invalid request: id has an invalid value."

---

## 8. Role detail: Menus tab

*Which `cce-insights-ui` screens this role's users see.*

### APIs used
- `GET /menus`, `GET /roles/{id}/menus`, `PUT /roles/{id}/menus`

### Wireframe
```
Menus for FACILITY_ADMIN — what this role's users see in insights-ui

☑ Dashboard
☑ Compliance
   ☐ Protocol analytics        (DETAIL)
☐ Patients
   ☑ Patient detail            (DETAIL)
☐ Events                       (inactive)
…
⚠ Patient detail is ticked without Patients. Users get it only if another of their roles gives Patients.
                                                         [Save menus]
```

### Behaviour
- DETAIL menus are indented under their NAV. Inactive menus are grey with "(inactive)", can be ticked, and the tooltip says "Hidden from every sidebar while inactive."
- Ticking a NAV does not tick its DETAILs.
- The warning is shown while ticking; Save still works.
- Save is disabled while the ticks equal what was loaded; it sends every ticked id.
- 200 → "Saved." or "Saved, with 1 warning: <server text>" / "Saved, with N warnings: <server texts>"; the tree is rebuilt from the server, so the saved set is the new starting point. 400 → the server's message and the tree reloads.
- System role: every box disabled, with "System role: its menus can't be changed. SUPER_ADMIN has no insights-ui menus on purpose; give the person a second role for those."

---

## 9. Role detail: Permissions tab

*Which APIs this role's users may call; the gateway enforces it.*

### APIs used
- `GET /roles/{id}/permissions`, `PUT /roles/{id}/permissions`, `POST /roles/{id}/sync`

### Wireframe
```
Permissions for FACILITY_ADMIN — which APIs this role's users may call; the gateway enforces it.
Every role must keep a GET row that opens /admin/v1/me/menus, e.g. GET /admin/v1/me/**
(new roles get this automatically).

 Method      URI pattern                   Description          Category
 [GET    ▾]  [/admin/v1/me/**          ]   [Header + sidebar ]  [          ]  [✕]
 [GET    ▾]  [/admin/v1/users          ]   [List users       ]  [Users     ]  [✕]
 [+ Add row]
 * matches one part of a path, ** any number of parts (e.g. /admin/v1/users/** covers /admin/v1/users/123/roles)
                                                       [Re-sync]  [Save permissions]
```

### Behaviour
- Method is one of GET, POST, PUT, PATCH, DELETE. Pattern starts with `/`, at most 512; category at most 255.
- A second row with the same method and pattern is marked amber: "Duplicate of row <n>: only the first is saved."
- Save is disabled while the rows would save nothing new, compared the way the server compares: values trimmed, a blank description or category as none, a repeated method + pattern counted once (the first wins), order ignored. So reordering, or adding only a duplicate, keeps Save off. It is also off when the list is empty ("Add at least one row").
- Save sends every row, cleaned. While saving, the table is locked and grey and the button says "Saving…"; Re-sync waits too.
- 200 → "✓ Saved and synced." and the rows reload (new ids). 400 (e.g. the `/me/menus` row removed) → the server's message above the table; edits stay. 502 → the rows are saved, so they reload; the banner shows the server's message with its own Re-sync.
- Re-sync sits next to Save and is always there, also for a system role; it asks nothing. "Syncing…" → "✓ Synced." or the banner. A sync saves nothing, so unsaved edits stay; while there are any, its tooltip says "Syncs the saved permissions, not your unsaved edits."
- Editing a row clears "✓ Saved and synced." and "✓ Synced."; the banner and a server error stay until the next Save or Re-sync.
- No sync badge when the tab opens: the server keeps no sync state, so only the last Save or Re-sync in this visit is shown.
- System role: rows locked and grey, no "+ Add row", ✕ or Save; Re-sync still works. Every box shows its whole text as a tooltip, since a locked box can't be clicked into.
- Unsaved edits ask before leaving the tab or the page (see Role detail).

---

## 10. Menus catalog

`/menus` · *The screens of `cce-insights-ui`.*

### APIs used
- `GET /menus`, `POST /menus`, `PUT /menus/{id}`

### Wireframe
```
Menus
The screens of insights-ui.
ⓘ A menu here describes an insights-ui screen. Adding one doesn't create the screen.
Saved.                                                                        [+ Add menu]

 Label                Key              Path                        Icon              Type    Order  Active
 Dashboard            dashboard        /                           ChartBarIcon      NAV     10     Active    [Edit] [Deactivate]
 Compliance           compliance       /compliance                 ClipboardDocu…    NAV     20     Inactive  [Edit] [Activate]
   Protocol analytics protocol-detail  /compliance/protocols/:id   —                 DETAIL  21     Active    [Edit] [Deactivate]
     hidden while Compliance is inactive
 …
 Events               events           /events                     SignalIcon        NAV     80     Active    [Edit] [Deactivate]
```
Inactive rows are grey. The table scrolls sideways inside its box on a narrow screen.

### Add / edit form (opens above the tree)
```
┌ Add menu ────────────────────────────────────────────────────────────────────┐
│ Key *     [reports      ]  Lowercase letters, digits and -, starting with a  │
│                            letter. Can never be changed.                     │
│ Label *   [Reports      ]                                                    │
│ Path *    [/reports     ]  The insights-ui address, e.g. /reports            │
│ Type *    (•) NAV  ( ) DETAIL                                                │
│ Parent *  [Compliance ▾]   (only for DETAIL; NAV menus only)                 │
│ Icon      [DocumentIcon ]  A Heroicon name, e.g. DocumentIcon. Optional.    │
│ Order *   [110]            Smaller comes first. Leave it to add at the end.  │
│ ☑ Active                                                                     │
│                                                       [Cancel]  [Save menu]  │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Behaviour
- **+ Add menu** opens an empty form for an active NAV. **Edit** opens the form filled with that menu, titled "Edit <label>"; the key is shown, not editable ("(can't be changed)").
- Key is turned into lowercase as it is typed. Parent is shown only for a DETAIL and lists the NAV menus (an inactive one as "Events (inactive)"), never the menu being edited. A parent picked before switching back to NAV stays in the form but is not sent: a NAV is always sent with `parentId: null`. An empty icon is sent as `null`.
- Order is filled in for a new menu: a NAV goes after the last NAV (+10), a DETAIL after the last DETAIL of the picked parent (+1, or right after the parent if it has none). The number follows Type and Parent until the admin types in the box. It must be a whole number from −2147483648 to 2147483647; decimals are refused, because the server would quietly save 1.5 as 1.
- The browser checks the server's simple rules (key pattern and length, label and path not blank, lengths, a DETAIL needs a parent). Rules that need other menus are the server's: its message shows.
- Save is off until the request would change something. An edit sends the complete menu. While saving, the form is locked and the button says "Saving…".
- 201 / 200 → "Saved." above the tree, the form closes, the tree reloads. 409 `DUPLICATE_MENU_KEY` → under Key. Any other error (e.g. 400 when a NAV with DETAIL menus is turned into a DETAIL) → the server's message at the top of the form; the edits stay.
- The form is copied once when it opens, so a reload of the tree never changes what is typed. With unsaved edits, leaving the page or opening another menu (or + Add menu) asks "You have unsaved changes on the menu form. Leave without saving?" [Stay] [Leave].
- **Deactivate** asks "Deactivate <label>? It disappears from the insights-ui sidebar of every role that has it. Role settings are kept; you can activate it again." For a NAV with DETAIL menus: "Deactivate <label>? It disappears from the insights-ui sidebar of every role that has it, and its DETAIL menus too. Role settings are kept; you can activate it again." **Activate** asks nothing.
- Deactivate and Activate first read the tree again and send the menu as the server has it now, with only `isActive` changed, so another admin's edit since the page loaded is not undone. "<label> deactivated." / "<label> activated." or the error shows above the tree. While a menu is open in the form, its own Deactivate / Activate is off ("Close the form first"): saving the form would undo it.
- The server changes only that one menu: a DETAIL under an inactive NAV stays active, and its row says "hidden while <NAV> is inactive".
- There is no Delete button: deleting removes every role's link to the menu for good.
- No permission to read menus → the "no permission" note instead of the table.
