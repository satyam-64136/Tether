# The slide-out menu

The menu slides in from the right and has three tabs. One section is visible at a time, so it never becomes a long scroll however many features are added: a new feature goes into whichever tab it belongs to.

## Layout

```mermaid
flowchart TB
  subgraph Panel["Slide-out panel"]
    H["Header<br/>avatar, name, how the other person is doing,<br/>Switch button, close button"]
    T["Tabs: Apps | Look | Account<br/>sliding highlight"]
    subgraph Body["One section at a time"]
      A["Apps<br/>Quick launch tiles, then the games grid"]
      L["Look<br/>10 theme preview cards, wallpaper"]
      C["Account<br/>notifications, install, storage, switch user"]
    end
  end
  H --> T --> Body
```

| Tab | What is in it |
|---|---|
| Apps | **Quick launch**: the pages of type `tool` (Photo Booth, Retro Cam) as large tiles. **Games**: the pages of type `game` as a three-column grid. Both are built from `pages.json`, so a new page appears by itself. |
| Look | **Theme**: ten cards, each a tiny preview of a chat in that theme (its background and accent), with a tick on the current one. **Wallpaper**: upload, preview and remove. Both sync to the other phone. |
| Account | **Notifications**: an on/off switch and the Check notifications panel. **Install app**: the add-to-home-screen card. **Storage**: clean up old media. **Account**: switch user. |

The header shows your initial and name and, underneath, the other person and whether they are online or when they were last seen. The Switch button there does the same as Switch user in the Account tab.

## Behaviour

- **Opening**: the header is refreshed each time the menu opens. The tab you used last is remembered on this phone, and the section list scrolls back to the top when you change tab.
- **Changing tab**: tap a tab, press the left or right arrow key while a tab has focus, or swipe sideways on the content. The highlight slides to the new tab and the new section fades in from the side it is on.
- **Closing**: the close button, a tap on the dimmed area outside the panel.
- **Touch targets**: every control is at least 44 px high.
- **Accessibility**: the panel is a labelled dialog, the tabs use the tablist pattern with selected state, the notification toggle is a switch, the theme cards are a radio group, and animations are turned off when the phone asks for reduced motion.

## Look and speed

- **Glass without blur**: the cards use translucent gradients and a light inner edge, not `backdrop-filter`. The panel slides in with a transform, and blur plus a transform is expensive on weak phones, so the effect is drawn with gradients instead and costs nothing extra.
- **Themes**: every colour comes from the active theme's variables (accent, glass, border, text), so all ten themes work and switching theme recolours the open menu at once.
- **Motion**: only transforms and opacity are animated.
- **Icons**: one consistent set of line icons. No emojis and no colour dots.
- **Fonts**: Geist for text and DM Serif Display (italic) for the avatar letter.

## Adding something

| To add | Do this |
|---|---|
| A new game or tool | Create its `.html` page with the `tether:*` tags. It shows up in Apps by itself. See [GAMES-AND-PAGES.md](GAMES-AND-PAGES.md#adding-a-page). |
| A new setting | Add a `mrow` button to a `mcard` in the right tab in `index.html`. A row is an icon tile, a bold line, a small description and, optionally, a chevron or a switch. |
| A new tab | Add a tab button, a `mpane` section, and raise the limit in `setMenuTab` (it clamps to 0 to 2). |

## Where it lives

| Part | File |
|---|---|
| Markup, styles, tab and header logic | `index.html` (search for `mpanel`) |
| The Apps tab content (tiles, artwork) | `tether-pages.js` |
| Page artwork | `icons/<page name>.webp` |
