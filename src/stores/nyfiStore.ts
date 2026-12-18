import { create } from 'zustand';
import { fetchNyfiIndices, type NyfiResponse } from '@/lib/nyfi';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function defaultDateRange(): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date();
  start.setMonth(start.getMonth() - 6);

  return {
    startDate: start.toISOString().split('T')[0],
    endDate: end.toISOString().split('T')[0],
  };
}

function extractLanes(response: NyfiResponse): string[] {
  const lanes = new Set<string>();
  for (const timeframe of response.timeframes) {
    for (const index of timeframe.indices) {
      lanes.add(index.index);
    }
  }
  return Array.from(lanes).sort();
}

// ─── Store ────────────────────────────────────────────────────────────────────

interface NyfiStore {
  // Data
  data: NyfiResponse | null;
  availableLanes: string[];

  // Selection state
  selectedLane: string | null;
  dateRange: {
    startDate: string;
    endDate: string;
  };

  // Async state
  loading: boolean;
  error: string | null;

  // Actions
  fetchData: () => Promise<void>;
  setSelectedLane: (lane: string) => void;
  setDateRange: (start: string, end: string) => void;
}

export const useNyfiStore = create<NyfiStore>((set, get) => ({
  data: null,
  availableLanes: [],
  selectedLane: null,
  dateRange: defaultDateRange(),
  loading: false,
  error: null,

  fetchData: async () => {
    const { dateRange, selectedLane } = get();

    set({ loading: true, error: null });

    try {
      const response = await fetchNyfiIndices({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        indexNames: selectedLane ? [selectedLane] : undefined,
      });

      const lanes = extractLanes(response);

      set({
        data: response,
        availableLanes: lanes,
        // Auto-select the first lane if none is selected yet
        selectedLane: get().selectedLane ?? (lanes[0] ?? null),
        loading: false,
      });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  setSelectedLane: (lane) => set({ selectedLane: lane }),

  setDateRange: (start, end) =>
    set({ dateRange: { startDate: start, endDate: end } }),
}));
