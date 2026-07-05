const fs = require("fs");
const path = require("path");

const home = process.env.HOME || "/Users/raaj";
const themesDir = path.join(home, ".config", "zed", "themes");
const sourcePath = path.join(themesDir, "Cursor Blur.json");
const themePath = path.join(themesDir, "Linear Dark.json");
const settingsPath = path.join(home, ".config", "zed", "settings.json");

const source = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
const theme = JSON.parse(JSON.stringify(source));
theme.name = "Linear Dark";
theme.author = "OpenAI Codex";
theme.themes[0].name = "Linear Dark";
theme.themes[0].appearance = "dark";

const style = theme.themes[0].style;
Object.assign(style, {
  accents: ["#7282ff", "#9c8cff", "#5fb3ff", "#4fd1a5", "#f6c177", "#ff6b8a"],
  "background.appearance": "opaque",
  background: "#080808ff",
  "surface.background": "#0d0d10ff",
  "elevated_surface.background": "#141417ff",
  "panel.background": "#0d0d10ff",
  "toolbar.background": "#0d0d10ff",
  "title_bar.background": "#080808ff",
  "title_bar.inactive_background": "#080808ff",
  "tab_bar.background": "#0a0a0cff",
  "tab.active_background": "#141417ff",
  "tab.inactive_background": "#0a0a0cff",
  border: "#ffffff14",
  "border.variant": "#ffffff0d",
  "border.focused": "#7282ffaa",
  "border.selected": "#7282ffcc",
  "border.transparent": "#00000000",
  "border.disabled": "#ffffff0a",
  "pane.focused_border": "#7282ff99",
  "panel.focused_border": "#7282ff66",
  "element.background": "#141417ff",
  "element.hover": "#1b1b20ff",
  "element.active": "#23232aff",
  "element.selected": "#7282ff24",
  "element.disabled": "#16161aff",
  "ghost_element.background": "#00000000",
  "ghost_element.hover": "#ffffff0d",
  "ghost_element.active": "#ffffff14",
  "ghost_element.selected": "#7282ff1f",
  "ghost_element.disabled": "#00000000",
  "drop_target.background": "#7282ff33",
  text: "#f4f4f5f2",
  "text.muted": "#b7b7bccc",
  "text.placeholder": "#8a8a91cc",
  "text.disabled": "#6d6d73aa",
  "text.accent": "#9c8cff",
  icon: "#d8d8dddf",
  "icon.muted": "#a2a2aad0",
  "icon.disabled": "#686870aa",
  "icon.placeholder": "#8a8a91cc",
  "icon.accent": "#9c8cff",
  "link_text.hover": "#9c8cff",
  "status_bar.background": "#080808ff",
  "scrollbar.thumb.background": "#ffffff1f",
  "scrollbar.thumb.hover_background": "#ffffff33",
  "scrollbar.thumb.border": "#00000000",
  "scrollbar.track.background": "#080808ff",
  "scrollbar.track.border": "#ffffff0a",
  "search.match_background": "#7282ff40",
  "editor.background": "#080808ff",
  "editor.foreground": "#f4f4f5f2",
  "editor.gutter.background": "#080808ff",
  "editor.active_line.background": "#141417cc",
  "editor.highlighted_line.background": "#141417ff",
  "editor.line_number": "#6d6d73cc",
  "editor.active_line_number": "#d8d8ddff",
  "editor.hover_line_number": "#b7b7bcff",
  "editor.invisible": "#ffffff2b",
  "editor.indent_guide": "#ffffff12",
  "editor.indent_guide_active": "#ffffff24",
  "editor.wrap_guide": "#ffffff14",
  "editor.active_wrap_guide": "#ffffff24",
  "editor.subheader.background": "#0d0d10ff",
  "editor.document_highlight.read_background": "#7282ff24",
  "editor.document_highlight.write_background": "#7282ff33",
  "editor.document_highlight.bracket_background": "#ffffff14",
  "terminal.background": "#080808ff",
  "terminal.foreground": "#f4f4f5f2",
  "terminal.bright_foreground": "#ffffffff",
  "terminal.dim_foreground": "#8a8a91cc",
  "terminal.ansi.background": "#080808ff",
  "terminal.ansi.black": "#141417ff",
  "terminal.ansi.red": "#ff6b8aff",
  "terminal.ansi.green": "#4fd1a5ff",
  "terminal.ansi.yellow": "#f6c177ff",
  "terminal.ansi.blue": "#7282ffff",
  "terminal.ansi.magenta": "#9c8cffff",
  "terminal.ansi.cyan": "#5fb3ffff",
  "terminal.ansi.white": "#d8d8ddff",
  "terminal.ansi.bright_black": "#6d6d73ff",
  "terminal.ansi.bright_red": "#ff8fa3ff",
  "terminal.ansi.bright_green": "#74dfbdff",
  "terminal.ansi.bright_yellow": "#ffd88aff",
  "terminal.ansi.bright_blue": "#97a2ffff",
  "terminal.ansi.bright_magenta": "#b7aaffff",
  "terminal.ansi.bright_cyan": "#88c8ffff",
  "terminal.ansi.bright_white": "#ffffffff",
  success: "#4fd1a5ff",
  "success.background": "#4fd1a522",
  "success.border": "#4fd1a5ff",
  created: "#4fd1a5ff",
  "created.background": "#4fd1a522",
  "created.border": "#4fd1a5ff",
  modified: "#f6c177ff",
  "modified.background": "#f6c17722",
  "modified.border": "#f6c177ff",
  deleted: "#ff6b8aff",
  "deleted.background": "#ff6b8a22",
  "deleted.border": "#ff6b8aff",
  renamed: "#5fb3ffff",
  "renamed.background": "#5fb3ff22",
  "renamed.border": "#5fb3ffff",
  info: "#5fb3ffff",
  "info.background": "#5fb3ff22",
  "info.border": "#5fb3ffff",
  warning: "#f6c177ff",
  "warning.background": "#f6c17722",
  "warning.border": "#f6c177ff",
  error: "#ff6b8aff",
  "error.background": "#ff6b8a22",
  "error.border": "#ff6b8aff",
  conflict: "#9c8cffff",
  "conflict.background": "#9c8cff22",
  "conflict.border": "#9c8cffff",
  hint: "#b7b7bcff",
  "hint.background": "#ffffff0d",
  "hint.border": "#ffffff1f",
  ignored: "#6d6d73ff",
  "ignored.background": "#ffffff0a",
  "ignored.border": "#ffffff12",
  hidden: "#6d6d73ff",
  "hidden.background": "#ffffff0a",
  "hidden.border": "#ffffff12",
  predictive: "#8a8a91cc",
  "predictive.background": "#ffffff0a",
  "predictive.border": "#ffffff12",
  unreachable: "#6d6d73ff",
  "unreachable.background": "#ffffff0a",
  "unreachable.border": "#ffffff12",
});

style.players = [
  { cursor: "#7282ffff", background: "#7282ffff", selection: "#7282ff2e" },
  { cursor: "#4fd1a5ff", background: "#4fd1a5ff", selection: "#4fd1a52e" },
  { cursor: "#f6c177ff", background: "#f6c177ff", selection: "#f6c1772e" },
  { cursor: "#ff6b8aff", background: "#ff6b8aff", selection: "#ff6b8a2e" },
  { cursor: "#5fb3ffff", background: "#5fb3ffff", selection: "#5fb3ff2e" },
  { cursor: "#9c8cffff", background: "#9c8cffff", selection: "#9c8cff2e" },
];

Object.assign(style.syntax, {
  comment: { color: "#6d6d73ff", font_style: "italic", font_weight: null },
  "comment.doc": { color: "#7c7c84ff", font_style: "italic", font_weight: null },
  string: { color: "#9c8cffff", font_style: null, font_weight: null },
  "string.escape": { color: "#4fd1a5ff", font_style: null, font_weight: null },
  number: { color: "#f6c177ff", font_style: null, font_weight: null },
  boolean: { color: "#5fb3ffff", font_style: null, font_weight: null },
  constant: { color: "#5fb3ffff", font_style: null, font_weight: null },
  variable: { color: "#f4f4f5f2", font_style: null, font_weight: null },
  "variable.special": { color: "#ff8fa3ff", font_style: null, font_weight: null },
  keyword: { color: "#ff6b8aff", font_style: null, font_weight: 500 },
  operator: { color: "#ff6b8aff", font_style: null, font_weight: null },
  function: { color: "#7282ffff", font_style: null, font_weight: null },
  "function.method": { color: "#7282ffff", font_style: null, font_weight: null },
  "function.special": { color: "#9c8cffff", font_style: null, font_weight: null },
  type: { color: "#5fb3ffff", font_style: null, font_weight: null },
  constructor: { color: "#5fb3ffff", font_style: null, font_weight: null },
  property: { color: "#b7aaffff", font_style: null, font_weight: null },
  tag: { color: "#4fd1a5ff", font_style: null, font_weight: null },
  "tag.html": { color: "#5fb3ffff", font_style: null, font_weight: null },
  attribute: { color: "#b7aaffff", font_style: "italic", font_weight: null },
  punctuation: { color: "#b7b7bccf", font_style: null, font_weight: null },
  "punctuation.bracket": { color: "#d8d8ddff", font_style: null, font_weight: null },
  "punctuation.delimiter": { color: "#b7b7bccf", font_style: null, font_weight: null },
});

fs.writeFileSync(themePath, `${JSON.stringify(theme, null, 2)}\n`);

if (fs.existsSync(settingsPath)) {
  const settings = fs.readFileSync(settingsPath, "utf8");
  const backupPath = `${settingsPath}.bak-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  fs.writeFileSync(backupPath, settings);
  let next = settings
    .replace(/"light"\s*:\s*"[^"]*"/, '"light": "Linear Dark"')
    .replace(/"dark"\s*:\s*"[^"]*"/, '"dark": "Linear Dark"');
  if (!/"theme"\s*:/.test(next)) {
    next = next.replace(/\}\s*$/, ',\n  "theme": { "mode": "system", "light": "Linear Dark", "dark": "Linear Dark" }\n}\n');
  }
  fs.writeFileSync(settingsPath, next);
}

console.log(themePath);
