#!/usr/bin/env node
// Generates both Frog Green theme files from one palette.
// Design: neutral #252525 background, white terminal-like text, green ONLY for highlights / CTAs.
// usage: node build-themes.js        -> writes themes/*.json
const fs = require('fs');
const path = require('path');

// ---------- UI palette (shared by both variants) ----------
const P = {
  bgTitle: '#1e1e1e', bgActivity: '#1e1e1e', bgSide: '#252525', bgEditor: '#252525', bgPanel: '#252525',
  bgWidget: '#2d2d2d', bgInput: '#1e1e1e', bgHover: '#2f2f2f', bgLine: '#2c2c2c',
  bgActiveList: '#1f4a2c', bgInactiveList: '#333333',          // active list selection = green highlight
  border: '#333333', borderLight: '#3d3d3d',
  accent: '#7ed957',                                            // the one highlight color
  cta: '#1f7a3f', ctaHover: '#259149',                          // green buttons that keep white text readable
  onAccent: '#102014',                                          // dark text on bright green
  fg: '#e8e8e8', fgBright: '#ffffff', fgDim: '#a8a8a8', fgMute: '#7a7a7a', lineNo: '#6e6e6e',
  red: '#ff6b6b', yellow: '#e5c07b', blue: '#61afef',           // functional only: errors, warnings, modified
  termFg: '#e8e8e8',
};

// ---------- terminal ANSI colors (standard hues so git/ls/test output stays readable) ----------
const ANSI = {
  Black: '#1c1c1c', Red: '#ff6b6b', Green: '#7ed957', Yellow: '#e5c07b', Blue: '#61afef', Magenta: '#c678dd', Cyan: '#56b6c2', White: '#e8e8e8',
  BrightBlack: '#7a7a7a', BrightRed: '#ff8f8f', BrightGreen: '#a6ec85', BrightYellow: '#f0d68a', BrightBlue: '#8cc4f5', BrightMagenta: '#dba5ec', BrightCyan: '#86d0d9', BrightWhite: '#ffffff',
};

// ---------- syntax palettes: white text, greens for highlights, grey for noise ----------
const SYNTAX = {
  green: {      // "Frog Green": a few green tones carry the structure
    fg: '#e8e8e8', kw: '#7ed957', fn: '#ffffff', ty: '#b6efc6', str: '#a8e6a3', num: '#5fd38d', par: '#e8e8e8',
    prop: '#d4d4d4', pun: '#9a9a9a', cmt: '#7f7f7f', tag: '#7ed957', attr: '#b6efc6', re: '#a8e6a3', dec: '#7ed957',
    self: '#b6efc6', inv: '#ff6b6b', link: '#7ed957', head: '#7ed957',
    brackets: ['#7ed957', '#e8e8e8', '#5fd38d'],
  },
  terminal: {   // "Frog Green Terminal": plain white like a shell; only keywords are green
    fg: '#e8e8e8', kw: '#7ed957', fn: '#e8e8e8', ty: '#e8e8e8', str: '#e8e8e8', num: '#e8e8e8', par: '#e8e8e8',
    prop: '#e8e8e8', pun: '#9a9a9a', cmt: '#7f7f7f', tag: '#7ed957', attr: '#e8e8e8', re: '#e8e8e8', dec: '#7ed957',
    self: '#e8e8e8', inv: '#ff6b6b', link: '#7ed957', head: '#7ed957',
    brackets: ['#e8e8e8', '#e8e8e8', '#e8e8e8'],
  },
};

function workbench(s) {
  const g = a => P.accent + a;   // accent with alpha
  const c = {
    'foreground': P.fg, 'descriptionForeground': P.fgDim, 'disabledForeground': P.fgMute, 'errorForeground': P.red,
    'focusBorder': g('99'), 'widget.shadow': '#00000080', 'selection.background': g('55'), 'icon.foreground': P.fgDim,
    'textLink.foreground': P.accent, 'textLink.activeForeground': P.accent, 'textCodeBlock.background': P.bgWidget,
    'textBlockQuote.background': P.bgWidget, 'textBlockQuote.border': P.accent, 'textPreformat.foreground': P.fg,
    'sash.hoverBorder': P.accent, 'progressBar.background': P.accent,
    'badge.background': P.accent, 'badge.foreground': P.onAccent,
    'button.background': P.cta, 'button.foreground': P.fgBright, 'button.hoverBackground': P.ctaHover,
    'button.secondaryBackground': '#3a3a3a', 'button.secondaryForeground': P.fg, 'button.secondaryHoverBackground': '#454545',
    'checkbox.background': P.bgInput, 'checkbox.border': P.borderLight, 'checkbox.foreground': P.accent,
    'dropdown.background': P.bgInput, 'dropdown.border': P.borderLight, 'dropdown.foreground': P.fg, 'dropdown.listBackground': P.bgWidget,
    'input.background': P.bgInput, 'input.border': P.borderLight, 'input.foreground': P.fg, 'input.placeholderForeground': P.fgMute,
    'inputOption.activeBorder': P.accent, 'inputOption.activeBackground': g('33'), 'inputOption.activeForeground': P.fgBright,
    'inputValidation.errorBackground': '#3a1f1f', 'inputValidation.errorBorder': P.red,
    'inputValidation.warningBackground': '#3a331f', 'inputValidation.warningBorder': P.yellow,
    'inputValidation.infoBackground': '#2d2d2d', 'inputValidation.infoBorder': P.accent,
    'scrollbar.shadow': '#00000066', 'scrollbarSlider.background': '#ffffff1a', 'scrollbarSlider.hoverBackground': '#ffffff2e', 'scrollbarSlider.activeBackground': g('66'),

    'titleBar.activeBackground': P.bgTitle, 'titleBar.activeForeground': P.fgDim, 'titleBar.inactiveBackground': P.bgTitle,
    'titleBar.inactiveForeground': P.fgMute, 'titleBar.border': P.border,
    'commandCenter.background': '#2a2a2a', 'commandCenter.foreground': P.fgDim, 'commandCenter.border': P.borderLight,
    'commandCenter.activeBackground': P.bgHover, 'commandCenter.activeBorder': g('99'),
    'menubar.selectionBackground': P.bgHover, 'menu.background': P.bgWidget, 'menu.foreground': P.fg, 'menu.selectionBackground': P.bgActiveList,
    'menu.selectionForeground': P.fgBright, 'menu.separatorBackground': P.borderLight, 'menu.border': P.borderLight,

    'activityBar.background': P.bgActivity, 'activityBar.foreground': P.fgBright, 'activityBar.inactiveForeground': P.fgMute,
    'activityBar.border': P.border, 'activityBar.activeBorder': P.accent, 'activityBar.activeBackground': '#ffffff08',
    'activityBarBadge.background': P.accent, 'activityBarBadge.foreground': P.onAccent,

    'sideBar.background': P.bgSide, 'sideBar.foreground': P.fg, 'sideBar.border': P.border, 'sideBarTitle.foreground': P.fgDim,
    'sideBarSectionHeader.background': P.bgSide, 'sideBarSectionHeader.foreground': P.fgDim, 'sideBarSectionHeader.border': P.border,
    'list.activeSelectionBackground': P.bgActiveList, 'list.activeSelectionForeground': P.fgBright, 'list.activeSelectionIconForeground': P.fgBright,
    'list.inactiveSelectionBackground': P.bgInactiveList, 'list.inactiveSelectionForeground': P.fg,
    'list.hoverBackground': P.bgHover, 'list.hoverForeground': P.fg, 'list.focusBackground': P.bgActiveList, 'list.focusOutline': g('99'),
    'list.highlightForeground': P.accent, 'list.focusHighlightForeground': P.accent, 'list.errorForeground': P.red, 'list.warningForeground': P.yellow,
    'list.dropBackground': g('22'), 'tree.indentGuidesStroke': P.borderLight,

    'editorGroup.border': P.border, 'editorGroupHeader.tabsBackground': P.bgTitle, 'editorGroupHeader.tabsBorder': P.border,
    'editorGroupHeader.noTabsBackground': P.bgEditor,
    'tab.activeBackground': P.bgEditor, 'tab.activeForeground': P.fgBright, 'tab.activeBorderTop': P.accent, 'tab.activeBorder': P.bgEditor,
    'tab.inactiveBackground': P.bgTitle, 'tab.inactiveForeground': '#8f8f8f', 'tab.border': P.border, 'tab.hoverBackground': P.bgHover,
    'tab.unfocusedActiveBorderTop': g('66'), 'tab.unfocusedActiveForeground': P.fgDim, 'tab.activeModifiedBorder': P.accent,
    'breadcrumb.foreground': '#8f8f8f', 'breadcrumb.focusForeground': P.fg, 'breadcrumb.activeSelectionForeground': P.accent,
    'breadcrumbPicker.background': P.bgWidget,

    'editor.background': P.bgEditor, 'editor.foreground': s.fg,
    'editorLineNumber.foreground': P.lineNo, 'editorLineNumber.activeForeground': P.accent,
    'editorCursor.foreground': P.accent, 'editorCursor.background': P.bgEditor,
    'editor.selectionBackground': g('3d'), 'editor.inactiveSelectionBackground': g('22'),
    'editor.selectionHighlightBackground': '#ffffff14', 'editor.wordHighlightBackground': '#ffffff14', 'editor.wordHighlightStrongBackground': g('26'),
    'editor.findMatchBackground': g('66'), 'editor.findMatchBorder': P.accent, 'editor.findMatchHighlightBackground': g('2e'),
    'editor.findRangeHighlightBackground': '#ffffff0d', 'editor.hoverHighlightBackground': '#ffffff14',
    'editor.lineHighlightBackground': P.bgLine, 'editor.lineHighlightBorder': '#00000000', 'editor.rangeHighlightBackground': '#ffffff0d',
    'editorLink.activeForeground': P.accent, 'editorWhitespace.foreground': '#454545',
    'editorIndentGuide.background1': '#383838', 'editorIndentGuide.activeBackground1': '#5a5a5a', 'editorRuler.foreground': '#383838',
    'editorCodeLens.foreground': P.fgMute, 'editorInlayHint.foreground': '#9a9a9a', 'editorInlayHint.background': '#ffffff0d',
    'editorBracketMatch.background': g('22'), 'editorBracketMatch.border': g('99'),
    'editorBracketHighlight.foreground1': s.brackets[0], 'editorBracketHighlight.foreground2': s.brackets[1], 'editorBracketHighlight.foreground3': s.brackets[2],
    'editorBracketHighlight.foreground4': s.brackets[0], 'editorBracketHighlight.foreground5': s.brackets[1], 'editorBracketHighlight.foreground6': s.brackets[2],
    'editorBracketHighlight.unexpectedBracket.foreground': P.red,
    'editorError.foreground': P.red, 'editorWarning.foreground': P.yellow, 'editorInfo.foreground': P.fgDim, 'editorHint.foreground': P.accent,
    'editorGutter.background': P.bgEditor, 'editorGutter.addedBackground': P.accent, 'editorGutter.modifiedBackground': P.blue, 'editorGutter.deletedBackground': P.red,
    'editorOverviewRuler.border': P.border, 'editorOverviewRuler.addedForeground': g('99'), 'editorOverviewRuler.modifiedForeground': P.blue + '99',
    'editorOverviewRuler.deletedForeground': P.red + '99', 'editorOverviewRuler.errorForeground': P.red, 'editorOverviewRuler.warningForeground': P.yellow,
    'editorOverviewRuler.findMatchForeground': g('99'), 'editorOverviewRuler.selectionHighlightForeground': '#ffffff44',
    'editorWidget.background': P.bgWidget, 'editorWidget.border': P.borderLight, 'editorWidget.foreground': P.fg,
    'editorSuggestWidget.background': P.bgWidget, 'editorSuggestWidget.border': P.borderLight, 'editorSuggestWidget.foreground': P.fg,
    'editorSuggestWidget.selectedBackground': P.bgActiveList, 'editorSuggestWidget.selectedForeground': P.fgBright,
    'editorSuggestWidget.highlightForeground': P.accent, 'editorSuggestWidget.focusHighlightForeground': P.accent,
    'editorHoverWidget.background': P.bgWidget, 'editorHoverWidget.border': P.borderLight,
    'editorStickyScroll.background': P.bgEditor, 'editorStickyScrollHover.background': P.bgHover,
    'peekView.border': P.accent, 'peekViewEditor.background': '#222222', 'peekViewResult.background': P.bgTitle, 'peekViewTitle.background': P.bgWidget,
    'peekViewEditor.matchHighlightBackground': g('44'), 'peekViewResult.matchHighlightBackground': g('44'), 'peekViewResult.selectionBackground': P.bgActiveList,
    'diffEditor.insertedTextBackground': g('26'), 'diffEditor.removedTextBackground': P.red + '26',
    'diffEditor.insertedLineBackground': g('14'), 'diffEditor.removedLineBackground': P.red + '14',
    'merge.currentHeaderBackground': g('44'), 'merge.currentContentBackground': g('1a'),
    'merge.incomingHeaderBackground': P.blue + '44', 'merge.incomingContentBackground': P.blue + '1a',
    'minimap.background': P.bgEditor, 'minimap.selectionHighlight': g('88'), 'minimap.findMatchHighlight': g('88'),
    'minimapSlider.background': '#ffffff12', 'minimapSlider.hoverBackground': '#ffffff1f', 'minimapSlider.activeBackground': '#ffffff2e',

    'panel.background': P.bgPanel, 'panel.border': P.border, 'panelTitle.activeForeground': P.fgBright, 'panelTitle.activeBorder': P.accent,
    'panelTitle.inactiveForeground': P.fgMute,
    'statusBar.background': P.bgTitle, 'statusBar.foreground': '#bdbdbd', 'statusBar.border': P.border, 'statusBar.noFolderBackground': P.bgTitle,
    'statusBar.debuggingBackground': P.accent, 'statusBar.debuggingForeground': P.onAccent,
    'statusBarItem.remoteBackground': P.accent, 'statusBarItem.remoteForeground': P.onAccent, 'statusBarItem.hoverBackground': '#ffffff14',
    'statusBarItem.prominentBackground': P.bgActiveList,

    'terminal.background': P.bgPanel, 'terminal.foreground': P.termFg, 'terminal.selectionBackground': g('44'),
    'terminalCursor.foreground': P.accent, 'terminalCursor.background': P.bgPanel, 'terminal.border': P.border,

    'notifications.background': P.bgWidget, 'notifications.foreground': P.fg, 'notifications.border': P.borderLight,
    'notificationCenterHeader.background': P.bgHover, 'notificationsErrorIcon.foreground': P.red, 'notificationsWarningIcon.foreground': P.yellow,
    'notificationsInfoIcon.foreground': P.accent, 'notificationLink.foreground': P.accent,
    'quickInput.background': P.bgWidget, 'quickInput.foreground': P.fg, 'quickInputTitle.background': P.bgHover,
    'quickInputList.focusBackground': P.bgActiveList, 'quickInputList.focusForeground': P.fgBright, 'pickerGroup.foreground': P.accent, 'pickerGroup.border': P.borderLight,
    'keybindingLabel.background': '#333333', 'keybindingLabel.foreground': P.fg, 'keybindingLabel.border': P.borderLight, 'keybindingLabel.bottomBorder': P.border,
    'gitDecoration.addedResourceForeground': P.accent, 'gitDecoration.modifiedResourceForeground': P.yellow, 'gitDecoration.deletedResourceForeground': P.red,
    'gitDecoration.untrackedResourceForeground': P.accent, 'gitDecoration.ignoredResourceForeground': P.fgMute,
    'gitDecoration.conflictingResourceForeground': P.red, 'gitDecoration.renamedResourceForeground': P.accent,
    'debugToolBar.background': P.bgWidget, 'settings.headerForeground': P.fgBright, 'settings.modifiedItemIndicator': P.accent,
    'welcomePage.tileBackground': P.bgWidget, 'walkThrough.embeddedEditorBackground': P.bgTitle,
    'extensionButton.prominentBackground': P.cta, 'extensionButton.prominentForeground': P.fgBright, 'extensionButton.prominentHoverBackground': P.ctaHover,
  };
  for (const [k, v] of Object.entries(ANSI)) c['terminal.ansi' + k] = v;
  return c;
}

function tokens(s) {
  const t = (name, scope, foreground, fontStyle) => ({ name, scope, settings: fontStyle ? { foreground, fontStyle } : { foreground } });
  return [
    t('Comment', ['comment', 'punctuation.definition.comment', 'string.comment'], s.cmt, 'italic'),
    t('String', ['string', 'string.template', 'punctuation.definition.string', 'markup.inline.raw', 'markup.fenced_code.block'], s.str),
    t('Escape / RegExp', ['constant.character.escape', 'string.regexp', 'constant.other.character-class.regexp'], s.re),
    t('Number / constant', ['constant.numeric', 'constant.language', 'constant.other', 'support.constant', 'variable.other.constant', 'variable.other.enummember', 'keyword.other.unit'], s.num),
    t('Keyword / storage', ['keyword', 'keyword.control', 'storage', 'storage.type', 'storage.modifier', 'keyword.operator.new', 'keyword.operator.expression', 'keyword.other', 'keyword.operator.logical.python'], s.kw),
    t('Operator / punctuation', ['keyword.operator', 'punctuation', 'meta.brace', 'punctuation.separator', 'punctuation.terminator', 'punctuation.accessor', 'punctuation.definition.tag'], s.pun),
    t('Function', ['entity.name.function', 'support.function', 'meta.function-call entity.name.function', 'variable.function', 'entity.name.method'], s.fn),
    t('Type / class', ['entity.name.type', 'entity.name.class', 'support.class', 'support.type', 'entity.other.inherited-class', 'entity.name.namespace', 'entity.name.type.module', 'storage.type.primitive', 'entity.other.attribute-name.class.css'], s.ty),
    t('Variable', ['variable', 'variable.other.readwrite', 'meta.definition.variable'], s.fg),
    t('Parameter', ['variable.parameter', 'meta.parameter'], s.par, 'italic'),
    t('Property', ['variable.other.property', 'variable.other.object.property', 'support.variable.property', 'meta.object-literal.key', 'support.type.property-name', 'support.type.property-name.json', 'entity.name.tag.yaml'], s.prop),
    t('this / self', ['variable.language', 'variable.language.this', 'variable.parameter.function.language.special.self.python'], s.self, 'italic'),
    t('Tag', ['entity.name.tag', 'meta.tag.sgml'], s.tag),
    t('Attribute', ['entity.other.attribute-name'], s.attr, 'italic'),
    t('CSS id', ['entity.other.attribute-name.id.css'], s.fn),
    t('Decorator', ['meta.decorator', 'entity.name.function.decorator', 'punctuation.decorator', 'meta.function.decorator'], s.dec),
    t('Markdown heading', ['markup.heading', 'entity.name.section', 'markup.heading punctuation.definition.heading'], s.head, 'bold'),
    t('Markdown bold', ['markup.bold'], s.fg, 'bold'),
    t('Markdown italic', ['markup.italic'], s.fg, 'italic'),
    t('Markdown link', ['markup.underline.link', 'string.other.link', 'markup.link'], s.link, 'underline'),
    t('Markdown quote', ['markup.quote'], s.cmt, 'italic'),
    t('Markdown list', ['punctuation.definition.list.begin.markdown', 'markup.list.unnumbered', 'markup.list.numbered'], s.kw),
    t('Diff inserted', ['markup.inserted'], P.accent),
    t('Diff deleted', ['markup.deleted'], P.red),
    t('Diff changed', ['markup.changed'], P.yellow),
    t('Invalid', ['invalid', 'invalid.illegal'], s.inv),
  ];
}

function semantic(s) {
  return {
    namespace: s.ty, type: s.ty, class: s.ty, interface: s.ty, enum: s.ty, struct: s.ty, typeParameter: { foreground: s.ty, italic: true },
    function: s.fn, method: s.fn, macro: s.kw, keyword: s.kw, decorator: s.dec,
    parameter: { foreground: s.par, italic: true }, property: s.prop, enumMember: s.num,
    'variable.defaultLibrary': s.ty, 'property.defaultLibrary': s.prop, string: s.str, number: s.num, regexp: s.re, comment: { foreground: s.cmt, italic: true },
  };
}

const VARIANTS = [
  ['Frog Green', 'frog-green-color-theme.json', SYNTAX.green],
  ['Frog Green Terminal', 'frog-green-terminal-color-theme.json', SYNTAX.terminal],
];

if (require.main === module) {
  const dir = path.join(__dirname, 'themes');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, file, s] of VARIANTS) {
    const theme = { $schema: 'vscode://schemas/color-theme', name, type: 'dark', semanticHighlighting: true,
      colors: workbench(s), tokenColors: tokens(s), semanticTokenColors: semantic(s) };
    fs.writeFileSync(path.join(dir, file), JSON.stringify(theme, null, 2) + '\n');
    console.log(`themes/${file}: ${Object.keys(theme.colors).length} UI colors, ${theme.tokenColors.length} token rules`);
  }
}
module.exports = { P, ANSI, SYNTAX, VARIANTS };
