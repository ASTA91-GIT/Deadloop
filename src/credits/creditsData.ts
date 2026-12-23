export interface SocialLinkItem {
  readonly id: 'github' | 'linkedin';
  readonly label: string;
  readonly handle: string;
  readonly url: string;
}

export interface ContributionItem {
  readonly index: string;
  readonly title: string;
  readonly description: string;
}

export const CREDITS_DATA = {
  sectionTitle: 'BEHIND THE LOOP',
  sectionSubtitle: 'The people, creativity and technology behind DEADLOOP.',
  creator: {
    heading: 'CREATED & DEVELOPED BY',
    name: 'Ram Khandekar',
    roles: 'Game Creator · Developer · Creative Direction',
    socials: [
      {
        id: 'github',
        label: 'GitHub',
        handle: 'ASTA91-GIT',
        url: 'https://github.com/ASTA91-GIT',
      },
      {
        id: 'linkedin',
        label: 'LinkedIn',
        handle: 'ram-khandekar',
        url: 'https://www.linkedin.com/in/ram-khandekar/',
      },
    ] as ReadonlyArray<SocialLinkItem>,
  },
  contributions: [
    {
      index: '01',
      title: 'GAME DESIGN',
      description: 'Core gameplay concept, movement mechanics, Echo system, level design and balancing.',
    },
    {
      index: '02',
      title: 'ENGINEERING',
      description: 'Game architecture, custom physics, gameplay systems, progression and platform integration.',
    },
    {
      index: '03',
      title: 'ART & VISUAL DIRECTION',
      description: 'Characters, environments, animation, interface and visual identity.',
    },
    {
      index: '04',
      title: 'AUDIO & EXPERIENCE',
      description: 'Sound integration, music implementation, interaction feedback and polish.',
    },
  ] as ReadonlyArray<ContributionItem>,
  footer: {
    brand: 'DEADLOOP',
    subtitle: 'AN INDEPENDENT GAME PROJECT',
    motto: '“Built from an idea. Refined through every failure.”',
    copyright: '© 2026 DEADLOOP. All rights reserved.',
  },
} as const;
