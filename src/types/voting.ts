export type SpotPhase = 'application_open' | 'voting_live' | 'finished';

export type Spot = {
  id: string;
  title: string;
  description: string;
  venueName: string;
  genre: string;
  capacity: number;
  eventDate: string;
  startTime: string;
  applicationEndsAt: string;
  votingEndsAt: string;
  phase: SpotPhase;
  isDemo: boolean;
  winnerCandidateId: string | null;
};

export type Candidate = {
  id: string;
  talentName: string;
  imageUrl: string;
  genre: string;
  pitch: string;
  votesCount: number;
  createdAt: string;
};

export type SpotApplication = {
  talentName: string;
  imageUrl: string;
  genre: string;
  pitch: string;
};

export interface SpotViewProps {
  spot: Spot;
  candidates: Candidate[];
  view?: 'spot' | 'event';
  votedCandidateId: string | null;
  canManage: boolean;
  isVoting?: boolean;
  isApplying?: boolean;
  isChangingPhase?: boolean;
  shareLinks: {
    spotUrl: string;
    eventUrl: string;
    embedCode: string;
  };
  onVote: (candidateId: string) => void | Promise<void>;
  onApply: (application: SpotApplication) => void | Promise<void>;
  onSetPhase?: (phase: SpotPhase) => void | Promise<void>;
  onShare?: (kind: 'spot' | 'event') => void;
  onOpenEvent?: () => void;
  onBackToSpot?: () => void;
}
