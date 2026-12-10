// Code colours in the deck palette. Code always sits on a deep-blue panel, so one theme serves every slide.
// Shared by setup/shiki.ts (the slides) and ../../tutorial/build.mjs (the /tutorial page).
export default {
  name: 'deck',
  type: 'dark',
  colors: { 'editor.background': '#00000000', 'editor.foreground': '#CFFC75' },
  tokenColors: [
    { settings: { foreground: '#CFFC75' } },
    { scope: ['keyword', 'storage', 'keyword.other', 'support.function', 'entity.name.function'], settings: { foreground: '#FF7AB6', fontStyle: 'bold' } },
    { scope: ['string', 'string.quoted'], settings: { foreground: '#F4F1F7' } },
    { scope: ['constant.numeric', 'constant.language'], settings: { foreground: '#FFD36E' } },
    { scope: ['support.type.property-name', 'entity.name.tag', 'variable.parameter'], settings: { foreground: '#9FE7FF' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#9BA3F5', fontStyle: 'italic' } },
    { scope: ['punctuation', 'meta.brace'], settings: { foreground: '#C3C8FA' } },
  ],
}
