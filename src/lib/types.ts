export type PageKey = 'all' | 'index' | 'about';

export type CoverArtKind =
  | 'mountain'
  | 'orbit'
  | 'waves'
  | 'leaf'
  | 'arches'
  | 'sun'
  | 'grid'
  | 'moon';

export interface SocialLink {
  label: string;
  handle: string;
  url: string;
}

export interface SiteSettings {
  siteName: string;
  siteDescription: string;
  faviconUrl?: string;
  coverBrandLabel: string;
  heroTitle: [string, string];
  heroTagline: [string, string];
  nav: {
    all: string;
    index: string;
    about: string;
  };
  theme: {
    wallColor: string;
    wallDeepColor: string;
    backgroundImageUrl?: string;
    backgroundImageOpacity: number;
    grainOpacity: number;
    lightSpotOpacity: number;
    shelfColor: string;
    shelfTopColor: string;
    shelfDarkColor: string;
    accentColor: string;
    inkColor: string;
    mutedColor: string;
    paperColor: string;
    showDecorLeaf: boolean;
    decorLeafImageUrl?: string;
  };
  ui: {
    scrollToIndexHint: string;
    scrollToAboutHint: string;
    scrollToAllHint: string;
    indexTitle: string;
    indexSubtitle: string;
    indexSidebarHeading: string;
    indexAllLabel: string;
    searchPlaceholder: string;
    emptyPostsText: string;
    magazineArticlesLabel: string;
    magazineSinceLabel: string;
    magazineUpdatedLabel: string;
    magazineFlipHint: string;
    magazineBackTocTitle: string;
    magazineBackToShelfLabel: string;
    readerBackLabel: string;
    shelfDragHint: string;
  };
  about: {
    eyebrow: string;
    heading: string;
    role: string;
    avatarUrl?: string;
    avatarMonogram: string;
    bioParagraphs: string[];
    notesTitle: string;
    notesBody: string;
    socialsTitle: string;
    socials: SocialLink[];
    contactTitle: string;
    contactEmail: string;
    contactNote: string;
    footerNote: string;
  };
}

export interface SectionItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  vol: number;
  order: number;
  since: string;
  art: CoverArtKind;
  coverImageUrl?: string;
  paper: string;
  ink: string;
  accent: string;
  accent2?: string;
  status: 'published' | 'draft';
}

export interface PostItem {
  id: string;
  slug: string;
  sectionId: string;
  title: string;
  kicker?: string;
  date: string; // YYYY-MM-DD
  excerpt: string;
  coverImageUrl?: string;
  previewPages: [string, string];
  bodyMarkdown: string;
  tags?: string[];
  views?: number;
  likes?: number;
  status: 'published' | 'draft';
}

export interface ArchivePayload {
  settings: SiteSettings;
  sections: SectionItem[];
  posts: PostItem[];
}
