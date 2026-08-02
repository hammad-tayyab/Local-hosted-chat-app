export type MessageFontSizeOption = 'small' | 'medium' | 'large';

const FONT_SIZES: Record<MessageFontSizeOption, string> = {
  small: '14px',
  medium: '16px',
  large: '18px',
};

export function getMessageFontSizeValue(option: MessageFontSizeOption | string | null | undefined) {
  if (option && option in FONT_SIZES) {
    return FONT_SIZES[option as MessageFontSizeOption];
  }
  return FONT_SIZES.medium;
}
