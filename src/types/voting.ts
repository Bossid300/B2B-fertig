export type SpotPhase = 'application_open' | 'voting_live' | 'finished';
export type VotingStatus = 'draft' | 'application_open' | 'voting_live' | 'finished' | 'cancelled';

export type Spot = {
  id: string;
  title: string;
  description: string;
  venueName: string;
  street?: string;
  zip?: string;
  city?: string;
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

export type VotingRecord = Spot & {
  ownerId: string;
  type: 'voting';
  event_type: 'voting';
  status: VotingStatus;
  applicationEndsAtDate: string;
  applicationEndsAtTime: string;
  votingEndsAtDate: string;
  votingEndsAtTime: string;
  createdAt: number;
  updatedAt: number;
  venue?: string;
  event_date?: string;
  owner_id?: string;
  applicantCount?: number;
  totalVoteCount?: number;
  winnerName?: string | null;
  winnerVoteCount?: number | null;
  slide1_url?: string;
  promotionData?: {
    promoImage?: string;
    title?: string;
    shortDescription?: string;
    description?: string;
    venueName?: string;
  };
};

export type VotingDraft = VotingRecord & {
  status: 'draft';
};

export type VotingApplicationStatus = 'submitted' | 'withdrawn';

export type VotingApplication = {
  id: string | number;
  voting_id: string;
  applicant_profile_id: string;
  applicant_name: string;
  genre: string;
  pitch: string;
  created_at: string;
  status: VotingApplicationStatus;
};

export type VotingApplicationDetails = {
  voting: VotingRecord;
  applicantCount: number;
  voteCountsByCandidate: Record<string, number>;
  totalVoteCount: number;
  ownVoteCandidateProfileId: string | null;
  ownApplication: VotingApplication | null;
  applications: VotingApplication[] | null;
  isOwner: boolean;
  isPrivateInvitation?: boolean;
  invitationStatus?: 'pending' | 'accepted' | null;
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
