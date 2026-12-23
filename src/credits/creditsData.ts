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

export interface TechnologyItem {
  readonly id: 'phaser' | 'typescript' | 'vite' | 'firebase' | 'crazygames';
  readonly name: string;
  readonly role: string;
  readonly url: string;
  readonly accent: string;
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
  technologiesHeading: 'BUILT WITH',
  technologies: [
    {
      id: 'phaser',
      name: 'Phaser',
      role: 'HTML5 Game Engine',
      url: 'https://phaser.io/',
      accent: '#7cd1ff',
    },
    {
      id: 'typescript',
      name: 'TypeScript',
      role: 'Typed Language',
      url: 'https://www.typescriptlang.org/',
      accent: '#5ea6e8',
    },
    {
      id: 'vite',
      name: 'Vite',
      role: 'Build & Dev Tooling',
      url: 'https://vite.dev/',
      accent: '#b794f6',
    },
    {
      id: 'firebase',
      name: 'Firebase',
      role: 'Auth & Cloud Firestore',
      url: 'https://firebase.google.com/',
      accent: '#ffca4b',
    },
    {
      id: 'crazygames',
      name: 'CrazyGames SDK',
      role: 'Web Portal Integration',
      url: 'https://docs.crazygames.com/',
      accent: '#b997ff',
    },
  ] as ReadonlyArray<TechnologyItem>,
  footer: {
    brand: 'DEADLOOP',
    subtitle: 'AN INDEPENDENT GAME PROJECT',
    motto: '“Built from an idea. Refined through every failure.”',
    copyright: '© 2026 DEADLOOP. All rights reserved.',
  },
} as const;
