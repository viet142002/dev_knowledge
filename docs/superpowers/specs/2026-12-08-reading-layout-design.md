# Reading layout: hideable sidebar and contents

**Intent:** give a reader as much room for the article as they want.

**Goals:** hide and show the left sidebar and the article's contents, by button and by key; the article gets wider without the contents; the choice survives a reload.

**Non-goals:** resizable panels, a settings screen, changes below the breakpoints.

**Approaches:**
- React state kept in `localStorage` (chosen).
- CSS only (checkbox or `details`): no shortcut and no memory.

**Decisions:**
- Sidebar: button in the header from `md`, key `[`, every page.
- Contents: button in its column from `xl`, key `]`; collapsed, only the button stays.
- Article width: `68ch` with contents, up to `100ch` without.
- Keys do nothing while typing, with a dialog open, or where the panel is not a column.
- Not `Ctrl+B`: the editor uses it for bold.
- Also: smooth scrolling is limited to articles with contents; it reached the tool pages too.
