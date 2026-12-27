export interface CookingInstructionPreset {
  id: string;
  label: string;
  text: string;
}

export const PRESET_COOKING_INSTRUCTIONS: CookingInstructionPreset[] = [
  { id: 'less_spicy', label: '🌶️ Less Spicy', text: 'Less Spicy' },
  { id: 'extra_spicy', label: '🔥 Extra Spicy', text: 'Extra Spicy' },
  { id: 'jain', label: '🧅 Jain (No Onion/Garlic)', text: 'Jain (No Onion/Garlic)' },
  { id: 'no_sugar', label: '🚫 No Sugar', text: 'No Sugar' },
  { id: 'extra_sauce', label: '🥫 Extra Sauce', text: 'Extra Sauce' },
  { id: 'extra_cheese', label: '🧀 Extra Cheese', text: 'Extra Cheese' },
  { id: 'crispy', label: '⚡ Extra Crispy', text: 'Extra Crispy' },
  { id: 'pack_sep', label: '🥡 Pack Separately', text: 'Pack Separately' },
  { id: 'less_salt', label: '🧂 Less Salt', text: 'Less Salt' },
  { id: 'less_oil', label: '🫒 Less Oil', text: 'Less Oil' },
  { id: 'less_ice', label: '🧊 Less Ice', text: 'Less Ice' },
];

export function toggleCookingInstructionPreset(current: string, presetText: string): string {
  const parts = current.split(',').map((p) => p.trim()).filter(Boolean);
  const existingIndex = parts.findIndex((p) => p.toLowerCase() === presetText.toLowerCase());
  if (existingIndex >= 0) {
    parts.splice(existingIndex, 1);
  } else {
    parts.push(presetText);
  }
  return parts.join(', ');
}

export function isCookingInstructionPresetActive(current: string, presetText: string): boolean {
  const parts = current.split(',').map((p) => p.trim().toLowerCase());
  return parts.includes(presetText.toLowerCase());
}
