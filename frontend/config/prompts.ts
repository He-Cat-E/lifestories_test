// New structured welcome flow
export const WELCOME_PROMPTS: string[] = [
  "To get started, I'll ask you a simple question or a specific memory or story. You can share your story in as much detail as you'd like, and you'll have the option to elaborate with more detail later. Are you ready to get started?",
];

export const FOLLOW_UP_PROMPTS: string[] = [
  "Great. Where would you like to begin—early years, work life, or somewhere in between?",
];

export function getRandomWelcomePrompt(): string {
  if (!Array.isArray(WELCOME_PROMPTS) || WELCOME_PROMPTS.length === 0) {
    return "To get started, I'll ask you a simple question or a specific memory or story. You can share your story in as much detail as you'd like, and you'll have the option to elaborate with more detail later. Are you ready to get started?";
  }
  const idx = Math.floor(Math.random() * WELCOME_PROMPTS.length);
  return WELCOME_PROMPTS[idx];
}

export function getFollowUpPrompt(): string {
  if (!Array.isArray(FOLLOW_UP_PROMPTS) || FOLLOW_UP_PROMPTS.length === 0) {
    return "Great. Where would you like to begin—early years, work life, or somewhere in between?";
  }
  const idx = Math.floor(Math.random() * FOLLOW_UP_PROMPTS.length);
  return FOLLOW_UP_PROMPTS[idx];
}


