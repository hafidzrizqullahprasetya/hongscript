// Dedicated React context module for Kila AI so Vite Fast Refresh
// never invalidates AgentPanel.tsx when editing UI components.

import { createContext } from 'react';
import type { Result } from '../../domain/agent/agentPlan';
import type { ProjectRequest } from '../../domain/agent/projectCommand';
import type { Turn } from '../../domain/conversation';
import type { SceneSpec } from '../../domain/projects';
import type { KilaAgentOutcome } from './kilaAgent';

export type DynamicAgentRun = {
  question: string;
  scope: string;
  session: string;
  history: Turn[];
  onTrail: (step: string) => void;
  onStatus: (status: string) => void;
};

export type LiveAgentRun = {
  question: string;
  status: string;
  steps: string[];
};

export type VoiceMode = 'off' | 'active' | 'paused';

export type AgentAccessValue = {
  voiceMode: VoiceMode;
  setVoiceMode: (mode: VoiceMode) => void;
  visible: boolean;
  docked: boolean;
  locked?: boolean;
  liveRun?: LiveAgentRun | null;
  setVisible: (value: boolean) => void;
  setDocked: (value: boolean) => void;
  connected?: boolean;
  handoff?: { project: string; command: string; original: string; session: string };
  consumed?: () => void;
  runDynamicAgent?: (run: DynamicAgentRun) => Promise<KilaAgentOutcome>;
  stopDynamicAgent?: () => void;
  switchProject?: (
    request: ProjectRequest,
    original: string,
    session: string,
    signal: AbortSignal,
  ) => Promise<string>;
  profile?: string | null;
  localOwner?: string | null;
  user?: string | null;
  checking: boolean;
  login?: () => Promise<void>;
  retry: () => Promise<void>;
  hosted: boolean;
  loggedIn: boolean;
  appendScene: (spec: SceneSpec) => void;
  apply: (draft: Result) => void;
};

export const AgentAccess = createContext<AgentAccessValue>({
  voiceMode: 'off',
  setVoiceMode: () => {},
  visible: false,
  docked: false,
  setVisible: () => {},
  setDocked: () => {},
  checking: false,
  retry: async () => {},
  hosted: false,
  loggedIn: false,
  appendScene: () => {
    throw Error('Proyek tidak tersedia.');
  },
  apply: () => {
    throw Error('Proyek tidak tersedia.');
  },
});
