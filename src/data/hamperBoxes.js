// The glow box with lights. Its variants are the occasions (Birthday, Love…).
export const GLOW_BOX_HANDLE = 'build-your-glow-box';
// Plain gifting boxes and baskets carry this tag (they are hamper items too).
export const BOX_TAG = 'hamper-box';
export const isBox = (p) => p?.handle === GLOW_BOX_HANDLE || (p?.tags || []).includes(BOX_TAG);
