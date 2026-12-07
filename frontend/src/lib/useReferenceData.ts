import { useQuery } from '@tanstack/react-query';
import { apiFetch } from './api';
import type { ReferenceItem } from './types';

export function useReferenceData() {
  return useQuery({
    queryKey: ['reference-data'],
    queryFn: async () => {
      const [depts, locs, cats, ppl] = await Promise.all([
        apiFetch<{ items: ReferenceItem['departments'] }>('/api/departments'),
        apiFetch<{ items: ReferenceItem['locations'] }>('/api/locations'),
        apiFetch<{ items: ReferenceItem['categories'] }>('/api/categories'),
        apiFetch<{ items: ReferenceItem['people'] }>('/api/people'),
      ]);
      return {
        departments: depts.items,
        locations: locs.items,
        categories: cats.items,
        people: ppl.items,
      };
    },
    staleTime: 60_000,
  });
}

