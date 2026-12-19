export type CallItem = {
  id: string;
  scheduledAt: string;
  changedAt: string | null;
  createdAt: string;
  createdByName: string | null;
  changedByName: string | null;
  hasCreator: boolean;
  hasChanger: boolean;
};

export type HistoryItem = { id: string; scheduledAt: string; status: string };

export type PatientCalls = { upcoming: CallItem[]; notMade: CallItem[]; history: HistoryItem[] };

export type CallExpectation = { scheduledAt: string; changedAt: string | null };
